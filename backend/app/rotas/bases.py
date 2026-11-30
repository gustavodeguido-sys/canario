from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import Session, select

from ..db import SessionDep
from ..models import Base, Canario, Organizacao
from ..schemas import BaseCreate, BasePublic, CanarioPublic
from ..servicos import gerador

router = APIRouter(prefix="/api/bases", tags=["bases"])


def _buscar_base(session: Session, base_id: int) -> Base:
    base = session.get(Base, base_id)
    if base is None:
        raise HTTPException(status_code=404, detail="Base não encontrada")
    return base


@router.post("", response_model=BasePublic, status_code=201)
def criar_base(dados: BaseCreate, session: SessionDep):
    # O SQLite não confere foreign key por padrão: sem esta checagem, ele
    # aceitaria uma base de uma organização que não existe.
    if session.get(Organizacao, dados.organizacao_id) is None:
        raise HTTPException(status_code=404, detail="Organização não encontrada")
    base = Base.model_validate(dados)
    session.add(base)
    session.commit()
    session.refresh(base)
    return base


@router.get("", response_model=list[BasePublic])
def listar_bases(session: SessionDep, organizacao_id: int | None = None):
    consulta = select(Base)
    if organizacao_id is not None:
        consulta = consulta.where(Base.organizacao_id == organizacao_id)
    return session.exec(consulta).all()


@router.post("/{base_id}/canarios", response_model=list[CanarioPublic], status_code=201)
def gerar_canarios(
    base_id: int,
    session: SessionDep,
    qtd: Annotated[int, Query(ge=1, le=50)] = 5,
):
    base = _buscar_base(session, base_id)
    return gerador.plantar(session, base, qtd)


@router.get("/{base_id}/canarios", response_model=list[CanarioPublic])
def listar_canarios(base_id: int, session: SessionDep):
    _buscar_base(session, base_id)
    consulta = select(Canario).where(Canario.base_id == base_id)
    return session.exec(consulta).all()
