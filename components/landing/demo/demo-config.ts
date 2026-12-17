/**
 * Vídeo de demonstração do hero.
 *
 * Enquanto `src` for null, o hero mostra a demonstração ilustrativa
 * (componente com dados fictícios). Para usar a gravação real:
 *
 *   1. Coloque o arquivo em  public/demo/fluxen-radar-demo.mp4
 *      (opcional: uma imagem de capa em public/demo/fluxen-radar-poster.jpg)
 *   2. Troque `src: null` por `src: "/demo/fluxen-radar-demo.mp4"`
 *      e, se houver capa, `poster: "/demo/fluxen-radar-poster.jpg"`.
 *
 * O vídeo toca automaticamente, sem som e em loop, com botão de pausar.
 * Quem prefere movimento reduzido vê o vídeo pausado até apertar play.
 * Proporção recomendada: 16:10 (ex.: 1600×1000), até ~30 s.
 */
export const DEMO_VIDEO: {
  src: string | null;
  poster: string | null;
  label: string;
} = {
  src: null,
  poster: null,
  label:
    "Vídeo de demonstração do Fluxen Radar: a pessoa informa o que vende e onde quer prospectar, vê as empresas no mapa e na lista e prepara a abordagem.",
};
