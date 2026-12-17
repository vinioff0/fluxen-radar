import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Logo } from "@/components/landing/logo";

export const metadata: Metadata = {
  title: "Criar nova senha — Fluxen Radar",
  robots: { index: false },
};

export default function RedefinirSenhaPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="on-night bg-night px-5 py-5 sm:px-8">
        <Link href="/" className="inline-block rounded-lg" aria-label="Fluxen Radar, voltar ao site">
          <Logo tone="light" />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 py-12 sm:px-8 sm:py-20">
        <ResetPasswordForm />
      </main>
    </div>
  );
}
