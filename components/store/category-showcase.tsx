"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ProductGrid } from "@/components/store/product-card";
import { CategoryProductsModal } from "@/components/store/variant-modal";
import type {
  HomeCard,
  PopularCategory,
  StoreCategory,
} from "@/lib/services/catalog";

const POPULAR_SECTION_ID = "popular-games";

const PILL_BASE =
  "flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-bold shadow-sm transition-all sm:px-5 sm:py-2 sm:text-sm";
const PILL_ACTIVE = `${PILL_BASE} border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/30`;
const PILL_IDLE = `${PILL_BASE} border-gray-200 bg-white text-gray-700 hover:border-orange-400 hover:text-orange-500`;

type Section = { id: string; name: string };

/**
 * Sticky pill bar plus one in-page section per category. Popular Games comes first: its cards
 * open a modal of the category's products. Every other section shows product cards that link
 * straight to product pages.
 */
export function CategoryShowcase({
  categories,
  popularCategories,
}: {
  categories: StoreCategory[];
  popularCategories: PopularCategory[];
}) {
  const visible = categories.filter((category) => category.items.length > 0);
  const sections: Section[] = [
    ...(popularCategories.length > 0
      ? [{ id: POPULAR_SECTION_ID, name: "Popular Games" }]
      : []),
    ...visible.map((category) => ({
      id: `category-${category.slug}`,
      name: category.name,
    })),
  ];
  const sectionKey = sections.map((section) => section.id).join("|");

  const [activeId, setActiveId] = useState<string | null>(
    sections[0]?.id ?? null,
  );
  const navRef = useRef<HTMLDivElement>(null);
  const [openCategoryId, setOpenCategoryId] = useState<number | null>(null);

  const popularCards = useMemo<HomeCard[]>(
    () =>
      popularCategories.map((category) => ({
        id: category.id,
        name: category.name,
        image: category.image,
        href: "#",
        stockStatus: "instock",
        stockQuantity: null,
        productCount: category.products.length,
      })),
    [popularCategories],
  );
  const openCategory =
    popularCategories.find((category) => category.id === openCategoryId) ??
    null;

  useEffect(() => {
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        // The band between the sticky bars and 60% of the viewport decides the active section.
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: "-130px 0px -60% 0px" },
    );
    sections.forEach((section) => {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionKey]);

  useEffect(() => {
    // Keep the active pill visible when the bar scrolls horizontally on mobile.
    const pill =
      navRef.current?.querySelector<HTMLElement>(`[data-active="true"]`);
    pill?.scrollIntoView({
      inline: "nearest",
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeId]);

  if (sections.length === 0) {
    return (
      <section>
        <div className="mx-auto max-w-6xl px-3">
          <div className="py-6 lg:py-8">
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white/70 py-16 text-center">
              <p className="text-sm font-medium text-gray-600">
                No games available yet.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Categories you add in the admin panel will appear here.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <nav className="sticky top-16 z-40 py-1">
        <div className="mx-auto max-w-6xl overflow-hidden px-3">
          <div
            ref={navRef}
            className="no-scrollbar flex snap-x scroll-px-3 gap-2 overflow-x-auto sm:gap-3"
          >
            {sections.map((section) => {
              const active = section.id === activeId;
              return (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  data-active={active}
                  aria-current={active ? "true" : undefined}
                  onClick={(event) => {
                    const el = document.getElementById(section.id);
                    if (!el) return;
                    event.preventDefault();
                    setActiveId(section.id);
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                    window.history.replaceState(null, "", `#${section.id}`);
                  }}
                  className={active ? PILL_ACTIVE : PILL_IDLE}
                >
                  {section.name}
                </a>
              );
            })}
          </div>
        </div>
      </nav>

      <section>
        <div className="mx-auto max-w-6xl px-3">
          <div className="py-6 lg:py-8">
            {popularCategories.length > 0 && (
              <div id={POPULAR_SECTION_ID} className="scroll-mt-32 pb-10">
                <SectionHeading
                  name="Popular Games"
                  subtitle="Top picks, ready to top up"
                />
                <CollapsibleGrid
                  products={popularCards}
                  onOpen={(card) => setOpenCategoryId(card.id)}
                />
              </div>
            )}
            {visible.map((category) => (
              <div
                key={category.id}
                id={`category-${category.slug}`}
                className="scroll-mt-32 pb-10 last:pb-0"
              >
                <SectionHeading
                  name={category.name}
                  subtitle={category.subtitle}
                />
                <CollapsibleGrid products={category.items} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {openCategory && (
        <CategoryProductsModal
          title={openCategory.name}
          image={openCategory.image}
          products={openCategory.products}
          onClose={() => setOpenCategoryId(null)}
        />
      )}
    </>
  );
}

const MOBILE_LIMIT = 6;
const DESKTOP_LIMIT = 12;

/** Shows 6 cards on mobile and 12 on desktop, with a "View more" toggle when there are more. */
function CollapsibleGrid({
  products,
  onOpen,
}: {
  products: HomeCard[];
  onOpen?: (product: HomeCard) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const count = products.length;
  if (count === 0) return null;
  // Button shows on mobile once there are more than 6 cards, and on desktop once there are more than 12.
  const buttonClass =
    count > DESKTOP_LIMIT ? "" : count > MOBILE_LIMIT ? "md:hidden" : "hidden";
  return (
    <>
      <ProductGrid
        products={products}
        onOpen={onOpen}
        collapse={{
          mobile: MOBILE_LIMIT,
          desktop: DESKTOP_LIMIT,
          expanded,
        }}
      />
      <div className={`mt-6 justify-center ${buttonClass} flex`}>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="flex items-center justify-center gap-1.5 rounded-full border border-orange-400 bg-white px-4 py-1.5 text-xs font-bold text-orange-500 shadow-sm transition hover:bg-orange-500 hover:text-white md:px-6 md:py-2.5 md:text-sm"
        >
          {expanded ? "Show less" : "View more"}
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform md:h-4 md:w-4 ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      </div>
    </>
  );
}

function SectionHeading({
  name,
  subtitle,
}: {
  name: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6 flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 md:h-10 md:w-10">
        <img src="/fire.gif" alt="" className="h-5 w-5 md:h-6 md:w-6" />
      </span>
      <div className="min-w-0">
        <h2 className="font-sans text-base font-bold leading-tight text-gray-800 sm:text-lg md:text-xl lg:text-2xl">
          {name}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">{subtitle}</p>
        )}
      </div>
      <div className="h-px flex-1 bg-gradient-to-r from-orange-300 to-transparent" />
    </div>
  );
}
