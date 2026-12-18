import { describe, expect, it } from "vitest";
import { decideStripePayment, toStripeAmount } from "@/lib/stripe-amount";

const order = { number: 7, total: 53800, status: "PENDING_PAYMENT" };
const session = (over = {}) => ({
  payment_status: "paid", amount_total: 5_380_000, currency: "cop", metadata: { orderNumber: "7" }, ...over,
});

describe("toStripeAmount", () => {
  it("multiplica por 100 en monedas con decimales (COP, USD)", () => {
    expect(toStripeAmount(53800, "COP")).toBe(5_380_000);
    expect(toStripeAmount(25, "usd")).toBe(2500);
  });
  it("no multiplica en monedas sin decimales", () => {
    expect(toStripeAmount(5000, "JPY")).toBe(5000);
    expect(toStripeAmount(5000, "clp")).toBe(5000);
  });
});

describe("decideStripePayment", () => {
  it("marca como pagado cuando todo coincide", () => {
    expect(decideStripePayment(session(), order, "COP")).toEqual({ action: "mark_paid" });
  });
  it("ignora pagos no confirmados (p. ej. unpaid)", () => {
    expect(decideStripePayment(session({ payment_status: "unpaid" }), order, "COP").action).toBe("ignore");
  });
  it("es idempotente: un pedido ya pagado se ignora", () => {
    expect(decideStripePayment(session(), { ...order, status: "PAID" }, "COP").action).toBe("ignore");
  });
  it("detecta monto, moneda, número o pedido inconsistentes", () => {
    expect(decideStripePayment(session({ amount_total: 100 }), order, "COP").action).toBe("mismatch");
    expect(decideStripePayment(session({ currency: "usd" }), order, "COP").action).toBe("mismatch");
    expect(decideStripePayment(session({ metadata: { orderNumber: "8" } }), order, "COP").action).toBe("mismatch");
    expect(decideStripePayment(session({ metadata: null }), order, "COP").action).toBe("mismatch");
    expect(decideStripePayment(session(), null, "COP").action).toBe("mismatch");
  });
});

describe("cobro en CLP (moneda por defecto, sin decimales)", () => {
  it("el monto de Stripe es igual al total del pedido, sin multiplicar", () => {
    const clpSession = { payment_status: "paid", amount_total: 53800, currency: "clp", metadata: { orderNumber: "7" } };
    expect(decideStripePayment(clpSession, order, "CLP")).toEqual({ action: "mark_paid" });
  });
  it("rechaza si Stripe cobró 100 veces más (error típico de decimales)", () => {
    const wrong = { payment_status: "paid", amount_total: 5_380_000, currency: "clp", metadata: { orderNumber: "7" } };
    expect(decideStripePayment(wrong, order, "CLP").action).toBe("mismatch");
  });
});

