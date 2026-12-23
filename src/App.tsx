import { useState } from 'react'
import { CATALOGO } from './camadas/catalogo'
import { Ficha } from './components/Ficha'
import { Mapa } from './components/Mapa'
import { PainelCamadas } from './components/PainelCamadas'
import { useTerritorio } from './dados/territorio'

function App() {
  // Lista dos ids das camadas ligadas; o painel altera e o mapa obedece
  const [visiveis, setVisiveis] = useState(() =>
    CATALOGO.filter((c) => c.visivelAoAbrir).map((c) => c.id),
  )

  // Código IBGE do município clicado; null = nada selecionado
  const [selecionado, setSelecionado] = useState<string | null>(null)

  const { municipios, regionais } = useTerritorio()
  const municipio = municipios.find((m) => m.cod_ibge === selecionado)
  const regional = regionais.find((r) => r.regional === municipio?.regional)

  function alternar(id: string) {
    setVisiveis((atuais) =>
      atuais.includes(id) ? atuais.filter((v) => v !== id) : [...atuais, id],
    )
  }

  return (
    <div className="app">
      <header className="cabecalho">
        <h1>Inteligência Territorial de Minas Gerais</h1>
      </header>
      <main className="conteudo">
        <PainelCamadas visiveis={visiveis} aoAlternar={alternar} />
        <div className="area-mapa">
          <Mapa
            visiveis={visiveis}
            municipio={municipio?.cod_ibge ?? ''}
            regional={regional?.regional ?? ''}
            aoSelecionar={setSelecionado}
          />
          {municipio && regional && (
            <Ficha
              municipio={municipio}
              regional={regional}
              vizinhos={municipios.filter((m) => m.regional === regional.regional)}
              aoSelecionar={setSelecionado}
            />
          )}
        </div>
      </main>
    </div>
  )
}

export default App
