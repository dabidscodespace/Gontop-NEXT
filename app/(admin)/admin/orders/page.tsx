import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ShoppingBag } from "lucide-react";

import { NoAccess } from "@/components/admin/no-access";
import { OrderQuickView } from "@/components/admin/order-quick-view";
import { OrdersTable, type OrderRow } from "@/components/admin/orders-table";
import { WalletDepositsTable } from "@/components/admin/wallet-deposits-table";
import { Card, PageIdentity, Pagination, SearchBar } from "@/components/admin/ui";
import type { OrderStatus } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatBDT } from "@/lib/money";
import { orderPaymentLabel } from "@/lib/payment-labels";
import { hasPermission } from "@/lib/permissions";
import { listWalletTransactionsAdmin } from "@/lib/services/admin-catalog";
import {
  countCustomerOtherOrders,
  getAdminOrder,
  getAdminOrders,
  getCustomerPaidSummary,
  getOrderStatusCounts,
  listOrderRefunds,
  ORDER_STATUS_LABELS,
  ORDER_TRANSITIONS,
} from "@/lib/services/orders";
import { countPendingGatewayRefunds } from "@/lib/services/refunds";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const FILTERS: Array<OrderStatus | "all"> = [
  "all",
  "pending_payment",
  "processing",
  "completed",
  "failed",
  "on_hold",
  "cancelled",
  "refunded",
];

type Flow = "orders" | "wallet_orders" | "wallet_deposits";

const WALLET_FLOWS: Array<{ value: Exclude<Flow, "orders">; label: string }> = [
  { value: "wallet_orders", label: "Wallet orders" },
  { value: "wallet_deposits", label: "Wallet deposits" },
];

