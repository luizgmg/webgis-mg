import { CATALOGO } from '../camadas/catalogo'

interface Props {
  visiveis: string[]
  aoAlternar: (id: string) => void
}

export function PainelCamadas({ visiveis, aoAlternar }: Props) {
  return (
    <section className="camadas">
      <h2>Camadas</h2>
      <ul>
        {CATALOGO.map((camada) => (
          <li key={camada.id}>
            <label>
              <input
                type="checkbox"
                checked={visiveis.includes(camada.id)}
                onChange={() => aoAlternar(camada.id)}
              />
              <span
                className="amostra"
                style={{ borderTop: `${Math.max(camada.espessura, 1)}px solid ${camada.cor}` }}
              />
              <span>
                {camada.titulo}
                <small>{camada.fonte}</small>
                {camada.nota && <small>{camada.nota}</small>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
