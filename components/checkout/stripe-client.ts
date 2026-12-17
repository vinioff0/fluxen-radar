"use client";

import { loadStripe, type Appearance } from "@stripe/stripe-js";

/**
 * Stripe no navegador: só a chave PUBLICÁVEL (pk_...). Os campos do cartão são iframes da Stripe:
 * número, validade e CVC nunca passam pelo servidor do Radar.
 */
const KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

export const stripeEnabled = KEY.startsWith("pk_");
export const stripeTestMode = KEY.startsWith("pk_test_");
export const stripePromise = stripeEnabled ? loadStripe(KEY, { locale: "pt-BR" }) : null;

/** Campos da Stripe com a cara do tema escuro do app (.cabine). Contraste AA nos textos. */
export const appearance: Appearance = {
  theme: "night",
  labels: "above",
  variables: {
    colorPrimary: "#6f97ff",
    colorBackground: "#111c40",
    colorText: "#eef2ff",
    colorTextSecondary: "#c3cde6",
    colorTextPlaceholder: "#93a1c4",
    colorDanger: "#ff8f9a",
    colorIcon: "#c3cde6",
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    fontSizeBase: "15px",
    borderRadius: "12px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "1px solid #2c3d75", boxShadow: "none", padding: "12px 14px" },
    ".Input:hover": { borderColor: "#3d5199" },
    ".Input:focus": { borderColor: "#6f97ff", boxShadow: "0 0 0 3px rgba(111, 151, 255, 0.35)" },
    ".Input--invalid": { borderColor: "#ff8f9a", boxShadow: "none" },
    ".Label": { color: "#c3cde6", fontWeight: "500", fontSize: "13.5px" },
    ".Error": { fontSize: "13px" },
  },
};
