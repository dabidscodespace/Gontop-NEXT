import { redirect } from "next/navigation";

export default async function WalletRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ tab: "wallet" });
  for (const key of ["invoice_id", "deposit"] as const) {
    const value = params[key];
    if (typeof value === "string") query.set(key, value);
  }
  redirect(`/account?${query.toString()}`);
}
