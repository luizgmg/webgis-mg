import { useEffect, useRef, useState } from 'react'
import { Map, NavigationControl, Popup, ScaleControl, setWorkerUrl } from 'maplibre-gl'
import type { LngLatBoundsLike } from 'maplibre-gl'
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { CATALOGO } from '../camadas/catalogo'

// O MapLibre processa os dados do mapa em segundo plano (worker).
// Aqui informamos ao Vite onde está esse arquivo.
setWorkerUrl(urlWorker)

// Extensão aproximada de Minas Gerais: [oeste, sul, leste, norte]
const LIMITES_MG: LngLatBoundsLike = [-51.1, -23.0, -39.8, -14.2]

const MAPA_BASE = 'https://tiles.openfreemap.org/styles/positron'

interface Props {
  visiveis: string[]
  municipio: string
  regional: string
  aoSelecionar: (codIbge: string | null) => void
}

export function Mapa({ visiveis, municipio, regional, aoSelecionar }: Props) {
  const divRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<Map | null>(null)
  const [pronto, setPronto] = useState(false)

  // 1. Cria o mapa e adiciona as camadas do catálogo, uma única vez
  useEffect(() => {
    if (!divRef.current) return

    const mapa = new Map({
      container: divRef.current,
      style: MAPA_BASE,
      bounds: LIMITES_MG,
      fitBoundsOptions: { padding: 24 },
    })
    mapaRef.current = mapa

    mapa.addControl(new NavigationControl(), 'top-right')
    mapa.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left')

    mapa.on('load', () => {
      usarNomesLocais(mapa)
      adicionarCamadas(mapa)
      adicionarInteracao(mapa, aoSelecionar)
      setPronto(true)
    })

    return () => {
      mapa.remove()
      mapaRef.current = null
      setPronto(false)
    }
  }, [aoSelecionar])

  // 2. Liga e desliga camadas sempre que a lista de visíveis muda
  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !pronto) return

    for (const { id, etiqueta } of CATALOGO) {
      const visibilidade = visiveis.includes(id) ? 'visible' : 'none'
      mapa.setLayoutProperty(id, 'visibility', visibilidade)
      if (etiqueta) mapa.setLayoutProperty(`${id}-alvo`, 'visibility', visibilidade)
    }
  }, [visiveis, pronto])

  // 3. Destaca o município clicado e a regional dele
  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !pronto) return

    mapa.setFilter('destaque-regional', ['==', ['get', 'regional'], regional])
    mapa.setFilter('destaque-municipio', ['==', ['get', 'cod_ibge'], municipio])
  }, [municipio, regional, pronto])

  return <div ref={divRef} className="mapa" />
}

function adicionarCamadas(mapa: Map) {
  // Nossas camadas entram abaixo dos nomes de cidades do mapa de fundo
  const primeiroTexto = mapa.getStyle().layers.find((l) => l.type === 'symbol')?.id

  // De trás para frente: a última adicionada fica por cima
  for (const camada of [...CATALOGO].reverse()) {
    mapa.addSource(camada.id, {
      type: 'geojson',
      data: import.meta.env.BASE_URL + camada.arquivo,
      attribution: camada.fonte,
    })
    mapa.addLayer(
      {
        id: camada.id,
        source: camada.id,
        ...camada.estilo,
        ...(camada.filtro && { filter: camada.filtro }),
      },
      primeiroTexto,
    )
  }
}

function adicionarInteracao(mapa: Map, aoSelecionar: Props['aoSelecionar']) {
  // Área transparente dos municípios: é ela que percebe o mouse e o clique
  mapa.addLayer({
    id: 'area-municipios',
    type: 'fill',
    source: 'municipios',
    paint: { 'fill-opacity': 0 },
  })

  // Destaques começam vazios; o filtro muda quando algo é selecionado
  mapa.addLayer(
    {
      id: 'destaque-regional',
      type: 'fill',
      source: 'regionais',
      paint: { 'fill-color': '#0f5c4d', 'fill-opacity': 0.14 },
      filter: ['==', ['get', 'regional'], ''],
    },
    'municipios',
  )
  mapa.addLayer({
    id: 'destaque-municipio',
    type: 'line',
    source: 'municipios',
    paint: { 'line-color': '#c2571a', 'line-width': 2.5 },
    filter: ['==', ['get', 'cod_ibge'], ''],
  })

  // Linhas finas são difíceis de acertar com o mouse: cada camada com etiqueta
  // ganha um alvo transparente mais largo por cima
  const comEtiqueta = CATALOGO.filter((c) => c.etiqueta)
  for (const camada of comEtiqueta) {
    mapa.addLayer({
      id: `${camada.id}-alvo`,
      type: 'line',
      source: camada.id,
      paint: { 'line-width': 10, 'line-opacity': 0 },
      ...(camada.filtro && { filter: camada.filtro }),
    })
  }

  const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 10 })
  const alvos = [...comEtiqueta.map((c) => `${c.id}-alvo`), 'area-municipios']

  mapa.on('mousemove', (evento) => {
    // A primeira feição da lista é a que está por cima
    const [feicao] = mapa.queryRenderedFeatures(evento.point, { layers: alvos })
    mapa.getCanvas().style.cursor = feicao ? 'pointer' : ''
    if (!feicao) {
      popup.remove()
      return
    }
    const { properties } = feicao
    const camada = comEtiqueta.find((c) => `${c.id}-alvo` === feicao.layer.id)
    const texto =
      camada?.etiqueta?.(properties) ?? `${properties.nome} · Regional ${properties.regional}`
    popup.setLngLat(evento.lngLat).setText(texto).addTo(mapa)
  })

  mapa.on('mouseout', () => popup.remove())

  // Clicar fora de Minas Gerais limpa a seleção
  mapa.on('click', (evento) => {
    const [feicao] = mapa.queryRenderedFeatures(evento.point, { layers: ['area-municipios'] })
    aoSelecionar(feicao ? String(feicao.properties.cod_ibge) : null)
  })
}

// O mapa de fundo prioriza nomes em inglês ("New Fribourg"); troca pelos locais
function usarNomesLocais(mapa: Map) {
  for (const layer of mapa.getStyle().layers) {
    if (layer.type !== 'symbol') continue
    const texto = JSON.stringify(layer.layout?.['text-field'] ?? '')
    if (texto.includes('name_en') || texto.includes('name:latin')) {
      mapa.setLayoutProperty(layer.id, 'text-field', [
        'coalesce',
        ['get', 'name:pt'],
        ['get', 'name'],
      ])
    }
  }
}
