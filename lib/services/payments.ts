import "server-only";

import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, or } from "drizzle-orm";

import {
  orderHistory,
  orderNotes,
  orders,
  payments,
  users,
  type OrderStatus,
} from "@/db/schema";
import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { AppError, money, sameAmount } from "@/lib/money";
import { assertStoreOpen, getSettings } from "@/lib/settings";
import { createCharge, paymentGatewayConfigured, verifyCharge } from "@/lib/uddoktapay";
import { absoluteUrl } from "@/lib/urls";
import { cancelUnpaidOrder, startProcessingAfterPayment } from "@/lib/services/orders";
import { applyWalletEntry } from "@/lib/services/wallet";

export async function initOrderGatewayPayment(orderId: number, userId: string) {
  assertStoreOpen(await getSettings());
  if (!paymentGatewayConfigured()) {
    throw new AppError(
      "Online payments are not configured yet. Please use your wallet or try later.",
      503,
    );
  }

  const db = await getDb();
  const rows = await db
    .select({ order: orders, email: users.email, name: users.name })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(eq(orders.id, orderId))
    .limit(1);

  const row = rows[0];
  if (!row || row.order.userId !== userId) {
    throw new AppError("Order not found.", 404);
  }
  if (row.order.status !== "pending_payment") {
    throw new AppError("This order is not awaiting payment.", 409);
  }

  const amount = money(row.order.gatewayAmount);
  if (amount < 1) throw new AppError("There is no gateway amount to pay.", 422);

  const publicId = row.order.publicId;
  const paymentId = newId();
  const charge = await createCharge({
    fullName: row.order.playerFields["Player Name"] || row.name || "GONTOP customer",
    email: row.email,
    amount,
    metadata: {
      payment_id: paymentId,
      order_id: String(row.order.id),
      order_public_id: publicId,
      user_id: userId,
      type: "order",
    },
    redirectUrl: await absoluteUrl(`/orders/${publicId}`),
    cancelUrl: await absoluteUrl(`/orders/${publicId}?cancelled=1`),
    webhookUrl: await absoluteUrl("/api/webhooks/uddoktapay"),
  });

  await db.insert(payments).values({
    id: paymentId,
    userId,
    orderId,
    type: "order",
    gateway: "uddoktapay",
    invoiceId: charge.invoiceId,
    amount: amount.toFixed(2),
    status: "initiated",
  });

  await db
    .update(orders)
    .set({ paymentMethod: "uddoktapay", updatedAt: new Date() })
    .where(eq(orders.id, orderId));

  return { paymentUrl: charge.paymentUrl, invoiceId: charge.invoiceId, amount };
}

export async function initWalletDeposit(userId: string, requestedAmount: number) {
  if (!paymentGatewayConfigured()) {
    throw new AppError("Online deposits are not configured yet.", 503);
  }

  const settings = await getSettings();
  assertStoreOpen(settings);
  if (!settings.walletDepositsEnabled) {
    throw new AppError("Wallet deposits are currently disabled.", 409);
  }

  const amount = money(requestedAmount);
  if (amount < settings.minDepositAmount) {
    throw new AppError(`Minimum deposit is ৳${settings.minDepositAmount}.`, 422);
  }
  if (amount > settings.maxDepositAmount) {
    throw new AppError(`Maximum deposit is ৳${settings.maxDepositAmount}.`, 422);
  }

  const db = await getDb();
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) throw new AppError("Account not found.", 404);

  const paymentId = newId();
  const charge = await createCharge({
    fullName: user.name || "GONTOP customer",
    email: user.email,
    amount,
    metadata: { payment_id: paymentId, user_id: userId, type: "wallet_deposit" },
    redirectUrl: await absoluteUrl(`/wallet/topups/${paymentId}`),
    cancelUrl: await absoluteUrl(`/wallet/topups/${paymentId}?cancelled=1`),
    webhookUrl: await absoluteUrl("/api/webhooks/uddoktapay"),
  });

  await db.insert(payments).values({
    id: paymentId,
    userId,
    type: "wallet_deposit",
    gateway: "uddoktapay",
    invoiceId: charge.invoiceId,
    amount: amount.toFixed(2),
    status: "initiated",
  });

  return { paymentUrl: charge.paymentUrl, invoiceId: charge.invoiceId, amount };
}

