"use client";

import Link from "next/link";
import { GripVertical, Pencil, Sparkles } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { reorderPopularCategoriesAction } from "@/app/(admin)/admin/actions";
import { EMPTY_FORM_STATE } from "@/lib/action-types";

export type PopularOrderItem = {
  id: number;
  name: string;
  image: string | null;
  productCount: number;
  isActive: boolean;
  status: "Hidden" | "No products" | "Live";
};

const STATUS_CLASS: Record<PopularOrderItem["status"], string> = {
  Hidden: "bg-gray-100 text-gray-500",
  "No products": "bg-amber-50 text-amber-700",
  Live: "bg-emerald-50 text-emerald-700",
};

/** Drag rows to reorder Popular Games cards; the new order is saved on drop. */
export function PopularOrderList({ items }: { items: PopularOrderItem[] }) {
  // Local order after a drop; ignored once the server sends a new items array.
  const [local, setLocal] = useState<{
    source: PopularOrderItem[];
    ids: number[];
  } | null>(null);
  const rows =
    local && local.source === items
      ? local.ids.map((id) => items.find((row) => row.id === id)!)
      : items;
  const [dragId, setDragId] = useState<number | null>(null);
  const dragRef = useRef<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const orderRef = useRef<HTMLInputElement>(null);
  const [, formAction, pending] = useActionState(
    reorderPopularCategoriesAction,
    EMPTY_FORM_STATE,
  );

  function drop(targetId: number) {
    const dragId = dragRef.current;
    dragRef.current = null;
    if (dragId === null || dragId === targetId) return;
    const from = rows.findIndex((row) => row.id === dragId);
    const to = rows.findIndex((row) => row.id === targetId);
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setLocal({ source: items, ids: next.map((row) => row.id) });
    setDragId(null);
    if (orderRef.current) {
      orderRef.current.value = JSON.stringify(next.map((row) => row.id));
    }
    formRef.current?.requestSubmit();
  }

  return (
    <>
      <form ref={formRef} action={formAction} className="hidden">
        <input ref={orderRef} type="hidden" name="order" />
      </form>
      <ol className="divide-y divide-gray-100">
        {rows.map((row, index) => (
          <li
            key={row.id}
            draggable
            onDragStart={() => {
              dragRef.current = row.id;
              setDragId(row.id);
            }}
            onDragEnd={() => {
              dragRef.current = null;
              setDragId(null);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              drop(row.id);
            }}
            className={`flex cursor-grab items-center gap-3 p-4 transition active:cursor-grabbing ${
              dragId === row.id ? "bg-orange-50 opacity-60" : "hover:bg-gray-50"
            }`}
          >
            <GripVertical className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="w-6 shrink-0 text-center text-xs font-black text-gray-400">
              {index + 1}
            </span>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100">
              {row.image ? (
                <img
                  src={row.image}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <Sparkles className="h-4 w-4 text-gray-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-gray-950">
                {row.name}
              </p>
              <p className="truncate text-[11px] text-gray-400">
                {row.productCount} product{row.productCount === 1 ? "" : "s"}
                {!row.isActive && " · category hidden"}
              </p>
            </div>
            <span
              className={`rounded-full px-2 py-1 text-[10px] font-bold ${STATUS_CLASS[row.status]}`}
            >
              {row.status}
            </span>
            <Link
              href={`/admin/categories?edit=${row.id}`}
              aria-label={`Edit ${row.name}`}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition hover:bg-white hover:text-accent-orange"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Link>
          </li>
        ))}
      </ol>
      {pending && (
        <p className="px-4 pb-3 text-xs text-gray-400">Saving order…</p>
      )}
    </>
  );
}
