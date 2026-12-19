import { ImageResponse } from "next/og";

// Ícone da tela inicial do celular (iPhone): o mesmo símbolo do logotipo do site.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const SYMBOL =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 20 20" fill="none">' +
  '<path d="M8 20a8.5 8.5 0 0 1 12-12" stroke="#fff" stroke-opacity="0.55" stroke-width="1.8" stroke-linecap="round"/>' +
  '<path d="M11.2 18.2a4.5 4.5 0 0 1 6.4-6.4" stroke="#fff" stroke-opacity="0.85" stroke-width="1.8" stroke-linecap="round"/>' +
  '<circle cx="14" cy="14" r="2.1" fill="#fff"/></svg>';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1f5bff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse só aceita <img> */}
        <img src={`data:image/svg+xml,${encodeURIComponent(SYMBOL)}`} width={118} height={118} alt="" />
      </div>
    ),
    size,
  );
}
