# API de eventos

Base: `/api/events`. Implementa a publicação e consulta de eventos prevista na seção 3.6 dos requisitos. **Inscrições de participantes foram explicitamente adiadas pelo responsável pelo projeto nesta demanda.** Não há rotas, tabelas de participantes ou formulário de inscrição.

## Rotas

| Método | Rota | Acesso | Função |
| --- | --- | --- | --- |
| GET | `/events` | Público | Lista apenas publicados, paginados |
| GET | `/events/categories` | Público | Categorias e rótulos |
| GET | `/events/summary` | Público | Contagem de publicados: `all`, `upcoming`, `past` |
| GET | `/events/slug/:slug` | Público | Detalhes pelo endereço amigável |
| GET | `/events/:id` | Público | Detalhes por ID |
| GET | `/events/admin` | Admin | Lista publicados e rascunhos |
| GET | `/events/admin/:id` | Admin | Detalhes administrativos |
| POST | `/events` | Admin | Cria rascunho, retorna 201 |
| PATCH | `/events/:id` | Admin | Edição parcial |
| POST | `/events/:id/publish` | Admin | Publica, retorna 200 |
| POST | `/events/:id/unpublish` | Admin | Retira publicação, retorna 200 |
| DELETE | `/events/:id` | Admin | Remove, retorna 204 |

Admin exige `Authorization: Bearer <token>` válido e perfil `admin`. Sem login: 401; conta comum: 403. Rascunhos retornam 404 nas rotas públicas, inclusive por slug. Consultas administrativas usam `Cache-Control: no-store`.

## Filtros

`category`: `hackathon`, `workshop`, `course`, `training`, `forum`, `launch`, `game_jam`.

`period`: `all`, `upcoming` ou `past`. Usa a data civil em São Luís (`America/Fortaleza`), independentemente do fuso do servidor/MySQL. `upcoming` inclui eventos em andamento e terminando hoje; `past` inclui os que terminaram antes de hoje.

`month`: `AAAA-MM`, incluindo eventos que atravessam meses. `search`: até 150 caracteres, pesquisa parametrizada em título, descrição e local, escapando curingas literais de LIKE. `page`: 1 a 1.000.000; `limit`: 1 a 100, padrão 12.

Resposta: `{ items, total, page, limit }`. Próximos são ordenados pela data inicial crescente; passados, da data mais recente para a mais antiga. A lista administrativa permite ainda `status=draft|published` e usa a criação decrescente. Campos não permitidos (incluindo `status` na consulta pública) retornam 400.

## Cadastro e edição

```json
{
  "title": "Workshop de inovação",
  "category": "workshop",
  "startsOn": "2027-03-10",
  "endsOn": "2027-03-10",
  "location": "Parque Tecnológico de São Luís",
  "description": "Descrição em texto simples.",
  "program": [{ "time": "09h", "title": "Abertura", "description": "Apresentação do encontro" }],
  "speakers": [{ "name": "Nome do palestrante", "role": "Instituição ou atuação" }],
  "imageUrl": "https://example.com/evento.jpg",
  "imageAlt": "Descrição acessível da foto"
}
```

Obrigatórios: título (até 200), categoria, datas válidas `AAAA-MM-DD`, local (até 300), descrição (até 20.000). Data final não pode anteceder a inicial; edição parcial revalida o intervalo combinado dentro de transação com lock.

Programação e palestrantes são opcionais, padrão `[]`, com até 100 e 50 itens respectivamente. Itens são validados e não aceitam campos adicionais. Horário da programação é um rótulo de até 80 caracteres, permitindo indicar o dia em eventos com múltiplos dias. Título de atividade até 200; descrição até 2.000; nome de palestrante até 150; atuação até 300.

Imagem opcional por HTTPS sem credenciais, até 2.048 caracteres; legenda acessível até 300. `null` limpa apenas os metadados opcionais da imagem. Não há renderização de HTML, upload de imagens ou campos de inscrição. Os textos são exibidos como texto simples no frontend.

`slug` opcional, único, ASCII minúsculo com palavras separadas por hífen, até 200 caracteres. Se omitido, é gerado pelo servidor e permanece estável após edição do título. Duplicidade retorna 409. `status` e `publishedAt` são controlados pelo servidor; não são aceitos no POST/PATCH. Publicar novamente não muda a data de publicação. Edições/publicação usam transação e lock da mesma linha para preservar alterações concorrentes.

## Banco e carga inicial

Migration: `1795900000000-CreateEvents.ts`. Em ambiente com `synchronize=false`, execute o comando de migrations já adotado pelo projeto antes de subir esta versão (`npm run migration:run`). A migration cria apenas a tabela nova; a reversão remove essa tabela e seus dados.

Em desenvolvimento local, seguindo o padrão de sincronização já existente, o catálogo pode ser criado com:

```powershell
docker compose exec semispe-back npm run dev:events-catalog
```

Exige `NODE_ENV=development`. Insere os cinco eventos históricos já divulgados na home, como publicados, sem inventar programação, palestrantes ou eventos futuros. Preserva cadastros encontrados pelo mesmo slug e não republica nem sobrescreve registros editados. Os dados ficam em `test/events-catalog.json`; as fotos oficiais já estão no frontend, associadas por slug. Não é uma migration de conteúdo e não executa automaticamente em produção.

## Validação e pendências

`npm test -- --runInBand events` cobre DTOs, autorização HTTP, rascunhos e regras de serviço. `npm run test:events:docker` cria um banco MySQL temporário exclusivo, aplica e reverte migrations, testa HTTP, persistência de programação/palestrantes, filtros, contagens, paginação, publicação, duplicidade concorrente, edição concorrente, rollback e remoção. Remove o banco e as permissões temporárias ao terminar.

Pendentes: interface de gerenciamento de eventos no painel admin; complementação do conteúdo oficial de programação/palestrantes; inscrições (escopo, campos, consentimento, vagas e fluxo a definir em demanda futura).
