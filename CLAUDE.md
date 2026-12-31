# Inteligência Territorial de Minas Gerais: regras do projeto

WebGIS público, de custo zero, publicado em https://luizgmg.github.io/webgis-mg/.
Documentar e escrever mensagens de commit em português do Brasil.

## Comandos (PowerShell)

```powershell
npm.cmd run dev        # desenvolvimento
npm.cmd run build      # verifica os tipos e gera dist/
npm.cmd run lint
npm.cmd test           # testes com o executor do próprio Node, sem dependência extra
npm.cmd run preview    # serve dist/ (aceita HTTP Range, necessário para os PMTiles)

# Dados do CAR (cerca de 8 minutos; ver o cabeçalho de cada script)
& "C:\Program Files\QGIS 3.44.11\bin\python-qgis-ltr.bat" scripts\inspecionar_car.py
& "C:\Program Files\QGIS 3.44.11\bin\python-qgis-ltr.bat" scripts\preparar_car.py
```

O caminho do GeoPackage pode ser trocado com `$env:CAR_GPKG = '...'`.

## Regras

- Só dados públicos. Nada interno de empresa, nome ou CPF de proprietário.
- Nunca inventar dado, campo ou indicador. Dado simulado só em `testes/`.
- Dados brutos são só leitura e nunca entram no Git.
- Não contornar captcha nem bloqueio do SICAR.
- Custo zero: sem conta nova, sem serviço pago, sem backend.
- Dependência nova só com justificativa. Código simples, explicável em entrevista.
- Sem `git push --force` e sem reescrever a `main`. Todo push na `main` publica o site.
- Antes do push: build, lint, testes e site aberto no navegador, em computador e celular.

## Arquitetura

- Camadas entram por `src/camadas/catalogo.ts`.
- `src/App.tsx` guarda só o que a pessoa escolheu (filtros, imóvel, camadas, aba). O resto é derivado.
- Escolher um município é um filtro: mapa, seletores e gráficos leem o mesmo `filtros`.
- `src/dados/busca.ts`, `filtros.ts`, `indicadores.ts` e `car.ts` são funções puras, cobertas por testes.
- Indicadores vêm de `public/dados/car/indicadores.json`. Nunca contar feições visíveis no mapa.
- As listas de `src/dados/car.ts` e de `scripts/preparar_car.py` têm a mesma ordem: mudar uma exige mudar a outra.
- Preservar o `setWorkerUrl` do `Mapa.tsx` (MapLibre 6 com Vite) e o `base: '/webgis-mg/'`.

Pendências em `PENDENCIAS.md`; estudo em `docs/APRENDIZADO.md`; base do CAR em `docs/DADOS_CAR.md`.
