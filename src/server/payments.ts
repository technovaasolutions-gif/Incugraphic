/**
 * Abstracción de pasarela de pago. El MVP usa pago manual (transferencia / WhatsApp)
 * y el administrador marca el pedido como pagado. Para Stripe o Mercado Pago se
 * implementa otro `PaymentProvider` y su webhook (idempotente por paymentRef).
 */
export type PaymentInstructions = { provider: string; title: string; lines: string[] };

export interface PaymentProvider {
  id: string;
  instructions(order: { number: number; total: number }): PaymentInstructions;
}

export const manualProvider: PaymentProvider = {
  id: "manual",
  instructions: (order) => ({
    provider: "manual",
    title: "Cómo pagar tu pedido",
    lines: [
      `Indica el número de pedido #${order.number} al hacer la transferencia.`,
      process.env.PAYMENT_INSTRUCTIONS ??
        "Te escribiremos por correo o WhatsApp con los datos de pago. Empezamos a trabajar tu diseño al confirmar el pago.",
    ],
  }),
};

export const paymentProvider: PaymentProvider = manualProvider;
