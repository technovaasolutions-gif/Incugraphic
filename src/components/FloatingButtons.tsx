"use client";

import { useEffect, useState } from "react";
import { ChatIcon, ChevronUp } from "./Icons";

export function FloatingButtons({ whatsapp }: { whatsapp: string }) {
  const [showTop, setShowTop] = useState(false);
  const [bubble, setBubble] = useState(true);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {whatsapp && (
        <div className="fixed bottom-4 left-4 z-40 flex items-end gap-2">
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label="Escríbenos por WhatsApp"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white shadow-lg ring-2 ring-white hover:scale-105">
            <ChatIcon className="h-7 w-7" />
          </a>
          {bubble && (
            <div className="relative hidden max-w-48 rounded-lg border border-line bg-white p-2 pr-6 text-xs shadow-md sm:block" role="note">
              ¡Hola! ¿En qué podemos ayudarte?
              <button type="button" onClick={() => setBubble(false)} aria-label="Cerrar mensaje" className="absolute top-0.5 right-1.5 text-base leading-none text-muted hover:text-ink">×</button>
            </div>
          )}
        </div>
      )}
      <button type="button" aria-label="Volver arriba" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`fixed right-4 bottom-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-ink bg-white shadow-md transition hover:bg-ink hover:text-white ${showTop ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <ChevronUp />
      </button>
    </>
  );
}
