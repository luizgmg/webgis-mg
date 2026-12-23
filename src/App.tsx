import { useState } from 'react'
import { CATALOGO } from './camadas/catalogo'
import { Mapa } from './components/Mapa'
import { PainelCamadas } from './components/PainelCamadas'

function App() {
  // Lista dos ids das camadas ligadas; o painel altera e o mapa obedece
  const [visiveis, setVisiveis] = useState(() =>
    CATALOGO.filter((c) => c.visivelAoAbrir).map((c) => c.id),
  )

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
        <Mapa visiveis={visiveis} />
      </main>
    </div>
  )
}

export default App
