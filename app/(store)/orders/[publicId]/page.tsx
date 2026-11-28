import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { OrderDetails } from "@/components/store/order-details";
import { getSession } from "@/lib/auth";
import { getCustomerOrderView } from "@/lib/services/orders";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order details",
  robots: { index: false },
};

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ invoice_id?: string; cancelled?: string }>;
}) {
  const [{ publicId }, query, { user }, settings] = await Promise.all([
    params,
    searchParams,
    getSession(),
    getSettings(),
  ]);

  if (!user) redirect(`/login?next=/orders/${publicId}`);

  const order = await getCustomerOrderView(publicId, user.id);
  if (!order) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:py-10">
      <OrderDetails
        initial={order}
        invoiceId={query.invoice_id}
        cancelled={query.cancelled === "1"}
        supportUrl={settings.supportUrl}
        pollingSeconds={settings.orderPollingSeconds}
      />
    </div>
  );
}
