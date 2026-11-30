"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Hash,
  Loader2,
  Lock,
  Plus,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AdminOverlayPortal } from "@/components/admin/overlay-portal";
import { Card, EmptyState, StatCard, btnOnDarkPrimary, btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/admin/ui";
import { StatusBadge } from "@/components/status-badge";
import { formatBDT, money } from "@/lib/money";
import { cn } from "@/lib/utils";

type Transaction = {
  id: string;
  type: string;
  amount: string;
  balanceAfter: string;
  description: string;
  status: string;
  createdAt: Date | string;
  order: { publicId: string; orderNumber: number; status: string } | null;
  payment: { transactionId: string | null; paymentMethod: string | null } | null;
};

const PRESETS = [100, 500, 1000, 2000];
type Filter = "all" | "in" | "out";
const FILTERS: Array<[Filter, string]> = [
  ["all", "All"],
  ["in", "Money in"],
  ["out", "Money out"],
];

export function WalletPanel({
  balance,
  transactions,
  minDeposit,
  maxDeposit,
  depositsEnabled,
  invoiceId,
  cancelled,
}: {
  balance: number;
  transactions: Transaction[];
  minDeposit: number;
  maxDeposit: number;
  depositsEnabled: boolean;
  invoiceId?: string;
  cancelled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [verifying, setVerifying] = useState(Boolean(invoiceId));
  const [message, setMessage] = useState("");
  const [error, setError] = useState(cancelled ? "Your deposit was cancelled. No money was charged." : "");
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!invoiceId) return;
    let cancelledRequest = false;
    fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invoice_id: invoiceId }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (cancelledRequest) return;
        if (!response.ok || !data.ok) throw new Error(data.error || "Could not verify the deposit.");
        if (data.status === "COMPLETED" || data.status === "ALREADY_PROCESSED") {
          setMessage(`Deposit confirmed. ${formatBDT(data.credited ?? 0)} added to your wallet.`);
        } else if (data.status === "PENDING") {
          setMessage("Your deposit is still being confirmed. Refresh in a moment.");
        } else {
          setError("The deposit was not completed.");
        }
        router.refresh();
      })
      .catch((verifyError) => {
        if (!cancelledRequest) {
          setError(verifyError instanceof Error ? verifyError.message : "Could not verify the deposit.");
        }
      })
      .finally(() => {
        if (!cancelledRequest) setVerifying(false);
      });

    return () => {
      cancelledRequest = true;
    };
  }, [invoiceId, router]);

  const closeDialog = useCallback(() => setOpen(false), []);

  const { credits, debits, recentCount } = useMemo(() => {
    let creditTotal = 0;
    let debitTotal = 0;
    for (const transaction of transactions) {
      const value = money(transaction.amount);
      if (value > 0) creditTotal += value;
      else debitTotal += Math.abs(value);
    }
    return { credits: creditTotal, debits: debitTotal, recentCount: transactions.length };
  }, [transactions]);

  const visibleTransactions = transactions.filter((transaction) => {
    const value = money(transaction.amount);
    if (filter === "in") return value > 0;
    if (filter === "out") return value <= 0;
    return true;
  });

  return (
    <div className="space-y-5">
      {(message || error || verifying) && (
        <div
          role={error ? "alert" : "status"}
          aria-live="polite"
          className={cn(
            "flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold",
            error
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              : verifying
                ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
          )}
        >
          {verifying ? (
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
          ) : error ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{verifying ? "Confirming your deposit…" : error || message}</span>
        </div>
      )}

      <section className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-[#35130a] via-[#8f2d0d] to-[#f96000] p-6 text-white shadow-[0_18px_55px_rgba(15,23,42,0.16)] sm:p-8">
        <div className="pointer-events-none absolute -right-14 -top-24 h-64 w-64 rounded-full bg-orange-300/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:linear-gradient(rgba(255,255,255,.7)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.7)_1px,transparent_1px)] [background-size:32px_32px]" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-white/60">
              <Wallet className="h-3.5 w-3.5" /> G Coin balance
            </p>
            <p className="mt-3 text-5xl font-black tracking-[-0.04em] tabular-nums sm:text-6xl">{formatBDT(balance)}</p>
            <p className="mt-2 text-xs text-white/65">1 G Coin = ৳1 · Pay for wallet orders instantly</p>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <button type="button" onClick={() => setOpen(true)} disabled={!depositsEnabled} className={btnOnDarkPrimary}>
              <Plus className="h-4 w-4" /> Add funds
            </button>
            {!depositsEnabled && <p className="text-xs text-white/70">Deposits are temporarily unavailable.</p>}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Money in" value={`+${formatBDT(credits)}`} hint="Recent credits" icon={TrendingUp} tone="emerald" />
        <StatCard label="Money out" value={`−${formatBDT(debits)}`} hint="Recent debits" icon={TrendingDown} tone="orange" />
        <StatCard label="Entries" value={recentCount} hint="Last 50 transactions" icon={Hash} tone="slate" />
      </div>

      <Card
        title="Transaction history"
        description="Deposits, order payments and adjustments."
        icon={ReceiptText}
        padded={false}
        actions={
          <div role="tablist" aria-label="Filter transactions" className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/5">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold transition",
                  filter === value
                    ? "bg-white text-gray-950 shadow-sm dark:bg-accent-orange dark:text-white"
                    : "text-gray-500 hover:text-gray-900 dark:hover:text-white",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        {transactions.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No activity yet"
            description="Add funds to your wallet to see transactions here."
            action={
              depositsEnabled ? (
                <button type="button" onClick={() => setOpen(true)} className={btnPrimary}>
                  <Plus className="h-4 w-4" /> Add funds
                </button>
              ) : undefined
            }
          />
        ) : visibleTransactions.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-gray-500">No transactions in this view.</p>
        ) : (
          <ul className="divide-y divide-gray-100 px-5 dark:divide-white/5">
            {visibleTransactions.map((transaction) => {
              const value = money(transaction.amount);
              const positive = value > 0;
              return (
                <li key={transaction.id}>
                <Link
                  href={transaction.order ? `/orders/${transaction.order.publicId}` : `/wallet/${transaction.id}`}
                  className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 transition hover:bg-gray-50/70 dark:hover:bg-white/5"
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
                      positive
                        ? "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20"
                        : "bg-orange-50 text-accent-orange ring-orange-100 dark:bg-orange-500/10 dark:ring-orange-500/20",
                    )}
                  >
                    {positive ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    {transaction.order ? (
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-extrabold text-gray-900 group-hover:text-accent-orange dark:text-white">
                          Order #{transaction.order.orderNumber}
                        </span>
                        <StatusBadge status={transaction.order.status} className="scale-90" />
                      </div>
                    ) : (
                      <p className="truncate text-sm font-extrabold capitalize text-gray-900 group-hover:text-accent-orange dark:text-white">
                        {transaction.type === "deposit" ? "Wallet deposit" : transaction.type.replace(/_/g, " ")}
                      </p>
                    )}
                    {transaction.type === "deposit" ? (
                      <>
                        {transaction.payment?.paymentMethod && (
                          <p className="truncate text-xs text-gray-500">{transaction.payment.paymentMethod}</p>
                        )}
                        {transaction.payment?.transactionId && (
                          <p className="truncate font-mono text-[11px] text-gray-400">{transaction.payment.transactionId}</p>
                        )}
                      </>
                    ) : (
                      <p className="truncate text-xs text-gray-500">{transaction.description}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-gray-400">
                      {new Date(transaction.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={cn(
                        "text-sm font-black tabular-nums",
                        positive ? "text-emerald-600 dark:text-emerald-400" : "text-gray-950 dark:text-white",
                      )}
                    >
                      {positive ? "+" : ""}
                      {formatBDT(value)}
                    </p>
                    <p className="text-[11px] text-gray-400 tabular-nums">bal. {formatBDT(transaction.balanceAfter)}</p>
                    {transaction.status !== "completed" && <StatusBadge status={transaction.status} className="mt-1 scale-90" />}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-accent-orange" />
                </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {open && (
        <DepositDialog minDeposit={minDeposit} maxDeposit={maxDeposit} onClose={closeDialog} />
      )}
    </div>
  );
}

function DepositDialog({
  minDeposit,
  maxDeposit,
  onClose,
}: {
  minDeposit: number;
  maxDeposit: number;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(String(PRESETS[1]));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  const amountNumber = Number(amount);
  const amountError = useMemo(() => {
    if (!amount) return "Enter an amount.";
    if (!Number.isInteger(amountNumber)) return "Use a whole amount.";
    if (amountNumber < minDeposit) return `Minimum deposit is ${formatBDT(minDeposit)}.`;
    if (amountNumber > maxDeposit) return `Maximum deposit is ${formatBDT(maxDeposit)}.`;
    return "";
  }, [amount, amountNumber, minDeposit, maxDeposit]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => closeRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [loading, onClose]);

  async function deposit() {
    if (amountError || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/wallet/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amountNumber }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Could not start the deposit.");
      window.location.href = data.paymentUrl;
    } catch (depositError) {
      setError(depositError instanceof Error ? depositError.message : "Could not start the deposit.");
      setLoading(false);
    }
  }

  return (
    <AdminOverlayPortal>
      <button
        type="button"
        aria-label="Close deposit dialog"
        onClick={() => !loading && onClose()}
        className="fixed inset-0 z-[120] bg-gray-950/60 backdrop-blur-[4px]"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="deposit-title"
        className="fixed left-1/2 top-1/2 z-[130] flex max-h-[min(92dvh,720px)] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white shadow-[0_32px_100px_rgba(15,23,42,0.4)] dark:border-white/10 dark:bg-[#15151d]"
      >
        <header className="relative overflow-hidden bg-gradient-to-br from-[#35130a] via-[#8f2d0d] to-[#f96000] px-5 py-5 text-white sm:px-6">
          <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-orange-300/25 blur-3xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-orange-100 ring-1 ring-inset ring-white/15">
              <Wallet className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-white/55">Secure top-up</p>
              <h2 id="deposit-title" className="mt-1 text-xl font-black tracking-tight">
                Add G Coin
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-white/70">Choose an amount, then pay on the secure UddoktaPay page.</p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="Close deposit dialog"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/70 transition hover:bg-white/20 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 space-y-5 overflow-y-auto p-5 sm:p-6">
          <div>
            <p className={labelCls}>Quick amount</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRESETS.map((preset) => {
                const active = amount === String(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    aria-pressed={active}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-sm font-black tabular-nums transition",
                      active
                        ? "border-accent-orange bg-orange-50 text-accent-orange ring-4 ring-accent-orange/10 dark:bg-orange-500/10"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-white/10 dark:bg-transparent dark:text-gray-200",
                    )}
                  >
                    {formatBDT(preset)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="deposit-amount" className={labelCls}>
              Custom amount
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-gray-400">৳</span>
              <input
                id="deposit-amount"
                type="number"
                inputMode="numeric"
                min={minDeposit}
                max={maxDeposit}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                aria-invalid={Boolean(amount) && Boolean(amountError)}
                className={cn(inputCls, "pl-8 text-base font-black tabular-nums dark:border-white/10 dark:bg-[#0f0f16] dark:text-white")}
              />
            </div>
            <p className={cn("mt-1.5 text-[11px]", amountError && amount ? "text-red-500" : "text-gray-400")}>
              {amountError && amount ? amountError : `Between ${formatBDT(minDeposit)} and ${formatBDT(maxDeposit)}`}
            </p>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-gray-200/90 bg-gray-50 px-4 py-3.5 dark:border-white/10 dark:bg-white/[0.03]">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-gray-500">You receive</span>
            <span className="flex items-center gap-1.5 text-lg font-black tabular-nums text-gray-950 dark:text-white">
              <img src="/coin.png" alt="" className="h-5 w-5 object-contain" />
              {amountError ? "—" : formatBDT(amountNumber)}
            </span>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={loading} className={btnSecondary}>
              Cancel
            </button>
            <button type="button" onClick={deposit} disabled={loading || Boolean(amountError)} className={cn(btnPrimary, "h-11 px-5")}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              {loading ? "Opening secure payment…" : `Pay ${amountError ? "" : formatBDT(amountNumber)} securely`}
            </button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
            <ShieldCheck className="h-3.5 w-3.5" /> Payments are processed by UddoktaPay
          </p>
        </div>
      </section>
    </AdminOverlayPortal>
  );
}
