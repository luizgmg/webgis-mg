import { Fragment } from 'react'
import { CONDICOES, PORTES, SITUACOES } from '../dados/car'
import type { Filtros } from '../dados/filtros'
import type { Municipio, Regional } from '../dados/territorio'

interface Props {
  filtros: Filtros
  municipios: Municipio[]
  regionais: Regional[]
  aoMudar: (parte: Partial<Filtros>) => void
  aoEscolherMunicipio: (codIbge: string) => void
  aoEscolherRegional: (regional: string) => void
}

const ATRIBUTOS = [
  { campo: 'situacao', titulo: 'Situação do cadastro', todos: 'Todas', opcoes: SITUACOES },
  { campo: 'condicao', titulo: 'Condição da análise', todos: 'Todas', opcoes: CONDICOES },
  { campo: 'porte', titulo: 'Porte', todos: 'Todos', opcoes: PORTES },
] as const

export function PainelFiltros({
  filtros, municipios, regionais, aoMudar, aoEscolherMunicipio, aoEscolherRegional,
}: Props) {
  const municipio = municipios.find((m) => m.cod_ibge === filtros.municipio)

  // Cada filtro ligado vira uma etiqueta que pode ser removida sozinha
  const ativos: { texto: string; remover: () => void }[] = []
  if (filtros.regional) {
    ativos.push({ texto: `Regional ${filtros.regional}`, remover: () => aoEscolherRegional('') })
  }
  if (municipio) ativos.push({ texto: municipio.nome, remover: () => aoEscolherMunicipio('') })
  for (const { campo, opcoes } of ATRIBUTOS) {
    const valor = filtros[campo]
    if (valor !== null) {
      ativos.push({ texto: opcoes[valor], remover: () => aoMudar({ [campo]: null }) })
    }
  }

  return (
    <section className="filtros">
      <h2>Filtros</h2>
      <label htmlFor="filtro-regional">Regional do IEF</label>
      <select
        id="filtro-regional"
        value={filtros.regional}
        onChange={(e) => aoEscolherRegional(e.target.value)}
      >
        <option value="">Todas</option>
        {regionais.map((r) => (
          <option key={r.regional}>{r.regional}</option>
        ))}
      </select>
      <label htmlFor="filtro-municipio">Município</label>
      <select
        id="filtro-municipio"
        value={filtros.municipio}
        onChange={(e) => aoEscolherMunicipio(e.target.value)}
      >
        <option value="">Todos</option>
        {municipios
          .filter((m) => !filtros.regional || m.regional === filtros.regional)
          .map((m) => (
            <option key={m.cod_ibge} value={m.cod_ibge}>
              {m.nome}
            </option>
          ))}
      </select>
      {ATRIBUTOS.map(({ campo, titulo, todos, opcoes }) => (
        <Fragment key={campo}>
          <label htmlFor={`filtro-${campo}`}>{titulo}</label>
          <select
            id={`filtro-${campo}`}
            value={filtros[campo] ?? ''}
            onChange={(e) =>
              aoMudar({ [campo]: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">{todos}</option>
            {opcoes.map((opcao, valor) => (
              <option key={opcao} value={valor}>
                {opcao}
              </option>
            ))}
          </select>
        </Fragment>
      ))}

      {ativos.length > 0 && (
        <div className="ativos">
          <ul aria-label="Filtros ativos">
            {ativos.map(({ texto, remover }) => (
              <li key={texto}>
                <button type="button" aria-label={`Remover filtro: ${texto}`} onClick={remover}>
                  {texto} <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="limpar"
            onClick={() =>
              aoMudar({ regional: '', municipio: '', situacao: null, condicao: null, porte: null })
            }
          >
            Limpar filtros
          </button>
        </div>
      )}
    </section>
  )
}
