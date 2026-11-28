import { redirect } from "next/navigation";

export default async function OrdersRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ tab: "orders" });
  for (const key of ["status", "q"] as const) {
    const value = params[key];
    if (typeof value === "string") query.set(key, value);
  }
  redirect(`/account?${query.toString()}`);
}
