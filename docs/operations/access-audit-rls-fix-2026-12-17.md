# ACAB — Correcção RLS da auditoria por país

Data: 17 de Dezembro de 2026

## Problema confirmado

A política `public.access_audit_read_scope` permitia leitura com base numa atribuição activa e no país, mas não confirmava que o utilizador ainda tinha perfil `moderator` nem que a atribuição usava um papel de gestão autorizado. A interface escondia o painel após remoção do perfil, mas a API continuava a ser a fronteira de segurança efectiva.

## Correcção aplicada

A política foi substituída por uma condição que chama `public.can_manage_connect_country(country_code)`. A função existente confirma:

- ADM estrito (`profiles.role = 'admin'`); ou
- utilizador autenticado com `profiles.role = 'moderator'`, atribuição activa para o país e `manager_role` em `national_admin` ou `connect_manager`.

A política aplica-se apenas a `SELECT` e ao papel `authenticated`. Não foi concedido acesso a `anon`, nem alteradas permissões de escrita ou os registos existentes.

## Aplicação e verificação

- Migração Supabase: `20261217215227_tighten_access_audit_country_scope`.
- Ficheiro versionado: `supabase/migrations/20261217215227_tighten_access_audit_country_scope.sql`.
- A migração foi aplicada ao projecto `Angola Connect` (`ydqekbhstwlbxhfkuplz`).
- Consulta posterior confirmou que `access_audit_read_scope` existe para `authenticated`, comando `SELECT`, com a expressão `can_manage_connect_country(access_audit.country_code)`.
- Privilégio de tabela: `authenticated` tem `SELECT`; `anon` não tem `SELECT`.

## Limites de validação

A inspecção SQL confirma a política instalada e o contrato da função. Ainda falta um teste negativo/positivo com sessões reais de moderador activo, moderador despromovido e ADM, porque não foram criadas nem alteradas contas reais para o teste. Não declarar a validação de sessão completa até esses testes.

A alteração foi aplicada à base de dados activa para fechar a exposição RLS; não houve publicação em produção do frontend nem alteração de dados empresariais.

## Alinhamento da interface de governação

O serviço `fetchCurrentUserPermissions` também foi ajustado para só considerar países atribuídos quando o perfil continua `moderator` e a atribuição tem `manager_role` autorizado (`national_admin` ou `connect_manager`). A consola deixa de ser apresentada a contas despromovidas que conservem uma atribuição antiga. Esta validação frontend melhora a coerência da interface; a política RLS continua a ser a barreira de segurança efectiva.

## Registo empresarial atómico

Foi criada e aplicada a função `public.register_business_with_private(jsonb,jsonb)`, chamada pelo serviço `registerBusinessWithPrivate`. A função usa `SECURITY INVOKER` (não contorna RLS), exige sessão autenticada e perfil `business_owner`, deriva `owner_id` de `auth.uid()` e insere a empresa e os dados legais em `business_private` na mesma transacção PostgreSQL. Se qualquer inserção falhar, ambas são revertidas. O frontend deixou de fazer dois inserts independentes.

A função foi concedida apenas a `authenticated`; EXECUTE foi revogado de `PUBLIC` e `anon`. A migração aplicada é `20261217220000_atomic_business_registration`. Ainda falta executar um teste de integração autenticado com uma conta de empresa de teste e confirmar o rollback perante uma falha simulada; não foi criada empresa de teste nem alterado qualquer registo real.
