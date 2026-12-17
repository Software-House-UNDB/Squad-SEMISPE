# Deploy (CI/CD self-hosted)

Workflow: `.github/workflows/deploy.yml`. Push na `developer` (ou "Run workflow"
selecionando `developer`) roda os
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
- A migration `SeedSpacesCatalog1797520000000` cadastra as cinco salas do catálogo
  inicial do projeto apenas quando ausentes, sem alterar capacidade, situação ou
  equipamentos de espaços já cadastrados. A reversão preserva esses dados e as
  reservas vinculadas. Após aplicada, ela não recria salas removidas em deploys
  posteriores. Não cadastra eventos fictícios nem importa o banco local.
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
(opcional: "Required reviewers" e restringir a branch `developer`).

**Secrets** (obrigatorios em negrito):

| Nome | Descricao |
|---|---|
| **`DB_ROOT_PASSWORD`** | senha root do MySQL |
| **`DB_PASSWORD`** | senha do usuario da aplicacao |
| **`JWT_SECRET`** | segredo do JWT (`openssl rand -base64 48`) |
| `BOOTSTRAP_ADMIN_EMAIL` | e-mail do primeiro administrador; opcional, preencher junto com a senha |
| `BOOTSTRAP_ADMIN_PASSWORD` | senha inicial: mínimo de 12 caracteres e máximo de 72 bytes UTF-8 |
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
| `BOOTSTRAP_ADMIN_NAME` | `Administração do portal` | nome do primeiro administrador |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `MAIL_FROM`, `CONTACT_TO` | | e-mail do Fale conosco |

> `DB_PASSWORD`/`DB_ROOT_PASSWORD` so sao aplicadas pelo MySQL na **primeira**
> criacao do volume. Para trocar depois, altere a senha dentro do MySQL e depois
> o Secret.

## 3. Inicializar salas e primeiro administrador pelo GitHub

Com o runner já configurado, não é necessário SSH para esta etapa:

1. Em **Settings > Environments > production > Environment secrets**, cadastre
   `BOOTSTRAP_ADMIN_EMAIL` e `BOOTSTRAP_ADMIN_PASSWORD` com as credenciais reais
   desejadas. Não reutilize a conta local de teste e não coloque senhas no código,
   no PR ou em Variables. Opcionalmente configure a Variable `BOOTSTRAP_ADMIN_NAME`.
2. Integre esta configuração à `developer`. O workflow e o Compose devem passar
   os três valores ao backend; criar Secrets sem esse encadeamento não basta.
   Confirme que as regras do Environment permitem deploy da `developer`.
3. Aguarde **CI/CD (self-hosted)** concluir. O backend aplica as migrations antes
   de inicializar o administrador e aceitar requisições. Salas e conta são
   persistidas no volume do MySQL, que não deve ser removido.
4. Acesse `/estrutura` e faça login com as credenciais definidas nos Secrets.
   Revise capacidades e equipamentos das salas antes de divulgar as reservas.
5. Após confirmar o acesso, remova **somente** os dois Secrets
   `BOOTSTRAP_ADMIN_EMAIL` e `BOOTSTRAP_ADMIN_PASSWORD` e a Variable de nome, se
   utilizada. Um novo deploy retira esses valores do container; a conta permanece.
   Preserve os Secrets do banco, JWT e demais serviços.

A criação do administrador é opcional e exclusiva de produção. Quando ambos os
Secrets estão vazios, não cria conta. Configuração parcial ou
inválida interrompe a inicialização para evitar um sucesso aparente. Se já existir
qualquer administrador, nenhuma conta ou senha é alterada e nenhum outro admin é
criado. Se o e-mail já pertencer a uma conta comum e ainda não houver administrador,
a inicialização falha sem promover essa conta. Um bloqueio MySQL serializa a
criação entre instâncias; a senha é armazenada somente como hash bcrypt, nunca
escrita nos logs. Esse recurso não recupera nem redefine senhas.

Para conferir o diagnóstico inicial, `GET /api/spaces` deve retornar a lista de
salas, e `GET /api/health` deve retornar sucesso. Healthcheck sozinho não confirma
que o catálogo foi preenchido. Não execute scripts `dev:*` nem habilite
`synchronize` para inicializar produção.

### Validação em banco descartável

Os testes unitários estão incluídos em `npm test` do backend. O teste de integração
`npm run test:bootstrap:mysql` compila e inicia a aplicação de produção contra um
MySQL de testes. Configure `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`,
`DB_DATABASE` e um `JWT_SECRET` exclusivo de testes. O banco deve ser novo, vazio
e ter nome `semispe_bootstrap_test_*`; o teste recusa outros nomes. Ele cria e
remove registros de teste, portanto nunca aponte para um banco compartilhado.
Valida migrations compiladas, preservação de salas, login, repetição, reversão
sem exclusão de dados, recusa de promoção de conta comum e inicializações
concorrentes. Não usa os Secrets reais de inicialização.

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
