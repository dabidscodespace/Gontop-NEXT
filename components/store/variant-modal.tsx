"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";

import { ProductCard } from "@/components/store/product-card";
import type { HomeCard } from "@/lib/services/catalog";

/**
 * Popular Games modal listing one category's products as cards that link to product pages.
 * Four per row on desktop, three on mobile. Closes on Escape, backdrop click, or the X button.
 */
export function CategoryProductsModal({
  title,
  image,
  products,
  onClose,
}: {
  title: string;
  image?: string | null;
  products: HomeCard[];
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);

  // Slide up on mount, slide back down before unmounting.
  const requestClose = useCallback(() => {
    setOpen(false);
    window.setTimeout(onClose, 300);
  }, [onClose]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [requestClose]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/70 transition-opacity duration-300 sm:items-center sm:p-4 ${
        open ? "opacity-100" : "opacity-0"
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${title} products`}
        className={`relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white text-gray-900 transition-transform duration-300 ease-out sm:max-w-3xl sm:rounded-2xl ${
          open ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b-4 border-orange-500 bg-zinc-800 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {image ? (
              <img
                src={image}
                alt=""
                className="h-9 w-9 shrink-0 rounded-lg object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-white">{title}</h2>
              <p className="text-[11px] text-orange-400">Choose a product</p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white transition-colors hover:bg-orange-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {products.length > 0 ? (
            <div className="grid grid-cols-3 items-stretch gap-2.5 sm:grid-cols-4 sm:gap-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500">
              No products are available in this category right now.
            </p>
          )}
        </div>

        <div className="flex items-center justify-center border-t border-gray-100 bg-white py-2.5">
          <img src="/logo.png" alt="GONTOP" className="h-7 w-auto" />
        </div>
      </div>
    </div>
  );
}
