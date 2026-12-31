// Vocabulário do CAR: o que significa cada número gravado pelo scripts/preparar_car.py.
// A posição na lista é o número usado nos arquivos; não mude a ordem aqui sem mudar lá.

export const DATA_BASE = '17/12/2026'
export const FONTE_CAR = 'SICAR, consulta pública'

export const SITUACOES = ['Ativo', 'Pendente', 'Suspenso', 'Cancelado']

export const CONDICOES = [
  'Aguardando análise',
  'Em análise',
  'Analisado, aguardando atendimento a notificação',
  'Aguardando análise, após revisão ou atendimento da notificação',
  'Analisado, aguardando regularização ambiental',
  'Analisado, em conformidade com a Lei 12.651/2012',
  'Analisado, em conformidade, com ativos ambientais',
]

export const PORTES = [
  'Sem classificação',
  'Pequeno (até 4 módulos fiscais)',
  'Médio (mais de 4 a 15 módulos)',
  'Grande (mais de 15 módulos)',
]

export const TIPOS = ['Imóvel rural', 'Assentamento', 'Território tradicional']

// Sete cores no mapa seriam impossíveis de distinguir: as condições viram três grupos
export const GRUPOS = [
  { titulo: 'Aguardando ou em análise', cor: '#c98500', condicoes: [0, 1, 3] },
  { titulo: 'Analisado, com pendência', cor: '#8a4fa3', condicoes: [2, 4] },
  { titulo: 'Analisado, em conformidade', cor: '#008a5e', condicoes: [5, 6] },
]

export function corDaCondicao(condicao: number): string {
  return GRUPOS.find((g) => g.condicoes.includes(condicao))?.cor ?? '#5b6863'
}

// Cada regional tem um arquivo de polígonos, para nenhum passar do limite do GitHub
export const REGIONAIS = [
  'Alto Médio São Francisco',
  'Alto Paranaíba',
  'Centro Norte',
  'Centro Oeste',
  'Centro Sul',
  'Jequitinhonha',
  'Mata',
  'Metropolitana',
  'Nordeste',
  'Noroeste',
  'Norte',
  'Rio Doce',
  'Sul',
  'Triângulo',
]

/** "Jequitinhonha" e "jequitinhonha", "Água Boa" e "agua boa" passam a ser iguais. */
export function semAcento(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function arquivoDaRegional(regional: string): string {
  return semAcento(regional).replaceAll(' ', '-')
}
