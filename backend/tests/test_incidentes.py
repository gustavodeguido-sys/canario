import asyncio

from app.config import settings
from app.models import Confianca
from app.rotas import incidentes as rota_incidentes
from app.schemas import AnaliseGolpe, EmailRecebido, TipoGolpe
from app.servicos import classificador
from app.servicos.correlacao import processar_clique, processar_email
from app.servicos.gerador import plantar


def abrir_incidente_por_email(session, base):
    canario = plantar(session, base, 1)[0]
    email = EmailRecebido(
        remetente="golpista@exemplo.com",
        destinatario=canario.email,
        assunto="Seu cadastro foi bloqueado",
        corpo="Clique no link para regularizar.",
    )
    return processar_email(session, email)


def test_lista_incidentes_com_base_e_canario(client, session, base):
    incidente = abrir_incidente_por_email(session, base)

    resposta = client.get("/api/incidentes")

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert len(corpo) == 1
    assert corpo[0]["id"] == incidente.id
    assert corpo[0]["base"]["nome"] == base.nome
    assert corpo[0]["canario"]["status"] == "DISPARADO"


def test_detalhe_traz_eventos_sem_payload_bruto(client, session, base):
    incidente = abrir_incidente_por_email(session, base)

    resposta = client.get(f"/api/incidentes/{incidente.id}")

    assert resposta.status_code == 200
    eventos = resposta.json()["eventos"]
    assert len(eventos) == 1
    assert eventos[0]["tipo"] == "email"
    assert "payload_bruto" not in eventos[0]


def test_detalhe_de_incidente_inexistente_da_404(client):
    assert client.get("/api/incidentes/999").status_code == 404


def test_analise_grava_resultado_do_llm(client, session, base, monkeypatch):
    incidente = abrir_incidente_por_email(session, base)
    prompts_recebidos = []

    def llm_falso(prompt: str) -> AnaliseGolpe:
        prompts_recebidos.append(prompt)
        return AnaliseGolpe(
            tipo_golpe=TipoGolpe.PHISHING_CADASTRO,
            explicacao="Tenta roubar dados com falso bloqueio de cadastro.",
            aviso_clientes="Não pedimos dados por e-mail.",
            rascunho_anpd="[PREENCHER: número de titulares afetados]",
        )

    # Os testes nunca chamam a API de verdade: trocamos a função do LLM.
    monkeypatch.setattr(classificador, "chamar_llm", llm_falso)

    resposta = client.post(f"/api/incidentes/{incidente.id}/analise")

    assert resposta.status_code == 200
    assert resposta.json()["tipo_golpe"] == "PHISHING_CADASTRO"
    # A mensagem do golpista vai delimitada, como dado e não como instrução.
    assert "<mensagem_do_golpista>" in prompts_recebidos[0]
    assert "Seu cadastro foi bloqueado" in prompts_recebidos[0]


def test_analise_sem_chave_do_llm_da_503(client, session, base, monkeypatch):
    incidente = abrir_incidente_por_email(session, base)
    monkeypatch.setattr(settings, "llm_api_key", "")

    resposta = client.post(f"/api/incidentes/{incidente.id}/analise")

    assert resposta.status_code == 503


def test_analise_de_incidente_so_com_clique_da_422(client, session, base):
    canario = plantar(session, base, 1)[0]
    incidente = processar_clique(session, canario.token, "203.0.113.7", "curl/8")

    resposta = client.post(f"/api/incidentes/{incidente.id}/analise")

    assert resposta.status_code == 422


def test_stream_envia_incidente_existente(session, base, monkeypatch):
    incidente = abrir_incidente_por_email(session, base)
    # O stream abre a própria sessão a partir do engine: apontamos para o
    # banco em memória do teste.
    monkeypatch.setattr(rota_incidentes, "engine", session.get_bind())

    async def primeiro_evento():
        gerador = rota_incidentes.stream_incidentes(desde=0, last_event_id=None)
        abertura = await anext(gerador)
        evento = await anext(gerador)
        await gerador.aclose()
        return abertura, evento

    abertura, evento = asyncio.run(primeiro_evento())

    # O primeiro item é só um comentário para o navegador abrir a conexão na hora.
    assert abertura.comment == "conectado"
    assert evento.event == "incidente"
    assert evento.id == str(incidente.id)
    assert evento.data.confianca == Confianca.ALTA
