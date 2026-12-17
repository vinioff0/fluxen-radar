// Fundo do hero: anéis de radar, varredura lenta e pontos de localização.
// Puramente decorativo; a rotação usa apenas transform (barata para o celular)
// e desaparece com prefers-reduced-motion.

const BLIPS = [
  { x: 86, y: 34, d: "0ms" },
  { x: 80, y: 62, d: "900ms" },
  { x: 16, y: 58, d: "1700ms" },
  { x: 22, y: 30, d: "2300ms" },
];

export function RadarBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* luz principal, vinda de cima */}
      <div className="absolute left-1/2 top-[-22rem] h-[44rem] w-[70rem] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(31,91,255,0.42),rgba(31,91,255,0.12)_55%,transparent)]" />
      {/* luz secundária, mais fria, à direita */}
      <div className="absolute right-[-10rem] top-[18rem] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(111,151,255,0.16),transparent)]" />

      {/* anéis do radar centrados no topo */}
      <div className="absolute left-1/2 top-[8rem] aspect-square w-[78rem] max-w-none -translate-x-1/2 sm:top-[2rem]">
        {[100, 78, 56, 34].map((size) => (
          <div
            key={size}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]"
            style={{ width: `${size}%`, height: `${size}%` }}
          />
        ))}
        <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-linear-to-b from-transparent via-white/[0.06] to-transparent" />
        <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-linear-to-r from-transparent via-white/[0.06] to-transparent" />

        <div className="radar-spin absolute inset-[0%] rounded-full">
          <div className="size-full rounded-full bg-[conic-gradient(from_0deg,rgba(111,151,255,0.11),rgba(111,151,255,0.025)_12%,transparent_20%)] [mask-image:radial-gradient(closest-side,transparent_8%,black_30%,black_80%,transparent)]" />
        </div>

        {BLIPS.map((b) => (
          <span key={`${b.x}-${b.y}`} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
            <span className="radar-ping absolute left-0 top-0 size-3 rounded-full bg-blue-bright/60" style={{ ["--d" as string]: b.d }} />
            <span className="absolute left-0 top-0 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-bright" />
          </span>
        ))}
      </div>

      {/* malha fina com fade */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-size-[64px_64px] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_20%,black,transparent)]" />

      {/* transição para a área clara da demonstração */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-night" />
    </div>
  );
}
