import { describe, expect, it } from "vitest";
import { siteUrlProblem } from "@/server/flow";
import { decideFlowPayment, isValidFlowToken, makeCommerceOrder, parseCommerceOrder, signFlowParams, stringToSign } from "@/lib/flow";

describe("firma de Flow", () => {
  it("arma la cadena como en la documentación: nombres ordenados y nombre+valor", () => {
    expect(stringToSign({ apiKey: "XXXX-XXXX-XXXX", currency: "CLP", amount: 5000 })).toBe("amount5000apiKeyXXXX-XXXX-XXXXcurrencyCLP");
  });
  it("coincide con el valor calculado de forma independiente (ejemplo oficial apiKey+token)", () => {
    expect(signFlowParams({ apiKey: "1F90971E-8276-4715-97FF-2BLG5030EE3B", token: "AJ089FF5467367" }, "my secret"))
      .toBe("191947b8253f1b615adeda260fab7d8c8cc0507b22e19d4742baa00b0e464d44");
  });
  it("firma una orden completa y no incluye el propio parámetro s", () => {
    const p = { apiKey: "KEY", commerceOrder: "12-abc", subject: "Pedido #12 — Incugraphic", currency: "CLP", amount: 53800, email: "ana@example.com",
      urlConfirmation: "https://t.cl/api/webhooks/flow", urlReturn: "https://t.cl/api/flow/return", paymentMethod: 9 };
    const sig = signFlowParams(p, "sec");
    expect(sig).toBe("97363483a4d2e8e02a7efb6380f1acdd775647ca15532f119e1ef65760e90838");
    expect(signFlowParams({ ...p, s: "otra-firma" }, "sec")).toBe(sig);
  });
  it("cualquier cambio en un valor cambia la firma", () => {
    const base = { apiKey: "K", amount: 1000 };
    expect(signFlowParams({ ...base, amount: 1001 }, "s")).not.toBe(signFlowParams(base, "s"));
  });
});

describe("commerceOrder", () => {
  it("ida y vuelta, y rechaza formatos raros", () => {
    expect(makeCommerceOrder(42, "k3f9a")).toBe("42-k3f9a");
    expect(parseCommerceOrder("42-k3f9a")).toBe(42);
    for (const bad of ["42", "x-42", "42-", "42-a b", "", null, 42, "999999999999-aa", "42-aaaaaaaaaaaaaaaaaaaa"]) expect(parseCommerceOrder(bad)).toBeNull();
  });
});

const order = { number: 7, total: 53800, status: "PENDING_PAYMENT" };
const st = (over = {}) => ({ status: 2, amount: 53800, currency: "CLP", commerceOrder: "7-abc123", ...over });

describe("decideFlowPayment", () => {
  it("marca pagado sólo si estado 2, monto, moneda y pedido coinciden", () => {
    expect(decideFlowPayment(st(), order, "CLP")).toEqual({ action: "mark_paid", outcome: "paid" });
    expect(decideFlowPayment(st({ amount: "53800" }), order, "clp").action).toBe("mark_paid");
  });
  it("es idempotente: un pedido ya pagado no se vuelve a procesar", () => {
    const r = decideFlowPayment(st(), { ...order, status: "PAID" }, "CLP");
    expect(r).toMatchObject({ action: "ignore", outcome: "paid" });
  });
  it("detecta monto, moneda y pedido manipulados o inexistentes", () => {
    expect(decideFlowPayment(st({ amount: 100 }), order, "CLP").action).toBe("mismatch");
    expect(decideFlowPayment(st({ currency: "USD" }), order, "CLP").action).toBe("mismatch");
    expect(decideFlowPayment(st({ commerceOrder: "8-abc123" }), order, "CLP").action).toBe("mismatch");
    expect(decideFlowPayment(st({ commerceOrder: "basura" }), order, "CLP").action).toBe("mismatch");
    expect(decideFlowPayment(st(), null, "CLP").action).toBe("mismatch");
  });
  it("pendiente, rechazado y anulado no marcan nada", () => {
    expect(decideFlowPayment(st({ status: 1 }), order, "CLP")).toMatchObject({ action: "ignore", outcome: "pending" });
    expect(decideFlowPayment(st({ status: 3 }), order, "CLP")).toMatchObject({ action: "ignore", outcome: "rejected" });
    expect(decideFlowPayment(st({ status: 4 }), order, "CLP")).toMatchObject({ action: "ignore", outcome: "cancelled" });
    expect(decideFlowPayment(st({ status: 99 }), order, "CLP")).toMatchObject({ action: "ignore", outcome: "unknown" });
  });
});

describe("token de Flow", () => {
  it("acepta sólo alfanuméricos de largo razonable", () => {
    expect(isValidFlowToken("33373581FC32576FAF33C46FC6454B1FFEBD7E1H")).toBe(true);
    for (const bad of ["", "abc", "a b c d e f g h", "../../etc/passwd", "x".repeat(200), null, undefined, 12345678]) expect(isValidFlowToken(bad)).toBe(false);
  });
});

describe("dirección pública para Flow", () => {
  it("acepta sólo https público; rechaza localhost, http y valores inválidos", () => {
    expect(siteUrlProblem("https://tienda.example.cl")).toBeNull();
    expect(siteUrlProblem("https://charming-olivedrab-hyena-93.hostingersite.com")).toBeNull();
    for (const bad of ["http://tienda.example.cl", "https://localhost:3000", "http://localhost:3000", "https://127.0.0.1", "no es url", ""]) expect(siteUrlProblem(bad)).toBeTruthy();
  });
});
