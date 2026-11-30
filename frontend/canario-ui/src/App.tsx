import { useEffect, useState } from 'react'
import { api, numero, type Base, type Canario, type Organizacao } from './api'
import { Cabecalho } from './components/Cabecalho'
import { CardMetrica } from './components/CardMetrica'
import { DetalheIncidente, DetalheVazio } from './components/DetalheIncidente'
import { FeedIncidentes } from './components/FeedIncidentes'
import { ListaBases } from './components/ListaBases'
import { useIncidentes } from './hooks/useIncidentes'
import { rotuloDestino } from './rotulos'
import './App.css'

const MENSAGEM_SEM_BACKEND = 'conectando ao servidor... (pode levar até 1 min se ele estava dormindo)'

function App() {
  const { incidentes, conexao, atualizar } = useIncidentes()

  const [organizacoes, setOrganizacoes] = useState<Organizacao[]>([])
  const [escolhaOrg, setEscolhaOrg] = useState<number | null>(null)
  const [bases, setBases] = useState<Base[]>([])
  const [canariosPorBase, setCanariosPorBase] = useState<Record<number, Canario[]>>({})
  const [erro, setErro] = useState<string | null>(null)
  // Incrementar força recarregar bases e canários (após plantar ou criar cópia).
  const [versao, setVersao] = useState(0)

  // Seleção do incidente: vale enquanto não chegar um incidente novo.
  // Quando chega um, o painel pula para ele (é o momento da demo).
  const [escolha, setEscolha] = useState<{ id: number; total: number } | null>(null)

  const organizacaoId = escolhaOrg ?? organizacoes[0]?.id ?? null

  useEffect(() => {
    // No plano grátis o backend "dorme" e leva ~1 min para acordar:
    // tenta de novo a cada 3 s em vez de desistir.
    let cancelado = false
    let espera: ReturnType<typeof setTimeout>
    const carregar = () =>
      api
        .listarOrganizacoes()
        .then((orgs) => {
          if (cancelado) return
          setOrganizacoes(orgs)
          setErro(orgs.length === 0 ? 'nenhuma organização. Rode "python -m app.seed" no backend.' : null)
        })
        .catch(() => {
          if (cancelado) return
          setErro(MENSAGEM_SEM_BACKEND)
          espera = setTimeout(carregar, 3000)
        })
    carregar()
    return () => {
      cancelado = true
      clearTimeout(espera)
    }
  }, [])

  // Recarrega quando muda a organização, quando plantamos/criamos algo
  // e quando chega incidente novo (um canário passou a DISPARADO).
  const totalIncidentes = incidentes.length
  useEffect(() => {
    if (organizacaoId === null) return
    let cancelado = false
    ;(async () => {
      try {
        const lista = await api.listarBases(organizacaoId)
        const canarios = await Promise.all(lista.map((b) => api.listarCanarios(b.id)))
        if (cancelado) return
        setBases(lista)
        setCanariosPorBase(Object.fromEntries(lista.map((b, i) => [b.id, canarios[i]])))
        setErro(null)
      } catch {
        if (!cancelado) setErro(MENSAGEM_SEM_BACKEND)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [organizacaoId, versao, totalIncidentes])

  async function plantar(baseId: number) {
    try {
      await api.plantarLote(baseId, 5)
      setVersao((v) => v + 1)
    } catch {
      setErro('não foi possível plantar o lote.')
    }
  }

  async function criarCopia() {
    if (organizacaoId === null) return
    const destino = window.prompt('Destino da nova cópia (ex.: contabilidade):')?.trim()
    if (!destino) return
    const nome = window.prompt('Descrição da cópia:', `Cópia enviada para ${destino}`)?.trim()
    try {
      await api.criarBase({ nome: nome || destino, destino, organizacao_id: organizacaoId })
      setVersao((v) => v + 1)
    } catch {
      setErro('não foi possível criar a cópia.')
    }
  }

  // Métricas
  const todosCanarios = Object.values(canariosPorBase).flat()
  const ativos = todosCanarios.filter((c) => c.status === 'ATIVO').length
  const disparados = todosCanarios.filter((c) => c.status === 'DISPARADO').length
  const altas = incidentes.filter((i) => i.confianca === 'ALTA').length

  const ultimo = incidentes.at(-1) ?? null
  const selecionado =
    (escolha && escolha.total === totalIncidentes
      ? incidentes.find((i) => i.id === escolha.id)
      : null) ?? ultimo

  return (
    <div className="pagina">
      <Cabecalho
        organizacoes={organizacoes}
        organizacaoId={organizacaoId}
        onTrocarOrganizacao={setEscolhaOrg}
        conexao={conexao}
      />
      <hr className="divisor" />

      {ultimo ? (
        <div className="status-sistema alerta" role="alert">
          <strong>●&nbsp;&nbsp;ALERTA / VAZAMENTO SUSPEITO</strong>
          <span>Um canário cantou na cópia {rotuloDestino(ultimo.base.destino).toUpperCase()}.</span>
        </div>
      ) : (
        <div className="status-sistema">
          <strong>●&nbsp;&nbsp;SISTEMA EM MONITORAMENTO</strong>
          <span>Tudo em silêncio. Nenhum canário cantou.</span>
        </div>
      )}

      <div className="metricas">
        <CardMetrica
          rotulo="CÓPIAS MONITORADAS"
          valor={numero(bases.length)}
          nota={bases.map((b) => rotuloDestino(b.destino)).join(' / ') || 'nenhuma cópia ainda'}
        />
        <CardMetrica
          rotulo="CANÁRIOS PLANTADOS"
          valor={numero(todosCanarios.length)}
          nota="total de registros-isca"
        />
        <CardMetrica
          rotulo="CANÁRIOS ATIVOS"
          valor={numero(ativos)}
          nota={
            disparados === 0
              ? 'nenhum canário disparado'
              : `${numero(disparados)} ${disparados === 1 ? 'canário disparado' : 'canários disparados'}`
          }
        />
        <CardMetrica
          rotulo="INCIDENTES"
          valor={numero(incidentes.length)}
          nota={
            incidentes.length === 0
              ? 'sem sinais de vazamento'
              : altas > 0
                ? `${numero(altas)} com confiança alta`
                : 'confiança média ou baixa'
          }
        />
      </div>

      <div className="corpo">
        <ListaBases
          bases={bases}
          canariosPorBase={canariosPorBase}
          erro={erro}
          onPlantar={plantar}
          onCriarCopia={criarCopia}
        />
        <div className="coluna-direita">
          <FeedIncidentes
            incidentes={incidentes}
            selecionadoId={selecionado?.id ?? null}
            onSelecionar={(id) => setEscolha({ id, total: totalIncidentes })}
            conexao={conexao}
          />
          {selecionado ? (
            <DetalheIncidente
              key={selecionado.id}
              incidente={selecionado}
              onAtualizado={atualizar}
            />
          ) : (
            <DetalheVazio />
          )}
        </div>
      </div>

      <footer className="rodape">
        <span>CANÁRIO / PROTÓTIPO DE DEMONSTRAÇÃO</span>
        <span>Dados fictícios · Hack Brasil 2026</span>
      </footer>
    </div>
  )
}

export default App
