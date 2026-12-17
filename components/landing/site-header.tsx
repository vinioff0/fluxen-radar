import { Logo } from "./logo";
import { LOGIN_HREF, NAV_LINKS, SIGNUP_HREF } from "./links";

export function SiteHeader() {
  return (
    <header className="on-night sticky top-0 z-50 border-b border-white/[0.07] bg-night/75 text-white backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <a href="#inicio" aria-label="Fluxen Radar — início" className="rounded-md">
          <Logo tone="light" />
        </a>

        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="link-sweep pb-0.5 text-sm text-haze hover:text-white">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-1.5 md:flex lg:ml-0">
          <a
            href={LOGIN_HREF}
            className="rounded-[10px] px-3.5 py-2 text-sm font-medium text-white/85 transition-colors duration-200 hover:bg-white/[0.06] hover:text-white"
          >
            Entrar
          </a>
          <a
            href={SIGNUP_HREF}
            className="rounded-[10px] bg-blue px-4 py-2 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_18px_-8px_rgba(31,91,255,0.9)] transition-[background-color,transform,box-shadow] duration-200 ease-out hover:-translate-y-px hover:bg-[#2f68ff] active:translate-y-0 active:scale-[0.97]"
          >
            Começar grátis
          </a>
        </div>

        {/* Menu mobile */}
        <details className="group relative lg:hidden">
          <summary
            aria-label="Abrir menu"
            className="flex size-10 cursor-pointer items-center justify-center rounded-[10px] border border-white/15 text-white transition-colors hover:bg-white/[0.06]"
          >
            <svg viewBox="0 0 24 24" className="size-5 group-open:hidden" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M4 8h16M4 16h16" />
            </svg>
            <svg viewBox="0 0 24 24" className="hidden size-5 group-open:block" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </summary>
          <div className="absolute right-0 top-12 w-[min(18rem,calc(100vw-2.5rem))] rounded-2xl border border-white/10 bg-night-2 p-2 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.7)]">
            <nav aria-label="Menu mobile">
              <ul>
                {NAV_LINKS.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="block rounded-xl px-4 py-3 text-[15px] text-white/85 hover:bg-white/[0.05] hover:text-white">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-2 grid gap-2 border-t border-white/10 pt-3 md:hidden">
              <a href={LOGIN_HREF} className="rounded-xl px-4 py-3 text-center text-sm font-medium text-white/85 hover:bg-white/[0.05]">
                Entrar
              </a>
              <a href={SIGNUP_HREF} className="rounded-xl bg-blue px-4 py-3 text-center text-sm font-semibold text-white">
                Começar grátis
              </a>
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}
