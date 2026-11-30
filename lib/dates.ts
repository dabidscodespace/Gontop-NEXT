const BUSINESS_TZ = "Asia/Dhaka";

/** Admin timestamps: Dhaka time, 12-hour clock, e.g. "29 Nov 2026, 10:48 PM". */
export function formatAdminDateTime(value: Date | string) {
  const date = new Date(value);
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: BUSINESS_TZ });
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: BUSINESS_TZ });
  return `${day}, ${time}`;
}
