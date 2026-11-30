from sqlmodel import select

from app.config import settings
from app.models import Evento, Incidente, StatusCanario
from app.servicos.gerador import plantar


def payload_email(destinatario: str) -> dict:
    # dict, e não model_dump_json(): o parâmetro json= do client já serializa.
    return {
        "remetente": "golpista@exemplo.com",
        "destinatario": destinatario,
        "assunto": "Seu cadastro foi bloqueado",
        "corpo": "Clique no link para regularizar.",
    }


def test_sem_segredo_e_rejeitado(client, session, base):
    canario = plantar(session, base, 1)[0]

    resposta = client.post("/webhooks/email", json=payload_email(canario.email))

    assert resposta.status_code == 401
    assert session.exec(select(Evento)).first() is None


def test_segredo_errado_e_rejeitado(client, session, base):
    canario = plantar(session, base, 1)[0]

    resposta = client.post(
        "/webhooks/email",
        json=payload_email(canario.email),
        headers={"X-Canario-Segredo": "segredo-errado"},
    )

    assert resposta.status_code == 401
    assert session.exec(select(Evento)).first() is None


def test_segredo_certo_aceita_e_abre_incidente(client, session, base):
    alvo = plantar(session, base, 1)[0]

    resposta = client.post(
        "/webhooks/email",
        json=payload_email(alvo.email),
        headers={"X-Canario-Segredo": settings.webhook_segredo},
    )

    assert resposta.status_code == 202
    assert resposta.json() == {"recebido": True}

    # Confere o efeito no banco, em vez de chamar o serviço de novo.
    incidente = session.exec(select(Incidente)).one()
    assert incidente.canario_id == alvo.id
    session.refresh(alvo)
    assert alvo.status == StatusCanario.DISPARADO
