from datetime import datetime
from enum import Enum

from sqlmodel import Field, SQLModel

from .models import Confianca, StatusCanario


class OrganizacaoCreate(SQLModel):
    nome: str = Field(min_length=1, max_length=200)


class OrganizacaoPublic(OrganizacaoCreate):
    id: int
    criada_em: datetime


class BaseCreate(SQLModel):
    nome: str = Field(min_length=1, max_length=200)
    destino: str = Field(min_length=1, max_length=100)
    organizacao_id: int


class PlantarCreate(SQLModel):
    qtd: int


class BasePublic(BaseCreate):
    id: int
    criada_em: datetime


class CanarioPublic(SQLModel):
    id: int
    nome_ficticio: str
    email: str
    url_isca: str
    status: StatusCanario
    plantado_em: datetime


class EmailRecebido(SQLModel):
    # Limites de tamanho: o corpo vem de um golpista (entrada não confiável)
    # e depois vai para o LLM, então não aceitamos payloads gigantes.
    remetente: str = Field(max_length=320)
    destinatario: str = Field(max_length=320)
    assunto: str = Field(default="", max_length=500)
    corpo: str = Field(default="", max_length=20_000)


class EventoPublic(SQLModel):
    # Sem payload_bruto: ele fica só no banco
    id: int
    tipo: str
    origem: str
    recebido_em: datetime


class IncidentePublic(SQLModel):
    id: int
    janela_inicio: datetime
    janela_fim: datetime
    confianca: Confianca
    aberto_em: datetime
    base: BasePublic
    canario: CanarioPublic
    tipo_golpe: str | None = None
    explicacao_golpe: str | None = None
    aviso_clientes: str | None = None
    rascunho_anpd: str | None = None


class IncidenteDetalhe(IncidentePublic):
    eventos: list[EventoPublic]


class TipoGolpe(str, Enum):
    PHISHING_CADASTRO = "PHISHING_CADASTRO"
    FALSO_BOLETO_PIX = "FALSO_BOLETO_PIX"
    FALSA_CENTRAL = "FALSA_CENTRAL"
    PREMIO_OU_BENEFICIO_FALSO = "PREMIO_OU_BENEFICIO_FALSO"
    EXTORSAO = "EXTORSAO"
    SPAM = "SPAM"
    OUTRO = "OUTRO"


class AnaliseGolpe(SQLModel):
    """Formato que o LLM é obrigado a devolver (saída estruturada)."""

    tipo_golpe: TipoGolpe
    explicacao: str
    aviso_clientes: str
    rascunho_anpd: str
