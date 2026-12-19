"use client";

import type { Company } from "@/components/radar/data";
import { useOfferKind } from "@/components/radar/offer-kind-store";
import { libraryFor, renderTemplate, type MessageTemplate } from "@/lib/message-templates";
import { offerInfo } from "@/lib/offers";
import { useTemplates } from "./templates-store";

/**
 * Mensagem pronta (sem IA) para uma empresa, a partir dos modelos de WhatsApp do tipo de oferta escolhido:
 * primeiro os da pessoa (o padrão na frente), depois os da biblioteca do Fluxen.
 * "Outra versão" passa para o próximo modelo da lista.
 */
export function useReadyMessage() {
  const kind = useOfferKind();
  const templates = useTemplates();
  const own = templates.status === "ready" ? templates.items : [];
  const list: MessageTemplate[] = [
    ...own.filter((t) => t.offer === kind && t.channel === "whatsapp").sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    ...libraryFor(kind).filter((t) => t.channel === "whatsapp"),
  ];
  return (company: Company, profile: { offer: string; sellerName: string }, index: number) => {
    const t = list[((index % list.length) + list.length) % list.length];
    return renderTemplate(
      t.body,
      {
        company: {
          name: company.name,
          segment: company.segment,
          district: company.district,
          city: company.city,
          hasWebsite: company.hasWebsite,
          rating: company.rating,
          reviews: company.reviews,
        },
        offerKind: kind,
        offer: profile.offer || offerInfo(kind).label,
        sellerName: profile.sellerName,
      },
      company.id,
    );
  };
}
