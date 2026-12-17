"use client";

import { useEffect, useRef, useState } from "react";
import { SnippetFrame, SnippetMap, SnippetMessage, SnippetOpportunity, SnippetSearch } from "./app-snippets";

const STEPS = [
  {
    title: "Diga o que você vende e onde procurar",
    description:
      "Site, design, agendamento, tráfego ou automação. Depois, qualquer município do Brasil e o tipo de negócio que combina com você: restaurantes, clínicas, salões, oficinas e outros.",
  },
  {
    title: "Veja no mapa quem precisa de você",
    description:
      "O Radar busca as empresas no Google Maps, dentro da cidade escolhida, e acende em ciano as oportunidades para o seu serviço: sem site para quem faz sites, poucas avaliações para quem faz tráfego, muito movimento para quem faz automação. A barra mostra quantas há.",
  },
  {
    title: "Gere a mensagem e abra o WhatsApp",
    description:
      "A IA escreve a primeira mensagem para aquela empresa, ou use uma mensagem pronta. Você envia do seu WhatsApp e o lead fica salvo com o status do contato.",
  },
];

/* --------------------------- Visuais ---------------------------- */

function VisualMap() {
  return (
    <div>
      <SnippetMap className="aspect-[4/3]" />
      <SnippetOpportunity />
    </div>
  );
}

const VISUALS = [() => <SnippetSearch />, VisualMap, () => <SnippetMessage withChooser={false} />];

function VisualFrame({ index }: { index: number }) {
  const Visual = VISUALS[index];
  return (
    <div>
      <p className="mb-3 flex items-center justify-between text-[12px] text-muted">
        <span className="tabular-nums">
          Passo {index + 1} de {STEPS.length}
        </span>
        <span>Exemplo ilustrativo, dados fictícios</span>
      </p>
      <SnippetFrame label="Fluxen Radar">
        <div key={index} className="fade-swap">
          <Visual />
        </div>
      </SnippetFrame>
    </div>
  );
}

/* --------------------------- Seção ------------------------------ */

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const index = Number((entry.target as HTMLElement).dataset.index);
            setActive(index);
          }
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="como-funciona" className="scroll-mt-16 bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
        <div className="reveal max-w-3xl">
          <h2 className="text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[3.4rem]">
            Da cidade escolhida à primeira mensagem, em três passos.
          </h2>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-ink-soft">
            Sem planilha e sem garimpar contato um por um. Você escolhe onde quer vender e o Radar mostra por onde começar.
          </p>
        </div>

        <div className="mt-16 grid gap-16 lg:mt-24 lg:grid-cols-12 lg:gap-12">
          <ol className="relative lg:col-span-6">
            {/* linha do percurso */}
            <span aria-hidden="true" className="absolute bottom-4 left-[15px] top-4 w-px bg-line" />
            <span
              aria-hidden="true"
              className="absolute left-[15px] top-4 hidden w-px origin-top bg-blue transition-[height] duration-700 ease-out lg:block"
              style={{ height: `calc(${(active / (STEPS.length - 1)) * 100}% - 2rem)` }}
            />
            {STEPS.map((step, index) => {
              const isActive = index === active;
              return (
                <li
                  key={step.title}
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  data-index={index}
                  className="relative grid grid-cols-[32px_1fr] gap-x-6 pb-16 last:pb-0 lg:min-h-[min(58vh,560px)] lg:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className={`relative z-10 mt-1 flex size-8 items-center justify-center rounded-full border font-mono text-[13px] tabular-nums transition-colors duration-500 ${
                      isActive
                        ? "border-blue bg-blue text-white"
                        : "border-line-strong bg-surface text-muted lg:text-muted"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3
                      className={`text-balance text-2xl font-semibold tracking-[-0.025em] transition-colors duration-500 sm:text-[1.9rem] sm:leading-tight ${
                        isActive ? "text-ink" : "text-ink lg:text-ink/40"
                      }`}
                    >
                      <span className="sr-only">Passo {index + 1}: </span>
                      {step.title}
                    </h3>
                    <p
                      className={`mt-4 max-w-[46ch] text-pretty text-[17px] leading-relaxed transition-colors duration-500 ${
                        isActive ? "text-ink-soft" : "text-ink-soft lg:text-ink-soft/50"
                      }`}
                    >
                      {step.description}
                    </p>
                    {/* visual inline no celular/tablet */}
                    <div className="mt-8 lg:hidden" aria-hidden="true">
                      <VisualFrame index={index} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="hidden lg:col-span-6 lg:block" aria-hidden="true">
            <div className="sticky top-28">
              <VisualFrame index={active} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
