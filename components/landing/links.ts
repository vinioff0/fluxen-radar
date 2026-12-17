// Destinos das chamadas para ação da página de apresentação.
export const LOGIN_HREF = "/entrar";
export const SIGNUP_HREF = "/entrar?modo=criar";

export const NAV_LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#recursos", label: "Recursos" },
  { href: "#planos", label: "Planos" },
  { href: "#perguntas", label: "Perguntas" },
] as const;

/** Contato exibido no rodapé e nas páginas legais. Troque pelo e-mail real antes de publicar. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "contato.fluxenbr@gmail.com";
