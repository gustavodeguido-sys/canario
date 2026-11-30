# Canário

**Detecção de vazamento de dados por registros-isca, para organizações sem time de segurança.**

Projeto da trilha de **Cibersegurança** do **Hack Brasil 2026**.

🔗 **Demo:** https://canario-ui.onrender.com
> Plano grátis do Render: o primeiro acesso pode levar até 1 minuto enquanto o servidor acorda.
> **Para testar:** em *01 / Cópias da base*, clique em **Ver canários** e depois em **simular golpista ↗**. Um incidente aparece ao vivo no painel.

---

## O problema

Quando a base de clientes de uma organização pequena vaza, ela só descobre quando os clientes já caíram no golpe, e não sabe **de onde** os dados saíram: da planilha interna, da gráfica que imprimiu a mala direta ou do CRM.

## A solução

O Canário planta **canários**: clientes falsos, com nome, e-mail e link únicos, em cada cópia da base. Nenhum contato legítimo procura essas pessoas. Por isso, se alguém escrever para um canário ou abrir o link dele, aquela cópia vazou.

1. **Plantar:** cada cópia (interna, gráfica, CRM) recebe o seu próprio lote de canários, gerado com `Faker("pt_BR")` e tokens de `secrets`.
2. **Esperar:** nenhum cliente real contata os canários.
3. **Cantar:** dois sensores registram o uso:
   - **e-mail** recebido no endereço do canário (webhook `POST /webhooks/email`), com confiança **ALTA**;
   - **link-isca** aberto (`GET /c/{token}`), com confiança **MÉDIA**, porque scanners de link também abrem URLs.
4. **Responder:** o motor de correlação liga *token → canário → cópia de origem* e abre um **incidente** com a janela do vazamento (do plantio ao primeiro evento). O painel mostra o alerta ao vivo, via SSE.
5. **IA:** o Claude lê a mensagem do golpista, classifica o golpe (falso boleto/Pix, falsa central, phishing de cadastro...) e redige um **aviso para os clientes reais** e um **rascunho de comunicação à ANPD**, prontos para revisão humana.

## Arquitetura

```
 Golpista ──e-mail──▶ Cloudflare Email Worker ──POST /webhooks/email──┐
     └─────abre link-isca──────────────────────GET /c/{token}─────────┤
                                                                      ▼
┌──────────────────────── backend (FastAPI) ─────────────────────────────┐
│ rotas/    camada HTTP fina: valida e chama o serviço                   │
│ servicos/ gerador · correlacao · incidentes · classificador (Claude)   │
│ models/   Organizacao · Base · Canario · Evento · Incidente (SQLModel) │
└──────────────┬─────────────────────────────────────────────────────────┘
               │ REST + SSE (/api/incidentes/stream)
               ▼
        frontend (React + Vite + TypeScript): painel ao vivo
```

## Segurança

- **Webhook autenticado:** o header `X-Canario-Segredo` é comparado com `secrets.compare_digest` (tempo constante). Sem segredo ou com segredo errado, a resposta é `401`.
- **Tokens imprevisíveis** gerados com `secrets`, nunca com `random`.
- **Link-isca furtivo:** responde sempre a mesma página 404 neutra, exista o token ou não. Quem testa links não descobre que caiu numa armadilha.
- **Entrada não confiável limitada:** o corpo do e-mail tem tamanho máximo antes de chegar ao banco e ao LLM.
- **Proteção contra prompt injection:** a mensagem do golpista vai delimitada por tags e o modelo é instruído a tratá-la só como dado. A resposta é **saída estruturada** (schema fixo), e o resultado é um rascunho para revisão humana, nunca é enviado sozinho.
- **Dados mínimos na API:** os schemas públicos (`*Public`) escondem campos internos, como o payload bruto dos eventos.
- **Segredos só em variáveis de ambiente** (`.env` fora do git; veja `backend/.env.example`).
- **Nenhum dado pessoal real:** a organização da demo, "Casa de Apoio Esperança", e todos os canários são fictícios.

## Stack

| Camada | Tecnologias |
|---|---|
| Backend | Python, FastAPI, SQLModel, SQLite, Faker, pydantic-settings, pytest |
| IA | API da Anthropic (Claude), com saída estruturada |
| Frontend | React 19, TypeScript, Vite, CSS puro (protótipo no Figma) |
| Sensor de e-mail | Webhook pronto para o Cloudflare Email Routing (um Email Worker só repassa o e-mail com um `POST`) |
| Deploy | Render (blueprint em `render.yaml`) |

## Como rodar localmente

Pré-requisitos: Python 3.11+ e Node.js 22+.

**Backend** (em `backend/`):

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env      # preencha WEBHOOK_SEGREDO e, para a IA, LLM_API_KEY
python -m app.seed          # cria a organização fictícia com 3 cópias e 15 canários
fastapi dev                 # API em http://127.0.0.1:8000 · docs em /docs
```

**Frontend** (em `frontend/canario-ui/`, em outro terminal):

```powershell
npm install
npm run dev                 # painel em http://localhost:5173
```

Em dev, o Vite repassa `/api` para o FastAPI, então não é preciso configurar CORS.

**Simular o e-mail de um golpista** (copie o e-mail de um canário em *Ver canários*):

```powershell
$corpo = @{ remetente = "golpe@exemplo.test"; destinatario = "EMAIL_DO_CANARIO";
            assunto = "Boleto em atraso"; corpo = "Pague hoje via Pix para evitar o cancelamento." } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/webhooks/email" `
  -Headers @{ "X-Canario-Segredo" = "SEU_WEBHOOK_SEGREDO" } `
  -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($corpo))
```

## Testes

```powershell
cd backend
pytest -q
```

Os testes cobrem o gerador, a correlação de e-mail e link, os webhooks (inclusive o `401` sem segredo), as rotas de bases e incidentes e o stream SSE.

## API

| Método | Rota | Descrição |
|---|---|---|
| `GET` / `POST` | `/api/organizacoes` | Lista / cria organizações |
| `GET` / `POST` | `/api/bases` | Lista (`?organizacao_id=`) / cria cópias da base |
| `GET` / `POST` | `/api/bases/{id}/canarios` | Lista / planta um lote (`?qtd=1..50`) |
| `GET` | `/api/incidentes` | Lista incidentes |
| `GET` | `/api/incidentes/stream` | **SSE**: cada incidente novo, ao vivo |
| `GET` | `/api/incidentes/{id}` | Detalhe com os eventos |
| `POST` | `/api/incidentes/{id}/analise` | Análise do golpe pela IA |
| `POST` | `/webhooks/email` | Sensor de e-mail (exige `X-Canario-Segredo`) |
| `GET` | `/c/{token}` | Sensor do link-isca |

A documentação interativa fica em `/docs` na API.

## Deploy

O arquivo `render.yaml` cria os dois serviços no Render (*New → Blueprint*): a API, um web service Python, e o painel, um site estático. Na demo, a variável `SEED_DEMO=true` recria a organização fictícia sempre que a API sobe com o banco vazio.

## Limitações e próximos passos

- Na demo, o banco é SQLite no disco temporário do plano grátis: os incidentes somem quando o serviço reinicia. Em produção, o próximo passo é usar Postgres.
- Login e várias organizações por usuário.
- Publicar o Email Worker do Cloudflare no repositório. Na demo, a chegada do e-mail é simulada chamando o webhook.
- Injeção dos canários direto na planilha ou no CRM da organização (hoje eles são copiados do painel).
- Notificação do incidente por e-mail ou WhatsApp, além do painel.
