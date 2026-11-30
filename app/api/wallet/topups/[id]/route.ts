import { NextResponse } from "next/server";

import { jsonError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/money";
import { getWalletTopup } from "@/lib/services/wallet";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const topup = await getWalletTopup(id, user.id);
    if (!topup) throw new AppError("Top-up not found.", 404);

    return NextResponse.json(
      {
        ok: true,
        status: topup.payment.status,
        invoiceId: topup.payment.invoiceId,
        transactionId: topup.payment.transactionId,
        paymentMethod: topup.payment.paymentMethod,
        credited: topup.credited,
        balance: topup.balance,
        walletEntryId: topup.walletEntryId,
        completedAt: topup.payment.completedAt,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
