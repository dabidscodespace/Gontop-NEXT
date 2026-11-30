import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  BadgeCheck,
  Camera,
  Check,
  KeyRound,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { AccountOrders } from "@/components/store/account-orders";
import { Card, EmptyState } from "@/components/admin/ui";
import {
  AccountAvatar,
  AccountHero,
  AccountTabs,
  isProfileVerified,
  memberFor,
  parseAccountTab,
} from "@/components/store/account-shell";
import { AvatarUploader } from "@/components/store/avatar-uploader";
import { PasswordForm, ProfileForm } from "@/components/store/account-forms";
import { LogoutButton } from "@/components/store/logout-button";
import type { ShareProfileData } from "@/components/store/share-profile-card";
import { WalletPanel } from "@/components/store/wallet-panel";
import { getSession } from "@/lib/auth";
import { getSpendLevel } from "@/lib/levels";
import { getSettings } from "@/lib/settings";
import { getLifetimeSpend, getShareProfileStats, getUserOrders } from "@/lib/services/orders";
import { getWalletBalance, getWalletSummary } from "@/lib/services/wallet";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false },
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const tab = parseAccountTab(first(params.tab));
  const { user } = await getSession();
  if (!user)
    redirect(`/login?next=${encodeURIComponent(`/account?tab=${tab}`)}`);

  const [orders, balance, spent, settings, shareStats] = await Promise.all([
    getUserOrders(user.id),
    getWalletBalance(user.id),
    getLifetimeSpend(user.id),
    getSettings(),
    getShareProfileStats(user.id),
  ]);

  const shareLevel = getSpendLevel(shareStats.totalSpent).current;
  const shareData: ShareProfileData = {
    name: user.name || user.email.split("@")[0],
    verified: isProfileVerified(user),
    picture: user.picture,
    memberSince: new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "Asia/Dhaka" }),
    level: { name: shareLevel.name, color: shareLevel.color },
    orderCount: shareStats.orderCount,
    totalSpent: shareStats.totalSpent,
    monthSpent: shareStats.monthSpent,
    topGames: shareStats.topGames,
  };

  let content: React.ReactNode;
  if (tab === "orders") {
    content = (
      <AccountOrders
        orders={orders}
        status={first(params.status)}
        search={(first(params.q) ?? "").trim().replace(/^#/, "")}
      />
    );
  } else if (tab === "wallet") {
    const summary = await getWalletSummary(user.id, 50);
    content = (
      <WalletPanel
        balance={summary.balance}
        transactions={summary.transactions}
        minDeposit={settings.minDepositAmount}
        maxDeposit={settings.maxDepositAmount}
        depositsEnabled={settings.walletDepositsEnabled}
        invoiceId={first(params.invoice_id)}
        cancelled={first(params.deposit) === "cancelled"}
      />
    );
  } else if (tab === "licenses") {
    content = (
      <Card
        title="License keys"
        description="Keys from digital products appear here once delivered."
        icon={KeyRound}
        padded={false}
      >
        <EmptyState
          icon={KeyRound}
          title="No license keys yet"
          description="Digital product keys will be listed here after delivery."
        />
      </Card>
    );
  } else {
    const checks = [
      { label: "Email signed in", done: true },
      { label: "Name added", done: Boolean(user.name?.trim()) },
      { label: "WhatsApp added", done: Boolean(user.phone?.trim()) },
    ];
    const verified = checks.every((check) => check.done);
    content = (
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-2 lg:col-start-4 lg:row-start-1">
          <Card
            title="Profile photo"
            description="PNG, JPG, WebP or GIF. Shown in your header and orders."
            icon={Camera}
          >
            <div className="flex items-center gap-4">
              <AccountAvatar
                user={user}
                className="h-16 w-16 rounded-2xl text-xl"
              />
              <AvatarUploader />
            </div>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Card
            title="Personal information"
            description="Used on your orders and receipts."
            icon={UserRound}
          >
            <ProfileForm
              defaultName={user.name}
              defaultPhone={user.phone}
              email={user.email}
            />
          </Card>
          <Card
            title="Security"
            description="Change your password. Use at least 8 characters."
            icon={ShieldCheck}
          >
            <PasswordForm />
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2 lg:col-start-4 lg:row-start-2">
          <Card
            title="Account status"
            description={
              verified
                ? "Your profile is verified."
                : "Complete these to get verified."
            }
            icon={BadgeCheck}
          >
            <ul className="space-y-2.5">
              {checks.map((check) => (
                <li
                  key={check.label}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-gray-700 dark:text-white/70">
                    {check.label}
                  </span>
                  {check.done ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5 stroke-[3]" /> Done
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                      Missing
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <dl className="mt-5 grid grid-cols-3 divide-x divide-gray-100 rounded-2xl bg-gray-50 py-3 text-center dark:divide-white/5 dark:bg-white/[0.03]">
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400 dark:text-white/40">
                  Orders
                </dt>
                <dd className="mt-1 text-lg font-black tabular-nums text-gray-900 dark:text-white">
                  {orders.length}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400 dark:text-white/40">
                  G Coin
                </dt>
                <dd className="mt-1 text-lg font-black tabular-nums text-gray-900 dark:text-white">
                  {Math.floor(balance).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.12em] text-gray-400 dark:text-white/40">
                  Member for
                </dt>
                <dd className="mt-1 text-sm font-black text-gray-900 dark:text-white">
                  {memberFor(user.createdAt)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Session"
            description="Sign out of this device when you're done."
            icon={ShieldCheck}
          >
            <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" /> Your account is
              protected by a secure session.
            </div>
            <LogoutButton />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-accent-orange/[0.06] to-transparent dark:from-accent-orange/[0.08]" />
      <div className="relative mx-auto max-w-6xl px-3 py-6 md:px-6 md:py-10">
        <AccountHero
          user={user}
          balance={balance}
          orderCount={orders.length}
          spent={spent}
          createdAt={user.createdAt}
          share={shareData}
        />
        <AccountTabs active={tab} />
        <div className="mt-6">{content}</div>
      </div>
    </div>
  );
}
