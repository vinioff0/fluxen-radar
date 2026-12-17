import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Aviso de limite do plano: explica o que acabou e mostra o caminho de upgrade.
 * Usado quando uma rota responde `upgrade: true` (402) e quando o banco recusa um lead além do limite.
 */
export function LimitCard({
  message,
  upgrade = true,
  title = "Limite do plano",
  extra,
  onClose,
  className = "",
}: {
  message: string;
  /** há plano acima: mostra "Ver planos" como ação principal */
  upgrade?: boolean;
  title?: string;
  /** ação secundária (ex.: "Usar mensagem pronta") */
  extra?: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={`pop rounded-2xl border border-blue/40 bg-blue-tint/60 p-4 text-left ${className}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-blue text-white">
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 2.75v3.5M10 13.75v3.5M2.75 10h3.5M13.75 10h3.5" />
            <circle cx="10" cy="10" r="3" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-ink">{title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link
              href="/planos"
              className={`inline-flex h-9 items-center rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors ${
                upgrade ? "bg-blue text-white hover:bg-blue-strong" : "border border-line bg-surface text-ink hover:bg-paper"
              }`}
            >
              Ver planos
            </Link>
            {extra}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center rounded-[10px] px-3 text-[13px] font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
              >
                Fechar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
