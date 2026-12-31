# Base do CAR usada no site

Resultado de `scripts/inspecionar_car.py`, rodado em 30/12/2026.

| Item | Valor |
|---|---|
| Arquivo | `MG_AREA_IMOVEL.gpkg`, camada `AREA_IMOVEL` |
| Origem | Download público do SICAR (imóveis de Minas Gerais) |
| Data-base | 17/12/2026 (gravada no próprio arquivo) |
| Tamanho | 1.245.552.640 bytes |
| SRC | Declarado EPSG:4326; o dicionário interno diz EPSG:4674. A diferença entre os dois é desprezível na escala do mapa |
| Geometria | MultiPolygon, 52,6 milhões de vértices |
| Registros | 1.177.580 |
| Códigos distintos | 1.177.568 |

O arquivo não traz nome, CPF nem CNPJ de proprietário.

## Campos

| Campo | Significado (dicionário do SICAR) | Vazios | Uso no site |
|---|---|---|---|
| `cod_imovel` | Número de inscrição no CAR | 0 | Busca, ficha, município |
| `cod_estado` | Unidade da Federação (só MG) | 0 | Não usado |
| `municipio` | Nome do município | 0 | Só para validação |
| `nom_tema` | Tema (só "Área do imóvel") | 0 | Não usado |
| `des_condic` | Condição no fluxo de análise | 0 | Cor, filtro, indicador |
| `ind_status` | Situação do cadastro | 0 | Filtro, indicador |
| `ind_tipo` | Tipo de imóvel | 0 | Ficha, porte |
| `num_area` | Área bruta, em hectares | 0 | Ficha, indicador |
| `mod_fiscal` | Número de módulos fiscais | 0 | Ficha, porte |
| `num_retific` | Quantidade de retificações | 0 | Ficha |
| `dat_criaca` | Envio do cadastro | 0 | Ficha, série por ano |
| `dat_atuali` | Última atualização | 27.098 | Ficha ("Não informada" quando vazia) |

## Valores distintos (registros)

- **Situação:** ativo 1.168.969, pendente 7.763, suspenso 848. O dicionário prevê "cancelado", mas não há nenhum nesta base.
- **Tipo:** imóvel rural 1.177.066, assentamento 399, território tradicional 115.
- **Condição da análise:**
  - Aguardando análise: 888.343
  - Analisado, aguardando atendimento a notificação: 160.998
  - Analisado, em conformidade, com ativos ambientais: 57.175
  - Analisado, em conformidade: 42.784
  - Aguardando análise, após revisão ou atendimento da notificação: 12.667
  - Em análise: 12.288
  - Analisado, aguardando regularização ambiental: 3.325

## Problemas encontrados e o que foi feito

| Problema | Quantidade | Tratamento |
|---|---|---|
| Código repetido | 12 códigos, cada um com 2 registros | Fica o mais recente. Em 11 os dois são iguais; em `MG-3137106-A180…` mudam área e condição |
| Geometria inválida | 45 (autointerseção) | Corrigida com `make_valid` |
| Lascas finas demais para o tile | Ver o relatório do script | Engrossadas em 1,5 m só no desenho; a área não muda |
| Município do campo diferente do município do código | 2.515 imóveis (0,2%) | Vale o código IBGE do número do CAR |
| Imóvel fora do retângulo de MG | 1 | Mantido como está na origem |
| Módulo fiscal zerado | 1.317 | Porte "sem classificação" |
| Área e módulos incoerentes | Ex.: 83.748 ha com 2,71 módulos, em Minas Novas | Mantido; é um dos motivos do aviso sobre a soma das áreas |

## Decisões

- **Município:** o código IBGE embutido no número do CAR existe nos 853 municípios da malha do IBGE. A regional vem do município.
- **Porte:** Lei 8.629/1993: pequeno até 4 módulos fiscais, médio até 15, grande acima. Assentamentos e territórios tradicionais ficam sem classificação, porque neles o campo não acompanha a área (assentamentos têm 2.260 ha em média e, com uma exceção, até 4 módulos).
- **Suspensos e pendentes:** entram nos totais (0,7% da base) e podem ser separados pelo filtro. A interface informa o critério.
- **Série por ano:** `dat_criaca` está completa. O gráfico conta os cadastros que existem hoje por ano de inscrição; não é o histórico do CAR, porque os que saíram da base não aparecem.
- **Soma das áreas:** 58,5 milhões de hectares para um estado de cerca de 58,7 milhões. Não é ocupação real: há sobreposição e erro de declaração.
