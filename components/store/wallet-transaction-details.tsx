import { ArrowDownLeft, ArrowLeft, ArrowUpRight, CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";

import { Card } from "@/components/admin/ui";
import { StatusBadge } from "@/components/status-badge";
import { formatBDT, money } from "@/lib/money";
import type { getWalletTransactionDetail } from "@/lib/services/wallet";
import { cn } from "@/lib/utils";

type Detail = NonNullable<Awaited<ReturnType<typeof getWalletTransactionDetail>>>;

const TYPE_LABELS: Record<string, string> = {
  deposit: "Wallet deposit",
  order_payment: "Order payment",
  refund: "Refund",
  admin_credit: "Wallet credit",
  admin_debit: "Wallet debit",
  adjustment: "Adjustment",
};

function when(value: Date | string) {
  return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true });
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold text-gray-900 dark:text-white">{children}</dd>
    </div>
  );
}

export function WalletTransactionDetails({ detail }: { detail: Detail }) {
  const { transaction: tx, order, payment } = detail;
  const amount = money(tx.amount);
  const positive = amount > 0;
  const completed = tx.status === "completed";

  // Deposits go through the gateway, so show each stage of that journey.
  const steps = payment
    ? [
        { label: "Deposit started", at: payment.createdAt, done: true },
        { label: "Confirmed by payment gateway", at: payment.completedAt, done: payment.status === "completed" },
        { label: "Added to wallet", at: tx.createdAt, done: completed },
      ]
    : null;

  return (
    <div className="space-y-5">
      <Link href="/account?tab=wallet" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Back to wallet
      </Link>

      <Card padded={false}>
        <div className="flex flex-col items-center px-6 py-8 text-center">
          <div
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ring-inset",
              positive
                ? "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20"
                : "bg-orange-50 text-accent-orange ring-orange-100 dark:bg-accent-orange/10 dark:ring-accent-orange/20",
            )}
          >
            {positive ? <ArrowDownLeft className="h-6 w-6" /> : <ArrowUpRight className="h-6 w-6" />}
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500">{TYPE_LABELS[tx.type] ?? tx.type}</p>
          <p className="mt-1 text-4xl font-black tabular-nums text-gray-950 dark:text-white">
            {positive ? "+" : ""}
            {formatBDT(amount)}
          </p>
          <div className="mt-3">
            <StatusBadge status={completed ? "completed" : tx.status} />
          </div>
          <p className="mt-2 text-xs text-gray-500">{when(tx.createdAt)}</p>
        </div>
      </Card>

      {steps && (
        <Card title="Progress" padded={false}>
          <ol className="divide-y divide-gray-100 dark:divide-white/5">
            {steps.map((step) => (
              <li key={step.label} className="flex items-center gap-3 px-5 py-3.5">
                {step.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-gray-300" />
                )}
                <span className={cn("flex-1 text-sm font-semibold", step.done ? "text-gray-900 dark:text-white" : "text-gray-400")}>
                  {step.label}
                </span>
                {step.done && step.at && <span className="text-xs text-gray-500">{when(step.at)}</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <Card title="Details" padded={false}>
        <dl className="divide-y divide-gray-100 dark:divide-white/5">
          <Row label="Balance before">{formatBDT(tx.balanceBefore)}</Row>
          <Row label="Balance after">{formatBDT(tx.balanceAfter)}</Row>
          {order && (
            <Row label="Order">
              <span className="inline-flex items-center gap-2">
                <Link href={`/orders/${order.publicId}`} className="hover:text-accent-orange">
                  Order #{order.orderNumber}
                </Link>
                <StatusBadge status={order.status} className="scale-90" />
              </span>
            </Row>
          )}
          {payment?.paymentMethod && <Row label="Payment method">{payment.paymentMethod}</Row>}
          {payment?.transactionId && <Row label="Transaction ID"><span className="font-mono">{payment.transactionId}</span></Row>}
          {tx.description && tx.type !== "deposit" && <Row label="Description">{tx.description}</Row>}
        </dl>
      </Card>
    </div>
  );
}
