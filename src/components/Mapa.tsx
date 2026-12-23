import { useEffect, useRef } from 'react'
import { Map, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl'
import type { LngLatBoundsLike } from 'maplibre-gl'
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

// O MapLibre processa os dados do mapa em segundo plano (worker).
// Aqui informamos ao Vite onde está esse arquivo.
setWorkerUrl(urlWorker)

// Extensão aproximada de Minas Gerais: [oeste, sul, leste, norte]
const LIMITES_MG: LngLatBoundsLike = [-51.1, -23.0, -39.8, -14.2]

const MAPA_BASE = 'https://tiles.openfreemap.org/styles/positron'

export function Mapa() {
  const divRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!divRef.current) return

    const mapa = new Map({
      container: divRef.current,
      style: MAPA_BASE,
      bounds: LIMITES_MG,
      fitBoundsOptions: { padding: 24 },
    })

    mapa.addControl(new NavigationControl(), 'top-right')
    mapa.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left')

    // Limpeza: remove o mapa quando o componente sai da tela
    return () => mapa.remove()
  }, [])

  return <div ref={divRef} className="mapa" />
}