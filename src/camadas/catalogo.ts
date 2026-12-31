import type { FilterSpecification, LineLayerSpecification } from 'maplibre-gl'
import { DATA_BASE, FONTE_CAR } from '../dados/car'

interface Item {
  id: string
  titulo: string
  fonte: string
  nota?: string
  visivelAoAbrir: boolean
}

// Imóveis do CAR: total por município de longe, polígonos (PMTiles) de perto.
// O desenho fica em src/camadas/imoveis.ts, porque depende dos filtros.
export interface CamadaImoveis extends Item {
  tipo: 'imoveis'
}

// Camadas de linha, lidas de um GeoJSON
export interface CamadaLinha extends Item {
  tipo: 'linha'
  arquivo: string
  cor: string
  espessura: number
  // Aparência no mapa, no formato do MapLibre
  estilo: Pick<LineLayerSpecification, 'type' | 'paint'>
  // Quais feições aparecem (opcional)
  filtro?: FilterSpecification
  // Texto ao passar o mouse (opcional)
  etiqueta?: (atributos: Record<string, unknown>) => string
}

export type Camada = CamadaLinha | CamadaImoveis

// A ordem da lista é a ordem no painel. No mapa, a primeira fica por cima.
export const CATALOGO: Camada[] = [
  {
    id: 'hidrografia',
    tipo: 'linha',
    titulo: 'Principais rios',
    fonte: 'Igam / ANA, 2017',
    nota: 'Aproxime para ver rios menores',
    arquivo: 'dados/hidrografia.geojson',
    visivelAoAbrir: true,
    cor: '#3b7ea1',
    espessura: 1.8,
    estilo: {
      type: 'line',
      paint: {
        'line-color': '#3b7ea1',
        // Quanto maior a área de drenagem (classe 1), mais grossa a linha
        'line-width': ['match', ['get', 'classe'], 1, 1.8, 2, 1.2, 3, 0.8, 0.6],
      },
    },
    // Classe 1 sempre; classe 2 no zoom 7; classe 3 no zoom 8; classe 4 no zoom 10
    filtro: [
      'step',
      ['zoom'],
      ['==', ['get', 'classe'], 1],
      7,
      ['<=', ['get', 'classe'], 2],
      8,
      ['<=', ['get', 'classe'], 3],
      10,
      true,
    ],
    etiqueta: ({ nome, dominio }) =>
      [nome ?? "Curso d'água sem nome", dominio && `Domínio ${String(dominio).toLowerCase()}`]
        .filter(Boolean)
        .join(' · '),
  },
  criarLimite({
    id: 'estado',
    titulo: 'Estado de Minas Gerais',
    fonte: 'IBGE, 2025',
    cor: '#1b2421',
    espessura: 2.5,
  }),
  criarLimite({
    id: 'regionais',
    titulo: 'Regionais do IEF',
    fonte: 'IEF / IDE-Sisema',
    cor: '#0f5c4d',
    espessura: 1.6,
  }),
  criarLimite({
    id: 'municipios',
    titulo: 'Municípios',
    fonte: 'IBGE, 2025',
    cor: '#7c8a85',
    espessura: 0.6,
  }),
  {
    id: 'imoveis',
    tipo: 'imoveis',
    titulo: 'Imóveis rurais (CAR)',
    fonte: `${FONTE_CAR}, ${DATA_BASE}`,
    nota: 'De longe, total por município; aproxime para ver os imóveis',
    visivelAoAbrir: true,
  },
]

function criarLimite(
  dados: Pick<CamadaLinha, 'id' | 'titulo' | 'fonte' | 'cor' | 'espessura'>,
): CamadaLinha {
  return {
    ...dados,
    tipo: 'linha',
    arquivo: `dados/${dados.id}.geojson`,
    visivelAoAbrir: true,
    estilo: {
      type: 'line',
      paint: { 'line-color': dados.cor, 'line-width': dados.espessura },
    },
  }
}
