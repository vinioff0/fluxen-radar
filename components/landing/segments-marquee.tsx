// Os segmentos que o Radar busca hoje (components/radar/data.ts). Não liste o que ainda não existe.
const SEGMENTS = [
  "Restaurantes",
  "Cafeterias",
  "Clínicas",
  "Academias",
  "Salões de beleza",
  "Pet shops",
  "Oficinas mecânicas",
  "Escritórios de contabilidade",
];

function Row({ duplicate = false }: { duplicate?: boolean }) {
  return (
    <ul
      aria-hidden={duplicate || undefined}
      className={`flex shrink-0 items-center ${duplicate ? "marquee-dup" : ""}`}
    >
      {SEGMENTS.map((segment) => (
        <li key={segment} className="flex items-center whitespace-nowrap">
          <span className="px-5 text-lg font-medium tracking-[-0.01em] text-white/80 transition-colors duration-300 hover:text-white sm:px-7 sm:text-xl">
            {segment}
          </span>
          <svg viewBox="0 0 12 12" className="size-3 text-blue-bright/70" aria-hidden="true" fill="none">
            <circle cx="6" cy="6" r="5" stroke="currentColor" strokeOpacity="0.5" />
            <circle cx="6" cy="6" r="1.6" fill="currentColor" />
          </svg>
        </li>
      ))}
    </ul>
  );
}

export function SegmentsMarquee() {
  return (
    <section aria-labelledby="segmentos-titulo" className="on-night relative border-y border-white/[0.07] bg-night py-10 text-white sm:py-12">
      <p id="segmentos-titulo" className="mx-auto max-w-7xl px-5 text-center text-sm text-haze sm:px-8">
        Segmentos que você pode buscar hoje, em qualquer cidade do Brasil:
      </p>
      <div className="marquee relative mt-7 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <div className="marquee-track flex w-max">
          <Row />
          <Row duplicate />
        </div>
      </div>
    </section>
  );
}
