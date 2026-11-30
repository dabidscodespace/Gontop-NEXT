"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { isSafeLink, type Announcement } from "@/lib/announcements";

/**
 * Announcement dialog for the storefront. It opens on every page load and closes
 * via the button, the X, Escape, or a backdrop click.
 */
export function AnnouncementModal({ announcement }: { announcement: Announcement }) {
  const { title, body, buttonLabel, buttonUrl } = announcement;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Opens after mount so the dialog never renders on the server.
    const frame = window.requestAnimationFrame(() => setOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const dismiss = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, dismiss]);

  if (!open) return null;

  const showButton = buttonLabel !== "" && buttonUrl !== "" && isSafeLink(buttonUrl);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || "Announcement"}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-gray-900 shadow-2xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
        >
          <X className="h-4 w-4" />
        </button>
        {title ? <h2 className="pr-8 text-lg font-extrabold leading-snug">{title}</h2> : null}
        {body ? (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">{body}</p>
        ) : null}
        {showButton ? (
          <a
            href={buttonUrl}
            onClick={dismiss}
            className="mt-5 flex h-11 w-full items-center justify-center rounded-xl bg-accent-orange text-sm font-extrabold text-white transition hover:brightness-95"
          >
            {buttonLabel}
          </a>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
