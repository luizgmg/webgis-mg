import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SEM_FILTROS } from '../src/dados/filtros.ts'
import {
  calcularClasses, classeDe, distribuir, filtrar, parteConforme, porAno, somar,
} from '../src/dados/indicadores.ts'
import type { Linha } from '../src/dados/indicadores.ts'

// Dados inventados, só para o teste
const linhas: Linha[] = [
  [1, 0, 0, 1, 10, 100],
  [1, 0, 5, 2, 5, 500],
  [2, 1, 2, 1, 4, 40],
  [2, 0, 6, 3, 1, 1000],
]
const regionalDe = new Map([[1, 'Mata'], [2, 'Sul']])

test('soma e filtra por território e categoria', () => {
  assert.deepEqual(somar(linhas), { imoveis: 20, area: 1640 })
  const com = (f: object) => somar(filtrar(linhas, { ...SEM_FILTROS, ...f }, regionalDe)).imoveis
  assert.equal(com({ regional: 'Mata' }), 15)
  assert.equal(com({ municipio: '2' }), 5)
  assert.equal(com({ situacao: 0 }), 16)
  assert.equal(com({ regional: 'Sul', situacao: 0, porte: 3 }), 1)
  assert.equal(com({ municipio: '1', situacao: 2 }), 0)
})

test('um gráfico pode ignorar o próprio filtro', () => {
  const f = { ...SEM_FILTROS, porte: 1, regional: 'Mata' }
  assert.equal(somar(filtrar(linhas, f, regionalDe, ['porte'])).imoveis, 15)
  assert.equal(somar(filtrar(linhas, f, regionalDe, ['porte', 'regional'])).imoveis, 20)
})

test('participações somam 1 e base vazia não divide por zero', () => {
  const fatias = distribuir(linhas, 'condicao')
  assert.equal(fatias.length, 7)
  assert.ok(Math.abs(fatias.reduce((s, f) => s + f.parte, 0) - 1) < 1e-9)
  assert.equal(parteConforme(linhas), 6 / 20)
  assert.equal(parteConforme([]), 0)
  assert.equal(distribuir([], 'porte')[0].parte, 0)
})

test('série por ano preenche os anos sem cadastro', () => {
  assert.deepEqual(porAno([[1, 0, 0, 1, 2014, 3], [1, 0, 0, 1, 2016, 2], [2, 0, 0, 1, 2014, 1]]), [
    { ano: 2014, imoveis: 4 }, { ano: 2015, imoveis: 0 }, { ano: 2016, imoveis: 2 },
  ])
  assert.deepEqual(porAno([]), [])
})

test('classes de cor crescem, não se repetem e zero tem classe própria', () => {
  const limites = calcularClasses([0, 12, 150, 480, 990, 2300, 13161])
  assert.deepEqual(limites, [...new Set(limites)].sort((a, b) => a - b))
  assert.equal(classeDe(0, limites), 0)
  assert.equal(classeDe(12, limites), 1)
  assert.equal(classeDe(13161, limites), limites.length + 1)
  assert.deepEqual(calcularClasses([0, 0]), [])
  assert.deepEqual(calcularClasses([3]), [])
})
