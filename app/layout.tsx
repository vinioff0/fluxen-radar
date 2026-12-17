import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Fluxen Radar — Encontre clientes na sua cidade para o que você vende",
  description:
    "Vende sites, agendamento, design, tráfego ou automação? Escolha a cidade e o segmento, veja no mapa quais empresas do Google Maps têm mais chance de precisar de você e envie a primeira mensagem pelo WhatsApp, escrita pela IA. Grátis para começar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
