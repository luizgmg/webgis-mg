import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buscarMunicipios, interpretar } from '../src/dados/busca.ts'
import { arquivoDaRegional, semAcento } from '../src/dados/car.ts'

const CODIGO = 'MG-3100104-0E2D7086E0FD45F29163257836CA1B3D'

test('aceita variações de formatação do mesmo código', () => {
  const variacoes = [
    CODIGO,
    CODIGO.toLowerCase(),
    `  ${CODIGO}  `,
    CODIGO.replaceAll('-', ''),
    'MG-3100104-0E2D.7086.E0FD.45F2.9163.2578.36CA.1B3D',
    '3100104 0E2D7086E0FD45F29163257836CA1B3D',
  ]
  for (const v of variacoes) {
    assert.deepEqual(interpretar(v), { tipo: 'codigo', ibge: '3100104', codigo: CODIGO }, v)
  }
})

test('explica por que um código é inválido', () => {
  const motivo = (t: string) => {
    const r = interpretar(t)
    return r.tipo === 'invalido' ? r.motivo : r.tipo
  }
  assert.match(motivo(CODIGO.slice(0, -2)), /faltam 2/)
  assert.match(motivo(`${CODIGO}AB`), /sobram 2/)
  assert.match(motivo(CODIGO.replace('MG', 'SP')), /SP/)
  assert.match(motivo(CODIGO.replace('0E2D', '0G2D')), /inválido/)
})

test('separa nome de município, código IBGE e texto vazio', () => {
  assert.equal(interpretar('Abadia').tipo, 'texto')
  assert.equal(interpretar('3100104').tipo, 'texto')
  assert.equal(interpretar(' - ').tipo, 'vazio')
})

test('busca município sem exigir acento, hífen ou apóstrofo', () => {
  const lista = ['São João del Rei', 'Olhos-d’Água', 'Água Boa', 'Pingo-d\'Água'].map((nome, i) => ({
    nome,
    cod_ibge: String(3100000 + i),
  }))
  const nomes = (t: string) => buscarMunicipios(lista, t).map((m) => m.nome)
  assert.deepEqual(nomes('sao joao'), ['São João del Rei'])
  // Quem começa pelo texto vem antes de quem só o contém
  assert.equal(nomes('agua')[0], 'Água Boa')
  assert.equal(nomes('agua').length, 3)
  assert.deepEqual(nomes('3100002'), ['Água Boa'])
  assert.deepEqual(nomes('xyz'), [])
})

test('nome do arquivo da regional segue o do script', () => {
  assert.equal(arquivoDaRegional('Alto Médio São Francisco'), 'alto-medio-sao-francisco')
  assert.equal(semAcento('TRIÂNGULO'), 'triangulo')
})
