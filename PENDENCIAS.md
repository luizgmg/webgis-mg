# Pendências

Atualizado em 30/12/2026. Tipos: bloqueio, decisão minha, melhoria, defeito conhecido.

## Depende de mim

### Camada de imóveis analisados pela equipe
- **Entrega:** segunda fase
- **Tipo:** bloqueio
- **Impacto:** o site não mostra a produção da equipe, só a base pública.
- **Já tentado:** nada; foi adiada de propósito. O catálogo de camadas já aceita uma nova entrada.
- **Próximo passo:** obter autorização por escrito, dizendo quais campos podem ser públicos.
- **Resolvido quando:** houver autorização guardada e a camada publicada só com os campos liberados.

### Lugar definitivo do arquivo do CAR
- **Entrega:** 3
- **Tipo:** decisão minha
- **Impacto:** a pasta `webgis-mg-dados\car` não existe. O script lê, só para leitura, `C:\Users\User\Desktop\LG\SICAR_DATA\MG_AREA_IMOVEL.gpkg`; se essa pasta mudar, ele para de achar o arquivo.
- **Já tentado:** busca no computador e conferência do tamanho com o registro do download. O uso dessa cópia foi autorizado em 30/12/2026.
- **Próximo passo:** copiar o arquivo para `webgis-mg-dados\car` e mudar `ENTRADA` nos dois scripts do CAR, ou manter como está.
- **Resolvido quando:** `scripts\inspecionar_car.py` rodar com o caminho escolhido.

### Onde guardar os tiles nas próximas atualizações
- **Entrega:** 3
- **Tipo:** decisão minha
- **Impacto:** cada atualização do CAR soma cerca de 350 MB ao histórico do Git. O GitHub recomenda repositórios com menos de 1 GB, limite que seria passado na segunda ou terceira atualização. A versão atual cabe.
- **Já tentado:** redução do zoom e dos atributos; divisão por regional.
- **Próximo passo:** antes de atualizar o CAR, criar o repositório público `webgis-mg-tiles`, ativar o GitHub Pages nele, mover `public/dados/car` para lá e trocar o endereço em `src/camadas/imoveis.ts`, `src/dados/imoveis.ts`, `src/App.tsx` e `src/components/PainelIndicadores.tsx`.
- **Resolvido quando:** o site abrir polígonos, ficha e indicadores vindos do novo endereço.

## Pode ser feito depois

### Divisas simplificadas não encostam nos imóveis
- **Entrega:** 3
- **Tipo:** defeito conhecido
- **Impacto:** de perto, as linhas de municípios e rios (tolerância de 200 a 500 m) não coincidem com os imóveis.
- **Já tentado:** nada; o README avisa que as divisas são para visualização.
- **Próximo passo:** gerar os limites em PMTiles com mais detalhe a partir do zoom 11.
- **Resolvido quando:** no zoom 14 a divisa municipal seguir a malha do IBGE.

### Município do código diferente do município do campo
- **Entrega:** 3
- **Tipo:** melhoria
- **Impacto:** 2.515 imóveis (0,2%) contam no município do código, mas o SICAR informa outro nome.
- **Já tentado:** validação e contagem em `docs/DADOS_CAR.md`.
- **Próximo passo:** cruzar a geometria desses imóveis com a malha do IBGE para saber qual dos dois acerta mais.
- **Resolvido quando:** a regra escolhida estiver justificada com esse resultado.

### Limiar da área declarada
- **Entrega:** 5
- **Tipo:** melhoria
- **Impacto:** poucos cadastros com área improvável (até 139.717 ha) pesam no total de hectares.
- **Já tentado:** aviso na interface.
- **Próximo passo:** comparar `num_area` com a área da geometria e com a do município e listar os casos.
- **Resolvido quando:** houver um critério documentado, sem apagar cadastro nenhum em silêncio.

### Atualização da base
- **Entrega:** 6
- **Tipo:** melhoria
- **Impacto:** os números são de 17/12/2026 e envelhecem.
- **Já tentado:** nada; o download do SICAR pede captcha, que não deve ser contornado.
- **Próximo passo:** baixar o arquivo à mão, rodar os dois scripts e trocar `DATA_BASE` em `scripts/preparar_car.py` e `src/dados/car.ts`.
- **Resolvido quando:** a nova data aparecer no cabeçalho do site e os testes passarem.

### Testar em Firefox e Safari
- **Entrega:** 6
- **Tipo:** melhoria
- **Impacto:** o site foi verificado só no Chrome, com tela de computador e de celular simulada. O GitHub Pages comprime o `.pmtiles` se o navegador aceitar gzip, e isso trocaria os bytes do pedido parcial. O Chrome pede sem compressão e funciona; os outros devem fazer o mesmo, mas não foi testado.
- **Já tentado:** requisição parcial sem compressão no site publicado: resposta 206 com os bytes corretos.
- **Próximo passo:** abrir o site no Firefox e em um iPhone, buscar um imóvel e conferir se o polígono aparece.
- **Resolvido quando:** os polígonos aparecerem nos dois.
