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

## Cofre de documentos e fotografias das empresas

A auditoria confirmou que os buckets mantêm os limites esperados: `business-documents` é privado (PDF/JPG/PNG, 10 MB) e `business-photos` é público (JPG/PNG/WEBP, 5 MB). As políticas Storage verificam a primeira pasta do caminho contra o ID da empresa e o proprietário autenticado; os documentos privados só podem ser lidos pelo proprietário ou ADM estrito.

Foram corrigidos os seguintes pontos no serviço `businessRegistration.ts`:

- O envio de documentos valida a categoria contra a lista oficial, deriva a extensão do MIME permitido e usa nomes de ficheiro não previsíveis.
- Se o upload do documento tiver sucesso mas a inserção dos metadados falhar, o frontend tenta remover o objecto órfão.
- Foi aplicada a política Storage `business_documents_owner_orphan_cleanup`: o proprietário só pode apagar ficheiros do seu próprio directório empresarial quando ainda não existe uma linha correspondente em `business_documents`. Não concede eliminação de documentos registados.
- Fotografias usam extensão derivada do MIME, nomes únicos e `upsert=false`; a associação à empresa exige sessão válida e correspondência simultânea do ID da empresa e do proprietário. Se a associação falhar, o upload é compensado com tentativa de remoção do ficheiro.
- Os ficheiros existentes não foram apagados nem alterados.

A política de limpeza foi aplicada à base de dados activa e consultada depois da aplicação. O frontend foi actualizado no commit `e3b2f31b980ffddb0aea943270fefd805c014d08`; preview Vercel `https://angola-connect-africa-business-q23nvkob3.vercel.app` ficou `READY`. Isto confirma build/deploy de preview, não um teste autenticado de upload nem validação visual no browser.

### Limites ainda pendentes

Ainda falta testar com uma conta real de proprietário: upload de documento válido, rejeição de MIME/tamanho/categoria inválidos, simulação de falha ao gravar metadados e confirmação de que o objecto órfão é removido. Também falta testar upload/associação de logótipo e capa. Não foi usado nenhum documento real, não foi criada empresa de teste e a produção não foi alterada.

## Edição e correcção de empresas pendentes/rejeitadas

Foi identificado que `updatePendingBusinessWithPrivate` tentava alterar `status`, `verification_status`, `plan` e `is_featured` durante a edição do proprietário. O trigger `guard_business_critical_fields` bloqueia correctamente estas alterações para não administradores; por isso, a edição podia falhar mesmo quando a política RLS permitia editar os campos do proprietário.

Foi criada e aplicada a função `public.update_business_registration_with_private(uuid,jsonb,jsonb)` na migração `20261217223000_atomic_business_resubmission`. A função:

- usa `SECURITY INVOKER`, `search_path = ''` e mantém RLS activa;
- exige sessão autenticada e perfil `business_owner`;
- bloqueia a linha da empresa e confirma que pertence a `auth.uid()`;
- só permite editar empresas `pending` ou `rejected` ainda não verificadas;
- actualiza apenas campos descritivos/de contacto e grava os dados fiscais na mesma transacção;
- não altera proprietário, estado, verificação, plano nem destaque;
- só concede EXECUTE a `authenticated`, revogando de `PUBLIC` e `anon`.

O frontend passou a chamar esta RPC em vez de fazer dois writes independentes. A interface também foi corrigida: uma empresa rejeitada pode corrigir os dados, mas permanece rejeitada até a Administração reabrir a análise. A edição do proprietário nunca aprova nem reclassifica a empresa.

Verificação SQL após aplicação: a função existe, `prosecdef=false`, `search_path=''`, EXECUTE para `authenticated` e sem EXECUTE para `anon`. A política RLS de `business_private` confirma acesso do proprietário à empresa relacionada.

Limite: falta teste integrado autenticado com uma conta de proprietário, incluindo confirmação de rollback se a gravação dos dados privados falhar. Não foram alteradas empresas reais nem estados de governação.
