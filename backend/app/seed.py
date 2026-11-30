"""Popula o banco com a organização FICTÍCIA da demo.

Uso (de dentro de backend/, com o venv ativo):
    python -m app.seed
"""

from sqlmodel import Session, select

from . import models  # noqa: F401  registra as tabelas
from .db import criar_tabelas, engine
from .models import Base, Organizacao
from .servicos import gerador

NOME_ORGANIZACAO = "Casa de Apoio Esperança"
COPIAS = [
    ("Cadastro de famílias (interno)", "interna"),
    ("Lista para mala direta", "grafica"),
    ("Exportação para o CRM", "crm"),
]
CANARIOS_POR_COPIA = 5


def main() -> None:
    criar_tabelas()
    with Session(engine) as session:
        existe = session.exec(
            select(Organizacao).where(Organizacao.nome == NOME_ORGANIZACAO)
        ).first()
        if existe:
            print(f"'{NOME_ORGANIZACAO}' já existe (id={existe.id}). Nada a fazer.")
            return

        organizacao = Organizacao(nome=NOME_ORGANIZACAO)
        session.add(organizacao)
        session.commit()
        session.refresh(organizacao)

        for nome, destino in COPIAS:
            base = Base(organizacao_id=organizacao.id, nome=nome, destino=destino)
            session.add(base)
            session.commit()
            session.refresh(base)
            canarios = gerador.plantar(session, base, CANARIOS_POR_COPIA)
            print(f"Base '{nome}' (id={base.id}): {len(canarios)} canários")
            for c in canarios:
                print(f"   {c.email}")


if __name__ == "__main__":
    main()
