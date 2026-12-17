/**
 * Localidades brasileiras (estados e municípios).
 *
 * Fonte: API de Localidades do IBGE (https://servicodados.ibge.gov.br/api/docs/localidades).
 * O navegador não chama o IBGE diretamente: as rotas em app/api/localidades/ consultam o IBGE
 * no servidor, guardam a resposta em cache e devolvem um formato enxuto.
 */

export type Estado = {
  /** código IBGE da UF */
  id: number;
  sigla: string;
  nome: string;
  regiao: string;
};

export type Municipio = {
  /** código IBGE do município (7 dígitos) */
  id: number;
  nome: string;
};

export type EstadosResponse = {
  /** "ibge" = resposta da API; "reserva" = lista fixa usada só se o IBGE estiver fora do ar */
  fonte: "ibge" | "reserva";
  estados: Estado[];
};

export type MunicipiosResponse = {
  uf: string;
  municipios: Municipio[];
};

/**
 * As 27 unidades federativas (26 estados + Distrito Federal), com os códigos do IBGE.
 * Serve para validar a UF pedida e como reserva caso a API do IBGE não responda.
 * Os municípios NÃO têm reserva: vêm sempre do IBGE.
 */
export const UFS: Estado[] = [
  { id: 12, sigla: "AC", nome: "Acre", regiao: "Norte" },
  { id: 27, sigla: "AL", nome: "Alagoas", regiao: "Nordeste" },
  { id: 16, sigla: "AP", nome: "Amapá", regiao: "Norte" },
  { id: 13, sigla: "AM", nome: "Amazonas", regiao: "Norte" },
  { id: 29, sigla: "BA", nome: "Bahia", regiao: "Nordeste" },
  { id: 23, sigla: "CE", nome: "Ceará", regiao: "Nordeste" },
  { id: 53, sigla: "DF", nome: "Distrito Federal", regiao: "Centro-Oeste" },
  { id: 32, sigla: "ES", nome: "Espírito Santo", regiao: "Sudeste" },
  { id: 52, sigla: "GO", nome: "Goiás", regiao: "Centro-Oeste" },
  { id: 21, sigla: "MA", nome: "Maranhão", regiao: "Nordeste" },
  { id: 51, sigla: "MT", nome: "Mato Grosso", regiao: "Centro-Oeste" },
  { id: 50, sigla: "MS", nome: "Mato Grosso do Sul", regiao: "Centro-Oeste" },
  { id: 31, sigla: "MG", nome: "Minas Gerais", regiao: "Sudeste" },
  { id: 15, sigla: "PA", nome: "Pará", regiao: "Norte" },
  { id: 25, sigla: "PB", nome: "Paraíba", regiao: "Nordeste" },
  { id: 41, sigla: "PR", nome: "Paraná", regiao: "Sul" },
  { id: 26, sigla: "PE", nome: "Pernambuco", regiao: "Nordeste" },
  { id: 22, sigla: "PI", nome: "Piauí", regiao: "Nordeste" },
  { id: 33, sigla: "RJ", nome: "Rio de Janeiro", regiao: "Sudeste" },
  { id: 24, sigla: "RN", nome: "Rio Grande do Norte", regiao: "Nordeste" },
  { id: 43, sigla: "RS", nome: "Rio Grande do Sul", regiao: "Sul" },
  { id: 11, sigla: "RO", nome: "Rondônia", regiao: "Norte" },
  { id: 14, sigla: "RR", nome: "Roraima", regiao: "Norte" },
  { id: 42, sigla: "SC", nome: "Santa Catarina", regiao: "Sul" },
  { id: 35, sigla: "SP", nome: "São Paulo", regiao: "Sudeste" },
  { id: 28, sigla: "SE", nome: "Sergipe", regiao: "Nordeste" },
  { id: 17, sigla: "TO", nome: "Tocantins", regiao: "Norte" },
];

export function isUf(value: string): boolean {
  return UFS.some((u) => u.sigla === value);
}

/** Minúsculas e sem acentos, para buscas como "sao paulo" → "São Paulo". */
export function normalizeText(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
