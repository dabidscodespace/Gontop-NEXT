"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Banner = {
  id: number;
  title: string;
  description: string;
  image: string;
  link: string | null;
};

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const next = useCallback(() => {
    setIndex((current) => (banners.length ? (current + 1) % banners.length : 0));
  }, [banners.length]);

  useEffect(() => {
    if (banners.length < 2 || paused) return;
    const timer = window.setInterval(next, 5000);
    return () => window.clearInterval(timer);
  }, [banners.length, next, paused]);

  if (banners.length === 0) return null;

  return (
    // Breaks out of the page container so neighbouring slides peek in at the viewport edges.
    <div
      className="ml-[calc(50%-50vw)] w-screen"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative overflow-hidden">
        <div
          className="banner-track ml-[50%] flex items-start transition-transform duration-700 ease-in-out"
          style={{
            transform: `translateX(calc(var(--slide-w) * -0.5 - ${index} * (var(--slide-w) + var(--slide-gap))))`,
          }}
        >
          {banners.map((banner, slideIndex) => {
            const active = slideIndex === index;
            const image = (
              <img
                src={banner.image}
                alt={banner.title || "GONTOP promotion"}
                className="block h-auto w-full rounded-xl"
                loading="lazy"
                decoding="async"
              />
            );

            return (
              <div
                key={banner.id}
                className={`w-[var(--slide-w)] flex-none transition-opacity duration-700 ${
                  active ? "opacity-100" : "cursor-pointer opacity-40"
                }`}
                style={{ marginRight: slideIndex < banners.length - 1 ? "var(--slide-gap)" : undefined }}
                onClick={active ? undefined : () => setIndex(slideIndex)}
              >
                {active && banner.link ? (
                  banner.link.startsWith("http") ? (
                    <a href={banner.link} target="_blank" rel="noreferrer">
                      {image}
                    </a>
                  ) : (
                    <Link href={banner.link}>{image}</Link>
                  )
                ) : (
                  image
                )}
              </div>
            );
          })}
        </div>

        {banners.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            {banners.map((banner, dotIndex) => (
              <button
                key={banner.id}
                onClick={() => setIndex(dotIndex)}
                aria-label={`Go to banner ${dotIndex + 1}`}
                className={`h-2 rounded-full transition-all ${
                  dotIndex === index ? "w-6 bg-white" : "w-2 bg-white/50"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
