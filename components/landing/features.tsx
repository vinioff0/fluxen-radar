import type { ReactNode } from "react";
import { SnippetBoard, SnippetFrame, SnippetMap, SnippetMessage, SnippetOpportunity } from "./app-snippets";

const FEATURES: { title: string; description: string; shot: ReactNode }[] = [
  {
    title: "Busca no Google Maps, dentro do município",
    description:
      "Empresas reais, buscadas na hora para a cidade e o segmento que você escolher. A busca fica limitada ao território da cidade, sem misturar as vizinhas.",
    shot: <SnippetMap boundary className="aspect-[16/10]" />,
  },
  {
    title: "Oportunidades pelo que você vende",
    description:
      "Escolha seu serviço e o Radar destaca quem tem mais chance de precisar dele: sem site, poucas avaliações, nota baixa ou muito movimento, pelo cadastro no Google. Ligue o filtro e veja só as oportunidades, e quantas são.",
    shot: <SnippetOpportunity />,
  },
  {
    title: "Mensagem com IA e WhatsApp",
    description:
      "A IA escreve a primeira mensagem com o nome e o bairro da empresa, o que você vende e o motivo de ela ser uma oportunidade. Prefere sem IA? Use uma das mensagens prontas. Você revisa e abre o WhatsApp com o texto pronto.",
    shot: <SnippetMessage />,
  },
  {
    title: "Leads com status e anotações",
    description:
      "Quem você contatou fica salvo. Acompanhe em lista ou em quadro: a contatar, em conversa, proposta enviada, fechado. Cada lead guarda a mensagem e as suas anotações.",
    shot: <SnippetBoard />,
  },
];

export function Features() {
  return (
    <section id="recursos" className="on-night relative isolate scroll-mt-16 overflow-hidden bg-blue text-white">
      {/* profundidade: luz e anéis */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-40 -top-40 size-[44rem] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)]" />
        <div className="absolute -bottom-60 -left-40 size-[40rem] rounded-full bg-[radial-gradient(closest-side,rgba(5,10,24,0.35),transparent)]" />
        <div className="absolute right-[-18rem] top-[-18rem] size-[56rem] rounded-full border border-white/10" />
        <div className="absolute right-[-10rem] top-[-10rem] size-[40rem] rounded-full border border-white/10" />
      </div>

      <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
        <div className="reveal grid gap-6 lg:grid-cols-12 lg:items-end">
          <h2 className="text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[3.4rem] lg:col-span-7">
            Tudo o que separa uma cidade inteira de uma conversa com cliente.
          </h2>
          <p className="max-w-md text-pretty text-lg leading-relaxed text-white/95 lg:col-span-5">
            Quatro recursos, do jeito que aparecem no app. As empresas das imagens são fictícias.
          </p>
        </div>

        <div className="mt-16 grid gap-x-10 gap-y-16 sm:mt-20 md:grid-cols-2">
          {FEATURES.map((f) => (
            <article key={f.title} className="reveal">
              <div aria-hidden="true">
                <SnippetFrame>{f.shot}</SnippetFrame>
              </div>
              <h3 className="mt-8 text-balance text-2xl font-semibold tracking-[-0.02em]">{f.title}</h3>
              <p className="mt-3 max-w-[52ch] text-pretty text-[17px] leading-relaxed text-white/95">{f.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
