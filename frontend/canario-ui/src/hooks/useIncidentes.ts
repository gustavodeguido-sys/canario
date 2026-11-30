import { useEffect, useState } from 'react'
import { API_URL, type Incidente } from '../api'

export type StatusConexao = 'conectando' | 'conectado' | 'reconectando'

/**
 * Assina o stream SSE de incidentes (/api/incidentes/stream).
 *
 * O backend manda primeiro todos os incidentes existentes e depois cada novo.
 * Guardamos num objeto indexado por id: assim, se o navegador reconectar ou o
 * StrictMode montar o efeito duas vezes em dev, o mesmo incidente não duplica.
 */
export function useIncidentes() {
  const [porId, setPorId] = useState<Record<number, Incidente>>({})
  const [conexao, setConexao] = useState<StatusConexao>('conectando')

  useEffect(() => {
    const fonte = new EventSource(`${API_URL}/api/incidentes/stream`)

    fonte.onopen = () => setConexao('conectado')
    // O EventSource reconecta sozinho (e manda o Last-Event-ID).
    fonte.onerror = () => setConexao('reconectando')
    fonte.addEventListener('incidente', (evento) => {
      const incidente = JSON.parse((evento as MessageEvent).data) as Incidente
      setPorId((atual) => ({ ...atual, [incidente.id]: incidente }))
    })

    return () => fonte.close()
  }, [])

  // Quando a análise da IA volta, atualiza o incidente na lista.
  const atualizar = (incidente: Incidente) =>
    setPorId((atual) => ({ ...atual, [incidente.id]: incidente }))

  const incidentes = Object.values(porId).sort((a, b) => a.id - b.id)
  return { incidentes, conexao, atualizar }
}
