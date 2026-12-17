// Conjunto de ícones do painel: traço único 1.7, cantos arredondados, 20×20.
import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 20, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconRadar = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="7.25" strokeOpacity="0.55" />
    <circle cx="10" cy="10" r="3.75" strokeOpacity="0.8" />
    <path d="M10 10 15.2 4.8" />
    <circle cx="10" cy="10" r="1" fill="currentColor" stroke="none" />
  </Base>
);
export const IconBookmark = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.5 3.5h9v13l-4.5-3-4.5 3v-13Z" />
  </Base>
);
export const IconBookmarkFilled = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.5 3.5h9v13l-4.5-3-4.5 3v-13Z" fill="currentColor" />
  </Base>
);
export const IconMessage = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 5.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-3.5 3v-3h0a2 2 0 0 1-2-2v-6Z" />
  </Base>
);
export const IconKanban = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="3.5" width="14" height="13" rx="2" />
    <path d="M7.5 6.5v6M12.5 6.5v3.5" />
  </Base>
);
export const IconSearch = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="9" r="5.25" />
    <path d="m13 13 3.5 3.5" />
  </Base>
);
export const IconPin = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 17s5.5-4.6 5.5-9A5.5 5.5 0 0 0 4.5 8c0 4.4 5.5 9 5.5 9Z" />
    <circle cx="10" cy="8" r="2" />
  </Base>
);
export const IconBox = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 7 10 3.5 16.5 7v6L10 16.5 3.5 13V7Z" />
    <path d="M3.5 7 10 10.5 16.5 7M10 10.5v6" />
  </Base>
);
export const IconClose = (p: IconProps) => (
  <Base {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Base>
);
export const IconPlus = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 4.5v11M4.5 10h11" />
  </Base>
);
export const IconMinus = (p: IconProps) => (
  <Base {...p}>
    <path d="M4.5 10h11" />
  </Base>
);
export const IconTarget = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6" />
    <path d="M10 2.5v3M10 14.5v3M2.5 10h3M14.5 10h3" />
  </Base>
);
export const IconList = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 5.5h9.5M7 10h9.5M7 14.5h9.5" />
    <circle cx="3.75" cy="5.5" r=".75" fill="currentColor" />
    <circle cx="3.75" cy="10" r=".75" fill="currentColor" />
    <circle cx="3.75" cy="14.5" r=".75" fill="currentColor" />
  </Base>
);
export const IconMap = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 5.5 7.5 3.5l5 2 4.5-2v11l-4.5 2-5-2L3 16.5v-11Z" />
    <path d="M7.5 3.5v11M12.5 5.5v11" />
  </Base>
);
export const IconPhone = (p: IconProps) => (
  <Base {...p}>
    <path d="M6.5 3.5h-2a1 1 0 0 0-1 1.1c.6 6.1 5.8 11.3 11.9 11.9a1 1 0 0 0 1.1-1v-2l-3.2-1.3-1.6 1.6a8.5 8.5 0 0 1-4-4L9.3 8.2 8 5l-1.5-1.5Z" />
  </Base>
);
export const IconClock = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6.75" />
    <path d="M10 6.5V10l2.5 1.5" />
  </Base>
);
export const IconGlobe = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6.75" />
    <path d="M3.5 10h13M10 3.25c2 2.2 2.8 4.4 2.8 6.75S12 14.55 10 16.75C8 14.55 7.2 12.35 7.2 10S8 5.45 10 3.25Z" />
  </Base>
);
export const IconBuilding = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 16.5V4.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v12M12 8h3a1 1 0 0 1 1 1v7.5M2.5 16.5h15" />
    <path d="M7 7h2M7 10h2M7 13h2" />
  </Base>
);
export const IconCheck = (p: IconProps) => (
  <Base {...p}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </Base>
);
export const IconMenu = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 6.5h13M3.5 13.5h13" />
  </Base>
);
export const IconArrowLeft = (p: IconProps) => (
  <Base {...p}>
    <path d="M16 10H4.5M9 5 4 10l5 5" />
  </Base>
);
export const IconPlay = (p: IconProps) => (
  <Base {...p}>
    <path d="M6.5 4.6v10.8a.6.6 0 0 0 .9.5l8.4-5.4a.6.6 0 0 0 0-1L7.4 4.1a.6.6 0 0 0-.9.5Z" />
  </Base>
);
export const IconArrowRight = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 10h11.5M11 5l5 5-5 5" />
  </Base>
);
export const IconTrash = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 6h12M8 6V4.5h4V6M5.5 6l.7 9.6a1 1 0 0 0 1 .9h5.6a1 1 0 0 0 1-.9L14.5 6" />
  </Base>
);
export const IconSidebar = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="3.5" width="14" height="13" rx="2" />
    <path d="M8 3.5v13" />
  </Base>
);
export const IconChevronDown = (p: IconProps) => (
  <Base {...p}>
    <path d="m6 8 4 4 4-4" />
  </Base>
);
export const IconInfo = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6.75" />
    <path d="M10 9v4.5M10 6.5v.01" />
  </Base>
);

