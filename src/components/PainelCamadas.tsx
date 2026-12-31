import { CATALOGO } from '../camadas/catalogo'
import { CORES_TOTAIS } from '../camadas/cores'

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
                style={
                  camada.tipo === 'linha'
                    ? { borderTop: `${Math.max(camada.espessura, 1)}px solid ${camada.cor}` }
                    : { height: 14, background: CORES_TOTAIS[2] }
                }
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
