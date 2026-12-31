import { Suspense, lazy, useCallback, useMemo, useState } from 'react'
import { CATALOGO } from './camadas/catalogo'
import { Busca } from './components/Busca'
import { FichaImovel } from './components/FichaImovel'
import { FichaMunicipio } from './components/FichaMunicipio'
import { Legenda } from './components/Legenda'
import { PainelCamadas } from './components/PainelCamadas'
import { PainelFiltros } from './components/PainelFiltros'
import { PainelIndicadores } from './components/PainelIndicadores'
import { baixarJson, useCarga } from './dados/baixar'
import { DATA_BASE, FONTE_CAR } from './dados/car'
import { SEM_FILTROS, comMunicipio, comRegional } from './dados/filtros'
import { carregarImovel } from './dados/imoveis'
import { agrupar, calcularClasses, filtrar } from './dados/indicadores'
import type { Linha } from './dados/indicadores'
import { carregarMunicipios, carregarRegionais } from './dados/territorio'
import type { Municipio, Regional } from './dados/territorio'

// O MapLibre é a parte mais pesada: baixa à parte, com os painéis já na tela
const Mapa = lazy(() => import('./components/Mapa'))

// Tudo o que a página precisa para começar
const carregarBase = async () => {
  const [municipios, regionais, indicadores] = await Promise.all([
    carregarMunicipios(),
    carregarRegionais(),
    baixarJson<{ linhas: Linha[] }>('dados/car/indicadores.json'),
  ])
  return { municipios, regionais, linhas: indicadores.linhas }
}

const NADA: { municipios: Municipio[]; regionais: Regional[]; linhas: Linha[] } = {
  municipios: [],
  regionais: [],
  linhas: [],
}

const SEM_ESCOLHA = { imovel: '', noPonto: [] as string[], irAte: false }

