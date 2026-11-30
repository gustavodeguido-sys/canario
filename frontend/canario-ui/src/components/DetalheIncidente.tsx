import { useEffect, useState } from 'react'
import {
  api,
  ErroApi,
  formatarDataHora,
  numero,
  type Incidente,
  type IncidenteDetalhe,
} from '../api'
import {
  classeConfianca,
  eventoPelaConfianca,
  rotuloConfianca,
  rotuloDestino,
  rotuloEvento,
  rotuloGolpe,
} from '../rotulos'

export function DetalheVazio() {
  return (
    <section className="painel">
      <h2 className="secao-titulo">03 / DETALHE DO INCIDENTE</h2>
      <hr className="divisor" />
      <div className="estado-vazio">
        <strong className="estado-vazio-icone">[&nbsp;&nbsp;_&nbsp;&nbsp;]</strong>
        <strong className="estado-vazio-titulo">Nenhum canário cantou.</strong>
        <p className="texto-suave estado-vazio-texto">
          Os registros-isca estão espalhados pelas cópias monitoradas. Quando um receber um e-mail
          ou tiver seu link aberto, a evidência aparecerá aqui.
        </p>
        <span className="cor-verde texto-log cursor-piscando">&gt; aguardando primeiro evento...</span>
      </div>
    </section>
  )
}

interface Props {
  incidente: Incidente
  onAtualizado: (incidente: Incidente) => void
}

// Use com key={incidente.id}: ao trocar de incidente, o estado local recomeça.
export function DetalheIncidente({ incidente, onAtualizado }: Props) {
  const [detalhe, setDetalhe] = useState<IncidenteDetalhe | null>(null)
  const [analisando, setAnalisando] = useState(false)
  const [erroAnalise, setErroAnalise] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false
    api
      .detalharIncidente(incidente.id)
      .then((d) => {
        if (!cancelado) setDetalhe(d)
      })
      .catch(() => {
        // Sem o detalhe, a evidência cai no fallback (janela_fim).
      })
    return () => {
      cancelado = true
    }
  }, [incidente.id])

  async function analisar() {
    setAnalisando(true)
    setErroAnalise(null)
    try {
      const atualizado = await api.analisarIncidente(incidente.id)
      setDetalhe(atualizado)
      onAtualizado(atualizado)
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 422) {
        setErroAnalise('Este incidente não tem e-mail do golpista para analisar (veio de um link-isca).')
      } else if (erro instanceof ErroApi && erro.status === 503) {
        setErroAnalise(`IA indisponível no momento: ${erro.message}`)
      } else {
        setErroAnalise('Não foi possível falar com o servidor. Tente de novo.')
      }
    } finally {
      setAnalisando(false)
    }
  }

  const destino = rotuloDestino(incidente.base.destino).toUpperCase()
  const confianca = rotuloConfianca[incidente.confianca]
  const primeiroEvento = detalhe?.eventos[0]
  const evidencia = primeiroEvento
    ? `${rotuloEvento(primeiroEvento.tipo)} · ${formatarDataHora(primeiroEvento.recebido_em)}`
    : `${eventoPelaConfianca(incidente.confianca)} · ${formatarDataHora(incidente.janela_fim)}`
  const analisado = incidente.tipo_golpe !== null
  // A IA lê a mensagem do golpista: só existe quando o canário recebeu e-mail.
  const temEmail = detalhe
    ? detalhe.eventos.some((e) => e.tipo === 'email')
    : incidente.confianca === 'ALTA'

  return (
    <section className={`painel detalhe ${classeConfianca[incidente.confianca]}`}>
      <div className="secao-cabecalho">
        <h2 className="secao-titulo">03 / INCIDENTE #{numero(incidente.id, 3)}</h2>
        <strong className="cor-risco texto-secao">CONFIANÇA {confianca}</strong>
      </div>
      <hr className="divisor" />

      <h3 className="detalhe-titulo cor-risco">Possível vazamento · {destino}</h3>
      <strong className="texto-secao">
        CANÁRIO ATINGIDO&nbsp;&nbsp;/&nbsp;&nbsp;{incidente.canario.nome_ficticio}&nbsp;&nbsp;·&nbsp;&nbsp;ID #
        {numero(incidente.canario.id, 3)}
      </strong>
      <span className="texto-suave">{incidente.canario.email}</span>

      <div className="evidencias">
        <div className="evidencia">
          <span className="rotulo negrito">JANELA DO VAZAMENTO</span>
          <span>
            {formatarDataHora(incidente.janela_inicio)}&nbsp;&nbsp;→&nbsp;&nbsp;
            {formatarDataHora(incidente.janela_fim)}
          </span>
        </div>
        <div className="evidencia">
          <span className="rotulo negrito">EVIDÊNCIA</span>
          <span className="primeira-maiuscula">{evidencia}</span>
        </div>
      </div>
      <hr className="divisor" />

      {analisado ? (
        <AnaliseConcluida incidente={incidente} />
      ) : !temEmail ? (
        <>
          <h2 className="secao-titulo">04 / RESPOSTA ASSISTIDA POR IA</h2>
          <p className="texto-suave texto-log">
            Este canário teve o link-isca aberto, mas ainda não recebeu e-mail. Quando o golpista
            escrever, a IA poderá classificar o golpe e preparar os avisos.
          </p>
        </>
      ) : (
        <>
          <h2 className="secao-titulo">04 / RESPOSTA ASSISTIDA POR IA</h2>
          <p className="texto-suave texto-log">
            Analise o e-mail recebido para classificar o golpe e preparar comunicações.
          </p>
          <button type="button" className="botao-primario" onClick={analisar} disabled={analisando}>
            {analisando ? 'Analisando...' : 'Analisar golpe com IA  >'}
          </button>
          {analisando ? (
            <span className="cor-verde texto-log cursor-piscando">
              &gt; lendo a mensagem do golpista...
            </span>
          ) : (
            <span className="rotulo">A análise pode demorar alguns segundos.</span>
          )}
          {erroAnalise && <p className="cor-vermelho texto-log">! {erroAnalise}</p>}
        </>
      )}
    </section>
  )
}

