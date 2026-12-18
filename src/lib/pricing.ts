export type PricedLine = { unitPrice: number; quantity: number };

export type CouponInput = {
  percentOff: number | null;
  amountOff: number | null;
  minSubtotal: number;
  active: boolean;
  expiresAt: Date | null;
};

export type ZoneInput = { price: number; freeOver: number | null };

export const unitPrice = (basePrice: number, priceDelta = 0) => basePrice + priceDelta;

export function subtotalOf(lines: PricedLine[]): number {
  return lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
}

/** Devuelve el descuento aplicable (0 si el cupón no es válido). Nunca supera el subtotal. */
export function couponDiscount(coupon: CouponInput | null, subtotal: number, now = new Date()): number {
  if (!coupon || !coupon.active) return 0;
  if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) return 0;
  if (subtotal < coupon.minSubtotal) return 0;
  const raw = coupon.percentOff
    ? Math.floor((subtotal * coupon.percentOff) / 100)
    : (coupon.amountOff ?? 0);
  return Math.max(0, Math.min(raw, subtotal));
}

export function shippingCost(zone: ZoneInput, subtotalAfterDiscount: number): number {
  return zone.freeOver !== null && subtotalAfterDiscount >= zone.freeOver ? 0 : zone.price;
}

export function orderTotals(lines: PricedLine[], coupon: CouponInput | null, zone: ZoneInput) {
  const subtotal = subtotalOf(lines);
  const discount = couponDiscount(coupon, subtotal);
  const shipping = shippingCost(zone, subtotal - discount);
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

/** Porcentaje de descuento entero entre el precio anterior y el actual; 0 si no hay oferta. */
export function discountPercent(basePrice: number, compareAtPrice: number | null | undefined): number {
  if (!compareAtPrice || compareAtPrice <= basePrice) return 0;
  return Math.round((1 - basePrice / compareAtPrice) * 100);
}
