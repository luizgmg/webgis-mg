import type { LayerSpecification } from 'maplibre-gl'

// Aparência de uma camada do MapLibre, sem o que o Mapa.tsx preenche sozinho
type Estilo = Pick<Extract<LayerSpecification, { type: 'line' }>, 'type' | 'paint'>

export interface Camada {
  id: string
  titulo: string
  fonte: string
  arquivo: string
  visivelAoAbrir: boolean
  cor: string
  espessura: number
  estilo: Estilo
}

// A ordem da lista é a ordem no painel. No mapa, a primeira fica por cima.
export const CATALOGO: Camada[] = [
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
    cor: '#7c8a8577',
    espessura: 0.3,
  }),
]

function criarLimite(
  dados: Pick<Camada, 'id' | 'titulo' | 'fonte' | 'cor' | 'espessura'>,
): Camada {
  return {
    ...dados,
    arquivo: `dados/${dados.id}.geojson`,
    visivelAoAbrir: true,
    estilo: {
      type: 'line',
      paint: { 'line-color': dados.cor, 'line-width': dados.espessura },
    },
  }
}
