# Inteligência Territorial de Minas Gerais

WebGIS para consultar os 1,18 milhão de imóveis do Cadastro Ambiental Rural (CAR) de Minas Gerais, com busca, filtros e indicadores por município e regional do IEF.

**Acesse:** https://luizgmg.github.io/webgis-mg/

![Tela do WebGIS com o total de imóveis do CAR por município, filtros e indicadores](docs/tela.png)

## O que dá para fazer

- Ver o total de imóveis por município e, ao aproximar, o polígono de cada um, colorido pela condição da análise.
- Buscar um imóvel pelo código do CAR, em qualquer formatação, ou um município pelo nome, sem acento.
- Filtrar por regional, município, situação, condição da análise e porte.
- Acompanhar indicadores e rankings sincronizados com o mapa: clicar em uma barra também filtra.
- Abrir a ficha de um imóvel ou município, inclusive quando há cadastros sobrepostos no mesmo ponto.
- Ligar e desligar as camadas de rios, estado, regionais, municípios e imóveis.

## Arquitetura

O site é estático: não há servidor nem banco de dados. O que seria uma consulta ao banco foi calculado antes, em Python, e virou arquivo.

```
Bases oficiais -> scripts PyQGIS e GDAL -> arquivos em public/dados -> React + MapLibre no navegador
```

| Arquivo em `public/dados` | Para quê | Quando é baixado |
|---|---|---|
| `*.geojson` | Limites e rios | Ao abrir |
| `car/indicadores.json` | Totais por município, situação, condição e porte | Ao abrir |
| `car/tiles/<regional>.pmtiles` | Polígonos dos imóveis | Só os trechos na tela, por HTTP Range |
| `car/imoveis/<codigo IBGE>.json` | Busca e ficha | Só o do município consultado |
| `car/indicadores_ano.json` | Cadastros por ano | Ao abrir o gráfico |

### Decisões

- **PMTiles no GitHub Pages:** dispensa servidor de mapas. Um arquivo por regional mantém todos abaixo de 100 MB, limite do GitHub.
- **GDAL para gerar os tiles:** já vem com o QGIS e roda no Windows. O tippecanoe exigiria WSL.
- **Indicadores pré-calculados:** contar feições na tela daria números errados, porque o mapa só conhece os tiles visíveis.
- **Um estado só:** filtros, mapa e gráficos leem a mesma variável, então não saem de sincronia.
- **Testes com o executor do Node:** cobrem busca, filtros, indicadores e a coerência entre os arquivos, sem dependência extra. Rodam antes de cada publicação.

## Como os dados são preparados

Os scripts da pasta `scripts/` transformam as bases oficiais em arquivos leves para a web.

**`preparar_limites.py`**
- Atribui cada município à regional com a maior área de interseção.
- Simplifica as geometrias sem abrir vãos entre municípios vizinhos.
- Gera regionais e estado a partir dos mesmos municípios, para que as divisas coincidam.

**`preparar_hidrografia.py`**
- Lê as bacias e seleciona os trechos com pelo menos 50 km² de drenagem.
- Recupera trechos rio abaixo para manter a continuidade dos rios.
- Remove trechos repetidos entre bacias e classifica os rios em quatro classes de drenagem.

**`inspecionar_car.py`**
- Só lê a base do CAR e relata campos, nulos, repetidos e geometrias inválidas. O resultado está em [docs/DADOS_CAR.md](docs/DADOS_CAR.md).

**`preparar_car.py`**
- Liga o imóvel ao município pelo código IBGE contido no número do CAR e relata divergências.
- Corrige geometrias inválidas e descarta códigos repetidos.
- Gera tiles, índices de busca e indicadores.
- No final, relê os tiles e falha se algum imóvel da origem estiver ausente no zoom máximo.

### Refazer os dados do CAR

1. Baixe os imóveis de Minas Gerais na consulta pública do SICAR.
2. Atualize `ENTRADA` e `DATA_BASE` no topo de `scripts/preparar_car.py` e `DATA_BASE` em `src/dados/car.ts`.
3. No PowerShell, com o Python do QGIS:

```powershell
& "C:\Program Files\QGIS 3.44.11\bin\python-qgis-ltr.bat" scripts\preparar_car.py
npm.cmd test
```

## Fontes

| Camada | Fonte |
|---|---|
| Estado e municípios | IBGE, 2025 |
| Regionais | IEF / IDE-Sisema |
| Rios | Igam / ANA, 2017 |
| Imóveis rurais | SICAR, consulta pública, 17/12/2026 |
| Mapa de fundo | OpenFreeMap, com dados do OpenStreetMap |

## Limitações

- Os limites e rios foram simplificados para visualização e, de perto, não encostam exatamente nos imóveis. Não use este mapa para medições ou limites oficiais.
- Os dados do CAR são declarados. A soma das áreas não é área real, porque há cadastros sobrepostos.
- Em 0,2% dos imóveis, o município informado pelo SICAR difere do que está no código; vale o do código.
- A base desta data não traz cadastros cancelados. Pendentes e suspensos entram nos totais.
- A atualização é manual.

## Tecnologias

- **Mapa e interface:** React, TypeScript, MapLibre GL JS, PMTiles e Vite
- **Preparação dos dados:** Python, PyQGIS, GDAL e Shapely
- **Publicação:** GitHub Actions e GitHub Pages

## Como rodar

```bash
git clone https://github.com/luizgmg/webgis-mg.git
cd webgis-mg
npm install
npm run dev
```

Outros comandos: `npm test`, `npm run lint` e `npm run build`.

## Autor

Luiz Gomes, Engenheiro Florestal e analista de geoprocessamento.
[LinkedIn](https://www.linkedin.com/in/luizgmg) | [GitHub](https://github.com/luizgmg)
