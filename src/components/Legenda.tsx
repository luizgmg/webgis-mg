import { CORES_TOTAIS } from '../camadas/cores'
import { GRUPOS } from '../dados/car'

const numero = new Intl.NumberFormat('pt-BR')

/** Explica as cores dos municípios (de longe) e dos imóveis (de perto). */
export function Legenda({ limites }: { limites: number[] }) {
  const faixas = CORES_TOTAIS.slice(0, limites.length + 1).map((cor, i) => {
    const de = numero.format(i === 0 ? 1 : limites[i - 1] + 1)
    return { cor, texto: i < limites.length ? `${de} a ${numero.format(limites[i])}` : `${de} ou mais` }
  })
  return (
    <section className="legenda">
      <h2>Legenda dos imóveis</h2>
      <h3>De longe: imóveis por município</h3>
      <ul>
        {faixas.map(({ cor, texto }) => (
          <li key={cor}>
            <span className="cor" style={{ background: cor }} />
            {texto}
          </li>
        ))}
      </ul>
      <h3>De perto: condição da análise</h3>
      <ul>
        {GRUPOS.map(({ cor, titulo }) => (
          <li key={cor}>
            <span className="cor" style={{ background: cor }} />
            {titulo}
          </li>
        ))}
      </ul>
    </section>
  )
}
