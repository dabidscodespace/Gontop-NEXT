import Link from "next/link";
import { CheckCircle2, ChevronRight, Package, Search, Wallet } from "lucide-react";

import { StatusBadge } from "@/components/status-badge";
import { formatBDT, money } from "@/lib/money";
import type { getUserOrders } from "@/lib/services/orders";

type Order = Awaited<ReturnType<typeof getUserOrders>>[number];

const FILTERS = [
  { value: "all", label: "All", statuses: null },
  { value: "processing", label: "Processing", statuses: ["processing"] },
  { value: "on_hold", label: "On hold", statuses: ["on_hold"] },
  { value: "pending", label: "Pending", statuses: ["pending_payment"] },
  { value: "completed", label: "Completed", statuses: ["completed"] },
  { value: "failed", label: "Failed", statuses: ["failed"] },
  { value: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
  { value: "refunded", label: "Refunded", statuses: ["refunded"] },
] as const;

export function AccountOrders({
  orders,
  status,
  search,
}: {
  orders: Order[];
  status?: string;
  search: string;
}) {
  const filter = FILTERS.find((f) => f.value === status) ?? FILTERS[0];
  const matchesFilter = (statuses: readonly string[] | null, value: string) =>
    !statuses || statuses.includes(value);

  const filtered = orders.filter(
    (order) =>
      matchesFilter(filter.statuses, order.status) &&
      (!search || `${order.orderNumber}`.includes(search)),
  );

  const completed = orders.filter((order) => order.status === "completed");
  const processing = orders.filter((order) => order.status === "processing" || order.status === "on_hold");
  const totalSpent = completed.reduce((sum, order) => sum + money(order.total), 0);

  const filterHref = (value: string) => {
    const params = new URLSearchParams({ tab: "orders" });
    if (value !== "all") params.set("status", value);
    if (search) params.set("q", search);
    return `/account?${params.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total spent", value: formatBDT(totalSpent), icon: Wallet },
          { label: "Completed", value: String(completed.length), icon: CheckCircle2 },
          { label: "In progress", value: String(processing.length), icon: Package },
          { label: "All orders", value: String(orders.length), icon: Package },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-white/10"
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-wider text-gray-500">{stat.label}</p>
                <Icon className="h-4 w-4 text-accent-orange" />
              </div>
              <p className="mt-2 truncate text-lg font-extrabold text-gray-900 tabular-nums dark:text-white">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm md:p-6 dark:border-white/10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-gray-900">
            Order history <span className="font-medium text-gray-400">({orders.length})</span>
          </h2>
          <form action="/account" className="relative w-full sm:w-72">
            <input type="hidden" name="tab" value="orders" />
            {filter.value !== "all" && <input type="hidden" name="status" value={filter.value} />}
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              name="q"
              defaultValue={search}
              placeholder="Search order number"
              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-accent-orange focus:ring-4 focus:ring-accent-orange/15 dark:border-white/10 dark:bg-[#0f0f16] dark:text-white"
            />
          </form>
        </div>

        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => {
            const count = orders.filter((o) => matchesFilter(f.statuses, o.status)).length;
            const isActive = f.value === filter.value;
            return (
              <Link
                key={f.value}
                href={filterHref(f.value)}
                scroll={false}
                aria-current={isActive ? "page" : undefined}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-accent-orange text-white shadow-md shadow-orange-500/20"
                    : "border border-gray-200 text-gray-600 hover:border-accent-orange/50 dark:border-white/10 dark:text-gray-300"
                }`}
              >
                {f.label} <span className="opacity-70">{count}</span>
              </Link>
            );
          })}
        </div>

        {orders.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-gray-300 py-14 text-center dark:border-white/10">
            <Package className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 text-sm font-semibold text-gray-700 dark:text-gray-200">No orders yet</p>
            <p className="mt-1 text-xs text-gray-500">Your top-up orders will appear here.</p>
            <Link
              href="/"
              className="mt-5 inline-flex rounded-xl bg-accent-orange px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 hover:bg-orange-600"
            >
              Browse games
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500 dark:border-white/10">
            No orders match this filter.
          </p>
        ) : (
          <ul className="mt-5 space-y-2.5">
            {filtered.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.publicId}`}
                  className="group flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-3.5 transition hover:border-accent-orange/50 hover:shadow-md dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100 dark:bg-white/5">
                    {order.image ? (
                      <img src={order.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-5 w-5 text-gray-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Order #{order.orderNumber}</p>
                    <p className="truncate text-xs text-gray-500">
                      {order.productName ?? "Top-up"}
                      {order.itemCount > 1 ? ` × ${order.itemCount}` : ""}
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-400">
                      {new Date(order.createdAt).toLocaleDateString("en-GB", { dateStyle: "medium" })}
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="hidden w-24 text-right text-sm font-extrabold text-accent-orange tabular-nums md:block">
                    {formatBDT(order.total)}
                  </p>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-accent-orange" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