/* ---------- Segmentos ---------- */

export const IconFood = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 3v5.5a1.5 1.5 0 0 0 3 0V3M7.5 9.5V17M14 17V3c-1.7.6-2.5 2.6-2.5 5v3H14" />
  </Base>
);
export const IconCup = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 8h10v3.5A4.5 4.5 0 0 1 9.5 16h-1A4.5 4.5 0 0 1 4 11.5V8ZM14 9h1a2 2 0 0 1 0 4h-1.2M7 3.5c-.6.8-.6 1.7 0 2.5M10 3.5c-.6.8-.6 1.7 0 2.5" />
  </Base>
);
export const IconHealth = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="13" height="13" rx="3.5" />
    <path d="M10 7v6M7 10h6" />
  </Base>
);
export const IconGym = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 10h14M5.5 6.5v7M14.5 6.5v7M3 8v4M17 8v4" />
  </Base>
);
export const IconScissors = (p: IconProps) => (
  <Base {...p}>
    <circle cx="6" cy="14.5" r="2" />
    <circle cx="14" cy="14.5" r="2" />
    <path d="M7.5 13 15 3.5M12.5 13 5 3.5" />
  </Base>
);
export const IconPaw = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 10.5c-2.3 0-4 2.2-4 3.8 0 1.3 1 2.2 2.3 2.2.8 0 1.1-.4 1.7-.4s.9.4 1.7.4c1.3 0 2.3-.9 2.3-2.2 0-1.6-1.7-3.8-4-3.8Z" />
    <circle cx="5" cy="8.5" r="1.4" />
    <circle cx="8" cy="5.5" r="1.4" />
    <circle cx="12" cy="5.5" r="1.4" />
    <circle cx="15" cy="8.5" r="1.4" />
  </Base>
);
export const IconWrench = (p: IconProps) => (
  <Base {...p}>
    <path d="M12.5 3.6a3.8 3.8 0 0 0-4.6 4.9L3.6 12.8a1.6 1.6 0 0 0 2.3 2.3l4.3-4.3a3.8 3.8 0 0 0 4.9-4.6l-2.3 2.3-2.1-.5-.5-2.1 2.3-2.3Z" />
  </Base>
);
export const IconCalc = (p: IconProps) => (
  <Base {...p}>
    <rect x="4.5" y="3" width="11" height="14" rx="2" />
    <path d="M7 6.5h6M7.5 10h.01M10 10h.01M12.5 10h.01M7.5 13h.01M10 13h.01M12.5 13h.01" />
  </Base>
);
export const IconFilter = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 5.5h13M6 10h8M8.5 14.5h3" />
  </Base>
);
export const IconLayers = (p: IconProps) => (
  <Base {...p}>
    <path d="m10 3.5 7 3.75-7 3.75-7-3.75L10 3.5Z" />
    <path d="m3 11 7 3.75L17 11" />
  </Base>
);export const IconChart = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 16.5h13" />
    <path d="M6 13.5v-3M10 13.5v-7M14 13.5v-5" />
  </Base>
);
export const IconUser = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="7" r="3" />
    <path d="M4 16.5c.8-2.9 3.2-4.5 6-4.5s5.2 1.6 6 4.5" />
  </Base>
);
export const IconStar = (p: IconProps) => (
  <Base {...p}>
    <path d="m10 3.2 2.05 4.17 4.6.67-3.33 3.24.79 4.58L10 13.7l-4.11 2.16.79-4.58-3.33-3.24 4.6-.67L10 3.2Z" />
  </Base>
);
