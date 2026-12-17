export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "IN_DESIGN",
  "AWAITING_APPROVAL",
  "IN_PRODUCTION",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatusValue, string> = {
  PENDING_PAYMENT: "Pendiente de pago",
  PAID: "Pagado",
  IN_DESIGN: "En diseño",
  AWAITING_APPROVAL: "Esperando tu aprobación",
  IN_PRODUCTION: "En producción",
  SHIPPED: "Enviado",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

/** Transiciones permitidas desde el panel. Cancelar es posible hasta antes del envío. */
const NEXT: Record<OrderStatusValue, OrderStatusValue[]> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["IN_DESIGN", "CANCELLED"],
  IN_DESIGN: ["AWAITING_APPROVAL", "CANCELLED"],
  AWAITING_APPROVAL: ["IN_DESIGN", "IN_PRODUCTION", "CANCELLED"],
  IN_PRODUCTION: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const nextStatuses = (from: OrderStatusValue) => NEXT[from];
export const canTransition = (from: OrderStatusValue, to: OrderStatusValue) => NEXT[from].includes(to);
