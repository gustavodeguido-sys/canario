from sqlmodel import select

from app.models import Confianca, Evento, Incidente, StatusCanario
from app.servicos.gerador import plantar


def test_clique_no_link_isca_abre_incidente_media(client, session, base):
    canario = plantar(session, base, 1)[0]

    resposta = client.get(f"/c/{canario.token}")

    # 404 neutro de propósito: o golpista não deve perceber a armadilha.
    assert resposta.status_code == 404
    incidente = session.exec(select(Incidente)).one()
    assert incidente.canario_id == canario.id
    assert incidente.confianca == Confianca.MEDIA
    session.refresh(canario)
    assert canario.status == StatusCanario.DISPARADO


def test_token_desconhecido_responde_igual_e_nao_abre_incidente(client, session, base):
    canario = plantar(session, base, 1)[0]

    valido = client.get(f"/c/{canario.token}")
    desconhecido = client.get("/c/token-que-nao-existe")

    # Mesma resposta nos dois casos: a rota não vira um "oráculo" de tokens.
    assert desconhecido.status_code == valido.status_code
    assert desconhecido.text == valido.text
    assert len(session.exec(select(Incidente)).all()) == 1
    # O clique desconhecido fica registrado como evento órfão.
    orfaos = session.exec(select(Evento).where(Evento.canario_id == None)).all()  # noqa: E711
    assert len(orfaos) == 1
