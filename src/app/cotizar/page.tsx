import type { Metadata } from "next";
import { QuoteForm } from "@/components/QuoteForm";

export const metadata: Metadata = { title: "Cotizar una figura", description: "Cuéntanos tu idea y te enviamos una cotización." };

export default async function QuotePage({ searchParams }: { searchParams: Promise<{ producto?: string }> }) {
  const productId = (await searchParams).producto;
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-3xl font-extrabold">Cotiza tu figura</h1>
      <p className="mt-2 mb-6 text-muted">Cada figura es única. Cuéntanos qué necesitas y te respondemos con precio y tiempo de entrega.</p>
      <QuoteForm productId={productId} />
    </div>
  );
}
