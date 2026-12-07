# Deploy (CI/CD self-hosted)

Workflow: `.github/workflows/deploy.yml`. Push na `main` (ou "Run workflow") roda os
testes no GitHub e, se passarem, faz o deploy no servidor pelo runner self-hosted
usando `docker-compose.prod.yml`.

## Arquitetura em producao

```
internet -> [proxy HTTPS do servidor] -> semispe-front (nginx :80)
                                            ├── /       -> build estatico do React
                                            └── /api/   -> semispe-back:3000 (rede interna)
                                                              └── semispe-db:3306 (rede "backend", internal)
```

- So o nginx publica porta (`APP_BIND:APP_PORT`, padrao `127.0.0.1:8080`).
- Banco e API nao ficam expostos; a rede `backend` e `internal`.
- Migrations rodam automaticamente no boot do backend (`NODE_ENV=production`).
- Dados do MySQL ficam no volume `semispe_semispe_db_data` (sobrevive a deploys).

## 1. Preparar o servidor (uma vez)

1. Instalar Docker Engine + plugin compose.
2. Instalar o runner: GitHub > Settings > Actions > Runners > New self-hosted runner
   (Linux). Rode como servico (`./svc.sh install && ./svc.sh start`).
3. Dar acesso ao Docker para o usuario do runner: `sudo usermod -aG docker <usuario-do-runner>`.
4. Colocar um proxy com HTTPS na frente (ex.: Caddy):
   ```
   semispe.exemplo.com {
       reverse_proxy 127.0.0.1:8080
   }
   ```

> Seguranca: use runner self-hosted so em repositorio **privado**, ou bloqueie
> workflows de forks. Este workflow nao roda em `pull_request`.

## 2. Configurar o GitHub Environment `production`

Settings > Environments > New environment > `production`
(opcional: "Required reviewers" e restringir a branch `main`).

**Secrets** (obrigatorios em negrito):

| Nome | Descricao |
|---|---|
| **`DB_ROOT_PASSWORD`** | senha root do MySQL |
| **`DB_PASSWORD`** | senha do usuario da aplicacao |
| **`JWT_SECRET`** | segredo do JWT (`openssl rand -base64 48`) |
| `SMTP_USER`, `SMTP_PASSWORD` | credenciais SMTP |
| `AURASSURE_ACCESS_ID`, `AURASSURE_ACCESS_KEY` | API de qualidade do ar |

**Variables**:

| Nome | Padrao | Descricao |
|---|---|---|
| **`PUBLIC_URL`** | - | URL publica, ex. `https://semispe.exemplo.com` (CORS) |
| `APP_BIND` | `127.0.0.1` | interface onde o nginx escuta (`0.0.0.0` p/ expor direto) |
| `APP_PORT` | `8080` | porta no host |
| `TRUST_PROXY` | `2` | saltos de proxy na frente da API: `2` com proxy HTTPS no host, `1` se `APP_BIND=0.0.0.0` sem proxy |
| `DB_DATABASE` / `DB_USERNAME` | `semispe` | nome do banco / usuario |
| `JWT_EXPIRES_IN` | `1d` | |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `MAIL_FROM`, `CONTACT_TO` | | e-mail do Fale conosco |

> `DB_PASSWORD`/`DB_ROOT_PASSWORD` so sao aplicadas pelo MySQL na **primeira**
> criacao do volume. Para trocar depois, altere a senha dentro do MySQL e depois
> o Secret.

## Deploy manual (sem CI)

```bash
cp .env.example /opt/semispe/.env && chmod 600 /opt/semispe/.env   # editar valores
docker compose -f docker-compose.prod.yml --env-file /opt/semispe/.env up -d --build --wait
```

## Desenvolvimento local

```bash
cp .env.example .env   # ajuste as senhas
docker compose up --build
```
