"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  HelpCircle,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { SearchDialog } from "@/components/store/search-dialog";
import type { SessionUser } from "@/lib/auth";

function formatCoin(amount: number) {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 10_000) return `${(amount / 1_000).toFixed(1)}K`;
  return Math.floor(amount).toLocaleString();
}

type MenuItem = {
  icon: typeof Wallet;
  label: string;
  href: string;
  external?: boolean;
};

function Avatar({
  user,
  className,
}: {
  user: SessionUser | null;
  className: string;
}) {
  if (user?.picture) {
    return (
      <img
        src={user.picture}
        alt=""
        className={`${className} rounded-full object-cover`}
      />
    );
  }
  return (
    <div
      className={`${className} flex items-center justify-center rounded-full bg-gradient-to-br from-accent-orange to-orange-600`}
    >
      <User className="h-1/2 w-1/2 text-white" />
    </div>
  );
}

/** Shared account menu body, used by both the desktop dropdown and the mobile drawer. */
function AccountMenuBody({
  user,
  items,
  balance,
  onNavigate,
  onLogout,
  dark = false,
}: {
  user: SessionUser | null;
  items: MenuItem[];
  balance?: number;
  onNavigate: () => void;
  onLogout: () => void;
  dark?: boolean;
}) {
  const line = dark ? "border-white/10" : "border-gray-200";
  const titleText = dark ? "text-white" : "text-gray-900";
  const subText = dark ? "text-gray-400" : "text-gray-500";
  const itemText = dark
    ? "text-gray-200 hover:bg-white/5 hover:text-white"
    : "text-gray-700 hover:bg-gray-100 hover:text-gray-900";
  const iconBox = dark
    ? "bg-white/10 text-gray-300"
    : "bg-gray-100 text-gray-500";
  return (
    <>
      <div className="p-4">
        <div className="flex items-center gap-3">
          <Avatar
            user={user}
            className="h-12 w-12 ring-2 ring-accent-orange/60"
          />
          <div className="min-w-0 flex-1">
            <p className={`truncate font-bold ${titleText}`}>
              {user?.name || "Account"}
            </p>
            <p className={`truncate text-xs ${subText}`}>{user?.email}</p>
          </div>
        </div>
      </div>

      {balance !== undefined && (
        <div className="px-4 pb-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#2a1d16] to-[#3a2415] p-3.5 text-white ring-1 ring-white/10">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/coin.png"
                alt=""
                className="h-11 w-11 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="text-xs text-white/60">G Coin Balance</p>
                <p className="text-lg font-black leading-tight tabular-nums">
                  {Math.floor(balance).toLocaleString()}
                  <span className="ml-1 text-xs font-medium text-white/60">
                    coins
                  </span>
                </p>
              </div>
            </div>
            <Link
              href="/account?tab=wallet"
              onClick={onNavigate}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-accent-orange px-3.5 py-2 text-sm font-bold text-white transition hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" /> Top Up
            </Link>
          </div>
        </div>
      )}

      <div className={`border-t p-2 ${line}`}>
        {items.map((item) => {
          const className = `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${itemText}`;
          const content = (
            <>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition group-hover:bg-accent-orange/15 group-hover:text-accent-orange ${iconBox}`}
              >
                <item.icon className="h-4.5 w-4.5" />
              </span>
              <span className="flex-1">{item.label}</span>
              <ChevronRight className="h-4 w-4 text-gray-300" />
            </>
          );
          return item.external ? (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              onClick={onNavigate}
              className={className}
            >
              {content}
            </a>
          ) : (
            <Link
              key={item.label}
              href={item.href}
              onClick={onNavigate}
              className={className}
            >
              {content}
            </Link>
          );
        })}
      </div>

      <div className={`border-t p-2 ${line}`}>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-500 transition hover:bg-red-500/10"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10">
            <LogOut className="h-4.5 w-4.5" />
          </span>
          Sign out
        </button>
      </div>
    </>
  );
}

export function Header({
  user,
  balance,
  supportUrl,
}: {
  user: SessionUser | null;
  balance: number;
  supportUrl: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [animating, setAnimating] = useState(false);

  // Close menus on route change (adjust state during render instead of in an effect).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMenuOpen(false);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const timer = requestAnimationFrame(() => setAnimating(true));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, []);

  function openDrawer() {
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setAnimating(false);
    window.setTimeout(() => setDrawerOpen(false), 250);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMenuOpen(false);
    setDrawerOpen(false);
    router.push("/");
    router.refresh();
  }

  const menuItems: MenuItem[] = [
    { icon: Wallet, label: "G Coin Wallet", href: "/account?tab=wallet" },
    { icon: ShoppingBag, label: "My Orders", href: "/account?tab=orders" },
    { icon: KeyRound, label: "License Keys", href: "/account?tab=licenses" },
    { icon: Settings, label: "Profile", href: "/account?tab=profile" },
    { icon: HelpCircle, label: "Support", href: supportUrl, external: true },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#1c1c20]">
        <nav className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-3 md:px-4">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-3"
            aria-label="GONTOP home"
          >
            <img src="/logo.png" alt="GONTOP" className="h-10 w-auto md:h-11" />
            <span className="whitespace-nowrap text-sm italic text-white md:text-base">
              Great deals are guaranteed!
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-10 w-56 cursor-pointer items-center gap-2.5 rounded-xl border border-white/15 bg-[#2a2a31] px-3.5 text-left text-gray-400 transition hover:border-accent-orange/50 hover:bg-white/10 md:flex lg:w-72"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate text-sm">Search games…</span>
              <kbd className="rounded-md border border-white/10 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-gray-300">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#2a2a31] text-white md:hidden"
            >
              <Search className="h-4.5 w-4.5" />
            </button>
            {user && (
              <Link
                href="/account?tab=wallet"
                className="hidden h-10 items-center gap-2 rounded-xl border border-white/15 bg-[#2a2a31] pl-2.5 pr-3 transition hover:border-accent-orange/60 lg:flex"
              >
                <img
                  src="/coin.png"
                  alt=""
                  className="h-6 w-6 object-contain"
                />
                <span className="text-sm font-extrabold text-white">
                  {formatCoin(balance)}
                </span>
              </Link>
            )}

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="hidden h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#2a2a31] py-1 pl-1 pr-2.5 transition hover:border-accent-orange/60 md:flex"
                >
                  <Avatar user={user} className="h-8 w-8" />
                  <span className="max-w-[110px] truncate text-sm font-semibold text-white">
                    {user.name || user.email.split("@")[0]}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-gray-300 transition ${menuOpen ? "rotate-180" : ""}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={openDrawer}
                  aria-label="Account menu"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#2a2a31] md:hidden"
                >
                  <Avatar user={user} className="h-7 w-7" />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="flex h-10 items-center rounded-xl bg-accent-orange px-4 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600"
              >
                Login
              </Link>
            )}
          </div>

          {user && menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40 hidden md:block"
                onClick={() => setMenuOpen(false)}
              />
              <div
                role="menu"
                className="absolute right-4 top-[68px] z-50 hidden w-80 overflow-hidden rounded-2xl border border-white/10 bg-[#1c1c20] shadow-2xl shadow-black/40 md:block"
              >
                <AccountMenuBody
                  user={user}
                  items={menuItems.filter(
                    (item) => item.label !== "G Coin Wallet",
                  )}
                  balance={balance}
                  onNavigate={() => setMenuOpen(false)}
                  onLogout={logout}
                  dark
                />
              </div>
            </>
          )}
        </nav>
      </header>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />

      {drawerOpen && user && (
        <>
          <div
            onClick={closeDrawer}
            className={`fixed inset-0 z-[998] bg-black/60 backdrop-blur-sm transition-opacity duration-300 md:hidden ${
              animating ? "opacity-100" : "opacity-0"
            }`}
          />
          <aside
            className={`fixed inset-y-0 right-0 z-[999] flex w-80 max-w-[88vw] flex-col overflow-y-auto bg-[#1c1c20] shadow-2xl transition-transform duration-300 ease-out md:hidden ${
              animating ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="text-sm font-bold uppercase tracking-wider text-gray-400">
                Account
              </span>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-gray-200 hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <AccountMenuBody
              user={user}
              items={menuItems.filter((item) => item.label !== "G Coin Wallet")}
              balance={balance}
              onNavigate={closeDrawer}
              onLogout={logout}
              dark
            />
          </aside>
        </>
      )}
    </>
  );
}