export type VerifyResult = {
  status: "COMPLETED" | "PENDING" | "FAILED" | "ALREADY_PROCESSED";
  orderStatus?: OrderStatus;
  credited?: number;
  orderPublicId?: string;
  message?: string;
  needsRefund?: boolean;
};

/**
 * Checkouts do not return an invoice id when created, so the invoice is linked
 * to the open payment when the customer returns or the webhook fires. The
 * gateway echoes the metadata we sent, so payment_id identifies the row
 * exactly. Checkouts created before payment_id existed fall back to the newest
 * unlinked open payment with the same user, type, order and amount.
 */
async function linkUnknownInvoice(
  invoiceId: string,
  actor: { userId?: string; isAdmin?: boolean },
) {
  const gateway = await verifyCharge(invoiceId);
  if (gateway.status === "ERROR") {
    throw new AppError(
      "The payment gateway has no record of this invoice. Check that UDDOKTAPAY_API_KEY is the key of the merchant account you paid into.",
      404,
    );
  }

  const meta = gateway.metadata;
  const userId = typeof meta.user_id === "string" ? meta.user_id : null;
  const type =
    meta.type === "order" || meta.type === "wallet_deposit" ? meta.type : null;
  if (!userId || !type) return null;
  if (!actor.isAdmin && actor.userId !== userId) {
    throw new AppError("You do not have access to this payment.", 403);
  }

  const orderId =
    type === "order" && typeof meta.order_id === "string" ? Number(meta.order_id) : null;
  const paymentId = typeof meta.payment_id === "string" ? meta.payment_id : null;

  const db = await getDb();
  const open = and(
    eq(payments.userId, userId),
    eq(payments.type, type),
    eq(payments.gateway, "uddoktapay"),
    isNull(payments.invoiceId),
    inArray(payments.status, ["initiated", "pending"]),
  );
  const candidates = await db
    .select()
    .from(payments)
    .where(
      paymentId
        ? and(open, eq(payments.id, paymentId))
        : and(open, orderId ? eq(payments.orderId, orderId) : undefined),
    )
    .orderBy(desc(payments.createdAt))
    .limit(20);

  // An exact payment_id match is linked even on an amount difference, so the
  // mismatch is reported by verifyInvoice instead of hidden on another row.
  const candidate = candidates.find(
    (row) => paymentId !== null || sameAmount(gateway.amount, row.amount),
  );
  if (!candidate) return null;

  const [linked] = await db
    .update(payments)
    .set({ invoiceId, updatedAt: new Date() })
    .where(and(eq(payments.id, candidate.id), isNull(payments.invoiceId)))
    .returning();
  return linked ?? null;
}

/**
 * The only place a payment is allowed to become "paid". It always calls the
 * gateway's verify endpoint; URL parameters and webhook payload statuses are
 * never trusted. Safe to call repeatedly.
 */
