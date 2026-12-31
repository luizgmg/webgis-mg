# Diário de aprendizado

O que foi feito em cada entrega, por que, e perguntas para testar o entendimento.

## Entrega 3: CAR no mapa

**O que foi feito.** O `scripts/preparar_car.py` lê o GeoPackage do SICAR e gera polígonos em PMTiles (um arquivo por regional) e um índice de atributos por município. No mapa, de longe aparece o total por município; a partir do zoom 11, os polígonos.

**Conceitos novos**

- **Tile vetorial:** o mapa é cortado em quadrados, como folhas de uma carta. O navegador baixa só as folhas que estão na tela, em vez de 1,2 GB.
- **PMTiles:** guarda todas as folhas em um arquivo só, com um sumário no começo. O navegador lê o sumário e pede só o trecho de bytes de que precisa.
- **HTTP Range:** é esse pedido parcial ("me dê os bytes 1000 a 5000"). O servidor responde com o código 206. Por isso não é preciso backend.
- **Quantização:** dentro do tile as coordenadas viram números inteiros em uma grade. No zoom 12, com extensão 8192, cada passo vale cerca de 1 m. Um polígono mais fino que isso some.

**Decisões**

- **GDAL em vez de tippecanoe:** o GDAL 3 já vem no QGIS e grava PMTiles. O tippecanoe pediria instalar o WSL. O cuidado foi aumentar `MAX_SIZE` e `MAX_FEATURES`, porque por padrão o GDAL descarta feições de tiles pesados.
- **Zoom 11 e 12 com extensão 8192:** na regional Noroeste, ir até o zoom 13 deu 13,7 MB; parar no 12, com a mesma precisão, deu 9,3 MB. Acima do 12 o MapLibre amplia o tile.
- **Um arquivo por regional:** o maior tem cerca de 41 MB, longe dos 100 MB que o GitHub recusa. De brinde, filtrar a regional é só ligar um arquivo.
- **Poucos atributos no tile:** código, situação, condição e porte. O restante vem do índice do município quando a ficha abre.
- **Conferência dentro do script:** ele relê os tiles prontos e procura cada código. Foi isso que revelou duas lascas sumidas em Patrocínio (uma de 1 m², outra com 25 cm de largura).

**Perguntas**

1. Por que o site funciona sem servidor próprio, mesmo com 1,18 milhão de polígonos?
2. O que aconteceria se o GitHub Pages não aceitasse HTTP Range?
3. Por que dois imóveis sumiram dos tiles se nenhuma geometria era nula?

## Entrega 4: busca e filtros

**O que foi feito.** Um campo só busca município (sem exigir acento) ou código do CAR. Os filtros de regional, município, situação, condição e porte aparecem como etiquetas removíveis.

**Conceitos novos**

- **Normalização:** antes de comparar, os dois textos passam pela mesma limpeza. "São João" e "sao joao" viram a mesma coisa; o código perde pontos, espaços e hífens.
- **Índice particionado:** o código do CAR traz o código IBGE. Em vez de procurar em 1,18 milhão de linhas, o navegador baixa só o arquivo daquele município.
- **Estado único:** município escolhido é um filtro. Clicar no mapa, buscar ou usar a lista muda a mesma variável, e tudo se redesenha a partir dela.
- **Função pura:** recebe valores e devolve valores, sem mexer em mais nada. Por isso dá para testar sem abrir navegador.

**Perguntas**

1. Como o site sabe qual arquivo baixar quando alguém digita um código?
2. Por que `comMunicipio` às vezes apaga o filtro de regional?
3. Qual é a vantagem de o município selecionado e o filtro de município serem a mesma variável?

## Entrega 5: indicadores

**O que foi feito.** Painel com totais, distribuições, ranking e cadastros por ano. Clicar em uma barra filtra o mapa, e filtrar o mapa muda as barras.

**Conceitos novos**

- **Pré-agregação (cubo):** o script grava quantos imóveis há em cada combinação de município, situação, condição e porte. São cerca de 11 mil linhas no lugar de 1,18 milhão, e qualquer filtro vira uma soma rápida.
- **Por que não contar no mapa:** o mapa só conhece os tiles da tela, e um imóvel na divisa aparece em dois tiles. Contar ali daria um número errado e variável.
- **Filtro cruzado:** cada gráfico ignora o próprio filtro. Escolher "Pequeno" destaca a barra sem apagar as outras.
- **Quantis:** as classes de cor têm quantidades parecidas de municípios. Com intervalos iguais, poucos municípios enormes deixariam o resto na mesma cor.
- **Sobreposição:** somar áreas declaradas conta duas vezes o terreno que está em dois cadastros. Por isso o aviso.

**Perguntas**

1. Por que a contagem não usa os polígonos visíveis no mapa?
2. Por que o gráfico de porte ignora o filtro de porte?
3. O que o gráfico por ano não consegue mostrar?

## Entrega 6: otimização e documentação

**O que foi feito.** O MapLibre passou a ser baixado à parte, os testes rodam no GitHub Actions antes de publicar, e há mensagens para carregamento, erro e resultado vazio.

**Conceitos novos**

- **Divisão de código:** `lazy(() => import(...))` separa o mapa em outro arquivo. O código inicial caiu de 336 KB para 77 KB comprimidos, e os painéis aparecem antes do mapa. No teste local, os indicadores surgem em cerca de 0,6 s e o mapa completo em 2,7 s.
- **Carregar sob demanda:** a série por ano só é baixada quando a pessoa abre aquela seção.
- **Integração contínua:** a cada push o GitHub roda lint, testes e build. Se algo falhar, a versão no ar continua sendo a anterior.
- **Acessibilidade:** botões de verdade funcionam com teclado; `aria-label` dá nome ao que só tem ícone; `role="status"` avisa o leitor de tela quando a mensagem muda. As três cores do mapa foram validadas para daltonismo.

**Perguntas**

1. O que a pessoa vê enquanto o arquivo do mapa ainda está baixando?
2. O que acontece com o site no ar se um teste falhar no GitHub Actions?
3. Por que usar `<button>` em vez de uma `<div>` com clique?
