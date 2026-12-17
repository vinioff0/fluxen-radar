// Marca provisória do Fluxen Radar.
// Quando o logo oficial da Fluxen estiver disponível (ex.: public/brand/fluxen-radar.svg),
// substitua o <svg> abaixo por <Image src="/brand/fluxen-radar.svg" ... />.

type LogoProps = {
  className?: string;
  tone?: "dark" | "light";
};

export function Logo({ className = "", tone = "dark" }: LogoProps) {
  const word = tone === "dark" ? "text-ink" : "text-white";
  const sub = tone === "dark" ? "text-muted" : "text-white/60";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 28 28" className="size-7 shrink-0" aria-hidden="true" fill="none">
        <rect width="28" height="28" rx="7" className="fill-blue" />
        <path d="M8 20a8.5 8.5 0 0 1 12-12" stroke="white" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11.2 18.2a4.5 4.5 0 0 1 6.4-6.4" stroke="white" strokeOpacity="0.75" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="14" cy="14" r="2" fill="white" />
      </svg>
      <span className="text-[15px] font-semibold tracking-[-0.01em]">
        <span className={word}>Fluxen</span> <span className={`font-normal ${sub}`}>Radar</span>
      </span>
    </span>
  );
}
