/**
 * Fonte de empresas do Radar.
 *
 * A interface (lista, mapa, ficha, leads) só conversa com `companySource`.
 * - `googleCompanySource` (padrão): empresas reais do Google Places, via /api/empresas no servidor.
 * - `demoCompanySource`: empresas FICTÍCIAS de seis cidades, para testar sem gastar buscas.
 *   Para usar a demonstração, coloque NEXT_PUBLIC_FONTE_EMPRESAS=demo no .env.local.
 */

import { DEMO_CITIES, DEMO_COMPANIES, type CityInfo, type Company, type Segment } from "./data";
import { refreshUsage } from "./usage-store";

/** A busca passou do limite do plano (a rota respondeu 402). A interface mostra o aviso com "Ver planos". */
export class LimitError extends Error {
  constructor(
    message: string,
    public upgrade: boolean,
  ) {
    super(message);
  }
}

export type CompanyQuery = {
  /** sigla da UF, ex.: "PR" */
  uf: string;
  /** código IBGE do município (7 dígitos), ex.: "4106902" */
  cityCode: string;
  /** obrigatório nas fontes que buscam por segmento (Google: um tipo de negócio por busca) */
  segment?: Segment;
  /** próxima página de resultados, quando a fonte pagina */
  pageToken?: string;
};

export type CompanySearchResult = {
  companies: Company[];
  /** true enquanto os resultados forem fictícios: a interface mostra o selo "Dados fictícios" */
  isDemo: boolean;
  /**
   * "ok": a fonte cobre a cidade (mesmo que sem resultados);
   * "sem-cobertura": a fonte não tem dados para esta cidade.
   */
  coverage: "ok" | "sem-cobertura";
  /** rótulos de bairro para o mapa ilustrativo (opcional) */
  region?: CityInfo;
  /** há mais resultados: passe este valor em `pageToken` para buscá-los */
  nextPageToken?: string;
};

export type CompanySourceCapabilities = {
  /**
   * A fonte permite guardar uma cópia dos dados da empresa junto do lead?
   * Demonstração e dados abertos: sim. Google Places só permite guardar o id.
   */
  storeSnapshot: boolean;
  /** "cidade": uma busca traz todos os segmentos; "cidade-e-segmento": uma busca por segmento */
  searchBy: "cidade" | "cidade-e-segmento";
  /** "ilustrativo": mapa desenhado; "google": os termos exigem o mapa do Google; "nenhum": sem mapa */
  map: "ilustrativo" | "google" | "nenhum";
  /** crédito obrigatório da fonte, exibido junto dos dados */
  attribution?: string;
};

/** Contexto guardado junto do lead (dados nossos, não da fonte) para reconsultar a empresa. */
export type LeadContext = { segment: Segment; uf: string; cityCode: string; city: string };

export interface CompanySource {
  /** nome legível da fonte, exibido na interface */
  label: string;
  isDemo: boolean;
  capabilities: CompanySourceCapabilities;
  /** cidades cobertas, quando a fonte é limitada (a demonstração é) */
  coveredCities?: { uf: string; cityCode: string; city: string }[];
  search(query: CompanyQuery): Promise<CompanySearchResult>;
  /** dados de uma empresa já carregada nesta sessão; undefined se ela não está em memória */
  getById(id: string): Company | undefined;
  /** consulta a empresa na fonte (para leads sem cópia guardada); undefined se ela não existe mais */
  fetchById?(id: string, ctx: LeadContext): Promise<Company | undefined>;
}

export const demoCompanySource: CompanySource = {
  label: "Demonstração (dados fictícios)",
  isDemo: true,
  capabilities: { storeSnapshot: true, searchBy: "cidade", map: "ilustrativo" },
  coveredCities: DEMO_CITIES.map((c) => ({ uf: c.state, cityCode: c.code, city: c.name })),
  async search({ uf, cityCode }) {
    const region = DEMO_CITIES.find((c) => c.state === uf && c.code === cityCode);
    if (!region) return { companies: [], isDemo: true, coverage: "sem-cobertura" };
    return {
      companies: DEMO_COMPANIES.filter((c) => c.cityCode === cityCode),
      isDemo: true,
      coverage: "ok",
      region,
    };
  },
  getById(id) {
    return DEMO_COMPANIES.find((c) => c.id === id);
  },
};

/* ------------------------------ Google ------------------------------ */

type ApiPlaceResult = { company: Company; flags: NonNullable<Company["flags"]> };
type ApiSearch = { results: ApiPlaceResult[]; nextPageToken?: string };

/** Empresas vistas nesta sessão (só em memória, nunca no navegador nem no banco: termos do Google). */
const seen = new Map<string, Company>();

function remember(r: ApiPlaceResult): Company {
  const company = { ...r.company, flags: r.flags };
  seen.set(company.id, company);
  return company;
}

async function getJson<T>(url: string): Promise<{ status: number; data: T }> {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as (T & { erro?: string; upgrade?: boolean }) | null;
  if (res.status === 402) throw new LimitError(body?.erro ?? "Você chegou ao limite do seu plano.", body?.upgrade === true);
  if (!res.ok && res.status !== 404) throw new Error(body?.erro ?? `Erro ${res.status}`);
  return { status: res.status, data: body as T };
}

export const googleCompanySource: CompanySource = {
  label: "Google Maps",
  isDemo: false,
  capabilities: { storeSnapshot: false, searchBy: "cidade-e-segmento", map: "google", attribution: "Google Maps" },
  async search({ uf, cityCode, segment, pageToken }) {
    if (!segment) return { companies: [], isDemo: false, coverage: "ok" };
    const qs = new URLSearchParams({ uf, cityCode, segment });
    if (pageToken) qs.set("pageToken", pageToken);
    const { data } = await getJson<ApiSearch>(`/api/empresas?${qs}`);
    refreshUsage();
    return {
      companies: (data?.results ?? []).map(remember),
      isDemo: false,
      coverage: "ok",
      nextPageToken: data?.nextPageToken,
    };
  },
  getById(id) {
    return seen.get(id);
  },
  async fetchById(id, ctx) {
    const cached = seen.get(id);
    if (cached) return cached;
    if (!id.startsWith("google:")) return undefined;
    const qs = new URLSearchParams({ placeId: id.slice("google:".length), segment: ctx.segment, uf: ctx.uf, cityCode: ctx.cityCode });
    const { status, data } = await getJson<ApiPlaceResult>(`/api/empresas/detalhe?${qs}`);
    return status === 404 || !data ? undefined : remember(data);
  },
};

/** Fonte em uso: Google, a não ser que NEXT_PUBLIC_FONTE_EMPRESAS=demo. */
export const companySource: CompanySource =
  process.env.NEXT_PUBLIC_FONTE_EMPRESAS === "demo" ? demoCompanySource : googleCompanySource;

export function getCompany(id: string) {
  return companySource.getById(id) ?? demoCompanySource.getById(id);
}
