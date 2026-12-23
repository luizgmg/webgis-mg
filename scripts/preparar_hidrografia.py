# Une os ottotrechos do Igam, mantém os principais rios e gera um GeoJSON leve.
# Rodar no Editor do Terminal Python do QGIS. Não é preciso abrir as camadas:
# o script lê todos os .shp, .gpkg e .zip da pasta ENTRADA.
from collections import Counter, defaultdict
from pathlib import Path
import json
from qgis.core import (
    QgsCoordinateReferenceSystem, QgsCoordinateTransform, QgsDistanceArea,
    QgsFeatureRequest, QgsGeometry, QgsJsonUtils, QgsProject, QgsVectorLayer,
)

# ---------------- Configuração ----------------
ENTRADA = Path(r'C:\Users\User\projetos\webgis-mg-dados\hidrografia')
SAIDA = Path(r'C:\Users\User\projetos\webgis-mg\public\dados')
BACIAS_ESPERADAS = 17
# Classe do rio pela área de drenagem a montante, em km²
CLASSES = [(1, 5000), (2, 1000), (3, 200), (4, 50)]
TOLERANCIA = 0.002      # em graus (cerca de 200 m)
CASAS_DECIMAIS = 4      # cerca de 11 m
MARGEM = 0.02           # em graus (cerca de 2 km), para não perder rios de divisa
# ----------------------------------------------

CAMPOS = ['cotrecho', 'nutrjus', 'cobacia', 'cocursodag', 'noriocomp',
          'nuareamont', 'nustrahler', 'dedominial']
SRC = QgsCoordinateReferenceSystem('EPSG:4674')
AREA_MINIMA = min(area for _, area in CLASSES)
contexto = QgsProject.instance().transformContext()


def texto(valor):
    """Campo vazio do QGIS (NULL) vira texto vazio."""
    return str(valor).strip() if valor not in (None, '') and str(valor) != 'NULL' else ''


def numero(valor):
    """Campo numérico vazio (NULL) vira zero."""
    return float(texto(valor) or 0)


def classe_de(area):
    return next(c for c, minimo in CLASSES if area >= minimo)


# 1. Estado com margem: rios de divisa, como o Grande, ficam em cima da linha
estado = json.loads((SAIDA / 'estado.geojson').read_text(encoding='utf-8'))
contorno = QgsJsonUtils.geometryFromGeoJson(json.dumps(estado['features'][0]['geometry']))
contorno = contorno.buffer(MARGEM, 4)
motor = QgsGeometry.createGeometryEngine(contorno.constGet())
motor.prepareGeometry()

# 2. Leitura das bacias, já filtrando pela área de drenagem
arquivos = sorted(p for p in ENTRADA.rglob('*') if p.suffix.lower() in ('.shp', '.gpkg', '.zip'))
if not arquivos:
    raise RuntimeError(f'Nenhum .shp, .gpkg ou .zip em {ENTRADA}')

trechos = []
vistos, bacias = set(), 0
total_continuidade = total_repetidos = 0
print('Bacias lidas')
for arquivo in arquivos:
    prefixo = '/vsizip/' if arquivo.suffix.lower() == '.zip' else ''
    camada = QgsVectorLayer(prefixo + arquivo.as_posix(), arquivo.stem, 'ogr')
    if not camada.isValid():
        print(f'  AVISO: não consegui abrir {arquivo.name}')
        continue
    faltam = [c for c in CAMPOS if camada.fields().indexOf(c) < 0]
    if faltam:
        print(f'  AVISO: {arquivo.name} ignorado, sem os campos {faltam}')
        continue

    src = camada.crs()
    if not src.isValid():
        e = camada.extent()
        if not (-75 < e.xMinimum() and e.xMaximum() < -30 and -35 < e.yMinimum() and e.yMaximum() < 6):
            raise RuntimeError(f'{arquivo.name} está sem SRC e fora do Brasil em graus')
        src = SRC
    transf = QgsCoordinateTransform(src, SRC, contexto)

    # Passo 1: só atributos. Área de drenagem e trecho seguinte de cada trecho
    pedido = QgsFeatureRequest().setFlags(QgsFeatureRequest.NoGeometry)
    pedido.setSubsetOfAttributes(['cotrecho', 'nutrjus', 'nuareamont'], camada.fields())
    area, jusante = {}, {}
    for f in camada.getFeatures(pedido):
        t = int(numero(f['cotrecho']))
        area[t] = numero(f['nuareamont'])
        jusante[t] = int(numero(f['nutrjus']))

    # Um rio não encolhe rio abaixo: se um trecho entra, todos os seguintes entram.
    # Isso cobre falhas da base, como área vazia dentro de represas.
    mantem = {t: a for t, a in area.items() if a >= AREA_MINIMA}
    continuidade = 0
    for t in sorted(mantem, key=mantem.get, reverse=True):
        acumulada, seguinte = mantem[t], jusante[t]
        while seguinte in area and seguinte not in mantem:
            mantem[seguinte] = acumulada
            continuidade += 1
            seguinte = jusante[seguinte]

    # Passo 2: geometria apenas dos trechos escolhidos
    pedido = QgsFeatureRequest()
    pedido.setSubsetOfAttributes(CAMPOS, camada.fields())
    mantidos = repetidos = 0
    for f in camada.getFeatures(pedido):
        t = int(numero(f['cotrecho']))
        if t not in mantem:
            continue
        # cobacia é o código nacional do trecho; cotrecho pode se repetir entre bacias
        codigo = texto(f['cobacia']) or f'{arquivo.stem}-{t}'
        if codigo in vistos:
            repetidos += 1
            continue
        vistos.add(codigo)
        g = QgsGeometry(f.geometry())
        if g.isEmpty():
            continue
        g.transform(transf)
        if not motor.intersects(g.constGet()):
            continue
        trechos.append({
            'g': g, 'curso': texto(f['cocursodag']), 'nome': texto(f['noriocomp']),
            'area': mantem[t], 'strahler': numero(f['nustrahler']),
            'dominio': texto(f['dedominial']),
        })
        mantidos += 1
    if repetidos and not mantidos:
        print(f'  {arquivo.name}: repetido, ignorado')
        continue
    bacias += 1
    total_continuidade += continuidade
    total_repetidos += repetidos
    print(f'  {arquivo.name}: {len(area)} trechos, {mantidos} mantidos, '
          f'{continuidade} recuperados, {repetidos} repetidos')