export async function verifyInvoice(
  invoiceId: string,
  actor: { userId?: string; isAdmin?: boolean },
): Promise<VerifyResult> {
  const db = await getDb();
  const existingRows = await db
    .select({ payment: payments })
    .from(payments)
    .where(eq(payments.invoiceId, invoiceId))
    .limit(1);

  const existing =
    existingRows[0]?.payment ?? (await linkUnknownInvoice(invoiceId, actor));
  if (!existing) throw new AppError("Payment record not found.", 404);
  if (!actor.isAdmin && existing.userId !== actor.userId) {
    throw new AppError("You do not have access to this payment.", 403);
  }
  if (existing.status === "completed") {
    return {
      status: "ALREADY_PROCESSED",
      credited: money(existing.amount),
    };
  }

  const result = await verifyCharge(invoiceId);
  if (result.status === "COMPLETED" && !sameAmount(result.amount, existing.amount)) {
    await db
      .update(payments)
      .set({
        status: "failed",
        raw: result.raw,
        updatedAt: new Date(),
        transactionId: result.transactionId,
      })
      .where(eq(payments.id, existing.id));

    throw new AppError(
      "The paid amount does not match this order. Please contact support.",
      409,
      "AMOUNT_MISMATCH",
    );
  }

  let processingOrderId = null as number | null;
  const committed = await db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.id, existing.id))
      .limit(1)
      .for("update");

    if (!payment) throw new AppError("Payment record not found.", 404);
    if (payment.status === "completed") {
      return { status: "ALREADY_PROCESSED" as const, credited: money(payment.amount) };
    }

    if (result.status === "PENDING") {
      await tx
        .update(payments)
        .set({ status: "pending", raw: result.raw, updatedAt: new Date() })
        .where(eq(payments.id, payment.id));

      // The customer paid at the gateway (a transaction exists) but it is not
      // confirmed yet: the order goes On Hold. An unpaid checkout stays Pending Payment.
      const paymentGiven = Boolean(result.transactionId || result.senderNumber);
      if (paymentGiven && payment.orderId) {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, payment.orderId))
          .limit(1)
          .for("update");
        if (order && order.status === "pending_payment") {
          await tx
            .update(orders)
            .set({
              status: "on_hold",
              fulfillmentStatus: "on_hold",
              updatedAt: new Date(),
            })
            .where(eq(orders.id, order.id));

          await tx.insert(orderHistory).values({
            orderId: order.id,
            fromStatus: order.status,
            toStatus: "on_hold",
            changedByType: "system",
            note: "Payment is being verified with the gateway. Processing starts once it is confirmed.",
            customerVisible: true,
          });
        }
      }
      return { status: "PENDING" as const };
    }

    if (result.status !== "COMPLETED") {
      await tx
        .update(payments)
        .set({
          status: "failed",
          raw: result.raw,
          transactionId: result.transactionId,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));
      return { status: "FAILED" as const, message: result.message ?? "Payment failed." };
    }

    await tx
      .update(payments)
      .set({
        status: "completed",
        transactionId: result.transactionId,
        paymentMethod: result.paymentMethod,
        senderNumber: result.senderNumber,
        raw: result.raw,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    if (payment.type === "wallet_deposit") {
      await applyWalletEntry(tx, {
        userId: payment.userId,
        amount: money(payment.amount),
        type: "deposit",
        description: `Wallet deposit ${payment.invoiceId ?? ""}`.trim(),
        referenceType: "payment",
        referenceId: payment.id,
        idempotent: true,
      });

      return { status: "COMPLETED" as const, credited: money(payment.amount) };
    }

    if (!payment.orderId) {
      return { status: "COMPLETED" as const };
    }

    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, payment.orderId))
      .limit(1)
      .for("update");

    if (!order) throw new AppError("Order not found.", 404);

    if (order.status === "cancelled" || order.status === "refunded") {
      await tx.insert(orderNotes).values({
        orderId: order.id,
        content:
          "Payment completed at the gateway after this order was already cancelled. Refund required.",
      });
      return {
        status: "COMPLETED" as const,
        needsRefund: true,
        orderPublicId: order.publicId,
        orderStatus: order.status,
        message: "Payment received for a cancelled order. Support has been notified.",
      };
    }

    if (order.status === "pending_payment" || order.status === "on_hold") {
      await tx
        .update(orders)
        .set({
          status: "processing",
          paymentStatus: "paid",
          fulfillmentStatus: "processing",
          paidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));
      processingOrderId = order.id;

      await tx.insert(orderHistory).values({
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "processing",
        changedByType: "system",
        note: `Payment verified${result.transactionId || payment.invoiceId ? `: ${result.transactionId ?? payment.invoiceId}` : ""}. Processing started.`,
        customerVisible: true,
      });
    }

    return {
      status: "COMPLETED" as const,
      orderPublicId: order.publicId,
      orderStatus:
        order.status === "pending_payment" || order.status === "on_hold"
          ? ("processing" as const)
          : order.status,
    };
  });

  if (!processingOrderId) return committed;
  const orderStatus = await startProcessingAfterPayment(processingOrderId);
  return { ...committed, orderStatus };
}

