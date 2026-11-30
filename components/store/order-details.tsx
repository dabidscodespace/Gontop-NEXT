"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Headset,
  Loader2,
  MessageSquare,
  Package,
  PauseCircle,
  RefreshCw,
  RotateCcw,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CopyButton } from "@/components/store/copy-button";
import { OrderActions } from "@/components/store/order-actions";
import type { CustomerOrderView } from "@/lib/services/orders";
import { formatBDT, money } from "@/lib/money";
import { gatewayLabel, orderPaymentLabel } from "@/lib/payment-labels";
import {
  FULFILLMENT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/order-status";
import type { OrderStatus } from "@/db/schema";

const ACTIVE_STATUSES: OrderStatus[] = [
  "pending_payment",
  "processing",
  "on_hold",
];
const ACTIVE_INTERVAL_MIN_SECONDS = 3;
const IDLE_INTERVAL_SECONDS = 45;
// Statuses that still wait on the gateway. Re-verify while in these, bounded in time.
const AWAITING_GATEWAY: OrderStatus[] = ["pending_payment", "on_hold"];
const MAX_GATEWAY_CHECKS = 150;

type Tone = "emerald" | "blue" | "amber" | "sky" | "red" | "gray" | "violet";

const TONES: Record<
  Tone,
  { bar: string; iconBox: string; badge: string; node: string; line: string }
> = {
  emerald: {
    bar: "bg-emerald-500",
    iconBox:
      "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    badge:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    node: "bg-emerald-500 text-white",
    line: "bg-emerald-500",
  },
  blue: {
    bar: "bg-indigo-500",
    iconBox:
      "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
    badge:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
    node: "bg-indigo-500 text-white",
    line: "bg-indigo-500",
  },
  amber: {
    bar: "bg-amber-500",
    iconBox:
      "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    badge:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    node: "bg-amber-500 text-white",
    line: "bg-amber-500",
  },
  sky: {
    bar: "bg-sky-500",
    iconBox:
      "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    badge:
      "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    node: "bg-sky-500 text-white",
    line: "bg-sky-500",
  },
  red: {
    bar: "bg-red-500",
    iconBox:
      "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300",
    badge:
      "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
    node: "bg-red-500 text-white",
    line: "bg-red-500",
  },
  gray: {
    bar: "bg-gray-500",
    iconBox:
      "bg-gray-100 text-gray-600 dark:bg-gray-500/15 dark:text-gray-300",
    badge:
      "bg-gray-100 text-gray-700 dark:bg-gray-500/15 dark:text-gray-300",
    node: "bg-gray-500 text-white",
    line: "bg-gray-500",
  },
  violet: {
    bar: "bg-violet-500",
    iconBox:
      "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    badge:
      "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    node: "bg-violet-500 text-white",
    line: "bg-violet-500",
  },
};

type StatusCopy = {
  title: string;
  subtitle: string;
  tone: Tone;
  icon: LucideIcon;
};

/** On hold before the gateway confirmed the payment (no paidAt yet). */
function isVerifyingPayment(order: Pick<CustomerOrderView, "status" | "paidAt">) {
  return order.status === "on_hold" && order.paidAt === null;
}

function statusCopy(order: CustomerOrderView): StatusCopy {
  const paid = order.paidAt !== null;
  switch (order.status) {
    case "pending_payment":
      return {
        title: "Awaiting payment",
        subtitle: "Complete your payment to start processing this order.",
        tone: "amber",
        icon: Clock,
      };
    case "processing":
      return {
        title: "Processing your order",
        subtitle:
          order.fulfillmentOutcome === "manual_required"
            ? "Our team is completing this order by hand. It may take a little longer."
            : "Payment received. We're delivering your top-up now. This page updates automatically.",
        tone: "blue",
        icon: Loader2,
      };
    case "on_hold":
      return isVerifyingPayment(order)
        ? {
            title: "Verifying payment",
            subtitle:
              "We're confirming your payment with the gateway. This page updates automatically. No action is needed from you.",
            tone: "sky",
            icon: Clock,
          }
        : {
            title: "Order on hold",
            subtitle:
              "Your payment is confirmed. This order is paused for a moment. No action is needed from you.",
            tone: "sky",
            icon: PauseCircle,
          };
    case "completed":
      return {
        title: "Order completed",
        subtitle: "Thank you! Your order has been delivered.",
        tone: "emerald",
        icon: CheckCircle2,
      };
    case "failed":
      return {
        title: "Delivery failed",
        subtitle:
          "We couldn't complete this order. Contact support with your order number and we'll help.",
        tone: "red",
        icon: AlertTriangle,
      };
    case "cancelled":
      return {
        title: "Order cancelled",
        subtitle: paid
          ? "This order was cancelled. Any refund is listed below."
          : "This order was cancelled before payment. Nothing was charged.",
        tone: "gray",
        icon: XCircle,
      };
    case "refunded":
      return {
        title: "Order refunded",
        subtitle:
          "The payment for this order has been refunded. Details are below.",
        tone: "violet",
        icon: RotateCcw,
      };
  }
}

/** The method the customer paid with (e.g. bKash Personal); the gateway name until it is known. */
function Time({
  value,
  withDate = true,
}: {
  value: string | null;
  withDate?: boolean;
}) {
  if (!value) return null;
  // Rendered on both server and client; the timezone can differ, so skip hydration checks.
  return (
    <time dateTime={value} suppressHydrationWarning>
      {new Date(value).toLocaleString(
        "en-GB",
        withDate
          ? { dateStyle: "medium", timeStyle: "short", hour12: true }
          : { timeStyle: "short", hour12: true },
      )}
    </time>
  );
}

function StepNode({
  state,
  tone,
  label,
  at,
}: {
  state: "done" | "current" | "todo" | "failed";
  tone: Tone;
  label: string;
  at: string | null;
}) {
  const color =
    state === "todo"
      ? "bg-gray-200 text-gray-400 dark:bg-white/10 dark:text-gray-500"
      : TONES[tone].node;
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center text-center">
      <span
        className={`relative flex h-9 w-9 items-center justify-center rounded-full shadow-sm ${color}`}
      >
        {state === "current" && (
          <span
            className={`absolute inset-0 animate-ping rounded-full opacity-40 ${TONES[tone].bar}`}
          />
        )}
        {state === "failed" ? (
          <XCircle className="h-4.5 w-4.5" />
        ) : state === "done" ? (
          <Check className="h-4 w-4" strokeWidth={3} />
        ) : state === "current" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-current" />
        )}
      </span>
      <p
        className={`mt-2 text-xs font-bold sm:text-sm ${state === "todo" ? "text-gray-400 dark:text-gray-500" : "text-gray-900 dark:text-gray-100"}`}
      >
        {label}
      </p>
      <p className="mt-0.5 min-h-[1rem] text-[10px] text-gray-500 sm:text-[11px]">
        <Time value={at} withDate={false} />
      </p>
    </div>
  );
}

