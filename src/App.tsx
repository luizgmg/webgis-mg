import { Mapa } from './components/Mapa'

function App() {
  return (
    <div className="app">
      <header className="cabecalho">
        <h1>Inteligência Territorial de Minas Gerais</h1>
      </header>
      <main className="conteudo">
        <Mapa />
      </main>
    </div>
  )
}

export default App