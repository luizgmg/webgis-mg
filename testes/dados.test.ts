// Confere se os arquivos publicados combinam entre si
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { REGIONAIS, arquivoDaRegional } from '../src/dados/car.ts'
import type { Linha, LinhaAno } from '../src/dados/indicadores.ts'

const pasta = new URL('../public/dados/', import.meta.url)
const ler = (nome: string) => JSON.parse(readFileSync(new URL(nome, pasta), 'utf-8'))

const municipios: { properties: { cod_ibge: string; regional: string } }[] =
  ler('municipios.geojson').features
const linhas: Linha[] = ler('car/indicadores.json').linhas
const linhasAno: LinhaAno[] = ler('car/indicadores_ano.json').linhas

test('cada município tem índice de imóveis e a contagem bate com os indicadores', () => {
  assert.equal(municipios.length, 853)
  assert.equal(readdirSync(new URL('car/imoveis/', pasta)).length, 853)
  const totais = new Map<number, number>()
  for (const l of linhas) totais.set(l[0], (totais.get(l[0]) ?? 0) + l[4])
  for (const { properties: m } of municipios) {
    const registros: string[][] = ler(`car/imoveis/${m.cod_ibge}.json`)
    assert.equal(registros.length, totais.get(Number(m.cod_ibge)), m.cod_ibge)
    assert.equal(new Set(registros.map((r) => r[0])).size, registros.length, 'código repetido')
  }
})

test('indicadores por ano têm o mesmo total', () => {
  const somar = (l: number[][], coluna: number) => l.reduce((s, x) => s + x[coluna], 0)
  assert.equal(somar(linhasAno, 5), somar(linhas, 4))
})

test('cada regional tem seus polígonos, abaixo do limite de 100 MB do GitHub', () => {
  assert.deepEqual([...new Set(municipios.map((m) => m.properties.regional))].sort(), [...REGIONAIS].sort())
  for (const r of REGIONAIS) {
    const tamanho = statSync(new URL(`car/tiles/${arquivoDaRegional(r)}.pmtiles`, pasta)).size
    assert.ok(tamanho > 0 && tamanho < 100 * 2 ** 20, r)
  }
})
