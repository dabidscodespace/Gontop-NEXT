export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Expires unpaid orders and re-verifies on-hold gateway payments in the background.
  const { startOrderPaymentSweeper } = await import("@/lib/services/payments");
  startOrderPaymentSweeper();
}
