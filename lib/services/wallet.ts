import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";

import { orders, payments, walletTransactions, wallets, type WalletTxType } from "@/db/schema";
import { newId } from "@/lib/crypto";
import { getDb, type Tx } from "@/lib/db";
import { AppError, money, round2 } from "@/lib/money";

export type WalletEntryInput = {
  userId: string;
  /** Signed amount: positive credits, negative debits. */
  amount: number;
  type: WalletTxType;
  description: string;
  referenceType?: string;
  referenceId?: string;
  adminId?: string | null;
  /** When set, an existing entry with the same reference is not duplicated. */
  idempotent?: boolean;
};

async function ensureWallet(tx: Tx, userId: string) {
  await tx.insert(wallets).values({ userId, balance: "0" }).onConflictDoNothing();
}

/** Must be called inside a transaction; locks the wallet row. */
export async function applyWalletEntry(tx: Tx, input: WalletEntryInput) {
  const amount = round2(input.amount);
  if (!Number.isFinite(amount) || amount === 0) {
    throw new AppError("Wallet amount must be non-zero.", 422);
  }

  if (input.idempotent && input.referenceType && input.referenceId) {
    const existing = await tx
      .select({ id: walletTransactions.id })
      .from(walletTransactions)
      .where(
        and(
          eq(walletTransactions.referenceType, input.referenceType),
          eq(walletTransactions.referenceId, input.referenceId),
          eq(walletTransactions.type, input.type),
        ),
      )
      .limit(1);
    if (existing[0]) return null;
  }

  await ensureWallet(tx, input.userId);

  const [locked] = await tx
    .select()
    .from(wallets)
    .where(eq(wallets.userId, input.userId))
    .for("update");

  const before = money(locked?.balance);
  const after = round2(before + amount);

  if (after < 0) {
    throw new AppError("Insufficient wallet balance.", 400, "INSUFFICIENT_WALLET");
  }

  await tx
    .update(wallets)
    .set({ balance: after.toFixed(2), updatedAt: new Date() })
    .where(eq(wallets.userId, input.userId));

  const id = newId();
  await tx.insert(walletTransactions).values({
    id,
    userId: input.userId,
    type: input.type,
    amount: amount.toFixed(2),
    balanceBefore: before.toFixed(2),
    balanceAfter: after.toFixed(2),
    status: "completed",
    referenceType: input.referenceType ?? null,
    referenceId: input.referenceId ?? null,
    description: input.description,
    createdByAdminId: input.adminId ?? null,
  });

  return { id, amount, balanceBefore: before, balanceAfter: after };
}

export async function getWalletBalance(userId: string) {
  const db = await getDb();
  const rows = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
  return money(rows[0]?.balance);
}

const ORDER_PUBLIC_ID = /GT-[A-Z0-9]+/g;
const ORDER_PUBLIC_ID_EXACT = /^GT-[A-Z0-9]+$/;

/**
 * Shows orders by their order number (#1, #2, ...) instead of the GT public ID,
 * including on ledger rows written before the change.
 */
export async function labelOrderReferences<
  T extends { description: string; referenceId: string | null },
>(rows: T[]): Promise<T[]> {
  const ids = [
    ...new Set(
      rows.flatMap((row) => [
        ...[...row.description.matchAll(ORDER_PUBLIC_ID)].map((m) => m[0]),
        ...(row.referenceId && ORDER_PUBLIC_ID_EXACT.test(row.referenceId) ? [row.referenceId] : []),
      ]),
    ),
  ];
  if (ids.length === 0) return rows;
  const db = await getDb();
  const found = await db
    .select({ publicId: orders.publicId, orderNumber: orders.orderNumber })
    .from(orders)
    .where(inArray(orders.publicId, ids));
  const labels = new Map(found.map((o) => [o.publicId, `#${o.orderNumber}`]));
  return rows.map((row) => ({
    ...row,
    description: row.description.replace(ORDER_PUBLIC_ID, (id) => labels.get(id) ?? id),
    referenceId: row.referenceId && labels.has(row.referenceId) ? labels.get(row.referenceId)! : row.referenceId,
  }));
}

export async function getWalletSummary(userId: string, limit = 25) {
  const db = await getDb();
  const [balance, rows] = await Promise.all([
    getWalletBalance(userId),
    db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(limit),
  ]);

  // Order entries carry the order's number and current status, so the wallet
  // history reads like the order history.
  const isOrderEntry = (row: (typeof rows)[number]) =>
    (row.referenceType === "order" || row.referenceType === "order_cancel") && Boolean(row.referenceId);
  const orderIds = [...new Set(rows.filter(isOrderEntry).map((row) => row.referenceId!))];
  const linked = orderIds.length
    ? await db
        .select({ publicId: orders.publicId, orderNumber: orders.orderNumber, status: orders.status })
        .from(orders)
        .where(and(eq(orders.userId, userId), inArray(orders.publicId, orderIds)))
    : [];
  const byPublicId = new Map(linked.map((order) => [order.publicId, order]));

  // Deposit entries carry the gateway method and transaction ID of their payment.
  const paymentIds = [
    ...new Set(rows.filter((row) => row.referenceType === "payment" && row.referenceId).map((row) => row.referenceId!)),
  ];
  const depositPayments = paymentIds.length
    ? await db
        .select({ id: payments.id, transactionId: payments.transactionId, paymentMethod: payments.paymentMethod })
        .from(payments)
        .where(and(eq(payments.userId, userId), eq(payments.type, "wallet_deposit"), inArray(payments.id, paymentIds)))
    : [];
  const paymentById = new Map(depositPayments.map((payment) => [payment.id, payment]));

  const withOrders = rows.map((row) => ({
    ...row,
    order: isOrderEntry(row) ? (byPublicId.get(row.referenceId!) ?? null) : null,
    payment:
      row.referenceType === "payment" && row.referenceId
        ? (paymentById.get(row.referenceId) ?? null)
        : null,
  }));

  return { balance, transactions: await labelOrderReferences(withOrders) };
}

