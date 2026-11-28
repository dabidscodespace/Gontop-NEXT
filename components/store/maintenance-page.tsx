"use client";

import { useSyncExternalStore } from "react";
import { Clock3, Wrench } from "lucide-react";

const TZ = "Asia/Dhaka";

function subscribeClock(onChange: () => void) {
  const id = setInterval(onChange, 1000);
  return () => clearInterval(id);
}

/** Current time in seconds; null during server render to avoid hydration drift. */
function useDhakaClock() {
  const seconds = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
  return seconds === null ? null : new Date(seconds * 1000);
}

export function MaintenancePage({
  comingSoon,
  copy,
  storeName,
  supportUrl,
}: {
  comingSoon: boolean;
  copy: { title: string; message: string };
  storeName: string;
  supportUrl: string;
}) {
  const Icon = comingSoon ? Clock3 : Wrench;
  const now = useDhakaClock();

  const time = now?.toLocaleTimeString("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const date = now?.toLocaleDateString("en-GB", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0f0f11] px-5 py-12 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(249,96,0,0.22),transparent_45%),radial-gradient(circle_at_85%_90%,rgba(249,96,0,0.14),transparent_40%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center shadow-2xl backdrop-blur sm:p-10">
        <img
          src="/logo.png"
          alt={storeName}
          className="mx-auto h-10 w-auto"
        />

        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-orange-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-500" />
          </span>
          {comingSoon ? "Launching soon" : "Work in progress"}
        </div>

        <div className="mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 shadow-lg shadow-orange-500/30">
          <Icon className="h-8 w-8 text-white" />
        </div>

        <h1 className="mt-6 text-3xl font-black tracking-tight sm:text-4xl">
          {copy.title}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-zinc-400 sm:text-base">
          {copy.message}
        </p>

        <div className="mt-7 overflow-hidden rounded-2xl border border-white/10 bg-black/30 px-4 py-4">
          <p className="font-mono text-3xl font-bold tabular-nums tracking-wider text-white" suppressHydrationWarning>
            {time ?? "--:--:--"}
          </p>
          <p className="mt-1 text-xs font-medium text-zinc-500" suppressHydrationWarning>
            {date ?? " "} · Dhaka time
          </p>
        </div>

        <div className="mt-6">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 animate-[maint-slide_1.8s_ease-in-out_infinite]" />
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">
            We&apos;ll reopen as soon as we&apos;re done.
          </p>
        </div>

        {supportUrl && (
          <a
            href={supportUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-7 inline-flex w-full items-center justify-center rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition hover:bg-orange-600"
          >
            Contact support
          </a>
        )}
      </div>
    </main>
  );
}
