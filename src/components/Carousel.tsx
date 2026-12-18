"use client";

import { Children, useRef } from "react";
import { ChevronLeft, ChevronRight } from "./Icons";

/** Carrusel horizontal con scroll-snap: funciona con teclado, táctil y flechas. */
export function Carousel({ label, children }: { label: string; children: React.ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  const arrow = "absolute top-[38%] z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ink bg-white shadow-md hover:bg-ink hover:text-white md:flex";

  return (
    <div className="relative" role="region" aria-roledescription="carrusel" aria-label={label}>
      <button type="button" onClick={() => scroll(-1)} aria-label="Anterior" className={`${arrow} -left-4`}><ChevronLeft /></button>
      <ul ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {Children.map(children, (child) => (
          <li className="w-[62%] shrink-0 snap-start sm:w-[38%] md:w-[30%] lg:w-[23%]">{child}</li>
        ))}
      </ul>
      <button type="button" onClick={() => scroll(1)} aria-label="Siguiente" className={`${arrow} -right-4`}><ChevronRight /></button>
    </div>
  );
}
