from fastapi import APIRouter
from sqlmodel import select

from ..db import SessionDep
from ..models import Organizacao
from ..schemas import OrganizacaoCreate, OrganizacaoPublic

router = APIRouter(prefix="/api/organizacoes", tags=["organizacoes"])


@router.post("", response_model=OrganizacaoPublic, status_code=201)
def criar_organizacao(dados: OrganizacaoCreate, session: SessionDep):
    organizacao = Organizacao.model_validate(dados)
    session.add(organizacao)
    session.commit()
    session.refresh(organizacao)
    return organizacao


@router.get("", response_model=list[OrganizacaoPublic])
def listar_organizacoes(session: SessionDep):
    return session.exec(select(Organizacao)).all()
