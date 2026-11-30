import asyncio
from collections.abc import AsyncIterable
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.sse import EventSourceResponse, ServerSentEvent
from sqlmodel import Session

from ..db import SessionDep, engine
from ..models import Incidente
from ..schemas import IncidenteDetalhe, IncidentePublic
from ..servicos import classificador, incidentes

router = APIRouter(prefix="/api/incidentes", tags=["incidentes"])

INTERVALO_STREAM_S = 2
CICLOS_ENTRE_PINGS = 7  # ~15 s: evita que proxies (Render) derrubem a conexão ociosa


@router.get("", response_model=list[IncidentePublic])
def listar_incidentes(session: SessionDep):
    return incidentes.listar(session)


def _buscar_novos(desde_id: int) -> list[IncidentePublic]:
    # Sessão própria e curta: o stream fica aberto por minutos e não deve
    # segurar uma conexão do banco esse tempo todo.
    with Session(engine) as session:
        return incidentes.listar(session, desde_id)


@router.get("/stream", response_class=EventSourceResponse)
async def stream_incidentes(
    desde: int = 0,
    last_event_id: Annotated[int | None, Header()] = None,
) -> AsyncIterable[ServerSentEvent]:
    """Painel ao vivo: envia cada incidente novo como evento SSE "incidente".

    Com desde=0, manda primeiro todos os incidentes existentes. Na reconexão,
    o navegador envia o header Last-Event-ID e o stream continua de onde parou.
    """
    ultimo_id = last_event_id if last_event_id is not None else desde
    ciclos_sem_novidade = 0
    # Os headers só saem no primeiro yield. Sem isto, com zero incidentes o
    # navegador ficaria "conectando" até o primeiro ping (~15 s).
    yield ServerSentEvent(comment="conectado")
    while True:
        # A consulta é síncrona: roda numa thread para não travar o event loop.
        novos = await run_in_threadpool(_buscar_novos, ultimo_id)
        for incidente in novos:
            ultimo_id = incidente.id
            yield ServerSentEvent(data=incidente, event="incidente", id=str(incidente.id))
        if novos:
            ciclos_sem_novidade = 0
        else:
            ciclos_sem_novidade += 1
            if ciclos_sem_novidade >= CICLOS_ENTRE_PINGS:
                ciclos_sem_novidade = 0
                yield ServerSentEvent(comment="ping")
        await asyncio.sleep(INTERVALO_STREAM_S)


@router.get("/{incidente_id}", response_model=IncidenteDetalhe)
def detalhar_incidente(incidente_id: int, session: SessionDep):
    detalhe = incidentes.detalhar(session, incidente_id)
    if detalhe is None:
        raise HTTPException(status_code=404, detail="Incidente não encontrado")
    return detalhe


@router.post("/{incidente_id}/analise", response_model=IncidenteDetalhe)
def analisar_incidente(incidente_id: int, session: SessionDep):
    # def (e não async def) porque usa a Session. O FastAPI roda rotas def
    # numa thread separada, então a espera pelo LLM não trava o servidor.
    incidente = session.get(Incidente, incidente_id)
    if incidente is None:
        raise HTTPException(status_code=404, detail="Incidente não encontrado")
    try:
        classificador.analisar_incidente(session, incidente)
    except classificador.SemMensagem:
        raise HTTPException(
            status_code=422, detail="Incidente sem e-mail do golpista para analisar"
        )
    except classificador.AnaliseIndisponivel as erro:
        raise HTTPException(status_code=503, detail=str(erro))
    return incidentes.detalhar(session, incidente_id)
