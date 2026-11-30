import { money } from "@/lib/money";

/** Human label for the gateway that took the card/mobile payment. */
export function gatewayLabel(order: { gatewayMethod: string | null }) {
  return order.gatewayMethod || "UddoktaPay";
}

/** Customer-facing payment method: G Coin, gateway method, or both. */
export function orderPaymentLabel(order: {
  walletAmount: string | number;
  gatewayAmount: string | number;
  gatewayMethod: string | null;
}) {
  const wallet = money(order.walletAmount) > 0;
  const gateway = money(order.gatewayAmount) > 0;
  if (wallet && gateway) return `G Coin + ${gatewayLabel(order)}`;
  if (wallet) return "G Coin wallet";
  return gatewayLabel(order);
}
