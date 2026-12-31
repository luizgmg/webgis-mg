import { useEffect, useRef, useState } from 'react'
import {
  Map, NavigationControl, Popup, ScaleControl, addProtocol, setWorkerUrl,
} from 'maplibre-gl'
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Protocol } from 'pmtiles'
import { CATALOGO } from '../camadas/catalogo'
import type { CamadaLinha } from '../camadas/catalogo'
import {
  CAMADAS_POLIGONO, ZOOM_POLIGONOS, adicionarDestaques, adicionarImoveis, destacarImovel,
  mostrarImoveis, mostrarTotais,
} from '../camadas/imoveis'
import { CONDICOES, DATA_BASE, FONTE_CAR } from '../dados/car'
import type { Filtros } from '../dados/filtros'
import { unirCaixas } from '../dados/territorio'
import type { Caixa, Municipio } from '../dados/territorio'

// O MapLibre processa os dados do mapa em segundo plano (worker).
// Aqui informamos ao Vite onde está esse arquivo.
setWorkerUrl(urlWorker)

// Ensina o MapLibre a ler endereços pmtiles://, buscando só os pedaços necessários
addProtocol('pmtiles', new Protocol().tile)

// Extensão aproximada de Minas Gerais
const LIMITES_MG: Caixa = [-51.1, -23.0, -39.8, -14.2]

const MAPA_BASE = 'https://tiles.openfreemap.org/styles/positron'

const LINHAS = CATALOGO.filter((c): c is CamadaLinha => c.tipo === 'linha')

interface Props {
  visiveis: string[]
  filtros: Filtros
  municipios: Municipio[]
  // Regional do município escolhido ou do filtro
  regional: string
  // Imóveis de cada município depois dos filtros, e os limites das classes de cor
  totais: globalThis.Map<string, number>
  limites: number[]
  imovel: string
  caixaImovel: Caixa | null
  aoEscolherMunicipio: (codIbge: string) => void
  // Pode haver mais de um imóvel no mesmo ponto; lista vazia = nenhum
  aoEscolherImoveis: (codigos: string[]) => void
}

export function Mapa(props: Props) {
  const {
    visiveis, filtros, municipios, regional, totais, limites, imovel, caixaImovel,
  } = props
  const divRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<Map | null>(null)
  const [pronto, setPronto] = useState(false)
  const [falhou, setFalhou] = useState(false)

  // Os eventos do mapa são criados uma vez, mas precisam das propriedades mais novas
  const atual = useRef(props)
  useEffect(() => {
    atual.current = props
  })

  // 1. Cria o mapa e adiciona as camadas do catálogo, uma única vez
  useEffect(() => {
    if (!divRef.current) return

    const mapa = new Map({
      container: divRef.current,
      style: MAPA_BASE,
      bounds: LIMITES_MG,
      fitBoundsOptions: { padding: 24 },
      // O leitor de PMTiles ignora o crédito declarado na fonte; por isso ele vai aqui
      attributionControl: { compact: true, customAttribution: `${FONTE_CAR}, ${DATA_BASE}` },
      locale: {
        'NavigationControl.ZoomIn': 'Aproximar',
        'NavigationControl.ZoomOut': 'Afastar',
        'NavigationControl.ResetBearing': 'Voltar o norte para cima',
        'Map.Title': 'Mapa de Minas Gerais',
      },
    })
    mapaRef.current = mapa

    mapa.addControl(new NavigationControl(), 'top-right')
    mapa.addControl(new ScaleControl({ unit: 'metric' }), 'top-left')

    let carregou = false
    mapa.on('load', () => {
      carregou = true
      usarNomesLocais(mapa)
      adicionarCamadas(mapa)
      adicionarInteracao(mapa, atual)
      setPronto(true)
    })
    // Sem o estilo do mapa de fundo nada aparece; falha em um tile isolado não é grave
    mapa.on('error', (evento) => {
      console.error(evento.error)
      if (!carregou) setFalhou(true)
    })

    return () => {
      mapa.remove()
      mapaRef.current = null
      setPronto(false)
    }
  }, [])

  // 2. Liga e desliga camadas e aplica os filtros
  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !pronto) return

    for (const { id, etiqueta } of LINHAS) {
      const visibilidade = visiveis.includes(id) ? 'visible' : 'none'
      mapa.setLayoutProperty(id, 'visibility', visibilidade)
      if (etiqueta) mapa.setLayoutProperty(`${id}-alvo`, 'visibility', visibilidade)
    }
    mostrarImoveis(mapa, visiveis.includes('imoveis'), filtros, regional)
  }, [visiveis, filtros, regional, pronto])

  // 3. Totais por município, vindos dos indicadores
  useEffect(() => {
    const mapa = mapaRef.current
    if (mapa && pronto) mostrarTotais(mapa, municipios, totais, limites)
  }, [municipios, totais, limites, pronto])

  // 4. Destaca o município e a regional e enquadra o território escolhido
  const primeiraVez = useRef(true)
  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !pronto) return

    mapa.setFilter('destaque-regional', ['==', ['get', 'regional'], regional])
    mapa.setFilter('destaque-municipio', ['==', ['get', 'cod_ibge'], filtros.municipio])

    const caixas = municipios
      .filter((m) =>
        filtros.municipio ? m.cod_ibge === filtros.municipio : m.regional === filtros.regional,
      )
      .map((m) => m.caixa)
    if (caixas.length) enquadrar(mapa, unirCaixas(caixas))
    else if (!primeiraVez.current) enquadrar(mapa, LIMITES_MG)
    primeiraVez.current = false
  }, [filtros.municipio, filtros.regional, regional, municipios, pronto])

  // 5. Destaca o imóvel escolhido
  useEffect(() => {
    const mapa = mapaRef.current
    if (mapa && pronto) destacarImovel(mapa, imovel)
  }, [imovel, pronto])

  // 6. Vai até o imóvel encontrado pela busca
  useEffect(() => {
    const mapa = mapaRef.current
    if (mapa && pronto && caixaImovel) enquadrar(mapa, caixaImovel, ZOOM_POLIGONOS + 0.1, 16)
  }, [caixaImovel, pronto])

  return (
    <div className="mapa">
      <div ref={divRef} className="mapa-tela" />
      {!pronto && !falhou && <p className="aviso-mapa" role="status">Carregando o mapa…</p>}
      {falhou && (
        <p className="aviso-mapa" role="alert">
          O mapa de fundo não respondeu. Verifique a conexão e recarregue a página.
        </p>
      )}
    </div>
  )
}

