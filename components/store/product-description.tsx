import { AlertTriangle, Info } from "lucide-react";

import {
  type DescriptionBlock,
  parseDescription,
} from "@/lib/product-description";

/** Renders description blocks as React elements; no raw HTML is injected. */
export function DescriptionBlocks({ blocks }: { blocks: DescriptionBlock[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((block) => {
        switch (block.type) {
          case "heading":
            return (
              <h3
                key={block.id}
                className="text-lg font-bold tracking-tight text-gray-900"
              >
                {block.text}
              </h3>
            );
          case "text":
            return (
              <p
                key={block.id}
                className="whitespace-pre-line text-sm leading-relaxed text-gray-600"
              >
                {block.text}
              </p>
            );
          case "list":
            return (
              <ul
                key={block.id}
                className="space-y-2 text-sm leading-relaxed text-gray-600"
              >
                {block.items.filter(Boolean).map((item, index) => (
                  <li key={`${block.id}-${index}`} className="flex gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-orange" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            );
          case "image":
            if (!block.url) return null;
            return (
              <figure
                key={block.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
              >
                <img
                  src={block.url}
                  alt={block.alt || block.caption}
                  loading="lazy"
                  className="h-auto w-full object-cover"
                />
                {block.caption && (
                  <figcaption className="px-3 py-2 text-xs text-gray-500">
                    {block.caption}
                  </figcaption>
                )}
              </figure>
            );
          case "note": {
            const warning = block.tone === "warning";
            const Icon = warning ? AlertTriangle : Info;
            return (
              <div
                key={block.id}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm leading-relaxed ${
                  warning
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-zinc-200 bg-zinc-100 text-zinc-700"
                }`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="whitespace-pre-line">{block.text}</p>
              </div>
            );
          }
        }
      })}
    </div>
  );
}

export function ProductDescription({ raw }: { raw: string }) {
  const parsed = parseDescription(raw);
  if (parsed.kind === "empty") {
    return <p className="text-sm text-gray-500">No description yet.</p>;
  }
  if (parsed.kind === "legacy") {
    return (
      <div
        className="prose-gontop text-sm leading-relaxed text-gray-600"
        dangerouslySetInnerHTML={{ __html: parsed.html }}
      />
    );
  }
  return <DescriptionBlocks blocks={parsed.blocks} />;
}
