# Transforma o MG_AREA_IMOVEL.gpkg (SICAR) nos arquivos que o site usa:
#   car/tiles/<regional>.pmtiles   polígonos para o mapa, um arquivo por regional do IEF
#   car/imoveis/<cod_ibge>.json    atributos e localização de cada imóvel (busca e ficha)
#   car/indicadores.json           totais por município, situação, condição e porte
#   car/indicadores_ano.json       os mesmos grupos, por ano de inscrição
#
# Rodar no PowerShell, na raiz do projeto, com o Python do QGIS:
#   & "C:\Program Files\QGIS 3.44.11\bin\python-qgis-ltr.bat" scripts\preparar_car.py
# Para testar com uma regional só:  ... scripts\preparar_car.py "Mata"
from collections import Counter
from multiprocessing import Pool
from pathlib import Path
import json
import os
import sqlite3
import sys
import time
import unicodedata

import shapely
from osgeo import gdal, ogr, osr

# ---------------- Configuração ----------------
ENTRADA = Path(os.environ.get('CAR_GPKG', r'C:\Users\User\Desktop\LG\SICAR_DATA\MG_AREA_IMOVEL.gpkg'))
DADOS = Path(__file__).resolve().parent.parent / 'public' / 'dados'
SAIDA = Path(os.environ.get('CAR_SAIDA', DADOS / 'car'))
DATA_BASE = '2026-12-17'     # data de extração informada pelo SICAR no próprio arquivo
ZOOM_MINIMO, ZOOM_MAXIMO = 11, 12  # com EXTENT=8192, o zoom 12 guarda detalhes de ~1 m
PROCESSOS = 3                # cada um usa até ~500 MB de memória
LARGURA_MINIMA = 1.5e-5      # em graus (~1,5 m): mais fino que isso some na grade dos tiles
LIMITE_MB = 100              # o GitHub recusa arquivos maiores que isso
# ----------------------------------------------

# Nos dados do site cada categoria vira um número: a posição dela nestas listas
SITUACOES = ['AT', 'PE', 'SU', 'CA']
CONDICOES = [
    'Aguardando análise',
    'Em análise',
    'Analisado, aguardando atendimento a notificação',
    'Aguardando análise, após revisão ou atendimento da notificação',
    'Analisado, aguardando regularização ambiental (Lei nº 12.651/2012)',
    'Analisado, em conformidade com a Lei nº 12.651/2012',
    'Analisado, em conformidade com a Lei nº 12.651/2012, com ativos ambientais',
]
TIPOS = ['IRU', 'AST', 'PCT']

gdal.UseExceptions()


def abrir():
    # immutable=1: abre só para leitura e não cria arquivos auxiliares ao lado do original
    return sqlite3.connect(f'file:{ENTRADA.as_posix()}?mode=ro&immutable=1', uri=True)


def porte(tipo, modulos):
    """Lei 8.629/1993: pequeno até 4 módulos fiscais, médio até 15, grande acima.
    0 = sem classificação: módulo zerado, assentamento ou território tradicional,
    nos quais o campo não acompanha a área."""
    if tipo != 'IRU' or not modulos or modulos <= 0:
        return 0
    return 1 if modulos <= 4 else 2 if modulos <= 15 else 3


def poligono(blob):
    """Lê a geometria do GeoPackage e corrige as inválidas. Devolve (geometria, corrigida)."""
    envelope = [0, 32, 48, 48, 64][(blob[3] >> 1) & 7]
    g = shapely.force_2d(shapely.from_wkb(blob[8 + envelope:]))
    if g.is_valid:
        return g, False
    partes = []
    for p in shapely.get_parts(shapely.make_valid(g)):
        partes += shapely.get_parts(p).tolist()     # abre os multipolígonos
    return shapely.MultiPolygon([p for p in partes if p.geom_type == 'Polygon']), True


def para_o_mapa(g):
    """Engrossa lascas que sumiriam do tile. Vale só para o desenho; a área não muda."""
    if 2 * g.area / g.length >= LARGURA_MINIMA:
        return g, False
    return shapely.buffer(g, LARGURA_MINIMA, join_style='mitre'), True


def nome_arquivo(regional):
    sem_acento = unicodedata.normalize('NFD', regional).encode('ascii', 'ignore').decode()
    return sem_acento.lower().replace(' ', '-')


def gravar(caminho, dados):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def data_curta(texto):
    return int(texto.replace('-', '')) if texto else 0


