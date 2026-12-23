import { useEffect, useState } from 'react'

export interface Municipio {
  cod_ibge: string
  nome: string
  regional: string
  area_km2: number
}

export interface Regional {
  regional: string
  sede: string
  municipios: number
  area_km2: number
}

interface Territorio {
  municipios: Municipio[]
  regionais: Regional[]
}

// Lê só os atributos de um GeoJSON, sem as geometrias
async function lerAtributos<T>(arquivo: string): Promise<T[]> {
  const resposta = await fetch(`${import.meta.env.BASE_URL}dados/${arquivo}.geojson`)
  if (!resposta.ok) throw new Error(`Falha ao carregar ${arquivo}: ${resposta.status}`)
  const geojson: { features: { properties: T }[] } = await resposta.json()
  return geojson.features.map((f) => f.properties)
}

// Carrega as tabelas de municípios e regionais uma única vez
export function useTerritorio(): Territorio {
  const [territorio, setTerritorio] = useState<Territorio>({ municipios: [], regionais: [] })

  useEffect(() => {
    Promise.all([
      lerAtributos<Municipio>('municipios'),
      lerAtributos<Regional>('regionais'),
    ])
      .then(([municipios, regionais]) => {
        municipios.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        setTerritorio({ municipios, regionais })
      })
      .catch((erro) => console.error(erro))
  }, [])

  return territorio
}
