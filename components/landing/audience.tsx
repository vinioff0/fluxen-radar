const MAIN_OFFERS = ["Sites e landing pages", "Cardápio online", "Agendamento online", "Gestão de redes e tráfego pago"];

const OTHERS = [
  { who: "Fotógrafos e produtores de vídeo", seeks: "Restaurantes, clínicas e academias que precisam de imagem" },
  { who: "Contadores e consultores", seeks: "Pequenas empresas de um segmento na sua cidade" },
  { who: "Sistemas e automação", seeks: "Negócios que ainda agendam e vendem só pelo telefone" },
  { who: "Representantes comerciais", seeks: "Comércios de um segmento para montar a rota de visitas" },
];

export function Audience() {
  return (
    <section id="para-quem" className="scroll-mt-16 bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
        <div className="reveal grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <h2 className="text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[3.4rem]">
              Feito para quem vende presença online para o comércio local.
            </h2>
            <p className="mt-6 max-w-[56ch] text-pretty text-lg leading-relaxed text-ink-soft">
              Freelancers e pequenas agências que vendem site, cardápio online, agendamento ou marketing. Para você, um
              comércio sem site não é um detalhe: é o próximo cliente. O Radar mostra onde eles estão e escreve o primeiro
              contato.
            </p>
            <ul className="mt-8 flex flex-wrap gap-2">
              {MAIN_OFFERS.map((o) => (
                <li key={o} className="rounded-full border border-blue/30 bg-blue-tint px-4 py-2 text-[15px] font-medium text-blue-strong">
                  {o}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5 lg:pt-3">
            <h3 className="text-[15px] font-semibold text-ink">Também serve para</h3>
            <ul className="mt-4 border-t border-line">
              {OTHERS.map((p) => (
                <li key={p.who} className="border-b border-line py-4">
                  <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{p.who}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{p.seeks}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
