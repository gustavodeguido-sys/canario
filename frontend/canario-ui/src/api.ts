// Tipos espelham os schemas *Public do backend (backend/app/schemas.py).

export type Confianca = 'BAIXA' | 'MEDIA' | 'ALTA'
export type StatusCanario = 'ATIVO' | 'DISPARADO' | 'APOSENTADO'

export interface Organizacao {
  id: number
  nome: string
  criada_em: string
}

export interface Base {
  id: number
  nome: string
  destino: string
  organizacao_id: number
  criada_em: string
}

export interface Canario {
  id: number
  nome_ficticio: string
  email: string
  url_isca: string
  status: StatusCanario
  plantado_em: string
}

export interface Evento {
  id: number
  tipo: string
  origem: string
  recebido_em: string
}

export interface Incidente {
  id: number
  janela_inicio: string
  janela_fim: string
  confianca: Confianca
  aberto_em: string
  base: Base
  canario: Canario
  tipo_golpe: string | null
  explicacao_golpe: string | null
  aviso_clientes: string | null
  rascunho_anpd: string | null
}

export interface IncidenteDetalhe extends Incidente {
  eventos: Evento[]
}

// Em dev fica vazio: o proxy do Vite (vite.config.ts) repassa /api ao FastAPI.
// No deploy, defina VITE_API_URL com a URL pública do backend.
export const API_URL: string = import.meta.env.VITE_API_URL ?? ''

export class ErroApi extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

async function requisitar<T>(caminho: string, init?: RequestInit): Promise<T> {
  const resposta = await fetch(`${API_URL}${caminho}`, init)
  if (!resposta.ok) {
    let mensagem = `Erro ${resposta.status}`
    try {
      const corpo = await resposta.json()
      if (typeof corpo.detail === 'string') mensagem = corpo.detail
    } catch {
      // corpo sem JSON: fica a mensagem padrão
    }
    throw new ErroApi(resposta.status, mensagem)
  }
  return resposta.json() as Promise<T>
}

const postJson = (corpo: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
})

export const api = {
  listarOrganizacoes: () => requisitar<Organizacao[]>('/api/organizacoes'),
  listarBases: (organizacaoId: number) =>
    requisitar<Base[]>(`/api/bases?organizacao_id=${organizacaoId}`),
  criarBase: (dados: { nome: string; destino: string; organizacao_id: number }) =>
    requisitar<Base>('/api/bases', postJson(dados)),
  listarCanarios: (baseId: number) => requisitar<Canario[]>(`/api/bases/${baseId}/canarios`),
  plantarLote: (baseId: number, qtd = 5) =>
    requisitar<Canario[]>(`/api/bases/${baseId}/canarios?qtd=${qtd}`, { method: 'POST' }),
  detalharIncidente: (id: number) => requisitar<IncidenteDetalhe>(`/api/incidentes/${id}`),
  analisarIncidente: (id: number) =>
    requisitar<IncidenteDetalhe>(`/api/incidentes/${id}/analise`, { method: 'POST' }),
}

// O SQLite devolve datas sem fuso ("2026-11-30T14:32:08"), mas o backend
// grava tudo em UTC. Sem o "Z", o navegador leria como horário local.
export function lerData(iso: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`)
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

export function formatarDataHora(iso: string): string {
  const d = lerData(iso)
  return `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}/${d.getFullYear()} ${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`
}

export function formatarHora(iso: string): string {
  const d = lerData(iso)
  return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}:${doisDigitos(d.getSeconds())}`
}

export const numero = (n: number, casas = 2) => String(n).padStart(casas, '0')
