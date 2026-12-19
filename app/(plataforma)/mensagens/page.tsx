import type { Metadata } from "next";
import { MessagesView } from "@/components/messages/messages-view";

export const metadata: Metadata = {
  title: "Mensagens — Fluxen Radar",
};

export default function MensagensPage() {
  return <MessagesView />;
}
