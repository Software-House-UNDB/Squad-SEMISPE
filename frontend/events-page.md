# Página de eventos

Implementa a seção 3.6 do documento de requisitos com consulta à API de eventos.

- `/eventos`: listagem paginada (12 por página), filtros combinados por período, categoria e mês, busca por nome/tema/local e estados de carregamento, erro e ausência de resultados.
- `/eventos/:eventId`: consulta pública pelo slug, com data, local, descrição, programação e palestrantes. IDs não encontrados mostram uma página de recuperação.
- Menu superior e títulos do carrossel da home direcionam às novas rotas. Filtros ficam na URL e são preservados ao consultar os detalhes e voltar.
- Datas civis em São Luís: eventos que terminam hoje ainda aparecem entre os próximos/em andamento. Filtros por mês consideram todo o intervalo do evento.
- Compatível com o roteamento por hash do GitHub Pages. A API precisa estar acessível pelo `VITE_API_URL` configurado no build para funcionar fora do ambiente local.

## Conteúdo

`src/services/events.service.ts` consulta `/api/events`, `/api/events/summary` e `/api/events/slug/:slug`. Não apresenta catálogo local para esconder falhas ou uma resposta vazia da API.

As cinco fotos já usadas pela home foram preservadas e são associadas aos slugs dos eventos históricos quando o registro não tem imagem própria. Os demais eventos podem usar uma URL HTTPS cadastrada na API; eventos sem foto recebem uma apresentação neutra.

Programação e palestrantes ainda não cadastrados são sinalizados como não informados. As descrições iniciais resumem os registros já apresentados no site; os horários e palestrantes não foram inventados. O carrossel da home preserva seu acervo editorial.

## Decisão sobre inscrições

Conforme definido nesta demanda: **construir a página e a API de eventos; deixar inscrições para o futuro**. Não há formulário de inscrição, endpoints de participantes ou coleta de dados pessoais. Eventos passados exibem inscrições encerradas; eventos atuais/futuros informam que inscrições não estão disponíveis nesta página.

Futuro: definir campos, consentimento, persistência, vagas, prazos e confirmação antes de implementar inscrições. O gerenciamento visual de eventos no admin também permanece para uma demanda própria; a API administrativa já está disponível.

## Banco local e validação

Consulte `../backend/events-api.md` para migration, carga inicial idempotente e contrato da API. A carga inicial inclui os cinco eventos históricos já divulgados no site, preservando registros existentes.

Testes cobrem navegação, filtros, erros de integração, detalhes, preservação dos filtros, datas e mapeamento da API. Verificação visual em desktop e smartphone complementa os testes automatizados.
