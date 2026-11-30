"use client";

import { Ban, Check, CheckCircle2, Loader2, Wallet, XCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { CopyButton } from "@/components/store/copy-button";
import { formatBDT } from "@/lib/money";
import { cn } from "@/lib/utils";

export type WalletTopupView = {
  status: string;
  amount: number;
  paymentMethod: string | null;
  transactionId: string | null;
  invoiceId: string | null;
  createdAt: string;
  completedAt: string | null;
  credited: number | null;
  balance: number;
  walletEntryId: string | null;
};

const TERMINAL = ["completed", "failed", "cancelled", "refunded"];
const MAX_CHECKS = 150;

const TONES = {
  success: {
    box: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    bar: "bg-emerald-500",
    glow: "from-emerald-500/15 via-transparent to-transparent",
  },
  pending: {
    box: "bg-orange-50 text-accent-orange dark:bg-accent-orange/10",
    badge: "bg-orange-100 text-orange-700 dark:bg-accent-orange/15 dark:text-orange-300",
    bar: "bg-accent-orange",
    glow: "from-accent-orange/15 via-transparent to-transparent",
  },
  danger: {
    box: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
    badge: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
    bar: "bg-red-500",
    glow: "from-red-500/10 via-transparent to-transparent",
  },
  neutral: {
    box: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300",
    badge: "bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-gray-200",
    bar: "bg-gray-400",
    glow: "from-gray-500/10 via-transparent to-transparent",
  },
} as const;

type Tone = keyof typeof TONES;

function copyFor(view: WalletTopupView, cancelled: boolean): {
  tone: Tone;
  icon: LucideIcon;
  spin?: boolean;
  label: string;
  title: string;
  subtitle: string;
} {
  if (view.status === "completed") {
    return {
      tone: "success",
      icon: CheckCircle2,
      label: "Completed",
      title: "Top-up successful",
      subtitle: `${formatBDT(view.credited ?? view.amount)} has been added to your wallet.`,
    };
  }
  if (view.status === "failed" || view.status === "refunded") {
    return {
      tone: "danger",
      icon: XCircle,
      label: "Not completed",
      title: "Top-up not completed",
      subtitle: "The payment gateway did not confirm this payment, so no money was added to your wallet.",
    };
  }
  if (view.status === "cancelled") {
    return {
      tone: "neutral",
      icon: Ban,
      label: "Cancelled",
      title: "Top-up cancelled",
      subtitle: "No money was added to your wallet.",
    };
  }
  if (cancelled) {
    return {
      tone: "neutral",
      icon: Ban,
      label: "Cancelled",
      title: "Top-up cancelled",
      subtitle: "You left the payment page before it was finished. No money has been added. This page keeps checking in case the payment went through.",
    };
  }
  return {
    tone: "pending",
    icon: Loader2,
    spin: true,
    label: "Confirming",
    title: "Confirming your top-up",
    subtitle: "Waiting for the payment gateway to confirm. This page updates automatically, so keep it open.",
  };
}

type StepState = "done" | "active" | "failed" | "idle";

function stepsFor(view: WalletTopupView, cancelled: boolean) {
  const completed = view.status === "completed";
  const failed = view.status === "failed" || view.status === "refunded";
  const gateway: StepState = completed ? "done" : failed ? "failed" : view.status === "cancelled" || cancelled ? "idle" : "active";
  return [
    { label: "Payment started", state: "done" as StepState, at: view.createdAt },
    { label: failed ? "Not confirmed" : "Gateway confirmed", state: gateway, at: completed ? view.completedAt : null },
    { label: "Added to wallet", state: (completed ? "done" : "idle") as StepState, at: completed ? view.completedAt : null },
  ];
}

function when(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true });
}