function Stepper({ order, tone }: { order: CustomerOrderView; tone: Tone }) {
  const processingEntry = order.history.find(
    (entry) => entry.toStatus === "processing",
  );
  const paid = order.paidAt !== null;
  const verifying = isVerifyingPayment(order);
  const active = ACTIVE_STATUSES.includes(order.status);

  // Number of the four normal steps reached: placed, paid, processing, completed.
  const reached = (() => {
    switch (order.status) {
      case "pending_payment":
        return 0;
      case "processing":
        return 2;
      case "on_hold":
        return paid ? 2 : 1;
      case "completed":
        return 4;
      case "failed":
        return paid ? 3 : 0;
      case "cancelled":
        return paid ? 1 : 0;
      case "refunded":
        return paid ? 3 : 0;
    }
  })();

  const terminal = ["failed", "cancelled", "refunded"].includes(order.status);
  const steps = [
    { label: "Order placed", at: order.createdAt },
    {
      label: verifying ? "Verifying payment" : "Payment received",
      at: order.paidAt,
    },
    { label: "Processing", at: processingEntry?.createdAt ?? null },
    { label: "Completed", at: order.completedAt },
  ];

  return (
    <ol className="mt-6 flex items-start px-1">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const lineColored = index < reached;

        if (terminal && isLast) {
          return (
            <li key="terminal" className="flex min-w-0 flex-1 items-start">
              <StepNode
                state="failed"
                tone={tone}
                label={ORDER_STATUS_LABELS[order.status]}
                at={order.updatedAt}
              />
            </li>
          );
        }

        const state =
          index < reached
            ? "done"
            : index === reached && active
              ? "current"
              : "todo";
        return (
          <li key={step.label} className="flex min-w-0 flex-1 items-start">
            <StepNode
              state={state}
              tone={tone}
              label={step.label}
              at={step.at}
            />
            {!isLast && (
              <span
                aria-hidden
                className={`mt-4 h-0.5 min-w-4 flex-1 rounded-full ${lineColored ? TONES[tone].line : "bg-gray-200 dark:bg-white/10"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-gray-900">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const REFUND_STATUS: Record<string, { label: string; className: string }> = {
  pending: {
    label: "Processing",
    className:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  completed: {
    label: "Refunded",
    className:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  failed: {
    label: "Failed",
    className: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  },
};

export function OrderDetails({
  initial,
  invoiceId,
  cancelled,
  supportUrl,
  pollingSeconds,
}: {
  initial: CustomerOrderView;
  invoiceId?: string;
  cancelled?: boolean;
  supportUrl: string;
  pollingSeconds: number;
}) {
  const router = useRouter();
  const [order, setOrder] = useState(initial);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");
  const checkingRef = useRef(false);

  const isActive = ACTIVE_STATUSES.includes(order.status);
  const copy = statusCopy(order);
  const StatusIcon = copy.icon;
  const tone = TONES[copy.tone];

  const sync = useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/${order.publicId}/detail`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      if (data.ok) {
        setOrder(data.order as CustomerOrderView);
        setLastSynced(new Date());
      }
    } catch {
      // transient network error; the next tick retries
    }
  }, [order.publicId]);

  const checkPayment = useCallback(
    async (viaInvoice?: string) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      setChecking(true);
      setMessage("");
      try {
        const response = viaInvoice
          ? await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ invoice_id: viaInvoice }),
            })
          : await fetch(`/api/orders/${order.publicId}/verify`, {
              method: "POST",
            });
        const data = await response.json();
        if (!response.ok || !data.ok)
          throw new Error(data.error || "Could not verify the payment yet.");

        // PENDING shows nothing: the page keeps checking and updates on its own.
        if (data.status === "FAILED")
          setMessage(
            data.message || "The payment was not completed. You can try again.",
          );
        else if (data.status === "COMPLETED")
          setMessage("Payment confirmed. Your order is being processed.");
        else if (data.status !== "PENDING" && data.message)
          setMessage(data.message);

        await sync();
        router.refresh();
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not check the payment.",
        );
      } finally {
        checkingRef.current = false;
        setChecking(false);
      }
    },
    [order.publicId, router, sync],
  );

  // Verify once when returning from the payment gateway.
  useEffect(() => {
    if (!invoiceId) return;
    const timer = window.setTimeout(() => void checkPayment(invoiceId), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The gateway may confirm a few seconds after the customer returns, so keep
  // re-verifying (polling only re-reads the database and never asks the gateway).
  const awaitingGateway = Boolean(invoiceId) && AWAITING_GATEWAY.includes(order.status);
  useEffect(() => {
    if (!invoiceId || !awaitingGateway) return;
    let checks = 0;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      if (checks++ >= MAX_GATEWAY_CHECKS) {
        window.clearInterval(interval);
        return;
      }
      void checkPayment(invoiceId);
    }, Math.max(ACTIVE_INTERVAL_MIN_SECONDS, pollingSeconds) * 1000);
    return () => window.clearInterval(interval);
  }, [invoiceId, awaitingGateway, pollingSeconds, checkPayment]);

  // Live updates: faster while the order is moving, slower once it has settled.
  // Pauses while the tab is hidden and refreshes immediately when it becomes visible.
  useEffect(() => {
    const intervalSeconds = isActive
      ? Math.max(ACTIVE_INTERVAL_MIN_SECONDS, pollingSeconds)
      : IDLE_INTERVAL_SECONDS;
    const tick = () => {
      if (!document.hidden) void sync();
    };
    const interval = window.setInterval(tick, intervalSeconds * 1000);
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isActive, pollingSeconds, sync]);

  const paidAmount = money(order.walletAmount) + money(order.gatewayAmount);
  const hasRefunds =
    order.refunds.length > 0 ||
    order.status === "refunded" ||
    order.paymentStatus === "partially_refunded";

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className={`h-1 w-full ${tone.bar}`} />
        <div className="p-5 md:p-6">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone.iconBox}`}
            >
              <StatusIcon
                className={`h-6 w-6 ${order.status === "processing" ? "animate-spin" : ""}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-extrabold text-gray-900 md:text-2xl">
                {copy.title}
              </h1>
              <p className="mt-1 text-sm text-gray-600">{copy.subtitle}</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${tone.badge}`}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </div>

          <Stepper order={order} tone={copy.tone} />

          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-gray-100 pt-5 md:grid-cols-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                Order
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-gray-900">
                #{order.orderNumber}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                Date
              </p>
              <p className="mt-1 text-sm font-semibold text-gray-900">
                <Time value={order.createdAt} />
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                Total
              </p>
              <p className="mt-1 text-sm font-bold text-accent-orange">
                {formatBDT(order.total)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                Payment
              </p>
              <p className="mt-1 text-sm font-semibold text-gray-900">
                {orderPaymentLabel(order)}
              </p>
              <p className="text-[11px] text-gray-500">
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {isActive ? (
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              {isActive ? "Live updates" : "Checking for updates"}
            </span>
            <span suppressHydrationWarning>
              {lastSynced
                ? `Updated ${lastSynced.toLocaleTimeString("en-GB", { timeStyle: "short", hour12: true })}`
                : `Last change ${new Date(order.updatedAt).toLocaleTimeString("en-GB", { timeStyle: "short", hour12: true })}`}
            </span>
          </div>
        </div>
      </section>

      {cancelled && order.status === "pending_payment" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Payment was not completed. You can retry below, or cancel the order to
          release any G Coin used.
        </div>
      )}

      {order.status === "pending_payment" && (
        <Section
          title="Complete your payment"
          right={
            <button
              type="button"
              onClick={() => void checkPayment()}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-accent-orange hover:text-accent-orange disabled:opacity-60"
            >
              {checking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Check payment
            </button>
          }
        >
          <p className="text-sm text-gray-600">
            {order.gatewayStatus === "initiated"
              ? "A payment was started. After paying, press Check payment to confirm."
              : "Pay to start processing your order, or cancel it if you no longer need it."}
          </p>
          {message && <p className="mt-2 text-xs text-gray-600">{message}</p>}
          <div className="mt-4">
            <OrderActions
              publicId={order.publicId}
              canRetryPayment={money(order.gatewayAmount) > 0}
            />
          </div>
        </Section>
      )}

      {message && order.status !== "pending_payment" && (
        <p className="px-1 text-xs text-gray-600">{message}</p>
      )}

      <Section
        title="Items"
        right={
          <span className="text-sm text-gray-500">
            {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
          </span>
        }
      >
        <div className="space-y-3">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-5 w-5 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-gray-500">
                    {item.productName}
                  </p>
                  <p className="truncate text-sm font-bold text-gray-900">
                    {item.variationName}
                  </p>
                  <span className="mt-1 inline-flex rounded-md bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-300">
                    {item.quantity} × {formatBDT(item.unitPrice)}
                  </span>
                </div>
                <p className="shrink-0 text-sm font-bold text-accent-orange">
                  {formatBDT(item.lineTotal)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {Object.keys(order.playerFields).length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Top-up details
            </p>
            <dl className="grid gap-2 sm:grid-cols-2">
              {Object.entries(order.playerFields).map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                      {label}
                    </dt>
                    <dd className="mt-0.5 truncate font-mono text-sm font-bold text-gray-900">
                      {value}
                    </dd>
                  </div>
                  <CopyButton value={value} label={label} />
                </div>
              ))}
            </dl>
          </div>
        )}
      </Section>

      {(order.deliveryMessage || order.notes.length > 0) && (
        <Section title="Delivery details">
          {order.deliveryMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10">
              <p className="whitespace-pre-wrap text-sm text-gray-800 dark:text-gray-100">
                {order.deliveryMessage}
              </p>
            </div>
          )}
          {order.notes.map((note) => (
            <div
              key={note.id}
              className="mt-3 flex gap-3 rounded-xl bg-gray-50 p-3 dark:bg-white/[0.03]"
            >
              <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-accent-orange" />
              <div className="min-w-0">
                <p className="whitespace-pre-wrap text-sm text-gray-800 dark:text-gray-100">
                  {note.content}
                </p>
                <p className="mt-1 text-[11px] text-gray-500">
                  <Time value={note.createdAt} />
                </p>
              </div>
            </div>
          ))}
        </Section>
      )}

      {hasRefunds && (
        <Section title="Refund">
          {order.refunds.length === 0 ? (
            <p className="text-sm text-gray-600">
              This order was refunded. Refund details will appear here once
              processed.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {order.refunds.map((refund) => (
                <li
                  key={refund.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900">
                      {formatBDT(refund.amount)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {refund.method === "wallet"
                        ? "Returned to G Coin wallet"
                        : "Returned to original payment"}{" "}
                      · <Time value={refund.createdAt} />
                    </p>
                    {refund.reason && (
                      <p className="mt-1 text-xs text-gray-600">
                        {refund.reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${REFUND_STATUS[refund.status]?.className ?? ""}`}
                  >
                    {REFUND_STATUS[refund.status]?.label ?? refund.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section title="Payment summary">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between text-gray-600">
            <dt>Subtotal</dt>
            <dd>{formatBDT(order.subtotal)}</dd>
          </div>
          {money(order.discount) > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <dt>Discount</dt>
              <dd>−{formatBDT(order.discount)}</dd>
            </div>
          )}
          {money(order.walletAmount) > 0 && (
            <div className="flex justify-between text-gray-600">
              <dt className="flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5" /> Paid with G Coin
              </dt>
              <dd>{formatBDT(order.walletAmount)}</dd>
            </div>
          )}
          {money(order.gatewayAmount) > 0 && (
            <div className="flex justify-between text-gray-600">
              <dt className="flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5" /> {gatewayLabel(order)}
              </dt>
              <dd>{formatBDT(order.gatewayAmount)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-gray-100 pt-2 font-bold text-gray-900">
            <dt>Total</dt>
            <dd>{formatBDT(order.total)}</dd>
          </div>
          {paidAmount > 0 && order.paidAt && (
            <p className="pt-1 text-xs text-gray-500">
              Paid on <Time value={order.paidAt} />
            </p>
          )}
          {order.gatewayTransactionId && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <p className="min-w-0 truncate text-xs text-gray-500">
                Transaction:{" "}
                <span className="font-mono">{order.gatewayTransactionId}</span>
              </p>
              <CopyButton
                value={order.gatewayTransactionId}
                label="transaction ID"
              />
            </div>
          )}
        </dl>
      </Section>

      <Section title="Timeline">
        <ol className="relative space-y-4 border-l border-gray-200 pl-5">
          {order.history.map((entry, index) => (
            <li key={entry.id} className="relative">
              <span
                className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-[#16161d] ${
                  index === order.history.length - 1
                    ? TONES[copy.tone].bar
                    : "bg-gray-300 dark:bg-white/20"
                }`}
              />
              <p className="text-sm font-semibold text-gray-900">
                {entry.toStatus === "on_hold" && !order.paidAt
                  ? "Verifying payment"
                  : ORDER_STATUS_LABELS[entry.toStatus]}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-500">
                <Clock className="h-3 w-3" />
                <Time value={entry.createdAt} />
              </p>
              {entry.note && (
                <p className="mt-1 text-xs text-gray-600">{entry.note}</p>
              )}
            </li>
          ))}
        </ol>
        {order.fulfillmentStatus !== "pending" && (
          <p className="mt-4 text-xs text-gray-500">
            Delivery: {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus]}
          </p>
        )}
      </Section>

      <Section title="Need help?">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-600">
            Have a question about order{" "}
            <span className="font-mono font-semibold">
              #{order.orderNumber}
            </span>
            ? Send us the number and we&apos;ll look into it.
          </p>
          <div className="flex shrink-0 gap-2">
            <CopyButton
              value={String(order.orderNumber)}
              label="order number"
            />
            <a
              href={supportUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-accent-orange dark:bg-white dark:text-gray-900 dark:hover:bg-accent-orange dark:hover:text-white"
            >
              <Headset className="h-4 w-4" /> Contact support
            </a>
          </div>
        </div>
      </Section>

      <div className="pt-2 text-center">
        <Link
          href="/account?tab=orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-orange hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> All orders
        </Link>
      </div>
    </div>
  );
}
