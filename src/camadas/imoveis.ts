import type { ExpressionSpecification, FilterSpecification, GeoJSONSource, Map } from 'maplibre-gl'
import { GRUPOS, REGIONAIS, arquivoDaRegional, corDaCondicao } from '../dados/car'
import { filtroDoMapa } from '../dados/filtros'
import type { Filtros } from '../dados/filtros'
import { classeDe } from '../dados/indicadores'
import type { Municipio } from '../dados/territorio'
import { CORES_TOTAIS } from './cores'

// A partir deste zoom os totais dão lugar aos polígonos
export const ZOOM_POLIGONOS = 11

const FONTES = REGIONAIS.map((regional) => ({
  regional,
  id: `imoveis-${arquivoDaRegional(regional)}`,
}))
export const CAMADAS_POLIGONO = FONTES.map((f) => `${f.id}-area`)

const NENHUM: FilterSpecification = ['==', ['get', 'cod'], '']

const COR_CONDICAO = [
  'match',
  ['get', 'cond'],
  ...GRUPOS.flatMap((g) => [g.condicoes, g.cor]),
  corDaCondicao(-1),
] as unknown as ExpressionSpecification

export function adicionarImoveis(mapa: Map, antesDe?: string) {
  mapa.addLayer(
    {
      id: 'imoveis-total',
      type: 'fill',
      source: 'municipios',
      maxzoom: ZOOM_POLIGONOS,
      paint: {
        'fill-color': [
          'match',
          ['feature-state', 'classe'],
          ...CORES_TOTAIS.flatMap((cor, i) => [i + 1, cor]),
          'rgba(0, 0, 0, 0)',
        ] as unknown as ExpressionSpecification,
        'fill-opacity': 0.75,
      },
    },
    antesDe,
  )

  // Cada regional tem o seu arquivo; o MapLibre só baixa pedaços dos que estão na tela
  for (const { id, regional } of FONTES) {
    const caminho = `${import.meta.env.BASE_URL}dados/car/tiles/${arquivoDaRegional(regional)}.pmtiles`
    mapa.addSource(id, {
      type: 'vector',
      url: `pmtiles://${new URL(caminho, window.location.href).href}`,
    })
    const comum = { source: id, 'source-layer': 'imoveis', minzoom: ZOOM_POLIGONOS }
    mapa.addLayer(
      {
        ...comum,
        id: `${id}-area`,
        type: 'fill',
        paint: { 'fill-color': COR_CONDICAO, 'fill-opacity': 0.28 },
      },
      antesDe,
    )
    mapa.addLayer(
      {
        ...comum,
        id: `${id}-borda`,
        type: 'line',
        paint: { 'line-color': COR_CONDICAO, 'line-width': 0.9 },
      },
      antesDe,
    )
  }
}

/** Contorno do imóvel escolhido e números por município: ficam por cima de tudo. */
export function adicionarDestaques(mapa: Map, antesDe?: string) {
  for (const { id } of FONTES) {
    mapa.addLayer({
      id: `${id}-destaque`,
      type: 'line',
      source: id,
      'source-layer': 'imoveis',
      minzoom: ZOOM_POLIGONOS,
      paint: { 'line-color': '#c2571a', 'line-width': 3.5 },
      filter: NENHUM,
    })
  }
  mapa.addSource('totais', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
  mapa.addLayer(
    {
      id: 'imoveis-numeros',
      type: 'symbol',
      source: 'totais',
      minzoom: 7.5,
      maxzoom: ZOOM_POLIGONOS,
      layout: {
        'text-field': ['get', 'texto'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 11.5,
        'symbol-sort-key': ['-', ['get', 'total']],
      },
      paint: { 'text-color': '#1b2421', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
    },
    antesDe,
  )
}

export function mostrarImoveis(mapa: Map, visivel: boolean, filtros: Filtros, regional: string) {
  const visibilidade = (sim: boolean) => (sim ? 'visible' : 'none')
  mapa.setLayoutProperty('imoveis-total', 'visibility', visibilidade(visivel))
  mapa.setLayoutProperty('imoveis-numeros', 'visibility', visibilidade(visivel))
  const filtro = filtroDoMapa(filtros)
  for (const fonte of FONTES) {
    // Com regional escolhida, os arquivos das outras nem são baixados
    const mostrar = visivel && (!regional || fonte.regional === regional)
    for (const parte of ['area', 'borda']) {
      mapa.setLayoutProperty(`${fonte.id}-${parte}`, 'visibility', visibilidade(mostrar))
      mapa.setFilter(`${fonte.id}-${parte}`, filtro)
    }
  }
}

export function destacarImovel(mapa: Map, codigo: string) {
  for (const { id } of FONTES) {
    mapa.setFilter(`${id}-destaque`, codigo ? ['==', ['get', 'cod'], codigo] : NENHUM)
  }
}

const numero = new Intl.NumberFormat('pt-BR')

/** Pinta os municípios e escreve os totais já calculados pelos indicadores. */
export function mostrarTotais(
  mapa: Map,
  municipios: Municipio[],
  totais: globalThis.Map<string, number>,
  limites: number[],
) {
  for (const m of municipios) {
    const classe = classeDe(totais.get(m.cod_ibge) ?? 0, limites)
    mapa.setFeatureState({ source: 'municipios', id: m.cod_ibge }, { classe })
  }
  mapa.getSource<GeoJSONSource>('totais')?.setData({
    type: 'FeatureCollection',
    features: municipios
      .filter((m) => totais.get(m.cod_ibge))
      .map((m) => ({
        type: 'Feature',
        properties: {
          total: totais.get(m.cod_ibge),
          texto: numero.format(totais.get(m.cod_ibge) ?? 0),
        },
        geometry: {
          type: 'Point',
          coordinates: [(m.caixa[0] + m.caixa[2]) / 2, (m.caixa[1] + m.caixa[3]) / 2],
        },
      })),
  })
}
