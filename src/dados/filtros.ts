import type { FilterSpecification } from 'maplibre-gl'

// null (ou texto vazio) = sem filtro naquele campo
export interface Filtros {
  regional: string
  municipio: string
  situacao: number | null
  condicao: number | null
  porte: number | null
}

export const SEM_FILTROS: Filtros = {
  regional: '',
  municipio: '',
  situacao: null,
  condicao: null,
  porte: null,
}

interface MunicipioDaRegional {
  cod_ibge: string
  regional: string
}

/** Escolhe um município; se ele for de outra regional, o filtro de regional é solto. */
export function comMunicipio(
  filtros: Filtros,
  codIbge: string,
  municipios: MunicipioDaRegional[],
): Filtros {
  const regional = municipios.find((m) => m.cod_ibge === codIbge)?.regional
  const combina = !codIbge || regional === filtros.regional
  return { ...filtros, municipio: codIbge, regional: combina ? filtros.regional : '' }
}

/** Escolhe uma regional; um município de outra regional deixa de fazer sentido. */
export function comRegional(
  filtros: Filtros,
  regional: string,
  municipios: MunicipioDaRegional[],
): Filtros {
  const atual = municipios.find((m) => m.cod_ibge === filtros.municipio)?.regional
  const combina = !regional || regional === atual
  return { ...filtros, regional, municipio: combina ? filtros.municipio : '' }
}

/** Traduz os filtros para o MapLibre. A regional não entra: cada uma é um arquivo à parte. */
export function filtroDoMapa(filtros: Filtros): FilterSpecification {
  const condicoes: unknown[] = []
  if (filtros.situacao !== null) condicoes.push(['==', ['get', 'sit'], filtros.situacao])
  if (filtros.condicao !== null) condicoes.push(['==', ['get', 'cond'], filtros.condicao])
  if (filtros.porte !== null) condicoes.push(['==', ['get', 'porte'], filtros.porte])
  // O código IBGE está dentro do código do imóvel: MG-3106200-...
  if (filtros.municipio) {
    condicoes.push(['==', ['slice', ['get', 'cod'], 3, 10], filtros.municipio])
  }
  return ['all', ...condicoes] as FilterSpecification
}
