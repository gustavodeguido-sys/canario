import logoCanario from '../assets/canario.svg'
import type { Organizacao } from '../api'
import type { StatusConexao } from '../hooks/useIncidentes'

interface Props {
  organizacoes: Organizacao[]
  organizacaoId: number | null
  onTrocarOrganizacao: (id: number) => void
  conexao: StatusConexao
}

export function Cabecalho({ organizacoes, organizacaoId, onTrocarOrganizacao, conexao }: Props) {
  const conectado = conexao === 'conectado'
  const titulo = conectado ? 'AO VIVO' : conexao === 'conectando' ? 'CONECTANDO' : 'RECONECTANDO'
  return (
    <header className="cabecalho">
      <div className="marca">
        <img src={logoCanario} width={58} height={58} alt="" />
        <div className="marca-nome">
          <h1 className="marca-titulo">CANÁRIO_</h1>
          <span className="rotulo">DETECÇÃO DE VAZAMENTOS / v0.1</span>
        </div>
      </div>

      <div className="cabecalho-org">
        <label className="rotulo" htmlFor="organizacao">
          ORGANIZAÇÃO MONITORADA
        </label>
        <div className="seletor-org">
          <select
            id="organizacao"
            value={organizacaoId ?? ''}
            onChange={(e) => onTrocarOrganizacao(Number(e.target.value))}
          >
            {organizacoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
          <span aria-hidden="true">▾</span>
        </div>
      </div>

      <div className="cabecalho-conexao">
        <strong className={conectado ? 'cor-verde' : 'cor-ambar'}>
          ● {titulo}
        </strong>
        <span className="rotulo">SSE · {conectado ? 'CONECTADO' : conexao.toUpperCase()}</span>
      </div>
    </header>
  )
}
