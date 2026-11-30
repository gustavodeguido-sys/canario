import { useState } from 'react'
import { numero, type Base, type Canario } from '../api'
import { rotuloDestino } from '../rotulos'

interface Props {
  bases: Base[]
  canariosPorBase: Record<number, Canario[]>
  erro: string | null
  onPlantar: (baseId: number) => Promise<void>
  onCriarCopia: () => void
}

export function ListaBases({ bases, canariosPorBase, erro, onPlantar, onCriarCopia }: Props) {
  return (
    <section className="painel lista-bases">
      <div className="secao-cabecalho">
        <h2 className="secao-titulo">01 / CÓPIAS DA BASE</h2>
        <button type="button" className="botao-secundario" onClick={onCriarCopia}>
          + Criar cópia
        </button>
      </div>
      <p className="texto-suave">Cada destino tem um lote exclusivo.</p>

      {erro && <p className="cor-vermelho texto-pequeno">&gt; {erro}</p>}

      {bases.map((base, indice) => (
        <CardBase
          key={base.id}
          posicao={indice + 1}
          base={base}
          canarios={canariosPorBase[base.id] ?? []}
          onPlantar={() => onPlantar(base.id)}
        />
      ))}

      <hr className="divisor" />
      <span className="rotulo negrito">STATUS DOS SENSORES</span>
      <span className="cor-verde sensor">●&nbsp;&nbsp;E-mail / link-isca</span>
      <p className="texto-suave">
        Monitoramento passivo de registros falsos. Nenhum dado real é exibido.
      </p>
    </section>
  )
}

interface CardBaseProps {
  posicao: number
  base: Base
  canarios: Canario[]
  onPlantar: () => Promise<void>
}

function CardBase({ posicao, base, canarios, onPlantar }: CardBaseProps) {
  const [aberto, setAberto] = useState(false)
  const [plantando, setPlantando] = useState(false)

  const ativos = canarios.filter((c) => c.status === 'ATIVO').length
  const disparados = canarios.filter((c) => c.status === 'DISPARADO').length
  const resumo =
    disparados > 0
      ? `${numero(disparados)} ${disparados === 1 ? 'disparado' : 'disparados'}`
      : `${numero(ativos)} ativos`

  async function plantar() {
    setPlantando(true)
    try {
      await onPlantar()
    } finally {
      setPlantando(false)
    }
  }

  return (
    <div className={`card-base${disparados > 0 ? ' card-base-alerta' : ''}`}>
      <strong className="card-base-nome" title={base.nome}>
        {numero(posicao)} / {rotuloDestino(base.destino).toUpperCase()}
      </strong>
      <span className="texto-suave">
        {numero(canarios.length)} canários · {resumo}
      </span>
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={plantar} disabled={plantando}>
          {plantando ? 'Plantando...' : '+ Plantar lote'}
        </button>
        <button
          type="button"
          className="botao-secundario"
          onClick={() => setAberto((a) => !a)}
          aria-expanded={aberto}
        >
          {aberto ? 'Ocultar canários' : 'Ver canários'}
        </button>
      </div>

      {aberto && (
        <ul className="lista-canarios">
          {canarios.length === 0 && <li className="texto-suave">&gt; nenhum canário plantado.</li>}
          {canarios.map((c) => (
            <li key={c.id}>
              <span className={c.status === 'DISPARADO' ? 'cor-vermelho' : 'cor-verde'}>●</span>{' '}
              <span>{c.nome_ficticio}</span>
              <span className="texto-suave"> · {c.email}</span>
              {c.status === 'ATIVO' && (
                <>
                  {' · '}
                  <a
                    className="link-isca"
                    href={c.url_isca}
                    target="_blank"
                    rel="noreferrer"
                    title="Abre o link-isca como um golpista faria e dispara um incidente"
                  >
                    simular golpista ↗
                  </a>
                </>
              )}
            </li>
          ))}
          {canarios.length > 0 && (
            <li className="texto-suave">
              &gt; abrir um link-isca dispara um incidente de confiança MÉDIA.
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
