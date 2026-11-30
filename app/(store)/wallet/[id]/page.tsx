import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { WalletTransactionDetails } from "@/components/store/wallet-transaction-details";
import { getSession } from "@/lib/auth";
import { getWalletTransactionDetail } from "@/lib/services/wallet";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wallet transaction",
  robots: { index: false },
};

export default async function WalletTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { user }] = await Promise.all([params, getSession()]);

  if (!user) redirect(`/login?next=/wallet/${id}`);

  const detail = await getWalletTransactionDetail(id, user.id);
  if (!detail) notFound();

  // Gateway deposits open their top-up page, which shows the payment and credit.
  if (detail.transaction.referenceType === "payment" && detail.payment && detail.transaction.referenceId) {
    redirect(`/wallet/topups/${detail.transaction.referenceId}`);
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:py-10">
      <WalletTransactionDetails detail={detail} />
    </div>
  );
}
