import { useEffect, useRef, useState } from 'react'
import { Map, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl'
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
}

export function Mapa({ visiveis }: Props) {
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
      setPronto(true)
    })

    return () => {
      mapa.remove()
      mapaRef.current = null
      setPronto(false)
    }
  }, [])

  // 2. Liga e desliga camadas sempre que a lista de visíveis muda
  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !pronto) return

    for (const { id } of CATALOGO) {
      mapa.setLayoutProperty(id, 'visibility', visiveis.includes(id) ? 'visible' : 'none')
    }
  }, [visiveis, pronto])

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
    mapa.addLayer({ id: camada.id, source: camada.id, ...camada.estilo }, primeiroTexto)
  }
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
