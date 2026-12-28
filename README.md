# Inteligência Territorial de Minas Gerais

WebGIS para consultar municípios, regionais do IEF e principais rios de Minas Gerais.

**Acesse:** https://luizgmg.github.io/webgis-mg/

![Tela do WebGIS com municípios, regionais do IEF e rios de Minas Gerais](docs/tela.png)

## O que dá para fazer

- Ligar e desligar as camadas de rios, estado, regionais e municípios.
- Clicar em um município e ver código IBGE, área e a regional do IEF a que ele pertence.
- Navegar pelos municípios da mesma regional a partir da ficha.
- Passar o mouse sobre um rio e ver o nome e o domínio.
- Aproximar o mapa para revelar rios menores, conforme a área de drenagem.

## Como os dados são preparados

Dois scripts em PyQGIS, na pasta `scripts/`, transformam as bases oficiais em arquivos GeoJSON leves para a web.

**`preparar_limites.py`**
- Atribui cada município à regional com a maior área de interseção.
- Simplifica as geometrias sem abrir vãos entre municípios vizinhos.
- Gera regionais e estado a partir dos mesmos municípios, para que as divisas coincidam.

**`preparar_hidrografia.py`**
- Lê as bacias e seleciona os trechos com pelo menos 50 km² de drenagem.
- Recupera trechos rio abaixo para manter a continuidade dos rios.
- Remove trechos repetidos entre bacias e classifica os rios em quatro classes de drenagem.

## Fontes

| Camada | Fonte |
|---|---|
| Estado e municípios | IBGE, 2025 |
| Regionais | IEF / IDE-Sisema |
| Rios | Igam / ANA, 2017 |
| Mapa de fundo | OpenFreeMap, com dados do OpenStreetMap |

As geometrias foram simplificadas para visualização. Não use este mapa para medições ou definição de limites oficiais.

## Tecnologias

- **Mapa e interface:** React, TypeScript, MapLibre GL JS e Vite
- **Preparação dos dados:** Python e PyQGIS
- **Publicação:** GitHub Actions e GitHub Pages

## Como rodar

```bash
git clone https://github.com/luizgmg/webgis-mg.git
cd webgis-mg
npm install
npm run dev
```

## Autor

Luiz Guilherme Mendonça Gomes, Engenheiro Florestal e analista de geoprocessamento.
[LinkedIn](https://www.linkedin.com/in/luizgmg) | [GitHub](https://github.com/luizgmg)
