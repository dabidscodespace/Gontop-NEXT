"use client";

import Link from "next/link";
import { Gamepad2, Loader2, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type SearchResult = {
  id: number;
  name: string;
  slug: string;
  image: string | null;
  gameName: string;
};

export function SearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          {
            signal: controller.signal,
          },
        );
        const data = await response.json();
        if (response.ok) setResults(data.results ?? []);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-start justify-center bg-black/60 px-3 pt-16 sm:pt-24">
      <div className="animate-fade-in flex max-h-[75vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-black/50">
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
          <div className="flex h-10 flex-1 items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50 px-3 focus-within:border-accent-orange">
            <Search className="h-4 w-4 shrink-0 text-gray-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search games and top-ups…"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
            />
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin text-accent-orange" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-500 transition hover:border-accent-orange hover:text-accent-orange"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-[180px] flex-1 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-accent-orange">
                <Gamepad2 className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-900">
                {query ? "No games match your search" : "Find your game"}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {query
                  ? "Try a different name."
                  : "Start typing to search games and top-ups."}
              </p>
            </div>
          ) : (
            results.map((result) => (
              <Link
                key={result.id}
                href={`/product/${result.slug}`}
                onClick={onClose}
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-orange-50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                  {result.image ? (
                    <img
                      src={result.image}
                      alt={result.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Gamepad2 className="h-5 w-5 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900 group-hover:text-accent-orange">
                    {result.name}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {result.gameName}
                  </p>
                </div>
                <span className="text-xs font-bold text-accent-orange opacity-0 transition group-hover:opacity-100">
                  Open →
                </span>
              </Link>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t-2 border-accent-orange bg-[#17171a] px-4 py-3">
          <span className="text-[11px] font-semibold text-gray-400">
            Press{" "}
            <kbd className="rounded border border-white/15 bg-white/5 px-1 py-px font-sans text-gray-300">
              Esc
            </kbd>{" "}
            to close
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white">Powered by</span>
            <img src="/logo.png" alt="GONTOP" className="h-7 w-auto" />
          </div>
        </div>
      </div>
    </div>
  );
}
