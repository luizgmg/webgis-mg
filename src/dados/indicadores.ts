import { CONDICOES, GRUPOS, PORTES, SITUACOES } from './car.ts'
import type { Filtros } from './filtros.ts'

// Uma linha do arquivo agregado, na ordem das colunas gravadas pelo script:
// código IBGE, situação, condição, porte, quantidade de imóveis, área (ha)
export type Linha = [number, number, number, number, number, number]
// O arquivo por ano troca a área pelo ano: ..., ano, quantidade
export type LinhaAno = [number, number, number, number, number, number]

export interface Total {
  imoveis: number
  area: number
}

type Campo = keyof Filtros

/**
 * Linhas que passam nos filtros. `ignorar` deixa de fora algum campo: o gráfico de
 * porte, por exemplo, ignora o filtro de porte para continuar mostrando as outras barras.
 */
export function filtrar<T extends Linha | LinhaAno>(
  linhas: T[],
  filtros: Filtros,
  regionalDe: Map<number, string>,
  ignorar: Campo[] = [],
): T[] {
  const f = { ...filtros }
  for (const campo of ignorar) Object.assign(f, { [campo]: typeof f[campo] === 'string' ? '' : null })
  const municipio = Number(f.municipio)
  return linhas.filter(
    ([ibge, situacao, condicao, porte]) =>
      (!f.municipio || ibge === municipio) &&
      (!f.regional || regionalDe.get(ibge) === f.regional) &&
      (f.situacao === null || situacao === f.situacao) &&
      (f.condicao === null || condicao === f.condicao) &&
      (f.porte === null || porte === f.porte),
  )
}

export function somar(linhas: Linha[]): Total {
  let imoveis = 0
  let area = 0
  for (const linha of linhas) {
    imoveis += linha[4]
    area += linha[5]
  }
  return { imoveis, area }
}

export function agrupar<C>(linhas: Linha[], chave: (linha: Linha) => C): Map<C, Total> {
  const grupos = new Map<C, Total>()
  for (const linha of linhas) {
    const c = chave(linha)
    const atual = grupos.get(c) ?? { imoveis: 0, area: 0 }
    atual.imoveis += linha[4]
    atual.area += linha[5]
    grupos.set(c, atual)
  }
  return grupos
}

export interface Fatia extends Total {
  valor: number
  titulo: string
  parte: number // de 0 a 1
}

const TITULOS = { situacao: SITUACOES, condicao: CONDICOES, porte: PORTES }
const COLUNA = { situacao: 1, condicao: 2, porte: 3 } as const

/** Quantos imóveis há em cada categoria de um campo, com a participação no total. */
export function distribuir(linhas: Linha[], campo: keyof typeof TITULOS): Fatia[] {
  const grupos = agrupar(linhas, (l) => l[COLUNA[campo]])
  const total = somar(linhas).imoveis
  return TITULOS[campo].map((titulo, valor) => {
    const { imoveis, area } = grupos.get(valor) ?? { imoveis: 0, area: 0 }
    return { valor, titulo, imoveis, area, parte: total ? imoveis / total : 0 }
  })
}

/** Parte dos imóveis já analisados e em conformidade com o Código Florestal. */
export function parteConforme(linhas: Linha[]): number {
  const total = somar(linhas).imoveis
  const conformes = linhas.filter((l) => GRUPOS[2].condicoes.includes(l[2]))
  return total ? somar(conformes).imoveis / total : 0
}

export function porAno(linhas: LinhaAno[]): { ano: number; imoveis: number }[] {
  const anos = new Map<number, number>()
  for (const linha of linhas) anos.set(linha[4], (anos.get(linha[4]) ?? 0) + linha[5])
  if (!anos.size) return []
  const lista = []
  for (let ano = Math.min(...anos.keys()); ano <= Math.max(...anos.keys()); ano++) {
    lista.push({ ano, imoveis: anos.get(ano) ?? 0 })
  }
  return lista
}

/**
 * Limites de até cinco classes de cor com quantidades parecidas de municípios (quantis),
 * arredondados para números fáceis de ler. Zero fica fora: tem cor própria.
 */
export function calcularClasses(valores: number[]): number[] {
  const ordenados = valores.filter((v) => v > 0).sort((a, b) => a - b)
  if (!ordenados.length) return []
  const limites = [0.2, 0.4, 0.6, 0.8].map((p) => {
    const v = ordenados[Math.floor(p * (ordenados.length - 1))]
    const casa = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1)
    return Math.ceil(v / casa) * casa
  })
  // Com poucos dados os limites se repetem; ficam só os que separam alguém
  const maior = ordenados[ordenados.length - 1]
  return [...new Set(limites)].filter((l) => l < maior)
}

/** 0 = sem imóveis; 1 em diante = classe de cor. */
export function classeDe(valor: number, limites: number[]): number {
  if (valor <= 0) return 0
  return 1 + limites.filter((l) => valor > l).length
}