function timeAgo(value: Date | string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; flow?: string; q?: string; page?: string; view?: string }>;
}) {
  const { admin } = await getSession();
  if (!admin) redirect("/admin/login");
  if (!hasPermission(admin, "orders.view")) return <NoAccess />;

  const params = await searchParams;
  const requestedStatus = params.status || "all";
  const status = FILTERS.includes(requestedStatus as OrderStatus | "all") ? requestedStatus : "all";
  const flow: Flow = params.flow === "wallet_orders" || params.flow === "wallet_deposits" ? params.flow : "orders";
  const isDeposits = flow === "wallet_deposits";
  const requestedPage = params.page ? Number(params.page) : 1;
  const viewId = params.view ? Number(params.view) : NaN;
  const [result, statusCounts, walletOrderCounts, deposits, detail, pendingRefunds] = await Promise.all([
    getAdminOrders({
      status: status as OrderStatus | "all",
      flow: flow === "wallet_orders" ? "wallet_orders" : "orders",
      search: params.q,
      page: requestedPage,
    }),
    getOrderStatusCounts(params.q, "orders"),
    getOrderStatusCounts(params.q, "wallet_orders"),
    listWalletTransactionsAdmin({ page: requestedPage, search: params.q, type: "deposit" }),
    Number.isInteger(viewId) && viewId > 0 ? getAdminOrder(viewId) : Promise.resolve(null),
    countPendingGatewayRefunds(),
  ]);
  // Deposits have their own list; the order table is only rendered for order flows.
  const list = isDeposits ? deposits : result;
  const walletCounts: Record<Exclude<Flow, "orders">, number> = {
    wallet_orders: walletOrderCounts.all,
    wallet_deposits: deposits.total,
  };

  const hrefFor = (overrides: { status?: string; flow?: Flow; page?: number; view?: number | null } = {}) => {
    const nextFlow = overrides.flow ?? flow;
    const nextStatus = overrides.status ?? status;
    const page = overrides.page ?? 1;
    const view = overrides.view === undefined ? (detail ? detail.order.id : null) : overrides.view;
    const query = new URLSearchParams();
    if (nextFlow !== "orders") query.set("flow", nextFlow);
    if (nextFlow !== "wallet_deposits" && nextStatus !== "all") query.set("status", nextStatus);
    if (params.q) query.set("q", params.q);
    if (page > 1) query.set("page", String(page));
    if (view) query.set("view", String(view));
    const qs = query.toString();
    return `/admin/orders${qs ? `?${qs}` : ""}`;
  };

  const countFor = (item: OrderStatus | "all") =>
    item === "all" ? statusCounts.all : (statusCounts.counts[item] ?? 0);

  const canUpdate = hasPermission(admin, "orders.update_status");
  const canRefund = hasPermission(admin, "refunds.process");
  const baseQuery = hrefFor({ view: null }).split("?")[1] ?? "";
  const tableRows: OrderRow[] = result.rows.map((order) => ({
    id: order.id,
    publicId: order.publicId,
    orderNumber: order.orderNumber,
    status: order.status as OrderStatus,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    total: formatBDT(order.total),
    ago: timeAgo(order.createdAt),
    itemCount: order.itemCount,
    productName: order.productName ?? null,
    productImage: order.productImage ?? null,
    customerName: order.customerName ?? null,
    customerEmail: order.customerEmail,
    transactionId: order.transactionId ?? null,
    senderNumber: order.senderNumber ?? null,
    paymentMethod: orderPaymentLabel(order),
  }));
  const transitions = detail ? ORDER_TRANSITIONS[detail.order.status as OrderStatus] : [];
  const [customerSummary, previousOrderCount, detailRefunds] = detail
    ? await Promise.all([
        getCustomerPaidSummary(detail.customerId),
        countCustomerOtherOrders(detail.customerId, detail.order.id),
        canRefund ? listOrderRefunds(detail.order.id) : Promise.resolve([]),
      ])
    : [null, 0, []];
  const refundedOrReserved = detailRefunds
    .filter((refund) => refund.status !== "failed")
    .reduce((sum, refund) => sum + Number(refund.amount), 0);
  const refundableAmount = detail ? Math.max(0, Number(detail.order.total) - refundedOrReserved) : 0;
  const canRefundDetail = Boolean(
    detail && canRefund && detail.order.paidAt && refundableAmount > 0 && detail.order.status !== "refunded",
  );

  // Reset keeps the active flow and status, and only drops the search term.
  const scopeQuery = new URLSearchParams();
  if (flow !== "orders") scopeQuery.set("flow", flow);
  if (!isDeposits && status !== "all") scopeQuery.set("status", status);
  const resetHref = `/admin/orders${scopeQuery.toString() ? `?${scopeQuery}` : ""}`;
  const rangeStart = list.total === 0 ? 0 : (list.page - 1) * list.pageSize + 1;
  const rangeEnd = Math.min(list.total, list.page * list.pageSize);
  const noun = isDeposits ? "deposit" : "order";

  return (
    <div className="space-y-5">
      <PageIdentity
        eyebrow="Order operations"
        title="Orders"
        description={
          isDeposits
            ? `${list.total.toLocaleString()} ${params.q ? "matching" : "total"} wallet deposit${list.total === 1 ? "" : "s"}. Every balance top-up completed by customers, with the balance it left behind.`
            : `${statusCounts.all.toLocaleString()} ${params.q ? "matching" : "total"} order${statusCounts.all === 1 ? "" : "s"}. Review, fulfil, message and refund without losing your place in the queue.`
        }
        icon={ShoppingBag}
        tone="orange"
        signal={pendingRefunds > 0 ? `${pendingRefunds} refund${pendingRefunds === 1 ? "" : "s"} need review` : "Queue live"}
      />

      {pendingRefunds > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold">Gateway refund settlement needed</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-700">
              {pendingRefunds} gateway refund{pendingRefunds === 1 ? " is" : "s are"} pending. Open the related order to mark the result completed or failed.
            </p>
          </div>
        </div>
      )}

      <SearchBar
        defaultValue={params.q ?? ""}
        placeholder={
          isDeposits
            ? "Customer, email, phone or invoice"
            : "Order #, email, phone, player ID, transaction or product"
        }
        resetHref={params.q ? resetHref : undefined}
      >
        {flow !== "orders" && <input type="hidden" name="flow" value={flow} />}
        {!isDeposits && status !== "all" && <input type="hidden" name="status" value={status} />}
      </SearchBar>

      <Card padded={false} className="overflow-hidden">
        <nav aria-label="Filter orders by status" className="admin-scrollbar flex items-center gap-2 overflow-x-auto border-b border-gray-100 bg-gray-50/50 px-3 py-3 sm:flex-wrap sm:px-4">
          {FILTERS.map((item) => {
            const active = flow === "orders" && status === item;
            return (
              <Link
                key={item}
                href={hrefFor({ status: item, view: null, flow: "orders" })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-orange/30",
                  active
                    ? "bg-gray-950 text-white shadow-sm"
                    : "text-gray-500 hover:bg-white hover:text-gray-900 hover:shadow-sm",
                )}
              >
                {item === "all" ? "All orders" : ORDER_STATUS_LABELS[item]}
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[11px] tabular-nums",
                    active ? "bg-white/15 text-white/80" : "bg-gray-200/70 text-gray-500",
                  )}
                >
                  {countFor(item).toLocaleString()}
                </span>
              </Link>
            );
          })}
          <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-gray-200" />
          {WALLET_FLOWS.map(({ value, label }) => {
            const active = flow === value;
            return (
              <Link
                key={value}
                href={hrefFor({ flow: active ? "orders" : value, status: "all", view: null, page: 1 })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-orange/30",
                  active
                    ? "bg-gray-950 text-white shadow-sm"
                    : "text-gray-500 hover:bg-white hover:text-gray-900 hover:shadow-sm",
                )}
              >
                {label}
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[11px] tabular-nums",
                    active ? "bg-white/15 text-white/80" : "bg-gray-200/70 text-gray-500",
                  )}
                >
                  {walletCounts[value].toLocaleString()}
                </span>
              </Link>
            );
          })}
        </nav>

        {isDeposits ? (
          <WalletDepositsTable rows={deposits!.rows} canViewCustomers={hasPermission(admin, "customers.view")} />
        ) : (
          <OrdersTable
            rows={tableRows}
            canUpdate={canUpdate}
            baseQuery={baseQuery}
            activeId={detail?.order.id ?? null}
          />
        )}

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/50 px-4 py-3 sm:flex-row">
          <p className="text-xs font-semibold text-gray-500">
            {list.total === 0 ? `No matching ${noun}s` : `Showing ${rangeStart}–${rangeEnd} of ${list.total.toLocaleString()}`}
          </p>
          <Pagination page={list.page} pageCount={list.pageCount} buildHref={(page) => hrefFor({ page })} />
        </footer>
      </Card>

      {!isDeposits && result.rows.length === 0 && statusCounts.all > 0 && (
        <Link href="/admin/orders" className="mx-auto flex w-fit items-center gap-2 text-xs font-bold text-accent-orange">
          <ShoppingBag className="h-3.5 w-3.5" /> Clear filters and view all orders
        </Link>
      )}

      {detail && (
        <OrderQuickView
          detail={detail}
          totalSpent={customerSummary?.total ?? "0"}
          paidOrderCount={customerSummary?.count ?? 0}
          previousOrderCount={previousOrderCount}
          canUpdate={canUpdate}
          canRefund={canRefundDetail}
          refundableAmount={refundableAmount}
          transitions={transitions}
          closeHref={hrefFor({ view: null })}
        />
      )}
    </div>
  );
}
