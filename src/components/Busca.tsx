import { useState } from 'react'
import type { FormEvent } from 'react'
import { buscarMunicipios, interpretar } from '../dados/busca'
import { carregarImovel } from '../dados/imoveis'
import type { Municipio } from '../dados/territorio'

interface Props {
  municipios: Municipio[]
  aoEscolherMunicipio: (codIbge: string) => void
  aoEncontrarImovel: (codigo: string) => void
}

export function Busca({ municipios, aoEscolherMunicipio, aoEncontrarImovel }: Props) {
  const [texto, setTexto] = useState('')
  const [mensagem, setMensagem] = useState('')

  const entrada = interpretar(texto)
  const sugestoes = entrada.tipo === 'texto' ? buscarMunicipios(municipios, texto) : []

  function escolher(codIbge: string) {
    aoEscolherMunicipio(codIbge)
    setTexto('')
    setMensagem('')
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (entrada.tipo === 'vazio') return setMensagem('Digite um município ou o código do imóvel.')
    if (entrada.tipo === 'invalido') return setMensagem(entrada.motivo)
    if (entrada.tipo === 'texto') {
      if (sugestoes.length) return escolher(sugestoes[0].cod_ibge)
      return setMensagem('Nenhum município encontrado com esse nome.')
    }

    const municipio = municipios.find((m) => m.cod_ibge === entrada.ibge)
    if (!municipio) return setMensagem(`O código cita um município inexistente (${entrada.ibge}).`)
    setMensagem('Buscando…')
    try {
      const imovel = await carregarImovel(entrada.codigo)
      if (!imovel) {
        return setMensagem(`Imóvel não encontrado em ${municipio.nome} na base usada pelo site.`)
      }
      setMensagem('')
      aoEncontrarImovel(entrada.codigo)
    } catch {
      setMensagem('A busca falhou. Verifique a conexão e tente de novo.')
    }
  }

  return (
    <form className="busca" role="search" onSubmit={enviar}>
      <label htmlFor="busca">Buscar município ou imóvel</label>
      <div className="busca-linha">
        <input
          id="busca"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="Nome ou código MG-…"
          aria-describedby="busca-mensagem"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            setMensagem('')
          }}
        />
        <button type="submit">Buscar</button>
      </div>
      {sugestoes.length > 0 && (
        <ul className="lista" aria-label="Municípios sugeridos">
          {sugestoes.map((m) => (
            <li key={m.cod_ibge}>
              <button type="button" onClick={() => escolher(m.cod_ibge)}>
                {m.nome} <small>{m.regional}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p id="busca-mensagem" role="status">
        {mensagem}
      </p>
    </form>
  )
}
