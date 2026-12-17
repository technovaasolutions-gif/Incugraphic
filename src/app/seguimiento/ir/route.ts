import { NextResponse } from "next/server";

export function GET(req: Request) {
  const url = new URL(req.url);
  const number = (url.searchParams.get("number") ?? "").replace(/\D/g, "");
  const email = (url.searchParams.get("e") ?? "").trim();
  if (!number) return NextResponse.redirect(new URL("/seguimiento", url), 303);
  return NextResponse.redirect(new URL(`/pedido/${number}?e=${encodeURIComponent(email)}`, url), 303);
}
