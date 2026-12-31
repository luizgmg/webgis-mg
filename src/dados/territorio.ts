import { baixarJson } from './baixar'

// [oeste, sul, leste, norte], em graus
export type Caixa = [number, number, number, number]

export interface Municipio {
  cod_ibge: string
  nome: string
  regional: string
  area_km2: number
  caixa: Caixa
}

export interface Regional {
  regional: string
  sede: string
  municipios: number
  area_km2: number
}

interface GeoJson<T> {
  features: { properties: T; geometry: { coordinates: unknown } }[]
}

export async function carregarMunicipios(): Promise<Municipio[]> {
  const geojson = await baixarJson<GeoJson<Omit<Municipio, 'caixa'>>>('dados/municipios.geojson')
  return geojson.features
    .map((f) => ({ ...f.properties, caixa: caixaDe(f.geometry.coordinates) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export async function carregarRegionais(): Promise<Regional[]> {
  const geojson = await baixarJson<GeoJson<Regional>>('dados/regionais.geojson')
  return geojson.features.map((f) => f.properties)
}

/** Menor retângulo que contém todas as coordenadas, em qualquer nível de lista. */
function caixaDe(coordenadas: unknown): Caixa {
  const caixa: Caixa = [180, 90, -180, -90]
  const visitar = (item: unknown) => {
    if (!Array.isArray(item)) return
    if (typeof item[0] === 'number') {
      const [x, y] = item as number[]
      caixa[0] = Math.min(caixa[0], x)
      caixa[1] = Math.min(caixa[1], y)
      caixa[2] = Math.max(caixa[2], x)
      caixa[3] = Math.max(caixa[3], y)
    } else item.forEach(visitar)
  }
  visitar(coordenadas)
  return caixa
}

export function unirCaixas(caixas: Caixa[]): Caixa {
  return [
    Math.min(...caixas.map((c) => c[0])),
    Math.min(...caixas.map((c) => c[1])),
    Math.max(...caixas.map((c) => c[2])),
    Math.max(...caixas.map((c) => c[3])),
  ]
}
