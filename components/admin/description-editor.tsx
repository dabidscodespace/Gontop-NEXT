"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  Heading2,
  ImageIcon,
  Info,
  List,
  Pencil,
  Trash2,
  Type,
  Wand2,
} from "lucide-react";
import { useState } from "react";

import { inputCls, selectCls, textareaCls } from "@/components/admin/ui";
import { ImageField } from "@/components/image-field";
import { DescriptionBlocks } from "@/components/store/product-description";
import {
  type DescriptionBlock,
  type DescriptionBlockType,
  legacyHtmlToBlocks,
  parseDescription,
  serializeDescription,
} from "@/lib/product-description";

function makeId() {
  return `b${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

const ADD_OPTIONS: { type: DescriptionBlockType; label: string; icon: typeof Type }[] = [
  { type: "heading", label: "Heading", icon: Heading2 },
  { type: "text", label: "Text", icon: Type },
  { type: "list", label: "List", icon: List },
  { type: "image", label: "Image", icon: ImageIcon },
  { type: "note", label: "Note", icon: Info },
];

function createBlock(type: DescriptionBlockType): DescriptionBlock {
  const id = makeId();
  switch (type) {
    case "heading":
      return { id, type, text: "" };
    case "text":
      return { id, type, text: "" };
    case "list":
      return { id, type, items: [] };
    case "image":
      return { id, type, url: "", alt: "", caption: "" };
    case "note":
      return { id, type, tone: "info", text: "" };
  }
}

const BLOCK_LABEL: Record<DescriptionBlockType, string> = {
  heading: "Heading",
  text: "Text",
  list: "List",
  image: "Image",
  note: "Note",
};

export function DescriptionEditor({ name, defaultValue }: { name: string; defaultValue: string }) {
  const initial = parseDescription(defaultValue);
  const [legacyHtml, setLegacyHtml] = useState(initial.kind === "legacy" ? initial.html : "");
  const [blocks, setBlocks] = useState<DescriptionBlock[]>(initial.kind === "blocks" ? initial.blocks : []);
  const [mode, setMode] = useState<"edit" | "preview">("edit");

  const isLegacy = legacyHtml !== "";
  const value = isLegacy ? legacyHtml : serializeDescription(blocks);

  function add(type: DescriptionBlockType) {
    setBlocks((current) => [...current, createBlock(type)]);
  }

  function patch(id: string, changes: Partial<DescriptionBlock>) {
    setBlocks((current) =>
      current.map((block) => (block.id === id ? ({ ...block, ...changes } as DescriptionBlock) : block)),
    );
  }

  function remove(id: string) {
    setBlocks((current) => current.filter((block) => block.id !== id));
  }

  function move(id: string, direction: -1 | 1) {
    setBlocks((current) => {
      const index = current.findIndex((block) => block.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function convertLegacy() {
    setBlocks(legacyHtmlToBlocks(legacyHtml, makeId));
    setLegacyHtml("");
    setMode("edit");
  }

  return (
    <div className="space-y-4">
      <input type="hidden" name={name} value={value} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">Description blocks</p>
          <p className="text-xs text-gray-500">Build the storefront description from blocks. Images upload directly.</p>
        </div>
        <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5">
          {(
            [
              { id: "edit", label: "Edit", icon: Pencil },
              { id: "preview", label: "Preview", icon: Eye },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setMode(option.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                mode === option.id ? "bg-white text-accent-orange shadow-sm" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <option.icon className="h-3.5 w-3.5" />
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isLegacy && (
        <div className="flex flex-wrap items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="font-semibold">This description uses the old HTML format.</p>
            <p className="text-xs text-amber-700">
              It still shows on the storefront. Convert it to blocks to edit it here; text is kept as paragraphs and
              lists, and formatting is removed.
            </p>
            <button
              type="button"
              onClick={convertLegacy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Wand2 className="h-3.5 w-3.5" /> Convert to blocks
            </button>
          </div>
        </div>
      )}

      {isLegacy ? (
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600">
          {legacyHtml}
        </pre>
      ) : mode === "preview" ? (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          {blocks.length ? (
            <DescriptionBlocks blocks={blocks} />
          ) : (
            <p className="text-sm text-gray-500">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <>
          {blocks.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-6 text-center text-sm text-gray-500">
              No blocks yet. Add a heading, text, list, image or note below.
            </div>
          )}

          <ol className="space-y-3">
            {blocks.map((block, index) => (
              <li key={block.id} className="rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-gray-500">
                    {index + 1}. {BLOCK_LABEL[block.type]}
                  </span>
                  <div className="flex items-center gap-1">
                    <IconButton label="Move up" disabled={index === 0} onClick={() => move(block.id, -1)}>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label="Move down"
                      disabled={index === blocks.length - 1}
                      onClick={() => move(block.id, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton label="Delete block" danger onClick={() => remove(block.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>

                <div className="space-y-3 p-3">
                  {block.type === "heading" && (
                    <input
                      value={block.text}
                      maxLength={200}
                      placeholder="Section heading"
                      onChange={(event) => patch(block.id, { text: event.target.value })}
                      className={inputCls}
                    />
                  )}

                  {block.type === "text" && (
                    <textarea
                      value={block.text}
                      rows={4}
                      maxLength={5000}
                      placeholder="Write a paragraph. Line breaks are kept."
                      onChange={(event) => patch(block.id, { text: event.target.value })}
                      className={textareaCls}
                    />
                  )}

                  {block.type === "list" && (
                    <textarea
                      value={block.items.join("\n")}
                      rows={4}
                      placeholder={"One item per line\nFast delivery\nSecure payment"}
                      onChange={(event) => patch(block.id, { items: event.target.value.split("\n") })}
                      className={textareaCls}
                    />
                  )}

                  {block.type === "image" && (
                    <div className="space-y-3">
                      <ImageField
                        label="Image"
                        defaultValue={block.url}
                        onChange={(url) => patch(block.id, { url })}
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          value={block.alt}
                          maxLength={200}
                          placeholder="Alt text (describe the image)"
                          onChange={(event) => patch(block.id, { alt: event.target.value })}
                          className={inputCls}
                        />
                        <input
                          value={block.caption}
                          maxLength={300}
                          placeholder="Caption (optional)"
                          onChange={(event) => patch(block.id, { caption: event.target.value })}
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}

                  {block.type === "note" && (
                    <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                      <select
                        value={block.tone}
                        onChange={(event) => patch(block.id, { tone: event.target.value as "info" | "warning" })}
                        className={selectCls}
                      >
                        <option value="info">Info</option>
                        <option value="warning">Warning</option>
                      </select>
                      <textarea
                        value={block.text}
                        rows={2}
                        maxLength={1000}
                        placeholder="Note shown in a highlighted box"
                        onChange={(event) => patch(block.id, { text: event.target.value })}
                        className={textareaCls}
                      />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2">
            {ADD_OPTIONS.map((option) => (
              <button
                key={option.type}
                type="button"
                onClick={() => add(option.type)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-accent-orange hover:text-accent-orange"
              >
                <option.icon className="h-3.5 w-3.5" />
                Add {option.label.toLowerCase()}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-500 transition disabled:opacity-30 ${
        danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-gray-100 hover:text-gray-800"
      }`}
    >
      {children}
    </button>
  );
}
