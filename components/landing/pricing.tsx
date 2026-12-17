import { PlanCards } from "@/components/plans/plan-cards";
import { SIGNUP_HREF } from "./links";

export function Pricing() {
  return (
    <section id="planos" aria-labelledby="planos-titulo" className="scroll-mt-16 border-t border-line bg-paper">
      <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <div className="reveal max-w-3xl">
          <h2 id="planos-titulo" className="text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[3.4rem]">
            Comece grátis. Assine quando o Radar já estiver trazendo conversa.
          </h2>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-ink-soft">
            Sem fidelidade: cancele quando quiser e mantenha o acesso até o fim do período pago.
          </p>
        </div>
        <div className="mt-12">
          <PlanCards context="site" signupHref={SIGNUP_HREF} />
        </div>
      </div>
    </section>
  );
}
