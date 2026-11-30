import { Check, KeyRound, ShoppingBag, UserRound, Wallet } from "lucide-react";

import { WorkspaceNav } from "@/components/admin/workspace-nav";
import { AvatarUploader } from "@/components/store/avatar-uploader";
import { ShareProfileButton, type ShareProfileData } from "@/components/store/share-profile-card";
import { formatBDT } from "@/lib/money";
import { getSpendLevel } from "@/lib/levels";
import { cn } from "@/lib/utils";

export const ACCOUNT_TABS = [
  { key: "profile", label: "My account", icon: UserRound },
  { key: "orders", label: "Orders", icon: ShoppingBag },
  { key: "wallet", label: "Wallet", icon: Wallet },
  { key: "licenses", label: "License keys", icon: KeyRound },
] as const;

export type AccountTab = (typeof ACCOUNT_TABS)[number]["key"];

export function parseAccountTab(value: string | undefined): AccountTab {
  return ACCOUNT_TABS.find((tab) => tab.key === value)?.key ?? "orders";
}

export function accountInitials(name: string | null, email: string) {
  const source = (name || email.split("@")[0]).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "G";
}

export function AccountAvatar({
  user,
  className,
}: {
  user: { name: string | null; email: string; picture: string | null };
  className?: string;
}) {
  if (user.picture) {
    return <img src={user.picture} alt="" className={cn("shrink-0 rounded-2xl object-cover ring-1 ring-white/20", className)} />;
  }
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl bg-white/15 font-black text-white ring-1 ring-inset ring-white/20",
        className,
      )}
    >
      {accountInitials(user.name, user.email)}
    </div>
  );
}

/** Same gradient identity shell used by admin page headers. */
export function AccountHero({
  user,
  balance,
  orderCount,
  spent,
  createdAt,
  share,
}: {
  user: { name: string | null; email: string; phone: string | null; picture: string | null };
  balance: number;
  orderCount: number;
  spent: number;
  createdAt: Date | string;
  share: ShareProfileData;
}) {
  const displayName = user.name || user.email.split("@")[0];
  const level = getSpendLevel(spent);
  const stats = [
    { label: "G Coin", value: Math.floor(balance).toLocaleString(), href: "/account?tab=wallet" },
    { label: "Orders", value: String(orderCount), href: "/account?tab=orders" },
    { label: "Spent", value: formatBDT(spent), href: null },
  ];

  return (
    <header className="relative overflow-hidden rounded-[26px] border border-orange-200/70 bg-gradient-to-br from-orange-50 via-white to-amber-50 shadow-sm dark:border-orange-500/20 dark:from-[#241710] dark:via-[#15151c] dark:to-[#1d1410]">
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-accent-orange/20 blur-3xl" />
      <div className="h-1 w-full bg-gradient-to-r from-accent-orange via-amber-400 to-accent-orange" />
      <div className="relative p-5 sm:p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative shrink-0">
              <AccountAvatar user={user} className="h-20 w-20 rounded-2xl text-2xl sm:h-24 sm:w-24" />
              <div className="absolute -bottom-2 -right-2">
                <AvatarUploader variant="icon" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate text-2xl font-black leading-tight tracking-[-0.03em] text-gray-900 sm:text-3xl dark:text-white">
                  {displayName}
                </h1>
                {isProfileVerified(user) && <VerifiedMark className="h-5 w-5" />}
              </div>
              <p className="mt-1 truncate text-sm text-gray-500 dark:text-white/50">
                {user.email} · Member for {memberFor(createdAt)}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-accent-orange/10 px-3 py-1 text-xs font-bold text-accent-orange ring-1 ring-accent-orange/25 dark:bg-accent-orange/15 dark:text-orange-300">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: level.current.color }} />
                  {level.current.name} member
                </span>
                <ShareProfileButton data={share} />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-3 divide-x divide-orange-100 overflow-hidden rounded-2xl border border-orange-100 bg-white/70 text-center backdrop-blur lg:w-[22rem] dark:divide-white/5 dark:border-white/5 dark:bg-white/[0.04]">
            {stats.map((stat) => {
              const body = (
                <>
                  <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-accent-orange/80 dark:text-orange-300/70">{stat.label}</dt>
                  <dd className="mt-1 text-base font-black tabular-nums text-gray-900 sm:text-lg dark:text-white">{stat.value}</dd>
                </>
              );
              return stat.href ? (
                <a key={stat.label} href={stat.href} className="px-2 py-3.5 transition hover:bg-orange-50 dark:hover:bg-white/[0.06]">
                  {body}
                </a>
              ) : (
                <div key={stat.label} className="px-2 py-3.5">
                  {body}
                </div>
              );
            })}
          </dl>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-600 dark:text-white/60">
            <span>{level.current.name}</span>
            <span>{level.next ? `${formatBDT(level.remaining)} to ${level.next.name}` : "Highest level reached"}</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-orange-100 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-orange to-amber-400 transition-all duration-700"
              style={{ width: `${level.progress}%` }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}

export function AccountTabs({ active }: { active: AccountTab }) {
  return (
    <div className="sticky top-16 z-20 -mx-3 bg-gray-50/85 px-3 py-3 backdrop-blur-xl md:-mx-6 md:px-6 dark:bg-[#0c0c12]/85">
      <WorkspaceNav
        label="Account sections"
        tone="orange"
        mobileGrid
        active={active}
        items={ACCOUNT_TABS.map((tab) => ({
          key: tab.key,
          label: tab.label,
          href: `/account?tab=${tab.key}`,
          icon: tab.icon,
        }))}
      />
    </div>
  );
}

/** Profile counts as verified once the customer has a name and a WhatsApp number on file. */
export function isProfileVerified(user: { name: string | null; phone: string | null }) {
  return Boolean(user.name?.trim() && user.phone?.trim());
}

/** Green tick shown next to verified customers. */
export function VerifiedMark({ className }: { className?: string }) {
  return (
    <span
      title="Verified profile"
      className={cn("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white", className)}
    >
      <Check className="h-3 w-3 stroke-[3.5]" />
    </span>
  );
}

/** Human-readable membership length, e.g. "3 months" or "1 yr 2 mo". */
export function memberFor(createdAt: Date | string) {
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"}`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return `${years} yr${rest ? ` ${rest} mo` : ""}`;
}
