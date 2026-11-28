"use client";

import {
  useActionState,
  useRef,
  useState,
  startTransition,
  type ReactNode,
} from "react";
import { Loader2 } from "lucide-react";
import { reorderVariationsAction } from "@/app/(admin)/admin/actions";
import { EMPTY_FORM_STATE } from "@/lib/action-types";
import { cn } from "@/lib/utils";

export type VariationOrderItem = {
  id: number;
  className: string;
  node: ReactNode;
};

/**
 * Package library rows that can be dragged into a new order. Each row is a
 * server-rendered `<li data-id draggable>`; the new order is saved on drop.
 */
export function VariationOrderList({
  productId,
  items,
}: {
  productId: number;
  items: VariationOrderItem[];
}) {
  // Local order after a drop; reset once the server sends a new items array.
  const [local, setLocal] = useState<{
    source: VariationOrderItem[];
    ids: number[];
  } | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const dragRef = useRef<number | null>(null);
  const [state, dispatch, pending] = useActionState(
    reorderVariationsAction,
    EMPTY_FORM_STATE,
  );

  const rows =
    local && local.source === items
      ? local.ids.map((id) => items.find((item) => item.id === id)!)
      : items;

  function rowId(target: EventTarget | null) {
    const row = (target as HTMLElement | null)?.closest?.("li[data-id]");
    return row ? Number(row.getAttribute("data-id")) : null;
  }

  function drop(targetId: number) {
    const from = dragRef.current;
    dragRef.current = null;
    setDragId(null);
    if (from === null || from === targetId) return;
    const ids = rows.map((item) => item.id);
    const fromIndex = ids.indexOf(from);
    const toIndex = ids.indexOf(targetId);
    if (fromIndex < 0 || toIndex < 0) return;
    ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, from);
    setLocal({ source: items, ids });
    const formData = new FormData();
    formData.set("productId", String(productId));
    formData.set("order", JSON.stringify(ids));
    startTransition(() => dispatch(formData));
  }

  return (
    <>
      <p className="flex items-center gap-2 border-b border-gray-100 px-4 py-2 text-[11px] font-semibold text-gray-400">
        {pending ? (
          <>
            <Loader2 className="h-3 w-3 animate-spin" /> Saving order…
          </>
        ) : state.ok === false && state.message ? (
          <span className="text-rose-600">{state.message}</span>
        ) : (
          "Drag packages to reorder. Saved automatically."
        )}
      </p>
      <ul
        className="divide-y divide-gray-100"
        onDragStart={(event) => {
          const id = rowId(event.target);
          dragRef.current = id;
          setDragId(id);
          event.dataTransfer.setData("text/plain", String(id));
          event.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          dragRef.current = null;
          setDragId(null);
        }}
        onDragOver={(event) => {
          if (dragRef.current !== null) event.preventDefault();
        }}
        onDrop={(event) => {
          const id = rowId(event.target);
          if (id === null) return;
          event.preventDefault();
          drop(id);
        }}
      >
        {rows.map((item) => (
          <li
            key={item.id}
            data-id={item.id}
            draggable
            className={cn(
              item.className,
              "cursor-grab active:cursor-grabbing",
              dragId === item.id && "opacity-50",
            )}
          >
            {item.node}
          </li>
        ))}
      </ul>
    </>
  );
}
