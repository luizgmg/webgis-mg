# Inspeciona o MG_AREA_IMOVEL.gpkg (só leitura) e imprime o que está em docs/DADOS_CAR.md.
# Rodar com o Python do QGIS:
#   "C:\Program Files\QGIS 3.44.11\bin\python-qgis-ltr.bat" scripts\inspecionar_car.py
from collections import Counter
from multiprocessing import Pool
from pathlib import Path
import json
import os
import sqlite3
import sys
import unicodedata

import shapely

# ---------------- Configuração ----------------
ENTRADA = Path(os.environ.get('CAR_GPKG', r'C:\Users\User\Desktop\LG\SICAR_DATA\MG_AREA_IMOVEL.gpkg'))
MUNICIPIOS = Path(__file__).parent.parent / 'public' / 'dados' / 'municipios.geojson'
PROCESSOS = max(1, (os.cpu_count() or 4) - 2)
# ----------------------------------------------

CAMPOS = ['cod_imovel', 'cod_estado', 'municipio', 'nom_tema', 'des_condic', 'ind_status',
          'num_area', 'dat_criaca', 'dat_atuali', 'num_retific', 'mod_fiscal', 'ind_tipo']


def abrir():
    # immutable=1: o SQLite não cria nenhum arquivo auxiliar ao lado do original
    return sqlite3.connect(f'file:{ENTRADA.as_posix()}?mode=ro&immutable=1', uri=True)


def wkb(blob):
    """Tira o cabeçalho do GeoPackage; o resto é WKB comum."""
    envelope = [0, 32, 48, 48, 64][(blob[3] >> 1) & 7]
    return blob[8 + envelope:]


def geometrias(faixa):
    """Conta problemas de geometria em uma faixa de ids."""
    conta, motivos, exemplos = Counter(), Counter(), []
    linhas = abrir().execute(
        'SELECT cod_imovel, the_geom FROM AREA_IMOVEL WHERE id >= ? AND id < ?', faixa)
    for codigo, blob in linhas:
        if blob is None:
            conta['nula'] += 1
            continue
        g = shapely.from_wkb(wkb(blob))
        conta['lidas'] += 1
        conta['vertices'] += shapely.get_num_coordinates(g)
        conta['vazia'] += g.is_empty
        x0, y0, x1, y1 = g.bounds if not g.is_empty else (-45, -18, -45, -18)
        if x0 < -51.2 or x1 > -39.7 or y0 < -23.1 or y1 > -14.1:
            conta['fora do retângulo de MG'] += 1
        if not g.is_valid:
            conta['inválida'] += 1
            motivos[shapely.is_valid_reason(g).split('[')[0]] += 1
            exemplos.append(codigo)
    return conta, motivos, exemplos[:2]


def simples(texto):
    sem = unicodedata.normalize('NFD', texto).encode('ascii', 'ignore').decode()
    return ' '.join(sem.lower().replace('-', ' ').replace("'", ' ').split())


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    c = abrir()
    print('Tamanho (bytes):', ENTRADA.stat().st_size)
    print('Data do conteúdo:', c.execute('SELECT last_change FROM gpkg_contents').fetchone()[0])
    print('SRC declarado:', c.execute('SELECT srs_id FROM gpkg_geometry_columns').fetchone()[0])
    menor, maior, total = c.execute('SELECT min(id), max(id), count(*) FROM AREA_IMOVEL').fetchone()
    print('Imóveis:', total)

    print('\nCampo | nulos ou vazios | valores distintos')
    for campo in CAMPOS:
        print(' ', campo, *c.execute(
            f"SELECT sum({campo} IS NULL OR {campo} = ''), count(DISTINCT {campo}) FROM AREA_IMOVEL").fetchone())
    for campo in ['ind_status', 'des_condic', 'ind_tipo']:
        print(campo, c.execute(
            f'SELECT {campo}, count(*) FROM AREA_IMOVEL GROUP BY 1 ORDER BY 2 DESC').fetchall())
    print('num_area e mod_fiscal, mín. e máx.:', c.execute(
        'SELECT min(num_area), max(num_area), min(mod_fiscal), max(mod_fiscal) FROM AREA_IMOVEL').fetchone())
    print('mod_fiscal até 4, até 15, acima:', c.execute(
        'SELECT sum(mod_fiscal<=4), sum(mod_fiscal>4 AND mod_fiscal<=15), sum(mod_fiscal>15) FROM AREA_IMOVEL').fetchone())
    print('Áreas zero:', c.execute('SELECT sum(num_area<=0), sum(mod_fiscal<=0) FROM AREA_IMOVEL').fetchone())

    print('\nCódigos repetidos:')
    for linha in c.execute('''SELECT cod_imovel, count(*), group_concat(ind_status), group_concat(num_area),
            group_concat(des_condic, ' / '), count(DISTINCT the_geom) FROM AREA_IMOVEL
            GROUP BY cod_imovel HAVING count(*) > 1'''):
        print(' ', linha)

    print('\nCódigos fora do padrão MG-9999999-32 hexadecimais:', c.execute(
        "SELECT count(*) FROM AREA_IMOVEL WHERE cod_imovel NOT GLOB 'MG-31[0-9][0-9][0-9][0-9][0-9]-"
        + '[0-9A-F]' * 32 + "'").fetchone()[0])
    nomes = {f['properties']['cod_ibge']: f['properties']['nome']
             for f in json.loads(MUNICIPIOS.read_text(encoding='utf-8'))['features']}
    pares = c.execute('''SELECT substr(cod_imovel, 4, 7), municipio, count(*)
                         FROM AREA_IMOVEL GROUP BY 1, 2''').fetchall()
    print('Municípios no código:', len({p[0] for p in pares}),
          '| sem par no IBGE:', [p for p in pares if p[0] not in nomes])
    print('Nome do campo diferente do nome do IBGE para o mesmo código:')
    for ibge, nome, n in pares:
        if ibge in nomes and simples(nome) != simples(nomes[ibge]):
            print(f'  {ibge}: campo "{nome}" x IBGE "{nomes[ibge]}" ({n} imóveis)')

    passo = 20000
    conta, motivos, exemplos = Counter(), Counter(), []
    with Pool(PROCESSOS) as pool:
        for a, b, e in pool.imap_unordered(geometrias, [(i, i + passo) for i in range(menor, maior + 1, passo)]):
            conta += a
            motivos += b
            exemplos += e
    print('\nGeometrias:', dict(conta))
    print('Motivos:', dict(motivos), exemplos[:5])


if __name__ == '__main__':
    main()
