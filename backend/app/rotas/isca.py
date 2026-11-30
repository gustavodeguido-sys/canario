from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from ..db import SessionDep
from ..servicos import correlacao

router = APIRouter(tags=["sensores"])

PAGINA_NEUTRA = (
    "<!doctype html><title>Página não encontrada</title><h1>Página não encontrada</h1>"
)


@router.get("/c/{token}", response_class=HTMLResponse, include_in_schema=False)
def link_isca(token: str, request: Request, session: SessionDep):
    """Sensor do link-isca. Não exige segredo, porque quem abre é o golpista.

    A resposta é sempre a mesma página 404 neutra, exista o token ou não:
    assim quem testa links não descobre que caiu numa armadilha.
    """
    ip = request.client.host if request.client else "desconhecido"
    user_agent = request.headers.get("user-agent", "")[:500]
    correlacao.processar_clique(session, token[:64], ip, user_agent)
    return HTMLResponse(PAGINA_NEUTRA, status_code=404)
