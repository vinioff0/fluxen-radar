import { ProductDemo } from "./demo/product-demo";
import { SIGNUP_HREF } from "./links";
import { RadarBackdrop } from "./radar-backdrop";

const FACTS = ["Empresas reais do Google Maps", "Qualquer município do Brasil", "Grátis para começar"];

export function Hero() {
  return (
    <section id="inicio" className="on-night relative isolate overflow-hidden bg-night text-white">
      <RadarBackdrop />

      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20 lg:pb-24 lg:pt-24">
        <div className="mx-auto max-w-4xl text-center">
          <h1
            className="hero-in text-balance text-[2.35rem] font-semibold leading-[1.03] tracking-[-0.04em] sm:text-6xl lg:text-[4.6rem] lg:leading-[1]"
            style={{ ["--d" as string]: "80ms" }}
          >
            Encontre clientes na sua cidade para o que você vende.
          </h1>

          <p
            className="hero-in mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-haze sm:text-xl sm:leading-relaxed"
            style={{ ["--d" as string]: "240ms" }}
          >
            Sites, agendamento, design, tráfego ou automação: diga o que você vende, escolha a cidade e o segmento, veja no
            mapa quem tem mais chance de precisar de você e envie a primeira mensagem pelo WhatsApp, escrita pela IA.
          </p>

          <div
            className="hero-in mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
            style={{ ["--d" as string]: "380ms" }}
          >
            <a
              href={SIGNUP_HREF}
              className="group relative inline-flex h-13 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue px-7 text-base font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_14px_34px_-12px_rgba(31,91,255,0.95)] transition-[background-color,transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#2f68ff] active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              Começar grátis
              <svg viewBox="0 0 20 20" className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 10h12M11 5l5 5-5 5" />
              </svg>
            </a>
            <a
              href="#como-funciona"
              className="inline-flex h-13 items-center justify-center whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.03] px-7 text-base font-medium text-white/90 transition-[background-color,border-color] duration-300 hover:border-white/30 hover:bg-white/[0.07]"
            >
              Ver como funciona
            </a>
          </div>

          <ul
            className="hero-in mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-haze"
            style={{ ["--d" as string]: "500ms" }}
          >
            {FACTS.map((fact) => (
              <li key={fact} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-signal shadow-[0_0_8px_var(--color-signal)]" />
                {fact}
              </li>
            ))}
          </ul>
        </div>

        <div className="frame-in relative mt-14 sm:mt-16" style={{ ["--d" as string]: "620ms" }}>
          {/* luz sob a janela do produto */}
          <div aria-hidden="true" className="absolute inset-x-[8%] -bottom-10 top-1/3 -z-10 rounded-[50%] bg-blue/30 blur-[90px]" />
          <ProductDemo />
        </div>
      </div>
    </section>
  );
}
