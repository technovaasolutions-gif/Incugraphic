import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { subtotalOf } from "@/lib/pricing";
import { loadCart } from "@/server/cart";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata: Metadata = { title: "Finalizar pedido", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const lines = await loadCart();
  if (lines.length === 0) redirect("/carrito");
  const zones = await db.shippingZone.findMany({ orderBy: { sortOrder: "asc" } });

  return (
    <div>
      <h1 className="font-display mb-6 text-3xl font-extrabold">Finalizar pedido</h1>
      <CheckoutForm zones={zones} subtotal={subtotalOf(lines)} />
    </div>
  );
}
