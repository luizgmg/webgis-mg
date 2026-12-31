import type { Carga } from '../dados/baixar'
import {
  CONDICOES, DATA_BASE, FONTE_CAR, PORTES, SITUACOES, TIPOS, corDaCondicao,
} from '../dados/car'
import type { Filtros } from '../dados/filtros'
import type { Imovel } from '../dados/imoveis'
import type { Municipio } from '../dados/territorio'

interface Props {
  codigo: string
  carga: Carga<Imovel | null>
  municipios: Municipio[]
  filtros: Filtros
  noPonto: string[]
  aoTrocar: (codigo: string) => void
  aoFechar: () => void
}

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function FichaImovel({
  codigo, carga, municipios, filtros, noPonto, aoTrocar, aoFechar,
}: Props) {
  const municipio = municipios.find((m) => m.cod_ibge === codigo.slice(3, 10))
  const imovel = carga.estado === 'pronto' ? carga.dados : null
  const fora =
    imovel &&
    ((filtros.regional && filtros.regional !== municipio?.regional) ||
      (filtros.municipio && filtros.municipio !== imovel.ibge) ||
      (['situacao', 'condicao', 'porte'] as const).some(
        (campo) => filtros[campo] !== null && filtros[campo] !== imovel[campo],
      ))

  return (
    <section className="ficha" aria-label="Ficha do imóvel" aria-busy={carga.estado === 'carregando'}>
      <header>
        <h2>Imóvel rural</h2>
        <button type="button" aria-label="Fechar ficha do imóvel" onClick={aoFechar}>
          ×
        </button>
      </header>
      <p className="codigo">{codigo}</p>

      {carga.estado === 'carregando' && <p role="status">Carregando atributos…</p>}
      {carga.estado === 'erro' && (
        <p role="alert" className="erro">
          Não foi possível carregar os atributos. Feche a ficha e tente de novo.
        </p>
      )}
      {carga.estado === 'pronto' && !imovel && <p role="alert">Imóvel não encontrado na base.</p>}
      {fora && <p className="nota">Este imóvel está fora dos filtros atuais.</p>}

      {imovel && (
        <dl>
          <dt>Município</dt>
          <dd>{municipio?.nome ?? imovel.ibge}</dd>
          <dt>Regional do IEF</dt>
          <dd>{municipio?.regional ?? 'Não informada'}</dd>
          <dt>Situação</dt>
          <dd>{SITUACOES[imovel.situacao]}</dd>
          <dt>Condição</dt>
          <dd>
            <span className="cor" style={{ background: corDaCondicao(imovel.condicao) }} />{' '}
            {CONDICOES[imovel.condicao]}
          </dd>
          <dt>Tipo</dt>
          <dd>{TIPOS[imovel.tipo]}</dd>
          <dt>Área cadastrada</dt>
          <dd>{numero.format(imovel.area)} ha</dd>
          <dt>Módulos fiscais</dt>
          <dd>{numero.format(imovel.modulos)}</dd>
          <dt>Porte</dt>
          <dd>{PORTES[imovel.porte]}</dd>
          <dt>Inscrição</dt>
          <dd>{imovel.inscricao}</dd>
          <dt>Última atualização</dt>
          <dd>{imovel.atualizacao}</dd>
          <dt>Retificações</dt>
          <dd>{imovel.retificacoes}</dd>
        </dl>
      )}
      <p className="fonte">
        {FONTE_CAR} · dados de {DATA_BASE}. Informações declaradas pelo proprietário ou possuidor.
      </p>

      {noPonto.length > 1 && (
        <>
          <h3>Há {noPonto.length} cadastros sobrepostos neste ponto</h3>
          <ul className="lista">
            {noPonto.map((c) => (
              <li key={c}>
                <button type="button" aria-current={c === codigo} onClick={() => aoTrocar(c)}>
                  {c.slice(0, 19)}…
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
