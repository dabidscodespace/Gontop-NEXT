import { redirect } from "next/navigation";

export default function LicensesRedirect() {
  redirect("/account?tab=licenses");
}