if not trechos:
    raise RuntimeError('Nenhum trecho mantido. Me envie esta mensagem e a lista acima.')

medidor = QgsDistanceArea()
medidor.setSourceCrs(SRC, contexto)
medidor.setEllipsoid('GRS80')

# 3. Trecho sem nome recebe o nome do trecho mais próximo do MESMO curso d'água
# (mesmo cocursodag), comparando a área de drenagem
nomeados = defaultdict(list)
for t in trechos:
    if t['nome']:
        nomeados[t['curso']].append((t['area'], t['nome']))
km_preenchido = Counter()
for t in trechos:
    if not t['nome'] and nomeados[t['curso']]:
        t['nome'] = min(nomeados[t['curso']], key=lambda n: abs(n[0] - t['area']))[1]
        km_preenchido[t['nome']] += medidor.measureLength(t['g']) / 1000

# 4. Um registro por rio e classe, em vez de milhares de trechos soltos
grupos = defaultdict(list)
for t in trechos:
    grupos[(t['curso'], t['nome'], classe_de(t['area']), t['dominio'])].append(t)

km_classe, km_rio, itens = Counter(), Counter(), []
for (_, nome, classe, dominio), partes in grupos.items():
    linha = QgsGeometry.collectGeometry([t['g'] for t in partes])
    km = medidor.measureLength(linha) / 1000
    km_classe[classe] += km
    km_rio[nome or '(sem nome)'] += km
    unida = linha.mergeLines()
    leve = (unida if not unida.isEmpty() else linha).simplify(TOLERANCIA)
    itens.append(({
        'nome': nome or None,
        'classe': classe,
        'dominio': dominio or None,
        'strahler': int(max(t['strahler'] for t in partes)),
        'drenagem_km2': round(max(t['area'] for t in partes)),
    }, leve))
itens.sort(key=lambda i: -i[0]['classe'])   # rios maiores desenhados por último

dados = {'type': 'FeatureCollection', 'features': [
    {'type': 'Feature', 'properties': p,
     'geometry': json.loads(g.asJson(CASAS_DECIMAIS))} for p, g in itens]}
destino = SAIDA / 'hidrografia.geojson'
destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

# 5. Relatório de conferência
print(f'\n{destino.name}: {len(itens)} feições, {destino.stat().st_size / 1024:.0f} KB')
print(f'Bacias: {bacias} de {BACIAS_ESPERADAS}' + ('' if bacias == BACIAS_ESPERADAS else '  <-- CONFERIR'))
print(f'Trechos recuperados para manter a continuidade: {total_continuidade}')
print(f'Trechos repetidos entre bacias: {total_repetidos}')
print('Extensão por classe')
for c, minimo in CLASSES:
    print(f'  Classe {c} (a partir de {minimo} km² de drenagem): {km_classe[c]:.0f} km')
print('Rios mais extensos')
for nome, km in km_rio.most_common(15):
    print(f'  {nome}: {km:.0f} km')
print(f'Nomes preenchidos pelo curso d\'água: {sum(km_preenchido.values()):.0f} km')
for nome, km in km_preenchido.most_common(10):
    print(f'  {nome}: {km:.0f} km')
print(f'Continuam sem nome: {km_rio["(sem nome)"]:.0f} km')
