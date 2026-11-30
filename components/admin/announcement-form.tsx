"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { ActionForm } from "@/components/action-form";
import { Field, inputCls, textareaCls } from "@/components/admin/ui";
import {
  ANNOUNCEMENT_TARGETS,
  type Announcement,
  type AnnouncementTarget,
} from "@/lib/announcements";
import type { FormState } from "@/lib/action-types";

const TARGET_HINTS: Record<AnnouncementTarget, string> = {
  homepage: "Shows on the storefront homepage.",
  all_products: "Shows on every product page.",
  selected_products: "Shows only on the product pages you pick below.",
};

export function AnnouncementForm({
  action,
  announcement,
  products,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  announcement: Announcement | null;
  products: { id: number; name: string; gameName: string }[];
}) {
  const [target, setTarget] = useState<AnnouncementTarget>(announcement?.target ?? "homepage");
  const [query, setQuery] = useState("");
  const selected = useMemo(() => new Set(announcement?.productIds ?? []), [announcement]);

  const visibleProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(needle) ||
        product.gameName.toLowerCase().includes(needle),
    );
  }, [products, query]);

  return (
    <ActionForm
      action={action}
      submitLabel={announcement ? "Save announcement" : "Create announcement"}
      className="space-y-4"
    >
      {announcement && <input type="hidden" name="id" value={announcement.id} />}

      <Field label="Internal name" hint="Only shown in admin, so you can tell announcements apart.">
        <input name="name" defaultValue={announcement?.name ?? ""} maxLength={80} placeholder="Eid sale pop-up" className={inputCls} />
      </Field>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/60 px-3.5 py-3">
        <input type="checkbox" name="enabled" defaultChecked={announcement?.enabled ?? false} className="h-4 w-4 accent-orange-500" />
        <span>
          <span className="block text-sm font-bold text-gray-900">Live on the storefront</span>
          <span className="block text-xs text-gray-500">Opens after each page load until the customer closes it.</span>
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-xs font-bold text-gray-700">Where it appears</legend>
        {(Object.keys(ANNOUNCEMENT_TARGETS) as AnnouncementTarget[]).map((key) => (
          <label
            key={key}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition ${
              target === key ? "border-orange-300 bg-orange-50/60" : "border-gray-200 bg-white hover:bg-gray-50"
            }`}
          >
            <input
              type="radio"
              name="target"
              value={key}
              checked={target === key}
              onChange={() => setTarget(key)}
              className="mt-0.5 h-4 w-4 accent-orange-500"
            />
            <span>
              <span className="block text-sm font-bold text-gray-900">{ANNOUNCEMENT_TARGETS[key]}</span>
              <span className="block text-xs text-gray-500">{TARGET_HINTS[key]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {target === "selected_products" && (
        <Field label="Products" hint="Tick each product that should show this pop-up.">
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="relative border-b border-gray-100">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search products or games"
                className="h-10 w-full rounded-t-xl border-0 bg-transparent pl-10 pr-3 text-sm text-gray-900 outline-none"
              />
            </div>
            <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto">
              {visibleProducts.map((product) => (
                <li key={product.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 hover:bg-gray-50">
                    <input
                      type="checkbox"
                      name="productIds"
                      value={product.id}
                      defaultChecked={selected.has(product.id)}
                      className="h-4 w-4 accent-orange-500"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-gray-900">{product.name}</span>
                      <span className="block truncate text-xs text-gray-500">{product.gameName}</span>
                    </span>
                  </label>
                </li>
              ))}
              {visibleProducts.length === 0 && (
                <li className="px-3.5 py-6 text-center text-xs text-gray-500">No products match that search.</li>
              )}
            </ul>
          </div>
        </Field>
      )}

      <Field label="Title" hint="Up to 120 characters. Leave blank to show only the message.">
        <input name="title" defaultValue={announcement?.title ?? ""} maxLength={120} placeholder="Eid bonus is here" className={inputCls} />
      </Field>
      <Field label="Message" hint="Up to 1000 characters. Line breaks are kept.">
        <textarea name="body" rows={4} maxLength={1000} defaultValue={announcement?.body ?? ""} className={textareaCls} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Button text" hint="Leave blank to hide the button.">
          <input name="buttonLabel" defaultValue={announcement?.buttonLabel ?? ""} maxLength={40} placeholder="Shop now" className={inputCls} />
        </Field>
        <Field label="Button link" hint="A path like /account or an https:// link.">
          <input name="buttonUrl" defaultValue={announcement?.buttonUrl ?? ""} maxLength={300} placeholder="/" className={inputCls} />
        </Field>
      </div>
    </ActionForm>
  );
}
