from sqlmodel import Session, select

from app.models import Base, Canario, Evento, Incidente
from app.schemas import (
    BasePublic,
    CanarioPublic,
    EventoPublic,
    IncidenteDetalhe,
    IncidentePublic,
)


def _montar_publico(session: Session, incidente: Incidente) -> IncidentePublic:
    # Junta base e canário para o painel mostrar "qual cópia vazou" sem
    # precisar de outra requisição.
    base = session.get(Base, incidente.base_id)
    canario = session.get(Canario, incidente.canario_id)
    return IncidentePublic.model_validate(
        incidente,
        update={
            "base": BasePublic.model_validate(base),
            "canario": CanarioPublic.model_validate(canario),
        },
    )


def listar(session: Session, desde_id: int = 0) -> list[IncidentePublic]:
    """Incidentes com id > desde_id, do mais antigo para o mais novo."""
    consulta = select(Incidente).where(Incidente.id > desde_id).order_by(Incidente.id)
    return [_montar_publico(session, i) for i in session.exec(consulta).all()]


def detalhar(session: Session, incidente_id: int) -> IncidenteDetalhe | None:
    incidente = session.get(Incidente, incidente_id)
    if incidente is None:
        return None
    eventos = session.exec(
        select(Evento)
        .where(Evento.canario_id == incidente.canario_id)
        .order_by(Evento.recebido_em)
    ).all()
    publico = _montar_publico(session, incidente)
    return IncidenteDetalhe(
        **publico.model_dump(),
        eventos=[EventoPublic.model_validate(e) for e in eventos],
    )
