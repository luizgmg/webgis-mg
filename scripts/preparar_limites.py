# Gera regionais, municipios e estado em GeoJSON leve para o WebGIS.
# Rodar no Editor do Terminal Python do QGIS, com as duas camadas abertas.
from pathlib import Path
import json
import processing
from qgis.core import (
    QgsCoordinateReferenceSystem, QgsCoordinateTransform, QgsDistanceArea,
    QgsFeature, QgsField, QgsGeometry, QgsProcessingException, QgsProject,
    QgsSpatialIndex, QgsVectorLayer,
)
from qgis.PyQt.QtCore import QVariant

# ---------------- Configuração ----------------
CAMADA_MUNICIPIOS = 'MG_Municipios_2025'
CAMADA_REGIONAIS = 'ide_1108_mg_ief_regionais_pol'
SAIDA = Path(r'C:\Users\User\projetos\webgis-mg\public\dados')
TOLERANCIA = 0.005      # em graus (cerca de 500 m); maior = arquivo mais leve
CASAS_DECIMAIS = 4      # cerca de 11 m
COBERTURA_MINIMA = 95   # %; abaixo disso o município entra no aviso
# ----------------------------------------------

SRC = QgsCoordinateReferenceSystem('EPSG:4674')
contexto = QgsProject.instance().transformContext()


def buscar(nome):
    camadas = QgsProject.instance().mapLayersByName(nome)
    if len(camadas) != 1:
        raise RuntimeError(f'Esperava 1 camada "{nome}" no projeto, achei {len(camadas)}.')
    return camadas[0]


def em_4674(camada):
    """Lista (feição, geometria válida em EPSG:4674), sem alterar a original."""
    src = camada.crs()
    if not src.isValid():
        e = camada.extent()
        if not (-52 < e.xMinimum() and e.xMaximum() < -39
                and -24 < e.yMinimum() and e.yMaximum() < -13):
            raise RuntimeError(f'{camada.name()} está sem SRC e fora de MG em graus: {e.toString()}')
        print(f'AVISO: {camada.name()} sem SRC; coordenadas em graus dentro de MG, assumido EPSG:4674.')
        src = SRC
    transf = QgsCoordinateTransform(src, SRC, contexto)
    itens = []
    for f in camada.getFeatures():
        g = QgsGeometry(f.geometry())
        g.transform(transf)
        if not g.isGeosValid():
            g = g.makeValid()
        itens.append((f, g))
    return itens


municipios = em_4674(buscar(CAMADA_MUNICIPIOS))
regionais = em_4674(buscar(CAMADA_REGIONAIS))

medidor = QgsDistanceArea()
medidor.setSourceCrs(SRC, contexto)
medidor.setEllipsoid('GRS80')

# 1. Regional de cada município = a de maior área de interseção
indice = QgsSpatialIndex()
for i, (_, g) in enumerate(regionais):
    aux = QgsFeature(i)
    aux.setGeometry(g)
    indice.addFeature(aux)

base = QgsVectorLayer('MultiPolygon?crs=EPSG:4674', 'base', 'memory')
base.dataProvider().addAttributes([
    QgsField('cod_ibge', QVariant.String), QgsField('nome', QVariant.String),
    QgsField('regional', QVariant.String), QgsField('sede', QVariant.String),
    QgsField('area_km2', QVariant.Double),
])
base.updateFields()

novas, divididos, sem_regional = [], [], []
for f, g in municipios:
    areas = {}
    for i in indice.intersects(g.boundingBox()):
        inter = g.intersection(regionais[i][1])
        if not inter.isEmpty():
            areas[i] = medidor.measureArea(inter)
    if not areas or max(areas.values()) <= 0:
        sem_regional.append(f['NM_MUN'])
        continue
    melhor = max(areas, key=areas.get)
    cobertura = 100 * areas[melhor] / medidor.measureArea(g)
    regional = regionais[melhor][0]
    if cobertura < COBERTURA_MINIMA:
        divididos.append((f['NM_MUN'], regional['urfbio'], cobertura))
    nova = QgsFeature(base.fields())
    nova.setGeometry(g)
    nova.setAttributes([f['CD_MUN'], f['NM_MUN'], regional['urfbio'],
                        regional['sede'], round(float(f['AREA_KM2']), 1)])
    novas.append(nova)

if sem_regional:
    raise RuntimeError(f'Municípios sem regional: {sem_regional}')
base.dataProvider().addFeatures(novas)
base.updateExtents()

# 2. Simplificação de cobertura: vizinhos continuam com a mesma divisa
def simplificar(camada):
    return processing.run('native:coveragesimplify', {
        'INPUT': camada, 'TOLERANCE': TOLERANCIA,
        'PRESERVE_BOUNDARY': False, 'OUTPUT': 'memory:',
    })['OUTPUT']


try:
    simples = simplificar(base)
except QgsProcessingException:
    # Divisas vizinhas com diferenças minúsculas: encaixa os vértices numa
    # grade de cerca de 10 cm e tenta de novo
    print('AVISO: divisas com pequenas diferenças; ajustando vértices a uma grade de ~10 cm.')
    ajustadas = {f.id(): f.geometry().snappedToGrid(1e-6, 1e-6).makeValid()
                 for f in base.getFeatures()}
    base.dataProvider().changeGeometryValues(ajustadas)
    simples = simplificar(base)

# 3. Regionais e estado saem dos mesmos municípios, então as bordas coincidem
feicoes = list(simples.getFeatures())
grupos = {}
for f in feicoes:
    grupos.setdefault(f['regional'], []).append(f)


def unir(lista):
    return QgsGeometry.unaryUnion([f.geometry() for f in lista])


def gravar(nome, itens):
    """itens = lista de (propriedades, geometria)"""
    dados = {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': p,
         'geometry': json.loads(g.asJson(CASAS_DECIMAIS))} for p, g in itens]}
    destino = SAIDA / f'{nome}.geojson'
    destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')),
                       encoding='utf-8')
    print(f'  {destino.name}: {len(itens)} feições, {destino.stat().st_size / 1024:.0f} KB')


SAIDA.mkdir(parents=True, exist_ok=True)
print('\nArquivos gerados em', SAIDA)
gravar('municipios', [({c: f[c] for c in ('cod_ibge', 'nome', 'regional', 'area_km2')},
                       f.geometry()) for f in feicoes])
gravar('regionais', [({'regional': r, 'sede': fs[0]['sede'], 'municipios': len(fs),
                       'area_km2': round(sum(f['area_km2'] for f in fs), 1)}, unir(fs))
                     for r, fs in sorted(grupos.items())])
gravar('estado', [({'nome': 'Minas Gerais', 'municipios': len(feicoes),
                    'area_km2': round(sum(f['area_km2'] for f in feicoes), 1)}, unir(feicoes))])

# 4. Relatório de conferência
print('\nMunicípios por regional')
for r, fs in sorted(grupos.items()):
    print(f'  {r}: {len(fs)} (sede: {fs[0]["sede"]})')
print('  TOTAL:', len(feicoes))
print(f'\nMunicípios com menos de {COBERTURA_MINIMA}% da área na regional atribuída: {len(divididos)}')
for nome, r, c in sorted(divididos, key=lambda x: x[2]):
    print(f'  {nome} -> {r} ({c:.1f}%)')
