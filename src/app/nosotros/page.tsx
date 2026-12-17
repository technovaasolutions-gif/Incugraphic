import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/config";

export const metadata: Metadata = { title: "Nosotros y preguntas frecuentes" };

const FAQ: [string, string][] = [
  ["¿Cómo funciona la personalización?", "Eliges el producto, escribes tu texto y subes tu imagen. Tras el pago preparamos una prueba de diseño y te la enviamos para que la apruebes o pidas cambios. Sólo producimos cuando la apruebas."],
  ["¿Qué calidad debe tener mi imagen?", "Mientras más grande, mejor. En cada producto te indicamos los píxeles recomendados y te avisamos si tu imagen es pequeña. Aceptamos PNG, JPG y WebP de hasta 8 MB."],
  ["¿Cuánto demora mi pedido?", "Producimos en pocos días hábiles después de aprobar la prueba. El envío tarda 1-2 días en la ciudad principal y 3-5 días en el resto del país."],
  ["¿Hacen pedidos al por mayor o para empresas?", "Sí. Escríbenos por WhatsApp con la cantidad y el diseño y te cotizamos."],
  ["¿Cómo pido una figura?", "Las figuras se hacen bajo cotización. Usa el formulario de cotización con tu idea y una imagen de referencia."],
];

export default function About() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-extrabold">Nosotros</h1>
      <p className="mt-3 text-muted">
        En {SITE_NAME} convertimos tus ideas en agendas, llaveros, figuras, vasos y tazas únicos. Cuidamos cada detalle para que el resultado se parezca a lo que imaginaste.
      </p>
      <h2 className="font-display mt-10 text-2xl font-bold">Preguntas frecuentes</h2>
      <div className="mt-4 space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card p-4">
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-2 text-sm text-muted">{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
