import type { Municipio, Regional } from '../dados/territorio'

interface Props {
  municipio: Municipio
  regional?: Regional
  vizinhos: Municipio[]
  aoEscolher: (codIbge: string) => void
}

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

export function FichaMunicipio({ municipio, regional, vizinhos, aoEscolher }: Props) {
  return (
    <section className="ficha" aria-label="Ficha do município">
      <header>
        <h2>{municipio.nome}</h2>
        <button type="button" aria-label="Fechar ficha" onClick={() => aoEscolher('')}>
          ×
        </button>
      </header>
      <dl>
        <dt>Código IBGE</dt>
        <dd>{municipio.cod_ibge}</dd>
        <dt>Área</dt>
        <dd>{numero.format(municipio.area_km2)} km²</dd>
        <dt>Regional do IEF</dt>
        <dd>{municipio.regional}</dd>
        {regional && (
          <>
            <dt>Sede da regional</dt>
            <dd>{regional.sede}</dd>
          </>
        )}
      </dl>
      <p className="fonte">IBGE, 2025 · IEF / IDE-Sisema</p>

      <details>
        <summary>Os {vizinhos.length} municípios da regional</summary>
        <ul className="lista">
          {vizinhos.map((m) => (
            <li key={m.cod_ibge}>
              <button
                type="button"
                aria-current={m.cod_ibge === municipio.cod_ibge}
                onClick={() => aoEscolher(m.cod_ibge)}
              >
                {m.nome}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
