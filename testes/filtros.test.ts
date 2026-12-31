import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SEM_FILTROS, comMunicipio, comRegional, filtroDoMapa } from '../src/dados/filtros.ts'

const municipios = [
  { cod_ibge: '1', regional: 'Mata' },
  { cod_ibge: '2', regional: 'Sul' },
]

test('município de outra regional solta o filtro de regional', () => {
  const mata = comRegional(SEM_FILTROS, 'Mata', municipios)
  assert.equal(comMunicipio(mata, '1', municipios).regional, 'Mata')
  assert.equal(comMunicipio(mata, '2', municipios).regional, '')
  assert.equal(comMunicipio(mata, '', municipios).regional, 'Mata')
})

test('trocar de regional solta o município que não é dela', () => {
  const f = comMunicipio(SEM_FILTROS, '1', municipios)
  assert.equal(comRegional(f, 'Mata', municipios).municipio, '1')
  assert.equal(comRegional(f, 'Sul', municipios).municipio, '')
  assert.equal(comRegional(f, '', municipios).municipio, '1')
})

test('filtro do mapa só tem os campos escolhidos, inclusive o valor zero', () => {
  assert.deepEqual(filtroDoMapa(SEM_FILTROS), ['all'])
  assert.deepEqual(filtroDoMapa({ ...SEM_FILTROS, situacao: 0 }), ['all', ['==', ['get', 'sit'], 0]])
  assert.equal(filtroDoMapa({ regional: 'Mata', municipio: '1', situacao: 0, condicao: 1, porte: 2 }).length, 5)
})
