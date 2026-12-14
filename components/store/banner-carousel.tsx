"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Banner = {
  id: number;
  title: string;
  description: string;
  image: string;
  link: string | null;
};


export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const count = banners.length;
  // Three copies keep a neighbour on both sides of the active slide, even with a single banner.
  const slides = [...banners, ...banners, ...banners];
  const [position, setPosition] = useState(count);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => setPosition((current) => current + 1), 5000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  // Once the track has moved onto an outer copy, jump silently to the matching slide in the middle copy.
  // A timer (not transitionend) keeps this reliable even when the tab is in the background.
  useEffect(() => {
    if (position >= count && position < count * 2) return;
    const middle = ((position % count) + count) % count + count;
    const timer = window.setTimeout(() => {
      setAnimate(false);
      setPosition(middle);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [position, count]);

  // Re-enable the slide transition once a silent jump has been committed.
  useEffect(() => {
    if (animate) return;
    const frame = window.requestAnimationFrame(() => setAnimate(true));
    return () => window.cancelAnimationFrame(frame);
  }, [animate]);

  if (count === 0) return null;

  const activeIndex = ((position % count) + count) % count;

  return (
    <div
      // Phones: one full-width banner. Desktop: active slide centred with neighbours peeking in on both sides.
      className="relative aspect-[600/243] w-full overflow-hidden rounded-xl [--slide-left:0%] [--slide-step:100%] md:aspect-[3.25] md:[--slide-left:12%] md:[--slide-step:78%]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className={`absolute inset-0 ${animate ? "transition-transform duration-700 ease-in-out" : ""}`}
        style={{ transform: `translateX(calc(var(--slide-step) * ${-position}))` }}
      >
        {slides.map((banner, slideIndex) => {
          const isActive = slideIndex === position;
          const image = (
            <img
              src={banner.image}
              alt={banner.title || "GONTOP promotion"}
              className="h-full w-full object-cover"
              loading="eager"
            />
          );

          return (
            <div
              key={`${banner.id}-${slideIndex}`}
              aria-hidden={!isActive}
              className={`absolute top-0 aspect-[600/243] w-full overflow-hidden rounded-xl md:w-[76%] ${
                animate ? "transition-opacity duration-700" : ""
              } ${
                isActive ? "opacity-100" : "cursor-pointer md:opacity-45"
              }`}
              style={{ left: `calc(var(--slide-left) + ${slideIndex} * var(--slide-step))` }}
              onClick={isActive ? undefined : () => setPosition(slideIndex)}
            >
              {isActive && banner.link ? (
                banner.link.startsWith("http") ? (
                  <a href={banner.link} target="_blank" rel="noreferrer" className="block h-full w-full">
                    {image}
                  </a>
                ) : (
                  <Link href={banner.link} className="block h-full w-full">
                    {image}
                  </Link>
                )
              ) : (
                image
              )}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2">
          {banners.map((banner, dotIndex) => (
            <button
              key={banner.id}
              onClick={() => setPosition(count + dotIndex)}
              aria-label={`Go to banner ${dotIndex + 1}`}
              className={`h-2 rounded-full transition-all ${
                dotIndex === activeIndex ? "w-6 bg-white" : "w-2 bg-white/50"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
