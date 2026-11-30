import { formatarHora, numero, type Incidente } from '../api'
import type { StatusConexao } from '../hooks/useIncidentes'
import { classeConfianca, eventoPelaConfianca, rotuloConfianca, rotuloDestino } from '../rotulos'

interface Props {
  incidentes: Incidente[]
  selecionadoId: number | null
  onSelecionar: (id: number) => void
  conexao: StatusConexao
}

export function FeedIncidentes({ incidentes, selecionadoId, onSelecionar, conexao }: Props) {
  // Mais recente no topo, como um log de terminal invertido.
  const recentes = [...incidentes].reverse()
  const conectado = conexao === 'conectado'

  return (
    <section className="painel">
      <div className="secao-cabecalho">
        <h2 className="secao-titulo">02 / INCIDENTES AO VIVO</h2>
        <span className={`texto-pequeno ${conectado ? 'cor-verde' : 'cor-ambar'}`}>
          ● SSE {conectado ? 'CONECTADO' : conexao.toUpperCase()}
        </span>
      </div>
      <hr className="divisor" />

      {recentes.length === 0 && (
        <p className="texto-suave texto-log">
          &gt; escutando eventos... nenhum incidente registrado.
        </p>
      )}

      {recentes.map((inc) => (
        <button
          key={inc.id}
          type="button"
          className={`linha-incidente ${classeConfianca[inc.confianca]}${
            inc.id === selecionadoId ? ' selecionado' : ''
          }`}
          onClick={() => onSelecionar(inc.id)}
          aria-pressed={inc.id === selecionadoId}
        >
          <span className="texto-suave texto-pequeno">{formatarHora(inc.aberto_em)}</span>
          <strong className="cor-risco">[ {rotuloConfianca[inc.confianca]} ]</strong>
          <strong className="linha-incidente-resumo">
            #{numero(inc.id, 3)}&nbsp;&nbsp;{rotuloDestino(inc.base.destino).toUpperCase()}
            &nbsp;&nbsp;/&nbsp;&nbsp;{eventoPelaConfianca(inc.confianca)}
          </strong>
          <strong className="cor-risco texto-pequeno">ABERTO&nbsp;&nbsp;&gt;</strong>
        </button>
      ))}
    </section>
  )
}