def ler_imoveis(codigos_ibge):
    """Lê os imóveis de um grupo de municípios. Código repetido: fica o registro mais recente."""
    banco = abrir()
    marcas = ','.join('?' * len(codigos_ibge))
    onde = f'substr(cod_imovel, 4, 7) IN ({marcas})'
    descartar = {linha[0] for linha in banco.execute(f'''
        SELECT id FROM (SELECT id, row_number() OVER (PARTITION BY cod_imovel
            ORDER BY dat_atuali DESC, num_retific DESC, id DESC) AS ordem
        FROM AREA_IMOVEL WHERE {onde}) WHERE ordem > 1''', codigos_ibge)}
    for linha in banco.execute(f'''
            SELECT id, cod_imovel, ind_status, des_condic, ind_tipo, num_area, mod_fiscal,
                   dat_criaca, dat_atuali, num_retific, municipio, the_geom
            FROM AREA_IMOVEL WHERE {onde}''', codigos_ibge):
        if linha[0] not in descartar:
            yield linha[1:]


def preparar_regional(tarefa):
    """Gera os tiles e os índices de uma regional e devolve os totais dela."""
    regional, municipios = tarefa
    inicio = time.time()
    destino = SAIDA / 'tiles' / f'{nome_arquivo(regional)}.pmtiles'
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.unlink(missing_ok=True)

    srs = osr.SpatialReference()
    srs.ImportFromEPSG(4326)
    srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    # MAX_SIZE e MAX_FEATURES altos: por padrão o GDAL descarta feições de tiles pesados
    saida = gdal.GetDriverByName('PMTiles').Create(str(destino), 0, 0, 0, gdal.GDT_Unknown, options=[
        f'MINZOOM={ZOOM_MINIMO}', f'MAXZOOM={ZOOM_MAXIMO}', 'NAME=CAR',
        'MAX_SIZE=50000000', 'MAX_FEATURES=2000000', 'SIMPLIFICATION=2', 'SIMPLIFICATION_MAX_ZOOM=0',
        'EXTENT=8192', 'BUFFER=64'])
    camada = saida.CreateLayer('imoveis', srs, ogr.wkbMultiPolygon)
    camada.CreateField(ogr.FieldDefn('cod', ogr.OFTString))
    for campo in ('sit', 'cond', 'porte'):
        camada.CreateField(ogr.FieldDefn(campo, ogr.OFTInteger))

    linhas = ler_imoveis(list(municipios))
    indices = {m: [] for m in municipios}
    grupos, areas, por_ano = Counter(), Counter(), Counter()
    divergentes, corrigidas, engrossadas = Counter(), 0, 0
    for (codigo, situacao, condicao, tipo, area, modulos, criacao, atualizacao,
         retificacoes, municipio, blob) in linhas:
        ibge, chave = codigo[3:10], codigo[11:]
        sit, cond, por = SITUACOES.index(situacao), CONDICOES.index(condicao), porte(tipo, modulos)
        g, corrigida = poligono(blob)
        corrigidas += corrigida
        if municipio != municipios[ibge]:
            divergentes[(ibge, municipio)] += 1

        feicao = ogr.Feature(camada.GetLayerDefn())
        feicao['cod'], feicao['sit'], feicao['cond'], feicao['porte'] = codigo, sit, cond, por
        desenho, engrossada = para_o_mapa(g)
        engrossadas += engrossada
        feicao.SetGeometry(ogr.CreateGeometryFromWkb(shapely.to_wkb(desenho)))
        camada.CreateFeature(feicao)

        x0, y0, x1, y1 = g.bounds
        # Localização em décimos de milésimo de grau (cerca de 11 m)
        caixa = [int(x0 * 1e4) - 1, int(y0 * 1e4) - 1, int(x1 * 1e4) + 1, int(y1 * 1e4) + 1]
        indices[ibge].append([chave, sit, cond, TIPOS.index(tipo), por, round(area, 4), round(modulos, 4),
                              data_curta(criacao), data_curta(atualizacao), retificacoes, *caixa])
        grupos[(ibge, sit, cond, por)] += 1
        areas[(ibge, sit, cond, por)] += area
        por_ano[(ibge, sit, cond, por, int(criacao[:4]))] += 1
    camada = None
    saida = None        # fechar o arquivo é o que dispara a gravação dos tiles

    for ibge, lista in indices.items():
        gravar(SAIDA / 'imoveis' / f'{ibge}.json', sorted(lista))
    faltam = conferir_tiles(destino, indices)
    return {'regional': regional, 'arquivo': destino.name, 'mb': destino.stat().st_size / 2**20,
            'imoveis': sum(grupos.values()), 'faltam': faltam, 'corrigidas': corrigidas, 'engrossadas': engrossadas,
            'divergentes': divergentes, 'grupos': grupos, 'areas': areas, 'por_ano': por_ano,
            'segundos': time.time() - inicio}


