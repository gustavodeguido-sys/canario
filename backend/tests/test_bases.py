def test_cria_organizacao_base_e_planta_canarios(client):
    org = client.post("/api/organizacoes", json={"nome": "Casa de Apoio Esperança"})
    assert org.status_code == 201
    org_id = org.json()["id"]

    base = client.post(
        "/api/bases",
        json={"nome": "Base da gráfica", "destino": "grafica", "organizacao_id": org_id},
    )
    assert base.status_code == 201
    base_id = base.json()["id"]

    plantados = client.post(f"/api/bases/{base_id}/canarios?qtd=3")
    assert plantados.status_code == 201
    assert len(plantados.json()) == 3

    listados = client.get(f"/api/bases/{base_id}/canarios")
    assert len(listados.json()) == 3

    bases = client.get(f"/api/bases?organizacao_id={org_id}")
    assert [b["id"] for b in bases.json()] == [base_id]


def test_base_de_organizacao_inexistente_da_404(client):
    resposta = client.post(
        "/api/bases", json={"nome": "X", "destino": "crm", "organizacao_id": 999}
    )
    assert resposta.status_code == 404


def test_canarios_de_base_inexistente_da_404(client):
    assert client.get("/api/bases/999/canarios").status_code == 404
