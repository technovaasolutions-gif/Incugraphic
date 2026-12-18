"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "./Icons";

type Slide = { kicker: string; title: string; text: string; cta: string; href: string; tone: "dark" | "light" };

const SLIDES: Slide[] = [
  { kicker: "Hecho a tu medida", title: "Dale tu estilo a cada detalle", text: "Agendas, llaveros, vasos y tazas con tu nombre, tu logo o tu foto.", cta: "Ver catálogo", href: "/catalogo", tone: "dark" },
  { kicker: "Sin sorpresas", title: "Aprueba tu diseño antes de producir", text: "Te enviamos una prueba y sólo producimos cuando tú la apruebas.", cta: "Cómo funciona", href: "/nosotros", tone: "light" },
  { kicker: "Piezas únicas", title: "¿Quieres una figura a pedido?", text: "Cuéntanos tu idea y te cotizamos precio y tiempo de entrega.", cta: "Cotizar figura", href: "/cotizar", tone: "dark" },
];

const INTERVAL_MS = 6500;

export function HeroSlider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setInterval(() => {
      if (!paused && !reduced.current) setIndex((i) => (i + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const go = (i: number) => setIndex((i + SLIDES.length) % SLIDES.length);
  const arrow = "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-current bg-transparent hover:bg-white/15 sm:flex";

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Destacados"
      className="relative overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="grid">
        {SLIDES.map((s, i) => {
          const dark = s.tone === "dark";
          return (
            <div
              key={s.title}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${i + 1} de ${SLIDES.length}`}
              aria-hidden={i !== index}
              className={`relative col-start-1 row-start-1 flex min-h-[420px] items-center transition-opacity duration-700 sm:min-h-[480px] ${dark ? "bg-ink text-white" : "bg-neutral-100 text-ink"} ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              {/* decoración geométrica en CSS puro */}
              <div aria-hidden className={`absolute -right-24 -bottom-24 h-[26rem] w-[26rem] rounded-full border-[28px] ${dark ? "border-white/10" : "border-ink/10"}`} />
              <div aria-hidden className={`absolute top-10 right-24 hidden h-40 w-40 md:block ${dark ? "bg-[radial-gradient(circle,rgba(255,255,255,.35)_1.5px,transparent_1.5px)]" : "bg-[radial-gradient(circle,rgba(0,0,0,.3)_1.5px,transparent_1.5px)]"} [background-size:14px_14px]`} />
              <div className="relative mx-auto w-full max-w-6xl px-6 sm:px-16">
                <p className="text-xs font-semibold tracking-[0.3em] uppercase opacity-80">{s.kicker}</p>
                <h2 className="font-display mt-3 max-w-2xl text-4xl leading-[1.05] font-extrabold sm:text-6xl">{s.title}</h2>
                <p className="mt-4 max-w-md text-base opacity-80 sm:text-lg">{s.text}</p>
                <Link href={s.href} tabIndex={i === index ? 0 : -1} className={`btn mt-7 ${dark ? "bg-white text-ink hover:bg-neutral-200" : "btn-primary"}`}>{s.cta}</Link>
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" onClick={() => go(index - 1)} aria-label="Diapositiva anterior" className={`${arrow} left-4 text-white mix-blend-difference`}><ChevronLeft /></button>
      <button type="button" onClick={() => go(index + 1)} aria-label="Diapositiva siguiente" className={`${arrow} right-4 text-white mix-blend-difference`}><ChevronRight /></button>

      <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center gap-2 mix-blend-difference">
        {SLIDES.map((s, i) => (
          <button key={s.title} type="button" onClick={() => setIndex(i)} aria-label={`Ir a la diapositiva ${i + 1}`} aria-current={i === index}
            className={`h-2.5 rounded-full bg-white transition-all ${i === index ? "w-7" : "w-2.5 opacity-60"}`} />
        ))}
      </div>
    </section>
  );
}