/** Unpaid checkouts are cancelled this long after they were placed. */
export const PENDING_PAYMENT_TTL_MINUTES = 60;

const SWEEP_INTERVAL_MS = 3 * 1000;
// Orders that went on hold recently are checked on every sweep, so an approval in
// the UddoktaPay dashboard completes the order within seconds. Older holds are
// checked less often, and holds older than the lookback are left alone.
const ON_HOLD_FAST_WINDOW_MS = 10 * 60 * 1000;
const ON_HOLD_SLOW_INTERVAL_MS = 30 * 1000;
const ON_HOLD_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
const SWEEP_BATCH_SIZE = 100;

/**
 * Background reconciliation of gateway orders, run every SWEEP_INTERVAL_MS:
 * - An on-hold order (paid at the gateway, not yet confirmed) is re-verified
 *   with the gateway. An approval made in the UddoktaPay dashboard then
 *   completes the order within seconds, even if the webhook was missed.
 * - A pending order past its window is verified once more, since it may have
 *   been paid in the meantime, and then cancelled if it is still unpaid.
 *   Cancelling restores its stock and wallet portion.
 */
export async function sweepOrderPayments(now = new Date()) {
  const db = await getDb();
  const expiryCutoff = new Date(now.getTime() - PENDING_PAYMENT_TTL_MINUTES * 60 * 1000);

  const awaiting = await db
    .select({ invoiceId: payments.invoiceId })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(
      and(
        eq(payments.type, "order"),
        eq(payments.gateway, "uddoktapay"),
        isNotNull(payments.invoiceId),
        inArray(payments.status, ["initiated", "pending"]),
        or(
          and(
            eq(orders.status, "on_hold"),
            gte(orders.updatedAt, new Date(now.getTime() - ON_HOLD_LOOKBACK_MS)),
            or(
              gte(orders.updatedAt, new Date(now.getTime() - ON_HOLD_FAST_WINDOW_MS)),
              lte(payments.updatedAt, new Date(now.getTime() - ON_HOLD_SLOW_INTERVAL_MS)),
            ),
          ),
          and(eq(orders.status, "pending_payment"), lt(orders.createdAt, expiryCutoff)),
        ),
      ),
    )
    .orderBy(asc(payments.updatedAt))
    .limit(SWEEP_BATCH_SIZE);

  for (const row of awaiting) {
    if (!row.invoiceId) continue;
    try {
      await verifyInvoice(row.invoiceId, { isAdmin: true });
    } catch (error) {
      console.error(`Order payment sweep could not verify invoice ${row.invoiceId}`, error);
    }
  }

  const expired = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.status, "pending_payment"), lt(orders.createdAt, expiryCutoff)))
    .limit(SWEEP_BATCH_SIZE);

  for (const order of expired) {
    try {
      // cancelUnpaidOrder re-reads the order under a row lock and leaves it
      // alone if it was paid or put on hold in the meantime.
      await cancelUnpaidOrder(
        order.id,
        `Payment was not received within ${PENDING_PAYMENT_TTL_MINUTES} minutes. The order expired.`,
      );
    } catch (error) {
      console.error(`Could not expire order ${order.id}`, error);
    }
  }
}

const sweeperState = globalThis as typeof globalThis & { __gontopOrderSweeper?: { started: boolean; running: boolean } };

/** Starts the sweep timer once per server process. */
export function startOrderPaymentSweeper() {
  const state = (sweeperState.__gontopOrderSweeper ??= { started: false, running: false });
  if (state.started) return;
  state.started = true;

  setInterval(async () => {
    if (state.running) return;
    state.running = true;
    try {
      await sweepOrderPayments();
    } catch (error) {
      console.error("Order payment sweep failed", error);
    } finally {
      state.running = false;
    }
  }, SWEEP_INTERVAL_MS);
}

export async function expireStaleInvoices(userId: string) {
  const db = await getDb();
  await db
    .update(payments)
    .set({ status: "failed", updatedAt: new Date() })
    .where(
      and(
        eq(payments.userId, userId),
        inArray(payments.status, ["initiated"]),
        eq(payments.type, "order"),
      ),
    );
}
