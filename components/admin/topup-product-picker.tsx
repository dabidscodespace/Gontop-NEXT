"use client";

import { useMemo, useState } from "react";

import { ActionForm } from "@/components/action-form";
import { inputCls } from "@/components/admin/ui";
import type { FormState } from "@/lib/action-types";

export type TopupPickerProduct = {
  id: number;
  name: string;
  gameName: string | null;
  /** Name of the other method this product uses today, if any. */
  otherMethod: string | null;
};

export function TopupProductPicker({
  methodId,
  products,
  initialSelected,
  action,
}: {
  methodId: number;
  products: TopupPickerProduct[];
  initialSelected: number[];
  action: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [selected, setSelected] = useState(() => new Set(initialSelected));
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.gameName ?? ""}`.toLowerCase().includes(q));
  }, [products, query]);

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <ActionForm action={action} submitLabel="Apply to products">
      <input type="hidden" name="methodId" value={methodId} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search products or games"
          className={`${inputCls} sm:max-w-xs`}
        />
        <span className="text-xs font-bold text-gray-500">{selected.size} selected</span>
        <button
          type="button"
          onClick={() => setSelected(new Set())}
          className="text-xs font-bold text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
        >
          Clear
        </button>
      </div>
      <ul className="max-h-[420px] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200">
        {visible.map((product) => {
          const checked = selected.has(product.id);
          return (
            <li key={product.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-gray-50">
                <input
                  type="checkbox"
                  name="productIds"
                  value={product.id}
                  checked={checked}
                  onChange={() => toggle(product.id)}
                  className="h-4 w-4 accent-orange-500"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-gray-900">{product.name}</span>
                  <span className="block truncate text-xs text-gray-500">{product.gameName ?? "No game"}</span>
                </span>
                {product.otherMethod && (
                  <span className="rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
                    {checked ? `Moves from ${product.otherMethod}` : `Uses ${product.otherMethod}`}
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && <p className="py-6 text-center text-sm text-gray-500">No products match.</p>}
    </ActionForm>
  );
}
