# Contratos da API confirmados

A integração agora segue os contratos de autenticação, exclusão, desativação e histórico confirmados para o backend atual. Antes de publicar em outro ambiente, confirmar que ele mantém esses mesmos contratos.

## Usuários e sessão

- Cadastro: `POST /usuarios`, corpo `{ nome, cargo, senhaEquipe }`, resposta `201` com `{ id, nome, cargo }`; entradas inválidas ou nome duplicado retornam `400`.
- Login: `POST /auth/login`, corpo `{ nome, senhaEquipe }`, resposta com token, ID/nome/cargo e `expiraEm`; credenciais inválidas/inativas retornam `401`.
- Sessão: `GET /auth/sessao` valida o token; as rotas protegidas recebem `Authorization: Bearer <token>`. A validade padrão é de 12 horas.
- Logout: `POST /auth/logout`, resposta `204`; a interface limpa a sessão local mesmo se não conseguir confirmar a chamada.
- Checklist: marcar/desfazer envia apenas `{ tipo }`; a API identifica o operador pela sessão autenticada.

## Exclusão de aquário/tanque

`DELETE /aquarios-tanques/{id}` retorna `204` sem corpo; vínculo com item de checklist bloqueia com `409` e código `RECIPIENTE_COM_VINCULOS`; ID inexistente retorna `404`, ambos com a mensagem em `mensagem`.

## Desativação e histórico

`PATCH /aquarios-tanques/{id}/status` com `{ ativo: false }` mantém itens e marcações. `GET /semanas` inclui recipientes inativos no histórico e registros com operador e horário; `GET /semanas/atual` limita o checklist de trabalho aos ativos. O teste do frontend valida a apresentação usando mocks, não persistência no backend.

