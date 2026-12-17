"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Logo } from "@/components/landing/logo";
import { IconArrowLeft, IconArrowRight, IconBox } from "./icons";
import { saveProfileNow, useProfile } from "./profile-store";
import { RegionPicker } from "./search-panel";
import { cx, FieldLabel, TextField } from "./ui";

/**
 * Primeiro acesso, em dois passos e uma única vez:
 * 1. o que a pessoa vende e como assina (a IA e as mensagens prontas dependem disso);
 * 2. estado e cidade onde o Radar abre.
 * Ao terminar, o Radar já abre na cidade escolhida, pedindo o segmento.
 */
export function Onboarding({ onDone }: { onDone: (uf: string, cityCode: string, city: string) => void }) {
  const { profile } = useProfile();
  const [step, setStep] = useState<1 | 2>(1);
  const [offer, setOffer] = useState(profile.offer);
  const [sellerName, setSellerName] = useState(profile.sellerName);
  const [region, setRegion] = useState({ uf: profile.homeUf || "", cityCode: profile.homeCityCode, city: profile.homeCity });
  const [saving, setSaving] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const offerOk = offer.trim().length >= 3;

  function next(e: FormEvent) {
    e.preventDefault();
    if (!offerOk) return;
    setStep(2);
  }

  async function finish(e: FormEvent) {
    e.preventDefault();
    if (!region.cityCode || saving) return;
    setSaving(true);
    await saveProfileNow({
      offer: offer.trim(),
      sellerName: sellerName.trim(),
      homeUf: region.uf,
      homeCityCode: region.cityCode,
      homeCity: region.city,
      onboardedAt: new Date().toISOString(),
    });
    onDone(region.uf, region.cityCode, region.city);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-night/80 px-4 py-6 backdrop-blur-sm sm:items-center sm:py-10">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="primeiro-acesso-titulo"
        className="sheet-up panel-glass w-full max-w-[460px] rounded-3xl p-6 sm:p-8"
      >
        <div className="flex items-center justify-between">
          <Logo tone="light" />
          <p className="text-[12.5px] tabular-nums text-muted" aria-live="polite">
            Passo {step} de 2
          </p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-1.5" aria-hidden="true">
          {[1, 2].map((s) => (
            <span key={s} className={cx("h-1 rounded-full transition-colors duration-300", s <= step ? "bg-blue-bright" : "bg-line")} />
          ))}
        </div>

        {step === 1 ? (
          <form onSubmit={next} className="mt-7">
            <h2
              id="primeiro-acesso-titulo"
              ref={headingRef}
              tabIndex={-1}
              className="text-balance text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink outline-none"
            >
              O que você vende?
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              O Radar usa isso para escrever a primeira mensagem para cada empresa. Dá para mudar depois.
            </p>
            <div className="mt-6 space-y-4">
              <div>
                <FieldLabel htmlFor="ob-oferta">O que você vende</FieldLabel>
                <TextField
                  id="ob-oferta"
                  icon={<IconBox size={17} />}
                  value={offer}
                  onChange={setOffer}
                  placeholder="Ex.: sites com cardápio online e agendamento"
                />
              </div>
              <div>
                <FieldLabel htmlFor="ob-nome">
                  Seu nome ou empresa <span className="font-normal text-muted">(opcional)</span>
                </FieldLabel>
                <input
                  id="ob-nome"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  maxLength={80}
                  placeholder="Ex.: Ana, da Studio Norte"
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[14px] text-ink outline-none transition-[border-color,box-shadow] hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)]"
                />
                <p className="mt-1.5 text-[12px] text-muted">Aparece na apresentação da mensagem.</p>
              </div>
            </div>
            <button
              type="submit"
              disabled={!offerOk}
              className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue text-[15px] font-semibold text-white transition-[background-color,opacity,transform] hover:bg-blue-strong active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continuar
              <IconArrowRight size={16} />
            </button>
          </form>
        ) : (
          <form onSubmit={finish} className="mt-7">
            <h2
              id="primeiro-acesso-titulo"
              ref={headingRef}
              tabIndex={-1}
              className="text-balance text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink outline-none"
            >
              Onde você quer prospectar?
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              O Radar abre nesta cidade. Você troca quando quiser, no painel de busca.
            </p>
            <div className="mt-6">
              <RegionPicker
                state={region.uf}
                cityCode={region.cityCode}
                onChange={(uf, cityCode, city) => setRegion({ uf, cityCode, city })}
              />
            </div>
            <div className="mt-7 flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[14px] font-medium text-ink transition-colors hover:bg-paper"
              >
                <IconArrowLeft size={16} />
                Voltar
              </button>
              <button
                type="submit"
                disabled={!region.cityCode || saving}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-blue text-[15px] font-semibold text-white transition-[background-color,opacity,transform] hover:bg-blue-strong active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Abrindo o Radar…" : "Abrir o Radar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
