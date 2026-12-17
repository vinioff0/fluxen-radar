import type { Metadata } from "next";
import { AccountView } from "@/components/account/account-view";

export const metadata: Metadata = {
  title: "Conta e pagamentos — Fluxen Radar",
};

export default function ContaPage() {
  return <AccountView />;
}
