import type { Metadata } from "next";
import { AdminView } from "@/components/admin/admin-view";

export const metadata: Metadata = {
  title: "Administração — Fluxen Radar",
  robots: { index: false, follow: false },
};

/** Painel do dono. A página só mostra dados que /api/admin/* liberar (conferido no servidor). */
export default function AdminPage() {
  return <AdminView />;
}
