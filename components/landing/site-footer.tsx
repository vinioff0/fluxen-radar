import { Logo } from "./logo";
import Link from "next/link";
import { CONTACT_EMAIL, LOGIN_HREF, NAV_LINKS, SIGNUP_HREF } from "./links";

export function SiteFooter() {
  return (
    <footer className="on-night relative isolate overflow-hidden bg-night text-white">
      {/* Fechamento */}
      <section id="comecar" aria-labelledby="comecar-titulo" className="relative scroll-mt-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute bottom-[-30rem] left-1/2 h-[50rem] w-[70rem] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(31,91,255,0.38),rgba(31,91,255,0.1)_55%,transparent)]" />
          <div className="absolute bottom-[-34rem] left-1/2 aspect-square w-[64rem] -translate-x-1/2">
            {[100, 76, 52, 28].map((s) => (
              <div
                key={s}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07]"
                style={{ width: `${s}%`, height: `${s}%` }}
              />
            ))}
            <div className="radar-spin absolute inset-0 rounded-full bg-[conic-gradient(from_180deg,rgba(111,151,255,0.18),rgba(111,151,255,0.03)_14%,transparent_22%)]" />
          </div>
        </div>

        <div className="reveal mx-auto max-w-4xl px-5 pb-28 pt-28 text-center sm:px-8 sm:pb-36 sm:pt-36">
          <h2
            id="comecar-titulo"
            className="text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-6xl lg:text-[4.4rem]"
          >
            Sua cidade está cheia de clientes para o que você vende.
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-pretty text-lg leading-relaxed text-haze">
            Crie a conta grátis, diga o que você vende, escolha a cidade e o segmento e veja quem precisa de você.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
            <a
              href={SIGNUP_HREF}
              className="group inline-flex h-13 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue px-8 text-base font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_14px_34px_-12px_rgba(31,91,255,0.95)] transition-[background-color,transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#2f68ff] active:translate-y-0 active:scale-[0.98] sm:w-auto"
            >
              Começar grátis
              <svg viewBox="0 0 20 20" className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-1" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 10h12M11 5l5 5-5 5" />
              </svg>
            </a>
            <a href={LOGIN_HREF} className="link-sweep pb-0.5 text-[15px] text-haze hover:text-white">
              Já tem conta? Entrar
            </a>
          </div>
        </div>
      </section>

      <div className="relative border-t border-white/[0.08] bg-night/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <Logo tone="light" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-haze">
              Encontre clientes na sua cidade para o que você vende.
            </p>
            <p className="mt-3 text-sm text-haze">
              Contato:{" "}
              {CONTACT_EMAIL.includes("@") ? (
                <a href={`mailto:${CONTACT_EMAIL}`} className="link-sweep pb-0.5 text-white">
                  {CONTACT_EMAIL}
                </a>
              ) : (
                <span className="text-white">{CONTACT_EMAIL}</span>
              )}
            </p>
          </div>
          <nav aria-label="Rodapé" className="flex flex-col gap-4 md:items-end">
            <ul className="flex flex-wrap gap-x-8 gap-y-3">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="link-sweep pb-0.5 text-sm text-haze hover:text-white">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <ul className="flex flex-wrap gap-x-8 gap-y-3">
              <li>
                <Link href="/termos" className="link-sweep pb-0.5 text-sm text-haze hover:text-white">
                  Termos de uso
                </Link>
              </li>
              <li>
                <Link href="/privacidade" className="link-sweep pb-0.5 text-sm text-haze hover:text-white">
                  Política de privacidade
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        <p className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-6 gap-y-2 px-5 pb-8 text-xs text-haze sm:px-8">
          <span>© 2026 Fluxen Radar. Todos os direitos reservados.</span>
          <span>Dados de empresas: Google Maps. Estados e municípios: IBGE.</span>
        </p>
      </div>
    </footer>
  );
}
