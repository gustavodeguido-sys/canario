import type { Confianca } from './api'

// Nome amigável de cada destino gravado no backend (ver backend/app/seed.py).
const DESTINOS: Record<string, string> = {
  interna: 'interna',
  grafica: 'gráfica',
  crm: 'CRM',
}

export const rotuloDestino = (destino: string) => DESTINOS[destino.toLowerCase()] ?? destino

const GOLPES: Record<string, string> = {
  PHISHING_CADASTRO: 'PHISHING DE CADASTRO',
  FALSO_BOLETO_PIX: 'FALSO BOLETO / PIX',
  FALSA_CENTRAL: 'FALSA CENTRAL DE ATENDIMENTO',
  PREMIO_OU_BENEFICIO_FALSO: 'PRÊMIO OU BENEFÍCIO FALSO',
  EXTORSAO: 'EXTORSÃO',
  SPAM: 'SPAM',
  OUTRO: 'OUTRO',
}

export const rotuloGolpe = (tipo: string) => GOLPES[tipo] ?? tipo.replaceAll('_', ' ')

export const rotuloConfianca: Record<Confianca, string> = {
  ALTA: 'ALTA',
  MEDIA: 'MÉDIA',
  BAIXA: 'BAIXA',
}

// Classe CSS de cor por confiança: ALTA vermelho, MÉDIA âmbar, BAIXA verde.
export const classeConfianca: Record<Confianca, string> = {
  ALTA: 'risco-alto',
  MEDIA: 'risco-medio',
  BAIXA: 'risco-baixo',
}

// Tipo do Evento ("email" | "link") em texto para o painel.
export const rotuloEvento = (tipo: string) =>
  tipo === 'email' ? 'e-mail recebido' : tipo === 'link' ? 'link-isca aberto' : tipo

// O IncidentePublic não traz o tipo do evento, mas a confiança vem dele:
// e-mail → ALTA, link → MÉDIA (backend/app/servicos/correlacao.py).
export const eventoPelaConfianca = (confianca: Confianca) =>
  confianca === 'ALTA' ? 'e-mail recebido' : confianca === 'MEDIA' ? 'link-isca aberto' : 'evento'
