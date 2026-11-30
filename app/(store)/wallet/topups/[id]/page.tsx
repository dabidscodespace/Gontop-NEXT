import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { WalletTopupStatus, type WalletTopupView } from "@/components/store/wallet-topup-status";
import { getSession } from "@/lib/auth";
import { money } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { getWalletTopup } from "@/lib/services/wallet";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wallet top-up",
  robots: { index: false },
};

export default async function WalletTopupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invoice_id?: string; cancelled?: string }>;
}) {
  const [{ id }, query, { user }, settings] = await Promise.all([
    params,
    searchParams,
    getSession(),
    getSettings(),
  ]);

  if (!user) redirect(`/login?next=/wallet/topups/${id}`);

  const topup = await getWalletTopup(id, user.id);
  if (!topup) notFound();

  const initial: WalletTopupView = {
    status: topup.payment.status,
    amount: money(topup.payment.amount),
    paymentMethod: topup.payment.paymentMethod,
    invoiceId: topup.payment.invoiceId,
    transactionId: topup.payment.transactionId,
    createdAt: topup.payment.createdAt.toISOString(),
    completedAt: topup.payment.completedAt?.toISOString() ?? null,
    credited: topup.credited,
    balance: topup.balance,
    walletEntryId: topup.walletEntryId,
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:py-10">
      <WalletTopupStatus
        topupId={id}
        initial={initial}
        invoiceId={query.invoice_id}
        cancelled={query.cancelled === "1"}
        pollingSeconds={settings.orderPollingSeconds}
      />
    </div>
  );
}
