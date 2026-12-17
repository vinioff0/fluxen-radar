import { AppSidebar } from "@/components/radar/app-sidebar";

// Área logada: tema "cabine de radar" (escuro). Os tokens de cor são redefinidos em .cabine (globals.css).
export default function PlataformaLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="cabine flex h-dvh flex-col overflow-hidden bg-night text-ink lg:flex-row">
      <AppSidebar />
      <main className="relative min-h-0 min-w-0 flex-1">{children}</main>
    </div>
  );
}
