import { describe, expect, it } from "vitest";
import { couponDiscount, discountPercent, orderTotals, shippingCost, subtotalOf } from "@/lib/pricing";

const coupon = (over = {}) => ({
  percentOff: null, amountOff: null, minSubtotal: 0, active: true, expiresAt: null, ...over,
});

describe("pricing", () => {
  it("suma subtotal por cantidad", () => {
    expect(subtotalOf([{ unitPrice: 15000, quantity: 2 }, { unitPrice: 8000, quantity: 1 }])).toBe(38000);
  });

  it("aplica cupón porcentual redondeando hacia abajo", () => {
    expect(couponDiscount(coupon({ percentOff: 10 }), 12345)).toBe(1234);
  });

  it("el descuento fijo nunca supera el subtotal", () => {
    expect(couponDiscount(coupon({ amountOff: 50000 }), 20000)).toBe(20000);
  });

  it("ignora cupones inactivos, vencidos o bajo el mínimo", () => {
    expect(couponDiscount(coupon({ percentOff: 10, active: false }), 10000)).toBe(0);
    expect(couponDiscount(coupon({ percentOff: 10, expiresAt: new Date("2020-01-01") }), 10000)).toBe(0);
    expect(couponDiscount(coupon({ percentOff: 10, minSubtotal: 50000 }), 10000)).toBe(0);
    expect(couponDiscount(null, 10000)).toBe(0);
  });

  it("envío gratis al superar el umbral, después del descuento", () => {
    const zone = { price: 9000, freeOver: 100000 };
    expect(shippingCost(zone, 99999)).toBe(9000);
    expect(shippingCost(zone, 100000)).toBe(0);
    expect(shippingCost({ price: 9000, freeOver: null }, 1e9)).toBe(9000);
  });

  it("calcula el total completo", () => {
    const t = orderTotals(
      [{ unitPrice: 20000, quantity: 3 }],
      coupon({ percentOff: 10 }),
      { price: 9000, freeOver: 100000 },
    );
    expect(t).toEqual({ subtotal: 60000, discount: 6000, shipping: 9000, total: 63000 });
  });
});

describe("discountPercent", () => {
  it("calcula el porcentaje redondeado", () => {
    expect(discountPercent(38000, 45000)).toBe(16);
    expect(discountPercent(8000, 10000)).toBe(20);
  });
  it("es 0 sin precio anterior o si no es mayor al actual", () => {
    expect(discountPercent(8000, null)).toBe(0);
    expect(discountPercent(8000, undefined)).toBe(0);
    expect(discountPercent(8000, 8000)).toBe(0);
    expect(discountPercent(8000, 5000)).toBe(0);
  });
});
