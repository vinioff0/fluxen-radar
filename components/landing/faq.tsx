const QUESTIONS = [
  {
    q: "Preciso pagar para começar?",
    a: "Não. O plano grátis dá 5 buscas por mês, 3 mensagens com IA para testar e até 20 leads salvos. Você só assina se quiser mais.",
  },
  {
    q: "De onde vêm as empresas?",
    a: "Do Google Maps, buscadas na hora para a cidade e o segmento que você escolher. Site, nota e avaliações são os que estão cadastrados no Google. Confirme antes de abordar.",
  },
  {
    q: "Serve só para quem vende site?",
    a: "Não. Você escolhe o que vende (site, design, agendamento, tráfego, perfil no Google, automação ou outro serviço) e o Radar destaca as empresas com mais chance de precisar disso. A mensagem da IA também se adapta ao seu serviço.",
  },
  {
    q: "Funciona em qualquer cidade?",
    a: "Em qualquer município do Brasil. A busca fica limitada ao território da cidade escolhida.",
  },
  {
    q: "O Radar manda mensagens por mim?",
    a: "Não. Ele escreve a mensagem e abre o WhatsApp com o texto pronto; quem envia é você. Assim seu número não corre risco de bloqueio por disparo em massa.",
  },
  {
    q: "O que é uma busca?",
    a: "Escolher uma cidade e um segmento conta uma busca e traz até 20 empresas. “Carregar mais” conta outra.",
  },
  {
    q: "Como eu pago?",
    a: "No cartão de crédito, que renova sozinho a cada mês ou ano, ou no Pix, que libera 30 dias ou 1 ano por vez e não renova sozinho. O plano é liberado assim que o pagamento é aprovado.",
  },
  {
    q: "Posso trocar de plano depois?",
    a: "Sim, pela página Planos. Antes de confirmar, você vê quanto paga e quando a mudança vale. Num plano maior, você paga só a diferença: o que sobrou do plano atual vira desconto. Num plano menor, a mudança vale no fim do período já pago.",
  },
  {
    q: "Posso cancelar quando quiser?",
    a: "Sim, sem multa. Você mantém o acesso até o fim do período pago e pode desfazer o cancelamento até lá.",
  },
  {
    q: "Meus leads ficam seguros?",
    a: "Ficam na sua conta e só você vê. Não vendemos nem compartilhamos seus dados.",
  },
];

export function Faq() {
  return (
    <section id="perguntas" className="scroll-mt-16 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-12 lg:gap-16">
        <div className="reveal lg:col-span-5">
          <h2 className="text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[3.4rem]">
            Perguntas frequentes.
          </h2>
          <p className="mt-5 max-w-sm text-pretty text-lg leading-relaxed text-ink-soft">
            O essencial para decidir se o Fluxen Radar combina com a sua forma de prospectar.
          </p>
        </div>

        <div className="faq reveal lg:col-span-7">
          {QUESTIONS.map((item) => (
            <details key={item.q} className="group border-b border-line first:border-t">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-6 text-left text-lg font-medium tracking-[-0.01em] text-ink transition-colors hover:text-blue sm:text-xl">
                {item.q}
                <span
                  aria-hidden="true"
                  className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong transition-[background-color,border-color,transform] duration-500 ease-[var(--ease-out-expo)] group-open:rotate-45 group-open:border-blue group-open:bg-blue group-open:text-white motion-reduce:transition-none"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M8 3v10M3 8h10" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-[60ch] pb-7 pr-12 text-pretty text-[17px] leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
