import json

from sqlmodel import Session, select

from app.models import Canario, Confianca, Evento, Incidente, StatusCanario
from app.schemas import EmailRecebido


def _registrar_e_correlacionar(
    session: Session,
    token: str,
    tipo: str,
    origem: str,
    payload_bruto: str,
    confianca: Confianca,
) -> Incidente | None:
    """Passos comuns a todos os sensores: grava o Evento e, se o token for de
    um canário ATIVO, dispara o canário e abre o Incidente."""
    canario = session.exec(select(Canario).where(Canario.token == token)).first()
    registro = Evento(
        tipo=tipo,
        origem=origem,
        payload_bruto=payload_bruto,
        canario_id=canario.id if canario else None,
    )
    session.add(registro)
    session.commit()
    session.refresh(registro)

    if canario is None or canario.status != StatusCanario.ATIVO:
        return None
    canario.status = StatusCanario.DISPARADO
    incidente = Incidente(
        janela_inicio=canario.plantado_em,
        janela_fim=registro.recebido_em,
        canario_id=canario.id,
        base_id=canario.base_id,
        confianca=confianca,
    )
    session.add(incidente)
    session.commit()
    session.refresh(incidente)
    return incidente


def processar_email(session: Session, email: EmailRecebido) -> Incidente | None:
    token = email.destinatario.split("@")[0].split(".")[-1]
    # E-mail no endereço único do canário: só quem tem a base conhece o endereço.
    return _registrar_e_correlacionar(
        session,
        token=token,
        tipo="email",
        origem=email.remetente,
        payload_bruto=email.model_dump_json(),
        confianca=Confianca.ALTA,
    )


def processar_clique(
    session: Session, token: str, ip: str, user_agent: str
) -> Incidente | None:
    # Confiança MÉDIA: scanners de segurança e pré-visualizações de link
    # também abrem URLs sozinhos, então um clique é indício, não prova.
    return _registrar_e_correlacionar(
        session,
        token=token,
        tipo="link",
        origem=ip,
        payload_bruto=json.dumps({"ip": ip, "user_agent": user_agent}),
        confianca=Confianca.MEDIA,
    )
