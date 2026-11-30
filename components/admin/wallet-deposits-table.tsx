import Link from "next/link";
import { Wallet } from "lucide-react";

import { EmptyState, tdCls, thCls } from "@/components/admin/ui";
import { StatusBadge } from "@/components/status-badge";
import { formatAdminDateTime } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import type { listWalletTransactionsAdmin } from "@/lib/services/admin-catalog";
import { cn } from "@/lib/utils";

export type WalletDepositRow = Awaited<ReturnType<typeof listWalletTransactionsAdmin>>["rows"][number];

export function WalletDepositsTable({
  rows,
  canViewCustomers,
}: {
  rows: WalletDepositRow[];
  canViewCustomers: boolean;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="No wallet deposits"
        description="Completed balance top-ups by customers will appear here."
      />
    );
  }

  return (
    <div>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[900px]">
          <thead className="border-b border-gray-100 bg-gray-50/70">
            <tr>
              <th className={thCls}>Deposit</th>
              <th className={thCls}>Customer</th>
              <th className={thCls}>Amount</th>
              <th className={thCls}>Method & transaction ID</th>
              <th className={thCls}>Balance after</th>
              <th className={thCls}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row) => (
              <tr key={row.id} className="transition hover:bg-orange-50/30">
                <td className={tdCls}>
                  <p className="text-xs font-bold text-gray-700">Wallet deposit</p>
                  <p className="mt-1 whitespace-nowrap text-[10px] font-semibold text-gray-400">{formatAdminDateTime(row.createdAt)}</p>
                </td>
                <td className={tdCls}>
                  {canViewCustomers ? (
                    <Link href={`/admin/customers/${row.userId}`} className="block max-w-[190px] truncate text-sm font-extrabold text-gray-800 hover:text-accent-orange">
                      {row.customerName || "Unnamed customer"}
                    </Link>
                  ) : (
                    <p className="max-w-[190px] truncate text-sm font-extrabold text-gray-800">{row.customerName || "Unnamed customer"}</p>
                  )}
                  <p className="max-w-[200px] truncate text-[11px] text-gray-400">{row.customerEmail}</p>
                </td>
                <td className={cn(tdCls, "whitespace-nowrap font-black text-emerald-700")}>+{formatBDT(row.amount)}</td>
                <td className={tdCls}>
                  <p className="text-xs font-bold text-gray-700">{row.paymentMethod || "Gateway"}</p>
                  <p className="mt-1 max-w-[180px] truncate font-mono text-[10px] text-gray-400" title={row.transactionId ?? undefined}>
                    {row.transactionId || "No transaction ID"}
                  </p>
                </td>
                <td className={cn(tdCls, "whitespace-nowrap font-bold text-gray-900")}>{formatBDT(row.balanceAfter)}</td>
                <td className={tdCls}>
                  <StatusBadge status={row.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-gray-100 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-gray-800">{row.customerName || "Unnamed customer"}</p>
                <p className="truncate text-[11px] text-gray-400">{row.customerEmail}</p>
              </div>
              <StatusBadge status={row.status} className="px-2 py-0.5 text-[10px]" />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-gray-50 p-3">
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-wide text-gray-400">Amount</p>
                <p className="mt-1 truncate text-xs font-black text-emerald-700">+{formatBDT(row.amount)}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-wide text-gray-400">Balance</p>
                <p className="mt-1 truncate text-xs font-black text-gray-800">{formatBDT(row.balanceAfter)}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-wide text-gray-400">Method</p>
                <p className="mt-1 truncate text-xs font-black text-gray-800">{row.paymentMethod || "Gateway"}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-[10px] font-semibold text-gray-400">
              <p className="min-w-0 truncate font-mono">{row.transactionId || "No transaction ID"}</p>
              <p className="shrink-0 whitespace-nowrap">{formatAdminDateTime(row.createdAt)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
