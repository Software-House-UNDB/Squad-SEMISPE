# Gestão do Banco de ideias

O envio público continua em `/banco-de-ideias`, com login obrigatório e o campo
**Bairro de moradia** nas novas propostas. A proposta é persistida em `ideas` no MySQL. Nenhum e-mail é enviado;
não é necessário configurar SMTP ou destinatário para este módulo.

## Uso no painel

Acesse **Administração → Banco de ideias** (`/admin/ideias`) com uma conta de
administrador. A tela oferece:

- Lista paginada, busca por título/nome/e-mail do proponente e filtros por categoria e etapa.
- Detalhes completos da proposta e contato do autor, sem edição do conteúdo.
- Atualização da etapa, confirmação antes de gravar e observação interna opcional.
- Histórico com etapa anterior, nova etapa, observação, administrador e data.

As etapas existentes foram preservadas: Submetida, Avaliação, Em análise,
Aprovada, Encaminhada e Implementada. Não há ordem obrigatória. Voltar para
Submetida permite ao autor editar novamente o conteúdo; a tela avisa esse efeito.
Uma observação pode ser registrada sem mudar a etapa. Confirmações sem mudança
nem observação não geram histórico vazio.

O autor acompanha a etapa em **Minhas ideias**. Observações e histórico de análise
são internos; não aparecem em nenhuma consulta do autor. As listas e detalhes
abertos são atualizados a cada 30 segundos. Após uma análise, as consultas são
atualizadas imediatamente. Falhas de conexão preservam o parecer digitado.

## Contratos da API

Todas as rotas exigem JWT. Rotas administrativas recusam usuários comuns (403).
As consultas de gestão, consultas do autor e resposta de atualização usam
`Cache-Control: no-store`.

| Método | Rota | Resposta |
| --- | --- | --- |
| GET | `/api/ideas/admin` | `{ items, total, page, limit }`, exclusivo para admin |
| GET | `/api/ideas/admin/:id` | Ideia, contato do autor e `reviews`, exclusivo para admin |
| PATCH | `/api/ideas/:id/status` | Ideia atualizada, exclusivo para admin |

Na lista: `search` opcional (até 100 caracteres, busca textual literal), `category`
e `status` opcionais (enums existentes), `page` inteiro de 1 a 1.000.000 (padrão 1),
`limit` inteiro de 1 a 100 (padrão 20). Ordenação por criação/id decrescentes.
Uma página sem registros devolve `items: []`, preservando o total dos filtros.
O resumo traz somente id/nome do autor. O detalhe acrescenta instituição, e-mail e
telefone; nunca retorna senha, CPF/CNPJ, perfil ou versão do token.

Exemplo de atualização:

```json
{
  "status": "evaluation",
  "expectedStatus": "submitted",
  "note": "Conferir a viabilidade com a equipe responsável."
}
```

`status` é obrigatório. `expectedStatus` é opcional para compatibilidade com
clientes antigos; o painel sempre o envia. Se outra pessoa já mudou a etapa,
a API responde 409 sem sobrescrever a análise anterior. A tela mantém a
observação e solicita conferir os dados atualizados.

`note` é opcional/nulo, até 2.000 caracteres; espaços nas bordas são removidos e
texto vazio equivale a nulo. A identidade do administrador vem do JWT e é
revalidada no banco durante a gravação. A mudança de etapa e o histórico são
salvos na mesma transação, com bloqueio da ideia para impedir atualizações
concorrentes. Uma falha no histórico desfaz também a mudança de etapa.

O `GET /api/ideas` antigo continua retornando um array. O envio, edição pelo
autor e `/api/ideas/mine` mantêm seus contratos. A exclusão de ideias com análise
registrada agora retorna 409, inclusive para admin, para preservar o histórico.
Ideias sem histórico continuam seguindo as permissões anteriores de exclusão.
A tela de gestão não oferece exclusão nem alteração dos textos enviados.

## Bairro de moradia e futuro mapa

Novos envios exigem `residenceNeighborhood`: texto não vazio com até 120 caracteres.
O campo registra o bairro de moradia declarado no momento do envio; é independente
da área onde a ideia será aplicada e não modifica o cadastro da conta. Aparece
nos detalhes de **Minhas ideias** e no painel administrativo.

`GET /api/ideas/neighborhoods` exige login e devolve um array com sugestões em
ordem alfabética. O formulário permite escolher uma sugestão ou digitar um bairro
ausente. Se as sugestões não carregarem, o preenchimento e o envio continuam
disponíveis. A API normaliza Unicode, espaços e nomes conhecidos, incluindo
variações de maiúsculas e acentos; localidades ausentes não são rejeitadas.

As 326 sugestões únicas foram extraídas do atributo `Bairro` da base
`Bairros_SaoLuisMA.zip`, referência 2019, atribuída ao INCID pelo
[catálogo Forest-GIS](https://forest-gis.com/gis-resources/bairros-de-sao-luis-maranhao-fonte-incid-prefeitura-de-sao-luis/).
Os nomes da fonte são preservados e incluem bairros/localidades. A lista é uma
referência de preenchimento, sem garantia de cadastro completo ou atual. Nenhuma
geometria do arquivo foi incorporada. A Prefeitura explica as bases territoriais
usadas em [São Luís em Dados](https://www.saoluis.ma.gov.br/sao-luis-em-dados---2010-e-2022/).

A migration `1798000000000-AddIdeaResidenceNeighborhood` acrescenta uma coluna
nullable e um índice para consultas futuras por bairro. Ideias anteriores ficam
com `null`, exibido como **Não informado**; não há preenchimento retroativo nem
alteração de dados existentes. No novo POST o campo é obrigatório. Na edição
parcial continua opcional, mas não aceita vazio ou nulo quando enviado; seguem
valendo a autoria e a trava depois que a avaliação começa.

Antes de implementar o mapa, validar com a equipe do Parque a base territorial
atual e o vínculo entre os nomes declarados e suas geometrias. Nomes ausentes ou
ambíguos precisam de conciliação; `null` representa informação não coletada.
Esta entrega não geocodifica endereços, não coleta coordenadas e não publica
dados pessoais ou um endpoint de mapa. Publicar backend e frontend juntos para
que o novo formulário e a validação obrigatória fiquem disponíveis na mesma versão.

## Banco e implantação

A migration `1797900000000-CreateIdeaReviews` cria `idea_reviews`, com vínculo
RESTRICT para a ideia e SET NULL para o administrador. O nome do administrador
na data da análise fica registrado mesmo após a remoção da conta. Não são
inventados registros de análise para ideias ou alterações antigas.

Em produção, a configuração existente aplica as migrations compiladas no início
do backend. É necessário publicar o backend atualizado junto com o frontend.
Em ambientes que usam migrations por comando: `npm run migration:run` em
`backend`, com as variáveis do banco corretamente configuradas. Não há seed novo,
serviço de e-mail ou variável de ambiente adicional.

## Validação

- `npm test -- --runInBand`: testes do backend, incluindo validação e acesso às novas rotas.
- `npm run test:ideas:docker`: compila o backend e testa com MySQL 8.3 em um
  container exclusivo, removido ao terminar. Requer Docker; não usa o banco local
  nem o de produção. Verifica persistência sem SMTP, filtros/paginação, permissões,
  privacidade, concorrência, rollback, preservação de histórico e migration reversível.
- Em `frontend`: `npm test`, `npm run build` e `npm run lint`. Os testes da tela
  cobrem detalhes, filtros, confirmação, atualização, conflito, falhas e sessão expirada.

Mapas de engajamento, nuvem de ideias, anexos e notificações
por e-mail não fazem parte desta entrega.
