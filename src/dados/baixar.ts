import { useEffect, useState } from 'react'

export async function baixarJson<T>(arquivo: string): Promise<T> {
  const resposta = await fetch(import.meta.env.BASE_URL + arquivo)
  if (!resposta.ok) throw new Error(`Falha ao carregar ${arquivo}: ${resposta.status}`)
  return resposta.json()
}

// O que a tela precisa saber sobre um arquivo que vem da internet
export type Carga<T> =
  | { estado: 'carregando' }
  | { estado: 'erro' }
  | { estado: 'pronto'; dados: T }

/**
 * Executa `carregar` quando o componente aparece e sempre que a função mudar.
 * A função precisa ser estável: declarada fora do componente ou com useCallback.
 */
export function useCarga<T>(carregar: () => Promise<T>): Carga<T> {
  const [resultado, setResultado] = useState<{ de: () => Promise<T>; carga: Carga<T> } | null>(null)

  useEffect(() => {
    let atual = true // evita que uma resposta atrasada substitua uma mais nova
    carregar()
      .then((dados) => atual && setResultado({ de: carregar, carga: { estado: 'pronto', dados } }))
      .catch((erro) => {
        console.error(erro)
        if (atual) setResultado({ de: carregar, carga: { estado: 'erro' } })
      })
    return () => {
      atual = false
    }
  }, [carregar])

  return resultado?.de === carregar ? resultado.carga : { estado: 'carregando' }
}
