import type { Municipio, Regional } from '../dados/territorio'

interface Props {
  municipio: Municipio
  regional: Regional
  vizinhos: Municipio[]
  aoSelecionar: (codIbge: string | null) => void
}

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

export function Ficha({ municipio, regional, vizinhos, aoSelecionar }: Props) {
  return (
    <section className="ficha" aria-label="Ficha territorial">
      <header>
        <h2>{municipio.nome}</h2>
        <button type="button" aria-label="Fechar ficha" onClick={() => aoSelecionar(null)}>
          ×
        </button>
      </header>
      <dl>
        <dt>Código IBGE</dt>
        <dd>{municipio.cod_ibge}</dd>
        <dt>Área</dt>
        <dd>{numero.format(municipio.area_km2)} km²</dd>
      </dl>

      <h3>Regional {regional.regional}</h3>
      <dl>
        <dt>Sede</dt>
        <dd>{regional.sede}</dd>
        <dt>Área</dt>
        <dd>{numero.format(regional.area_km2)} km²</dd>
        <dt>Municípios</dt>
        <dd>{regional.municipios}</dd>
      </dl>

      <ul>
        {vizinhos.map((m) => (
          <li key={m.cod_ibge}>
            <button
              type="button"
              aria-current={m.cod_ibge === municipio.cod_ibge}
              onClick={() => aoSelecionar(m.cod_ibge)}
            >
              {m.nome}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