function enquadrar(mapa: Map, [oeste, sul, leste, norte]: Caixa, zoomMinimo = 0, zoomMaximo = 13) {
  const camera = mapa.cameraForBounds([oeste, sul, leste, norte], { padding: 40 })
  if (!camera) return
  const zoom = Math.min(zoomMaximo, Math.max(zoomMinimo, camera.zoom ?? 0))
  // Quem pediu menos animação no sistema vai direto; o MapLibre já respeita isso no flyTo
  mapa.flyTo({ center: camera.center, zoom, duration: 1200 })
}

function adicionarCamadas(mapa: Map) {
  // Nossas camadas entram abaixo dos nomes de cidades do mapa de fundo
  const primeiroTexto = mapa.getStyle().layers.find((l) => l.type === 'symbol')?.id

  for (const camada of LINHAS) {
    mapa.addSource(camada.id, {
      type: 'geojson',
      data: import.meta.env.BASE_URL + camada.arquivo,
      attribution: camada.fonte,
      // Permite pintar cada município pelo código IBGE
      ...(camada.id === 'municipios' && { promoteId: 'cod_ibge' }),
    })
  }

  // De trás para frente: a última adicionada fica por cima
  for (const camada of [...CATALOGO].reverse()) {
    if (camada.tipo === 'imoveis') {
      adicionarImoveis(mapa, primeiroTexto)
      continue
    }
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
  adicionarDestaques(mapa)
}

const numero = new Intl.NumberFormat('pt-BR')

function adicionarInteracao(mapa: Map, atual: { current: Props }) {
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
      type: 'line',
      source: 'regionais',
      paint: { 'line-color': '#0f5c4d', 'line-width': 3.5 },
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
  const comEtiqueta = LINHAS.filter((c) => c.etiqueta)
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
  const alvos = [...comEtiqueta.map((c) => `${c.id}-alvo`), ...CAMADAS_POLIGONO, 'area-municipios']

  function textoDaEtiqueta(camadaId: string, p: Record<string, unknown>): string {
    const camada = comEtiqueta.find((c) => `${c.id}-alvo` === camadaId)
    if (camada?.etiqueta) return camada.etiqueta(p)
    if (CAMADAS_POLIGONO.includes(camadaId)) return CONDICOES[Number(p.cond)]
    const total = atual.current.totais.get(String(p.cod_ibge))
    const partes = [p.nome, `Regional ${p.regional}`]
    if (total !== undefined) partes.push(`${numero.format(total)} imóveis no CAR`)
    return partes.join(' · ')
  }

  mapa.on('mousemove', (evento) => {
    // A primeira feição da lista é a que está por cima
    const [feicao] = mapa.queryRenderedFeatures(evento.point, { layers: alvos })
    mapa.getCanvas().style.cursor = feicao ? 'pointer' : ''
    if (!feicao) {
      popup.remove()
      return
    }
    popup
      .setLngLat(evento.lngLat)
      .setText(textoDaEtiqueta(feicao.layer.id, feicao.properties))
      .addTo(mapa)
  })

  mapa.on('mouseout', () => popup.remove())

  mapa.on('click', (evento) => {
    const { visiveis, imovel, aoEscolherImoveis, aoEscolherMunicipio } = atual.current

    // De perto o clique é nos imóveis; fora deles, só fecha a ficha do imóvel
    if (mapa.getZoom() >= ZOOM_POLIGONOS && visiveis.includes('imoveis')) {
      const feicoes = mapa.queryRenderedFeatures(evento.point, { layers: CAMADAS_POLIGONO })
      aoEscolherImoveis([...new Set(feicoes.map((f) => String(f.properties.cod)))])
      return
    }
    if (imovel) aoEscolherImoveis([])

    // Clicar fora de Minas Gerais limpa a seleção
    const [feicao] = mapa.queryRenderedFeatures(evento.point, { layers: ['area-municipios'] })
    aoEscolherMunicipio(feicao ? String(feicao.properties.cod_ibge) : '')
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

export default Mapa
