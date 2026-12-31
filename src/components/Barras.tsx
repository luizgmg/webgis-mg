interface Barra {
  id: string
  titulo: string
  valor: number
  texto: string
  cor: string
  ativa: boolean
}

interface Props {
  titulo: string
  barras: Barra[]
  // Com esta função as barras viram botões que filtram
  aoClicar?: (id: string) => void
  // Título e barra na mesma linha, para rótulos curtos como anos
  emLinha?: boolean
}

/** Gráfico de barras em HTML. Os valores ficam sempre escritos, então dispensa eixo e tabela. */
export function Barras({ titulo, barras, aoClicar, emLinha }: Props) {
  const maior = Math.max(1, ...barras.map((b) => b.valor))
  const algumaAtiva = barras.some((b) => b.ativa)

  return (
    <figure className={emLinha ? 'barras em-linha' : 'barras'}>
      <figcaption>{titulo}</figcaption>
      {barras.length === 0 && <p className="nota">Sem dados para os filtros atuais.</p>}
      <ul>
        {barras.map((b) => {
          const conteudo = (
            <>
              <span className="barra-titulo">{b.titulo}</span>
              <span className="barra-valor">{b.texto}</span>
              <span className="barra-trilho">
                <span style={{ width: `${(100 * b.valor) / maior}%`, background: b.cor }} />
              </span>
            </>
          )
          return (
            <li key={b.id} className={algumaAtiva && !b.ativa ? 'apagada' : undefined}>
              {aoClicar ? (
                <button type="button" aria-pressed={b.ativa} onClick={() => aoClicar(b.id)}>
                  {conteudo}
                </button>
              ) : (
                <div>{conteudo}</div>
              )}
            </li>
          )
        })}
      </ul>
    </figure>
  )
}
