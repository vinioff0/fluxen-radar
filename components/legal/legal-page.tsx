import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/landing/logo";

/** Moldura das páginas legais: leitura em fundo claro, aviso de revisão jurídica no topo. */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="on-night bg-night text-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="Fluxen Radar, voltar ao início" className="rounded-md">
            <Logo tone="light" />
          </Link>
          <nav aria-label="Páginas legais" className="flex gap-5 text-sm text-haze">
            <Link href="/termos" className="hover:text-white">
              Termos
            </Link>
            <Link href="/privacidade" className="hover:text-white">
              Privacidade
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <p role="note" className="rounded-xl border border-warn/40 bg-[#fff7e6] px-4 py-3 text-[14px] font-medium text-warn">
          Texto-base: revise com um advogado antes de publicar.
        </p>
        <h1 className="mt-8 text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{title}</h1>
        {updated && <p className="mt-3 text-[14px] text-muted">Última atualização: {updated}</p>}
        <div className="legal mt-10">{children}</div>
      </main>
    </div>
  );
}
