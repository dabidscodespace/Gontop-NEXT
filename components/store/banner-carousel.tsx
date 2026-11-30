"use client";

import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { cn } from "@/lib/utils";

type Banner = {
  id: number;
  title: string;
  description: string;
  image: string;
  link: string | null;
};

type HeroProduct = {
  id: number;
  name: string;
  image: string | null;
  href: string;
};

const PRODUCT_SLOTS = 6;
const SLOT_POSITIONS = [
  "-rotate-2 translate-y-2",
  "rotate-2 -translate-y-1",
  "-rotate-1 translate-y-3",
  "rotate-2 -translate-y-2",
  "-rotate-2 translate-y-1",
  "rotate-1 -translate-y-3",
];

function chooseProducts(products: HeroProduct[], random = false) {
  const withImages = products.filter((product) => Boolean(product.image));
  if (withImages.length === 0) return [];
  const pool = [...withImages];
  if (random) {
    for (let index = pool.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [pool[index], pool[other]] = [pool[other], pool[index]];
    }
  }
  return Array.from({ length: PRODUCT_SLOTS }, (_, index) => pool[index] ?? null);
}

export function BannerCarousel({
  banners,
  products,
  storeName,
  catalogueHref,
}: {
  banners: Banner[];
  products: HeroProduct[];
  storeName: string;
  catalogueHref: string;
}) {
  const slideCount = banners.length + 1;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [productRound, setProductRound] = useState(0);
  const [visibleProducts, setVisibleProducts] = useState(() => chooseProducts(products));
  const activeIndex = Math.min(index, slideCount - 1);

  const next = useCallback(() => {
    setIndex((current) => (Math.min(current, slideCount - 1) + 1) % slideCount);
  }, [slideCount]);

  const previous = useCallback(() => {
    setIndex((current) => (Math.min(current, slideCount - 1) - 1 + slideCount) % slideCount);
  }, [slideCount]);

  useEffect(() => {
    if (slideCount < 2 || paused) return;
    const timer = window.setInterval(next, 6500);
    return () => window.clearInterval(timer);
  }, [next, paused, slideCount]);

  useEffect(() => {
    if (paused || products.length === 0) return;
    const shuffle = () => {
      setVisibleProducts(chooseProducts(products, true));
      setProductRound((current) => current + 1);
    };
    shuffle();
    if (products.length < 2) return;
    const timer = window.setInterval(shuffle, 3200);
    return () => window.clearInterval(timer);
  }, [paused, products]);

  return (
    <div
      className="group/hero flex w-full flex-col items-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      aria-roledescription="carousel"
      aria-label="Storefront highlights"
    >
      <div className="relative w-full overflow-hidden rounded-2xl bg-[#151515] shadow-[0_18px_45px_rgba(18,18,18,0.22)] ring-1 ring-black/10">
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(.22,.8,.25,1)]"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          <BrandSlide
            storeName={storeName}
            products={visibleProducts}
            productRound={productRound}
            catalogueHref={catalogueHref}
          />

          {banners.map((banner, bannerIndex) => {
            const image = (
              <>
                <img
                  src={banner.image}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl md:hidden"
                  loading="lazy"
                  decoding="async"
                />
                <img
                  src={banner.image}
                  alt={banner.title || `${storeName} promotion`}
                  className="relative h-full w-full object-contain md:object-cover"
                  loading={bannerIndex === 0 ? "eager" : "lazy"}
                  decoding="async"
                />
              </>
            );

            return (
              <div key={banner.id} className="relative h-[540px] w-full shrink-0 overflow-hidden bg-[#151515] sm:h-[340px] md:h-[320px] lg:h-[360px] xl:h-[380px]">
                {banner.link ? (
                  banner.link.startsWith("http") ? (
                    <a href={banner.link} target="_blank" rel="noreferrer" className="block h-full w-full">
                      {image}
                    </a>
                  ) : (
                    <Link href={banner.link} className="block h-full w-full">{image}</Link>
                  )
                ) : image}
              </div>
            );
          })}
        </div>

        {slideCount > 1 && (
          <>
            <button type="button" onClick={previous} aria-label="Previous banner" className="absolute left-2 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white/80 opacity-70 shadow-lg backdrop-blur transition hover:bg-black/60 hover:text-white focus:opacity-100 sm:left-3 sm:h-9 sm:w-9 sm:opacity-0 sm:group-hover/hero:opacity-100 sm:focus:opacity-100"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" onClick={next} aria-label="Next banner" className="absolute right-2 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white/80 opacity-70 shadow-lg backdrop-blur transition hover:bg-black/60 hover:text-white focus:opacity-100 sm:right-3 sm:h-9 sm:w-9 sm:opacity-0 sm:group-hover/hero:opacity-100 sm:focus:opacity-100"><ChevronRight className="h-4 w-4" /></button>
          </>
        )}
      </div>

      {slideCount > 1 && (
        <div className="mt-2 flex h-2 justify-center gap-2">
          {Array.from({ length: slideCount }, (_, dotIndex) => (
            <button
              key={dotIndex}
              type="button"
              onClick={() => setIndex(dotIndex)}
              aria-label={dotIndex === 0 ? `Go to ${storeName} showcase` : `Go to banner ${dotIndex}`}
              aria-current={dotIndex === activeIndex ? "true" : undefined}
              className={cn("h-1.5 rounded-sm bg-orange-500 transition-all", dotIndex === activeIndex ? "w-5 opacity-100" : "w-3.5 opacity-45 hover:opacity-75")}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BrandSlide({
  storeName,
  products,
  productRound,
  catalogueHref,
}: {
  storeName: string;
  products: Array<HeroProduct | null>;
  productRound: number;
  catalogueHref: string;
}) {
  return (
    <section className="relative h-[540px] w-full shrink-0 overflow-hidden bg-[#151515] text-white sm:h-[340px] md:h-[320px] lg:h-[360px] xl:h-[380px]" aria-label={`${storeName} game top-up store`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_45%,rgba(249,96,0,.28),transparent_34%),radial-gradient(circle_at_8%_110%,rgba(255,180,70,.16),transparent_40%)]" />
      <div className="pointer-events-none absolute -right-16 -top-32 h-80 w-80 rounded-full border-[56px] border-orange-500/10" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.055] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:32px_32px]" />
      <div className="pointer-events-none absolute -bottom-20 left-[44%] h-40 w-40 rotate-45 bg-orange-500/15 blur-3xl" />

      <div className="relative grid h-full grid-cols-1 content-center gap-5 px-5 py-6 sm:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] sm:items-center sm:gap-5 sm:px-8 sm:py-6 md:gap-7 md:px-10 lg:px-14">
        <div className="min-w-0 text-center sm:text-left">
          <div className="mx-auto inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 backdrop-blur-sm sm:mx-0">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 to-orange-600 text-[#151515]"><Sparkles className="h-2.5 w-2.5" /></span>
            <span className="truncate text-[8px] font-black uppercase tracking-[0.2em] text-white/65 sm:text-[10px]">{storeName} digital game store</span>
          </div>

          <h1 className="mt-3 break-words text-[2rem] font-black leading-[0.98] tracking-[-0.045em] text-white sm:mt-4 sm:text-4xl md:text-[2.4rem] lg:text-5xl">
            <span className="bg-gradient-to-r from-yellow-300 via-orange-400 to-orange-500 bg-clip-text text-transparent">{storeName}</span>
            <span className="block">Play more. Wait less.</span>
          </h1>
          <p className="mx-auto mt-3 max-w-md text-xs font-medium leading-relaxed text-white/55 sm:mx-0 sm:text-sm">
            Top up the games you love with a fast, secure and straightforward local checkout.
          </p>

          <div className="mt-3 hidden flex-wrap gap-x-3 gap-y-1.5 text-[10px] font-bold text-white/55 sm:flex sm:justify-start lg:mt-4">
            <span className="inline-flex items-center gap-1.5"><Zap className="h-3 w-3 text-orange-400" /> Fast delivery</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-orange-400" /> Secure checkout</span>
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-orange-400" /> Clear order tracking</span>
          </div>

          <Link href={catalogueHref} className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-[#ff7a22] px-3.5 text-[10px] font-black text-white shadow-[0_10px_28px_rgba(249,96,0,.28)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(249,96,0,.36)] sm:h-10 sm:px-4 sm:text-xs">
            Explore products <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative mx-auto w-full max-w-[340px] min-w-0 px-2 sm:max-w-none sm:px-3 lg:px-6">
          <div className="pointer-events-none absolute inset-1/4 rounded-full bg-orange-500/25 blur-3xl" />
          <div className="relative grid grid-cols-3 gap-1.5 sm:gap-3">
            {Array.from({ length: PRODUCT_SLOTS }, (_, slot) => {
              const product = products[slot];
              return (
                <div key={`${productRound}-${product?.id ?? "empty"}-${slot}`} className={SLOT_POSITIONS[slot]}>
                  {product ? (
                    <Link href={product.href} aria-label={`Shop ${product.name}`} className="store-hero-product group/product relative block aspect-square overflow-hidden rounded-xl border border-white/15 bg-white p-1 shadow-[0_12px_28px_rgba(0,0,0,.28)] transition duration-300 hover:z-10 hover:scale-105 hover:border-orange-300/70 sm:rounded-2xl sm:p-1.5" style={{ animationDelay: `${slot * 55}ms` }}>
                      <img src={product.image ?? ""} alt="" className="h-full w-full rounded-[9px] object-cover transition duration-500 group-hover/product:scale-105 sm:rounded-[12px]" loading="eager" decoding="async" />
                      <span className="absolute inset-x-1 bottom-1 hidden truncate rounded-b-[9px] bg-gradient-to-t from-black/85 to-transparent px-1.5 pb-1 pt-4 text-[8px] font-black text-white sm:block sm:inset-x-1.5 sm:bottom-1.5 sm:rounded-b-[12px]">{product.name}</span>
                    </Link>
                  ) : (
                    <div className="store-hero-product flex aspect-square items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.055] p-3 backdrop-blur-sm sm:rounded-2xl" style={{ animationDelay: `${slot * 55}ms` }}>
                      <img src="/logo-2.png" alt="" className="h-2/3 w-2/3 object-contain opacity-35 grayscale" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[7px] font-black uppercase tracking-[0.18em] text-white/30 sm:mt-3 sm:text-[9px]">Live picks · refreshed automatically</p>
        </div>
      </div>
    </section>
  );
}
