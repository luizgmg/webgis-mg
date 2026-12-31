import { baixarJson } from './baixar'
import type { Caixa } from './territorio'

export interface Imovel {
  codigo: string
  ibge: string
  situacao: number
  condicao: number
  tipo: number
  porte: number
  area: number // hectares
  modulos: number
  inscricao: string
  atualizacao: string
  retificacoes: number
  caixa: Caixa
}

// Ordem das colunas gravadas pelo scripts/preparar_car.py
type Registro = [
  chave: string, situacao: number, condicao: number, tipo: number, porte: number,
  area: number, modulos: number, inscricao: number, atualizacao: number, retificacoes: number,
  oeste: number, sul: number, leste: number, norte: number,
]

const baixados = new Map<string, Promise<Registro[]>>()

/** Baixa só o arquivo do município que está no código, e uma única vez. */
export async function carregarImovel(codigo: string): Promise<Imovel | null> {
  const ibge = codigo.slice(3, 10)
  let registros = baixados.get(ibge)
  if (!registros) {
    registros = baixarJson<Registro[]>(`dados/car/imoveis/${ibge}.json`)
    baixados.set(ibge, registros)
    // Se falhar, a próxima tentativa baixa de novo
    registros.catch(() => baixados.delete(ibge))
  }
  const registro = (await registros).find((r) => r[0] === codigo.slice(11))
  if (!registro) return null
  const [, situacao, condicao, tipo, porte, area, modulos, inscricao, atualizacao, retificacoes, ...c] =
    registro
  return {
    codigo, ibge, situacao, condicao, tipo, porte, area, modulos, retificacoes,
    inscricao: dataPorExtenso(inscricao),
    atualizacao: dataPorExtenso(atualizacao),
    caixa: [c[0] / 1e4, c[1] / 1e4, c[2] / 1e4, c[3] / 1e4],
  }
}

/** 20140628 vira 28/06/2014; zero significa que o SICAR não informou. */
function dataPorExtenso(numero: number): string {
  if (!numero) return 'Não informada'
  const t = String(numero)
  return `${t.slice(6)}/${t.slice(4, 6)}/${t.slice(0, 4)}`
}
