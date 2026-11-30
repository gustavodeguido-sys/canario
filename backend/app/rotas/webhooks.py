import secrets 
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException

from ..config import settings
from ..db import SessionDep
from ..schemas import EmailRecebido
from ..servicos import correlacao

router = APIRouter(prefix="/webhooks", tags=["sensores"])

@router.post("/email", status_code=202)
def receber_email(
    evento: EmailRecebido,
    session: SessionDep,
    x_canario_segredo: Annotated[str | None, Header()] = None,
):
    esperado = settings.webhook_segredo
    # Header ausente cai aqui também: 401, e não 422 (que exporia o schema).
    if not esperado or not x_canario_segredo or not secrets.compare_digest(
        x_canario_segredo.encode(), esperado.encode()
    ):
        raise HTTPException(status_code=401, detail="Segredo inválido")
    correlacao.processar_email(session, evento)
    return {"recebido": True}