function App() {
  // ---- Estado mínimo: o que a pessoa escolheu ----
  const [visiveis, setVisiveis] = useState(() =>
    CATALOGO.filter((c) => c.visivelAoAbrir).map((c) => c.id),
  )
  const [filtros, setFiltros] = useState(SEM_FILTROS)
  // Imóvel aberto na ficha, os outros no mesmo ponto e se o mapa deve ir até ele
  const [escolha, setEscolha] = useState(SEM_ESCOLHA)
  // No celular os dois painéis se revezam embaixo do mapa
  const [aba, setAba] = useState<'explorar' | 'indicadores'>('explorar')

  // ---- Dados ----
  const base = useCarga(carregarBase)
  const { municipios, regionais, linhas } = base.estado === 'pronto' ? base.dados : NADA
  const imovel = useCarga(
    useCallback(
      async () => (escolha.imovel ? carregarImovel(escolha.imovel) : null),
      [escolha.imovel],
    ),
  )

  // ---- Derivado: calculado a partir do estado e dos dados ----
  const municipio = municipios.find((m) => m.cod_ibge === filtros.municipio)
  const nomeRegional = municipio?.regional ?? filtros.regional
  const regionalDe = useMemo(
    () => new Map(municipios.map((m) => [Number(m.cod_ibge), m.regional])),
    [municipios],
  )
  // O município fica de fora: os vizinhos continuam pintados, para comparação
  const { regional, situacao, condicao, porte } = filtros
  const totais = useMemo(() => {
    const visiveisNoMapa = filtrar(
      linhas,
      { ...SEM_FILTROS, regional, situacao, condicao, porte },
      regionalDe,
    )
    const grupos = agrupar(visiveisNoMapa, (l) => String(l[0]))
    return new Map(
      municipios
        .filter((m) => !regional || m.regional === regional)
        .map((m) => [m.cod_ibge, grupos.get(m.cod_ibge)?.imoveis ?? 0]),
    )
  }, [linhas, municipios, regionalDe, regional, situacao, condicao, porte])
  const limites = useMemo(() => calcularClasses([...totais.values()]), [totais])
  const caixaImovel =
    escolha.irAte && imovel.estado === 'pronto' ? (imovel.dados?.caixa ?? null) : null

  // ---- Ações ----
  const escolherMunicipio = (codIbge: string) => {
    setFiltros((f) => comMunicipio(f, codIbge, municipios))
    if (!codIbge) return
    setEscolha(SEM_ESCOLHA)
    setAba('indicadores')
  }
  const escolherRegional = (regional: string) =>
    setFiltros((f) => comRegional(f, regional, municipios))
  const escolherImoveis = (codigos: string[], irAte = false) => {
    setEscolha({ imovel: codigos[0] ?? '', noPonto: codigos, irAte })
    if (codigos.length) setAba('indicadores')
  }
  const alternarCamada = (id: string) =>
    setVisiveis((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))

  return (
    <div className="app">
      <header className="cabecalho">
        <h1>Inteligência Territorial de Minas Gerais</h1>
        <p>
          Cadastro Ambiental Rural · {FONTE_CAR} · dados de {DATA_BASE}
        </p>
      </header>

      <main className="conteudo" data-aba={aba}>
        <aside className="painel painel-explorar" aria-label="Busca, filtros e camadas">
          <Busca
            municipios={municipios}
            aoEscolherMunicipio={escolherMunicipio}
            aoEncontrarImovel={(codigo) => escolherImoveis([codigo], true)}
          />
          <PainelFiltros
            filtros={filtros}
            municipios={municipios}
            regionais={regionais}
            aoMudar={(parte) => setFiltros((f) => ({ ...f, ...parte }))}
            aoEscolherMunicipio={escolherMunicipio}
            aoEscolherRegional={escolherRegional}
          />
          <PainelCamadas visiveis={visiveis} aoAlternar={alternarCamada} />
          {visiveis.includes('imoveis') && <Legenda limites={limites} />}
        </aside>

        <Suspense fallback={<p className="mapa aviso-mapa">Carregando o mapa…</p>}>
          <Mapa
            visiveis={visiveis}
            filtros={filtros}
            municipios={municipios}
            regional={nomeRegional}
            totais={totais}
            limites={limites}
            imovel={escolha.imovel}
            caixaImovel={caixaImovel}
            aoEscolherMunicipio={escolherMunicipio}
            aoEscolherImoveis={escolherImoveis}
          />
        </Suspense>

        <div className="abas" role="group" aria-label="Painel exibido">
          <button type="button" aria-pressed={aba === 'explorar'} onClick={() => setAba('explorar')}>
            Buscar e filtrar
          </button>
          <button
            type="button"
            aria-pressed={aba === 'indicadores'}
            onClick={() => setAba('indicadores')}
          >
            Ficha e indicadores
          </button>
        </div>

        <aside className="painel painel-indicadores" aria-label="Ficha e indicadores">
          {escolha.imovel && (
            <FichaImovel
              codigo={escolha.imovel}
              carga={imovel}
              municipios={municipios}
              filtros={filtros}
              noPonto={escolha.noPonto}
              aoTrocar={(codigo) => setEscolha((e) => ({ ...e, imovel: codigo, irAte: false }))}
              aoFechar={() => escolherImoveis([])}
            />
          )}
          {municipio && (
            <FichaMunicipio
              municipio={municipio}
              regional={regionais.find((r) => r.regional === municipio.regional)}
              vizinhos={municipios.filter((m) => m.regional === municipio.regional)}
              aoEscolher={escolherMunicipio}
            />
          )}
          {base.estado === 'carregando' && <p role="status">Carregando indicadores…</p>}
          {base.estado === 'erro' && (
            <p role="alert" className="erro">
              Não foi possível carregar os dados. Verifique a conexão e recarregue a página.
            </p>
          )}
          {base.estado === 'pronto' && (
            <PainelIndicadores
              linhas={linhas}
              filtros={filtros}
              municipios={municipios}
              regionalDe={regionalDe}
              aoMudar={(parte) => setFiltros((f) => ({ ...f, ...parte }))}
              aoEscolherMunicipio={escolherMunicipio}
              aoEscolherRegional={escolherRegional}
            />
          )}
        </aside>
      </main>
    </div>
  )
}

export default App