def conferir_tiles(arquivo, indices):
    """Relê o zoom máximo e devolve os códigos que não aparecem em nenhum tile."""
    esperados = {f'MG-{ibge}-{linha[0]}' for ibge, lista in indices.items() for linha in lista}
    tiles = gdal.OpenEx(str(arquivo), gdal.OF_VECTOR, open_options=[f'ZOOM_LEVEL={ZOOM_MAXIMO}', 'CLIP=NO'])
    for feicao in tiles.GetLayer(0):
        esperados.discard(feicao['cod'])
    return sorted(esperados)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    regionais = {}
    lista = json.loads((DADOS / 'municipios.geojson').read_text(encoding='utf-8'))['features']
    for m in sorted((f['properties'] for f in lista), key=lambda m: m['cod_ibge']):
        regionais.setdefault(m['regional'], {})[m['cod_ibge']] = m['nome']
    escolhidas = sys.argv[1:] or sorted(regionais)

    # As maiores primeiro, para os processos terminarem mais ou menos juntos
    tarefas = sorted(((r, regionais[r]) for r in escolhidas), key=lambda t: -len(t[1]))
    resultados = []
    with Pool(PROCESSOS, maxtasksperchild=1) as pool:
        for r in pool.imap_unordered(preparar_regional, tarefas, chunksize=1):
            print(f"{r['regional']}: {r['imoveis']} imóveis, {r['mb']:.1f} MB, "
                  f"{r['segundos']:.0f} s, ausentes nos tiles: {len(r['faltam'])}", flush=True)
            resultados.append(r)

    grupos, areas, por_ano, divergentes = Counter(), Counter(), Counter(), Counter()
    for r in resultados:
        grupos.update(r['grupos'])
        areas.update(r['areas'])
        por_ano.update(r['por_ano'])
        divergentes.update(r['divergentes'])

    # Relatório de conferência
    total = sum(grupos.values())
    faltam = [c for r in resultados for c in r['faltam']]
    print('\nImóveis gravados:', total)
    print('Área cadastrada (ha):', round(sum(areas.values()), 2))
    print('Geometrias corrigidas:', sum(r['corrigidas'] for r in resultados))
    print('Lascas engrossadas só no desenho:', sum(r['engrossadas'] for r in resultados))
    print('Município do campo diferente do município do código:', sum(divergentes.values()))
    print('Ausentes no zoom máximo:', len(faltam), faltam[:5])
    print('Tiles (MB): total', round(sum(r['mb'] for r in resultados), 1),
          '| maior', round(max(r['mb'] for r in resultados), 1))
    problemas = [r['arquivo'] for r in resultados if r['mb'] >= LIMITE_MB]
    if len(escolhidas) < len(regionais):
        print('\nTeste parcial: indicadores não foram gravados.')
        return
    linhas, distintos = abrir().execute(
        'SELECT count(*), count(DISTINCT cod_imovel) FROM AREA_IMOVEL').fetchone()
    print(f'Origem: {linhas} registros, {distintos} códigos distintos ({linhas - distintos} repetidos descartados)')

    gravar(SAIDA / 'indicadores.json', {
        'data_base': DATA_BASE,
        'colunas': ['cod_ibge', 'situacao', 'condicao', 'porte', 'imoveis', 'area_ha'],
        'linhas': [[int(k[0]), *k[1:], n, round(areas[k], 1)] for k, n in sorted(grupos.items())]})
    gravar(SAIDA / 'indicadores_ano.json', {
        'data_base': DATA_BASE,
        'colunas': ['cod_ibge', 'situacao', 'condicao', 'porte', 'ano', 'imoveis'],
        'linhas': [[int(k[0]), *k[1:], n] for k, n in sorted(por_ano.items())]})

    if total != distintos or faltam or problemas:
        sys.exit(f'CONFERÊNCIA FALHOU: total {total} x {distintos}, ausentes {len(faltam)}, '
                 f'acima de {LIMITE_MB} MB: {problemas}')
    print('Conferência aprovada.')


if __name__ == '__main__':
    main()
