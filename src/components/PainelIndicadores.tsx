import { useState } from 'react'
import { baixarJson, useCarga } from '../dados/baixar'
import { DATA_BASE, FONTE_CAR, corDaCondicao } from '../dados/car'
import type { Filtros } from '../dados/filtros'
import { agrupar, distribuir, filtrar, parteConforme, porAno, somar } from '../dados/indicadores'
import type { Linha, LinhaAno } from '../dados/indicadores'
import type { Municipio } from '../dados/territorio'
import { Barras } from './Barras'

interface Props {
  linhas: Linha[]
  filtros: Filtros
  municipios: Municipio[]
  regionalDe: Map<number, string>
  aoMudar: (parte: Partial<Filtros>) => void
  aoEscolherMunicipio: (codIbge: string) => void
  aoEscolherRegional: (regional: string) => void
}

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const porcento = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const VERDE = '#0f5c4d'
const TAMANHO_RANKING = 10

export function PainelIndicadores(props: Props) {
  const { linhas, filtros, municipios, regionalDe, aoMudar } = props
  const [ranking, setRanking] = useState<'municipios' | 'regionais'>('municipios')
  const [verAnos, setVerAnos] = useState(false)

  const filtradas = filtrar(linhas, filtros, regionalDe)
  const total = somar(filtradas)
  const municipio = municipios.find((m) => m.cod_ibge === filtros.municipio)
  const territorio = municipio
    ? municipio.nome
    : filtros.regional
      ? `Regional ${filtros.regional}`
      : 'Minas Gerais'

  // Cada gráfico ignora o próprio filtro: a barra escolhida fica marcada e as outras continuam
  const barrasDe = (campo: 'situacao' | 'condicao' | 'porte') =>
    distribuir(filtrar(linhas, filtros, regionalDe, [campo]), campo)
      .filter((f) => f.imoveis > 0 || filtros[campo] === f.valor)
      .map((f) => ({
        id: String(f.valor),
        titulo: f.titulo,
        valor: f.imoveis,
        texto: `${inteiro.format(f.imoveis)} (${porcento.format(f.parte)})`,
        cor: campo === 'condicao' ? corDaCondicao(f.valor) : VERDE,
        ativa: filtros[campo] === f.valor,
      }))
  const alternar = (campo: 'situacao' | 'condicao' | 'porte') => (id: string) =>
    aoMudar({ [campo]: filtros[campo] === Number(id) ? null : Number(id) })

  return (
    <section className="indicadores" aria-label="Indicadores">
      <h2>Indicadores: {territorio}</h2>
      <div className="cartoes" aria-live="polite">
        <p>
          <strong>{inteiro.format(total.imoveis)}</strong> imóveis cadastrados
        </p>
        <p>
          <strong>{inteiro.format(total.area)}</strong> ha de área cadastrada*
        </p>
        <p>
          <strong>{total.imoveis ? porcento.format(parteConforme(filtradas)) : '–'}</strong>{' '}
          analisados e em conformidade
        </p>
      </div>
      {total.imoveis === 0 && (
        <p className="nota">Nenhum imóvel atende a esses filtros. Remova algum para ver resultados.</p>
      )}
      <p className="nota">
        * Soma das áreas declaradas. Não é a área real ocupada: há cadastros sobrepostos e áreas com
        erro de declaração.
      </p>

      <Barras titulo="Condição da análise" barras={barrasDe('condicao')} aoClicar={alternar('condicao')} />
      <Barras titulo="Situação do cadastro" barras={barrasDe('situacao')} aoClicar={alternar('situacao')} />
      <p className="nota">
        Pendentes e suspensos entram nos totais; use o filtro para separá-los. A base pública desta
        data não traz cadastros cancelados.
      </p>
      <Barras titulo="Porte" barras={barrasDe('porte')} aoClicar={alternar('porte')} />
      <p className="nota">
        Porte pela Lei 8.629/1993. Assentamentos, territórios tradicionais e imóveis com módulo
        fiscal zerado ficam sem classificação.
      </p>

      <div className="alternador" role="group" aria-label="Ranking por">
        <button type="button" aria-pressed={ranking === 'municipios'} onClick={() => setRanking('municipios')}>
          Municípios
        </button>
        <button type="button" aria-pressed={ranking === 'regionais'} onClick={() => setRanking('regionais')}>
          Regionais
        </button>
      </div>
      {ranking === 'municipios' ? <RankingMunicipios {...props} /> : <RankingRegionais {...props} />}

      <details onToggle={(e) => setVerAnos(e.currentTarget.open)}>
        <summary>Cadastros por ano de inscrição</summary>
        {verAnos && <PorAno filtros={filtros} regionalDe={regionalDe} />}
      </details>

      <p className="fonte">
        Fonte: {FONTE_CAR} · dados de {DATA_BASE}. Município conforme o código IBGE do número do CAR.
      </p>
    </section>
  )
}

