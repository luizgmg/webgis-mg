import { semAcento } from './car.ts'

export type Interpretacao =
  | { tipo: 'vazio' }
  | { tipo: 'texto' }
  | { tipo: 'codigo'; codigo: string; ibge: string }
  | { tipo: 'invalido'; motivo: string }

/**
 * Descobre se o texto digitado é um código do CAR e devolve no formato padrão.
 * Aceita minúsculas, espaços, pontos (como no recibo) e falta de hífens.
 */
export function interpretar(digitado: string): Interpretacao {
  const limpo = digitado.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!limpo) return { tipo: 'vazio' }

  // Nome de município não tem números; código tem vários
  const algarismos = limpo.replace(/\D/g, '').length
  if (algarismos < 3) return { tipo: 'texto' }

  const uf = /^([A-Z]{2})\d/.exec(limpo)?.[1]
  if (uf && uf !== 'MG') {
    return { tipo: 'invalido', motivo: `Este código é de ${uf}. O mapa cobre só Minas Gerais.` }
  }
  const partes = /^(?:MG)?(31\d{5})([0-9A-F]*)$/.exec(limpo)
  if (!partes) {
    return {
      tipo: 'invalido',
      motivo: 'Código inválido. O formato é MG-, 7 números do município e 32 letras de A a F ou números.',
    }
  }
  const [, ibge, chave] = partes
  if (!chave) return { tipo: 'texto' }
  if (chave.length !== 32) {
    const diferenca = Math.abs(32 - chave.length)
    return {
      tipo: 'invalido',
      motivo: `Código ${chave.length < 32 ? 'incompleto: faltam' : 'longo demais: sobram'} ${diferenca} caracteres.`,
    }
  }
  return { tipo: 'codigo', ibge, codigo: `MG-${ibge}-${chave}` }
}

/** Municípios cujo nome (ou código IBGE) combina com o texto; os que começam por ele vêm antes. */
export function buscarMunicipios<T extends { nome: string; cod_ibge: string }>(
  municipios: T[],
  digitado: string,
  limite = 8,
): T[] {
  const alvo = semAcento(digitado)
  if (alvo.length < 2) return []
  const codigo = alvo.replace(/^mg ?/, '')
  const comeca = municipios.filter(
    (m) => semAcento(m.nome).startsWith(alvo) || m.cod_ibge === codigo,
  )
  const contem = municipios.filter((m) => !comeca.includes(m) && semAcento(m.nome).includes(alvo))
  return [...comeca, ...contem].slice(0, limite)
}
