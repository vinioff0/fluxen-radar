import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { Logo } from "@/components/landing/logo";
import { RadarBackdrop } from "@/components/landing/radar-backdrop";

export const metadata: Metadata = {
  title: "Entrar — Fluxen Radar",
};

export default function EntrarPage() {
  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Lado escuro: a marca e o radar */}
      <section className="on-night relative isolate flex flex-col justify-between overflow-hidden bg-night px-6 py-7 text-white sm:px-10 lg:min-h-dvh lg:py-10">
        <RadarBackdrop />
        <Link href="/" className="relative w-fit rounded-lg" aria-label="Fluxen Radar, voltar ao site">
          <Logo tone="light" />
        </Link>
        <div className="relative mt-10 max-w-md pb-2 lg:mt-0 lg:pb-16">
          <h1 className="text-balance text-[1.9rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[2.6rem]">
            Diga o que você vende. O Radar mostra quem na sua cidade precisa disso.
          </h1>
          <p className="mt-4 hidden max-w-sm text-[15px] leading-relaxed text-haze lg:block">
            Empresas reais do Google Maps, marcadas no mapa e prontas para virar leads.
          </p>
        </div>
      </section>

      {/* Formulário */}
      <main className="flex items-start justify-center px-5 py-10 sm:px-8 lg:items-center lg:py-16">
        <Suspense fallback={<div className="h-[420px] w-full max-w-[400px]" />}>
          <AuthForm />
        </Suspense>
      </main>
    </div>
  );
}