function RankingMunicipios({ linhas, filtros, municipios, regionalDe, aoEscolherMunicipio }: Props) {
  const grupos = agrupar(filtrar(linhas, filtros, regionalDe, ['municipio']), (l) => String(l[0]))
  const ordem = [...grupos].sort((a, b) => b[1].imoveis - a[1].imoveis)
  const posicao = ordem.findIndex(([ibge]) => ibge === filtros.municipio)
  // Fora dos primeiros, o município escolhido aparece no fim com a posição dele
  const mostrados = ordem.slice(0, TAMANHO_RANKING)
  if (posicao >= TAMANHO_RANKING) mostrados.push(ordem[posicao])
  const barras = mostrados.map(([ibge, t], i) => {
    const lugar = i < TAMANHO_RANKING ? i + 1 : posicao + 1
    return {
      id: ibge,
      titulo: `${lugar}º ${municipios.find((m) => m.cod_ibge === ibge)?.nome ?? ibge}`,
      valor: t.imoveis,
      texto: inteiro.format(t.imoveis),
      cor: VERDE,
      ativa: ibge === filtros.municipio,
    }
  })
  return (
    <Barras
      titulo={`Municípios com mais imóveis${filtros.regional ? ` na regional ${filtros.regional}` : ''}`}
      barras={barras}
      aoClicar={(ibge) => aoEscolherMunicipio(ibge === filtros.municipio ? '' : ibge)}
    />
  )
}

function RankingRegionais({ linhas, filtros, regionalDe, aoEscolherRegional }: Props) {
  const grupos = agrupar(
    filtrar(linhas, filtros, regionalDe, ['municipio', 'regional']),
    (l) => regionalDe.get(l[0]) ?? '',
  )
  const barras = [...grupos]
    .sort((a, b) => b[1].imoveis - a[1].imoveis)
    .map(([regional, t], i) => ({
      id: regional,
      titulo: `${i + 1}º ${regional}`,
      valor: t.imoveis,
      texto: inteiro.format(t.imoveis),
      cor: VERDE,
      ativa: regional === filtros.regional,
    }))
  return (
    <Barras
      titulo="Regionais com mais imóveis"
      barras={barras}
      aoClicar={(r) => aoEscolherRegional(r === filtros.regional ? '' : r)}
    />
  )
}

const carregarAnos = () => baixarJson<{ linhas: LinhaAno[] }>('dados/car/indicadores_ano.json')

function PorAno({ filtros, regionalDe }: Pick<Props, 'filtros' | 'regionalDe'>) {
  const carga = useCarga(carregarAnos)
  if (carga.estado === 'carregando') return <p role="status">Carregando…</p>
  if (carga.estado === 'erro') return <p role="alert" className="erro">Não foi possível carregar.</p>
  const barras = porAno(filtrar(carga.dados.linhas, filtros, regionalDe)).map(({ ano, imoveis }) => ({
    id: String(ano),
    titulo: String(ano),
    valor: imoveis,
    texto: inteiro.format(imoveis),
    cor: VERDE,
    ativa: false,
  }))
  return (
    <>
      <Barras titulo="Imóveis por ano de inscrição" barras={barras} emLinha />
      <p className="nota">
        Só entram cadastros presentes na base atual; os que saíram dela não aparecem. O último ano
        vai até {DATA_BASE}.
      </p>
    </>
  )
}
