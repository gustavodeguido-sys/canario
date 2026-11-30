from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models, seed
from .config import settings
from .db import criar_tabelas
from .rotas import bases, incidentes, isca, organizacoes, webhooks

@asynccontextmanager
async def lifespan(app: FastAPI):
    criar_tabelas()
    if settings.seed_demo:
        # No deploy grátis o disco é apagado a cada reinício: recria a
        # organização fictícia da demo (o seed não faz nada se ela já existe).
        seed.main()
    yield

app = FastAPI(title="Canário", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(organizacoes.router)
app.include_router(bases.router)
app.include_router(incidentes.router)
app.include_router(webhooks.router)
app.include_router(isca.router)

@app.get("/saude", tags=["infra"])
def saude():
    return {"status": "ok"}