/** One wallet entry for its owner, with the order or deposit payment it belongs to. */
export async function getWalletTransactionDetail(id: string, userId: string) {
  const db = await getDb();
  const [transaction] = await db
    .select()
    .from(walletTransactions)
    .where(and(eq(walletTransactions.id, id), eq(walletTransactions.userId, userId)))
    .limit(1);
  if (!transaction) return null;
  const referenceId = transaction.referenceId;

  let order: { publicId: string; orderNumber: number; status: string } | null = null;
  let payment: {
    amount: string;
    status: string;
    invoiceId: string | null;
    transactionId: string | null;
    paymentMethod: string | null;
    createdAt: Date;
    completedAt: Date | null;
  } | null = null;

  if (referenceId && (transaction.referenceType === "order" || transaction.referenceType === "order_cancel")) {
    const [row] = await db
      .select({ publicId: orders.publicId, orderNumber: orders.orderNumber, status: orders.status })
      .from(orders)
      .where(and(eq(orders.userId, userId), eq(orders.publicId, referenceId)))
      .limit(1);
    order = row ?? null;
  }

  if (referenceId && transaction.referenceType === "payment") {
    const [row] = await db
      .select({
        amount: payments.amount,
        status: payments.status,
        invoiceId: payments.invoiceId,
        transactionId: payments.transactionId,
        paymentMethod: payments.paymentMethod,
        createdAt: payments.createdAt,
        completedAt: payments.completedAt,
      })
      .from(payments)
      .where(and(eq(payments.id, referenceId), eq(payments.userId, userId), eq(payments.type, "wallet_deposit")))
      .limit(1);
    payment = row ?? null;
  }

  const [labelled] = await labelOrderReferences([transaction]);
  return { transaction: { ...transaction, description: labelled.description }, order, payment };
}

/** A wallet top-up (gateway deposit) owned by the user, with the credit it produced. */
export async function getWalletTopup(paymentId: string, userId: string) {
  const db = await getDb();
  const [payment] = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      status: payments.status,
      invoiceId: payments.invoiceId,
      transactionId: payments.transactionId,
      paymentMethod: payments.paymentMethod,
      createdAt: payments.createdAt,
      completedAt: payments.completedAt,
    })
    .from(payments)
    .where(
      and(eq(payments.id, paymentId), eq(payments.userId, userId), eq(payments.type, "wallet_deposit")),
    )
    .limit(1);
  if (!payment) return null;

  const [transaction] = await db
    .select({ id: walletTransactions.id, amount: walletTransactions.amount })
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.userId, userId),
        eq(walletTransactions.referenceType, "payment"),
        eq(walletTransactions.referenceId, paymentId),
      ),
    )
    .limit(1);

  return {
    payment,
    walletEntryId: transaction?.id ?? null,
    credited: transaction ? money(transaction.amount) : null,
    balance: await getWalletBalance(userId),
  };
}

export async function adminAdjustWallet(input: {
  userId: string;
  amount: number;
  credit: boolean;
  reason: string;
  adminId: string;
}) {
  if (!input.reason.trim()) throw new AppError("A reason is mandatory for wallet adjustments.", 422);
  const db = await getDb();

  return db.transaction(async (tx) => {
    return applyWalletEntry(tx, {
      userId: input.userId,
      amount: input.credit ? Math.abs(input.amount) : -Math.abs(input.amount),
      type: input.credit ? "admin_credit" : "admin_debit",
      description: input.reason.trim(),
      adminId: input.adminId,
      referenceType: "admin",
      referenceId: input.adminId,
    });
  });
}

export async function getWalletTotals() {
  const db = await getDb();
  const rows = await db
    .select({
      total: sql<string>`coalesce(sum(${wallets.balance}), 0)`,
      count: sql<number>`count(*)::int`,
      funded: sql<number>`count(*) filter (where ${wallets.balance} > 0)::int`,
      zero: sql<number>`count(*) filter (where ${wallets.balance} = 0)::int`,
    })
    .from(wallets);
  return {
    total: money(rows[0]?.total),
    count: Number(rows[0]?.count ?? 0),
    funded: Number(rows[0]?.funded ?? 0),
    zero: Number(rows[0]?.zero ?? 0),
  };
}