export function WalletTopupStatus({
  topupId,
  initial,
  invoiceId,
  cancelled,
  pollingSeconds,
}: {
  topupId: string;
  initial: WalletTopupView;
  invoiceId?: string;
  cancelled: boolean;
  pollingSeconds: number;
}) {
  const [view, setView] = useState(initial);
  const checksRef = useRef(0);
  const done = TERMINAL.includes(view.status);
  const knownInvoice = initial.invoiceId ?? invoiceId ?? null;

  const refresh = useCallback(async () => {
    try {
      // Ask the gateway first so a returning customer sees the result without waiting for the webhook.
      if (knownInvoice) {
        await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invoice_id: knownInvoice }),
        }).catch(() => null);
      }
      const response = await fetch(`/api/wallet/topups/${topupId}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !data.ok) return;
      setView((current) => ({
        ...current,
        status: data.status,
        invoiceId: data.invoiceId ?? current.invoiceId,
        transactionId: data.transactionId ?? current.transactionId,
        paymentMethod: data.paymentMethod ?? current.paymentMethod,
        credited: data.credited,
        balance: data.balance,
        walletEntryId: data.walletEntryId,
        completedAt: data.completedAt,
      }));
    } catch {
      // Keep the last known state; the next tick retries.
    }
  }, [knownInvoice, topupId]);

  useEffect(() => {
    if (done) return;
    const first = window.setTimeout(() => void refresh(), 0);
    const interval = window.setInterval(() => {
      if (checksRef.current++ >= MAX_CHECKS) {
        window.clearInterval(interval);
        return;
      }
      void refresh();
    }, Math.max(3, pollingSeconds) * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [done, pollingSeconds, refresh]);

  const copy = copyFor(view, cancelled);
  const Icon = copy.icon;
  const tone = TONES[copy.tone];
  const steps = stepsFor(view, cancelled);

  return (
    <div className="space-y-5">
      <Link href="/account?tab=wallet" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white">
        ← Back to wallet
      </Link>

      <section className="relative overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#15161b]">
        <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br", tone.glow)} />
        <div className={cn("absolute inset-x-0 top-0 h-1", tone.bar)} />

        <div className="relative p-5 md:p-8">
          <div className="flex items-start gap-4">
            <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl", tone.box)}>
              <Icon className={cn("h-7 w-7", copy.spin && "animate-spin")} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-gray-900 dark:text-white md:text-2xl">{copy.title}</h1>
                <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-bold", tone.badge)}>{copy.label}</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{copy.subtitle}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-gray-50 p-5 sm:flex-row sm:items-end sm:justify-between dark:bg-white/[0.04]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Amount</p>
              <p className="mt-1 text-3xl font-black tracking-tight text-gray-950 tabular-nums dark:text-white">{formatBDT(view.amount)}</p>
            </div>
            {view.status === "completed" && (
              <div className="sm:text-right">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">New wallet balance</p>
                <p className="mt-1 flex items-center gap-2 text-xl font-extrabold text-gray-900 tabular-nums sm:justify-end dark:text-white">
                  <Wallet className="h-5 w-5 text-emerald-500" /> {formatBDT(view.balance)}
                </p>
              </div>
            )}
          </div>

          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {steps.map((step) => (
              <li key={step.label} className="flex items-center gap-3 rounded-xl border border-gray-100 px-3.5 py-3 dark:border-white/10">
                <StepIcon state={step.state} />
                <div className="min-w-0">
                  <p className={cn("text-sm font-bold", step.state === "idle" ? "text-gray-400" : "text-gray-900 dark:text-white")}>{step.label}</p>
                  {step.at && <p className="truncate text-[11px] text-gray-500">{when(step.at)}</p>}
                </div>
              </li>
            ))}
          </ol>

          {!done && (
            <p className="mt-5 flex items-center gap-2 text-xs font-semibold text-gray-500">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-orange opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-orange" />
              </span>
              Live · updates automatically
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {view.status === "completed" && view.walletEntryId && (
              <Link href={`/wallet/${view.walletEntryId}`} className="inline-flex h-10 items-center rounded-xl bg-gray-900 px-4 text-sm font-bold text-white hover:bg-gray-800">
                View wallet entry
              </Link>
            )}
            <Link href="/account?tab=wallet" className="inline-flex h-10 items-center rounded-xl border border-gray-200 px-4 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/5">
              {view.status === "completed" ? "Back to wallet" : "Try another top-up"}
            </Link>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#15161b]">
        <dl className="divide-y divide-gray-100 dark:divide-white/5">
          <Row label="Payment method">{view.paymentMethod ?? "—"}</Row>
          <Row label="Transaction ID">
            {view.transactionId ? (
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-xs sm:text-sm">{view.transactionId}</span>
                <CopyButton value={view.transactionId} label="transaction ID" />
              </span>
            ) : (
              <span className="text-gray-400">Waiting for gateway</span>
            )}
          </Row>
          <Row label="Started">{when(initial.createdAt)}</Row>
          <Row label="Confirmed">{when(view.completedAt)}</Row>
        </dl>
      </section>
    </div>
  );
}

function StepIcon({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
    );
  }
  if (state === "active") {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-100 text-accent-orange dark:bg-accent-orange/15">
        <Loader2 className="h-4 w-4 animate-spin" />
      </span>
    );
  }
  if (state === "failed") {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
        <XCircle className="h-4 w-4" />
      </span>
    );
  }
  return <span className="h-7 w-7 shrink-0 rounded-full border-2 border-dashed border-gray-300 dark:border-white/15" />;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold text-gray-900 dark:text-white">{children}</dd>
    </div>
  );
}