function AnaliseConcluida({ incidente }: { incidente: Incidente }) {
  return (
    <>
      <div className="secao-cabecalho">
        <h2 className="secao-titulo">04 / ANÁLISE DA IA</h2>
        <span className="cor-verde texto-pequeno">● CONCLUÍDA</span>
      </div>
      <strong className="tipo-golpe">{rotuloGolpe(incidente.tipo_golpe ?? '')}</strong>

      <BlocoTexto titulo="EXPLICAÇÃO DO GOLPE" texto={incidente.explicacao_golpe} />
      <hr className="divisor" />
      <BlocoTexto titulo="AVISO AOS CLIENTES" texto={incidente.aviso_clientes} copiavel />
      <hr className="divisor" />
      <BlocoTexto titulo="RASCUNHO DE COMUNICAÇÃO À ANPD" texto={incidente.rascunho_anpd} copiavel />

      <span className="cor-ambar rotulo">! Conteúdo gerado por IA. Revise antes de enviar.</span>
    </>
  )
}

function BlocoTexto({
  titulo,
  texto,
  copiavel = false,
}: {
  titulo: string
  texto: string | null
  copiavel?: boolean
}) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    if (!texto) return
    await navigator.clipboard.writeText(texto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="bloco-texto">
      <div className="secao-cabecalho">
        <strong className="cor-verde texto-pequeno">{titulo}</strong>
        {copiavel && (
          <button type="button" className="botao-secundario" onClick={copiar}>
            {copiado ? 'Copiado!' : 'Copiar texto'}
          </button>
        )}
      </div>
      <p className="bloco-texto-corpo">{texto ?? '—'}</p>
    </div>
  )
}
