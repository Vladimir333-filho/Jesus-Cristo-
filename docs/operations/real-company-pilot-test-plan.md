# ACAB — preparação para empresas-piloto reais

**Data da verificação:** 8 de dezembro de 2026  
**Branch:** `work/real-crm-verification-language-2026-12`  
**Ambiente:** Supabase de desenvolvimento ligado ao projecto ACAB; pré-visualização Vercel. A produção não foi alterada.

## Objectivo operacional

Preparar a Angola Connect Africa Business para receber primeiro empresas reais, clientes e fornecedores. A entrada de investidores será uma fase de expansão posterior, prevista para janeiro de 2027.

## Correcções e verificações concluídas nesta fase

- O painel da empresa deixou de apresentar números fixos a zero. Os indicadores consultam os registos reais de leads, clientes activos, pedidos e documentos.
- A contagem de documentos é apresentada como quantidade de registos documentais, não como selo de segurança ou garantia de validade documental.
- Foi aplicada a migração `20261208164500_index_unindexed_foreign_keys_for_ecosystem_growth`, criando índices para as 18 chaves estrangeiras que não tinham índice de suporte.
- Consulta de confirmação posterior à migração: **0 chaves estrangeiras sem índice de suporte**.
- Simulação SQL com o papel `authenticated` e a conta proprietária: foram visíveis 2 leads, 1 cliente activo, 2 pedidos, 2 documentos e 0 conversas.
- Simulação SQL com o papel de administrador da plataforma: 0 conversas privadas, 0 mensagens privadas e 0 registos de clientes CRM visíveis.
- Simulação com o papel `anon`: 0 empresas, 0 itens de catálogo e 0 leads visíveis, dado que não existem empresas aprovadas e verificadas.
- A Vercel gerou uma pré-visualização READY para o commit `580a507885cccc9de4fe094d137fd12fb14a2c63`.

## Situação dos dados de teste

- 2 empresas, ambas suspensas e não verificadas.
- 2 leads, 1 cliente CRM, 2 pedidos de clientes, 2 documentos e 2 itens de catálogo.
- 0 conversas e 0 mensagens.
- 0 oportunidades empresariais publicadas, 0 eventos e 0 inscrições.
- 1 perfil de investidor, ainda pendente.
- Existem 1 conta ADM, 2 contas de proprietário de empresa e 2 contas de cliente.

Estes dados não permitem concluir que os fluxos comerciais completos já passaram num teste ponta-a-ponta com utilizadores reais.

## Plano obrigatório de teste ponta-a-ponta

### 1. Entrada e aprovação de empresa
- Criar conta de proprietário com email verificado.
- Submeter registo da empresa, dados fiscais, licença/alvará e documentos.
- Confirmar que a empresa começa como pendente e não aparece no directório público.
- Entrar como ADM e aprovar/rejeitar com justificação.
- Confirmar que só empresa aprovada e verificada aparece publicamente.
- Confirmar que o proprietário não consegue alterar por si o estado, a verificação, o plano ou a propriedade.

### 2. CRM da empresa
- Criar lead pelo formulário público/site e confirmar associação à empresa correcta.
- Criar cliente, editar dados e registar interacções.
- Criar tarefa, definir prioridade e vencimento, concluir e reabrir.
- Criar/editar produto ou serviço e alterar disponibilidade.
- Confirmar que os indicadores do painel acompanham os dados reais.
- Confirmar que uma empresa não consegue consultar ou alterar CRM de outra empresa.

### 3. Pedidos e mensagens
- Criar uma conta cliente separada da conta empresarial.
- Consultar empresa aprovada e enviar pedido de produto/serviço.
- Confirmar que o pedido aparece apenas para o cliente e a empresa destinatária.
- Abrir conversa e trocar mensagens nos dois sentidos.
- Confirmar marcação de leitura, actualização em tempo real e arquivo.
- Confirmar que ADM, moderador e outras empresas não conseguem ler a conversa.

### 4. Fornecedores e ligações empresariais
- Criar perfis de empresa e catálogo de fornecedor.
- Enviar e receber pedido de ligação comercial.
- Aceitar, rejeitar e cancelar pedidos conforme o papel.
- Confirmar que não é possível criar pedidos duplicados nem ligar uma empresa a si própria.

### 5. Oportunidades, eventos e colaboração
- Criar oportunidade empresarial e publicar apenas após validação aplicável.
- Submeter candidatura/interesse e tratar o seu estado.
- Criar evento, inscrever participante e confirmar limites/estado.
- Criar oportunidade de colaboração e gerir candidaturas.
- Confirmar que cada empresa só gere os seus próprios registos.

### 6. Gestão, pagamentos e auditoria
- Testar ADM e moderador com contas separadas.
- Confirmar que ADM governa e modera, sem criar empresas nem aceder ao CRM privado.
- Testar pagamentos em modo manual: submissão, revisão, aprovação/rejeição e comprovativo privado.
- Confirmar trilho de auditoria e notificações.
- Não testar pagamentos reais nem activar Facipay sem credenciais e aprovação explícita.

### 7. Segurança adicional do investidor
- Testar verificação de email e TOTP com conta de investidor dedicada.
- Confirmar bloqueio de áreas protegidas sem AAL2 quando TOTP está activo.
- O OTP por email ainda não está implementado/activado; não anunciar esta funcionalidade como disponível.

## Bloqueios antes de produção

- É necessário pelo menos um proprietário de empresa real e um cliente externo de teste, com emails verificados.
- É necessário completar os percursos ponta-a-ponta acima, incluindo comunicação bidireccional.
- Continuam por resolver/decidir os avisos de funções SECURITY DEFINER executáveis por `authenticated`; devem ser avaliados por dependências antes de qualquer revogação.
- A protecção de palavras-passe comprometidas depende da configuração paga do Supabase e fica para uma fase posterior.
- O OTP por email precisa de implementação, configuração de domínio/SMTP e testes de segurança antes de ser anunciado.
- Os avisos de índices não utilizados não devem levar à remoção automática de índices; precisam de análise com tráfego real.
- A publicação em produção continua bloqueada até validação final e autorização explícita.

## Critério de entrada da primeira empresa-piloto

A empresa só deve receber convite para operar quando o seu registo e aprovação estiverem funcionais, o proprietário conseguir trabalhar no CRM, um cliente externo conseguir enviar pedido e trocar mensagens, e os limites de acesso entre empresa, cliente e ADM estiverem confirmados.


## Actualização de integração — 15 de dezembro de 2026

### Alterações implementadas no código da pré-visualização

- Ao submeter um pedido comercial no perfil público, a aplicação tenta localizar ou criar a conversa privada entre o cliente e a empresa e inserir a mensagem inicial com tipo, item, quantidade e texto do pedido.
- Se houver uma corrida na criação da conversa e a base de dados devolver conflito de unicidade, o código volta a procurar a conversa existente.
- Se a conversa estiver arquivada/bloqueada, ou se a ligação à caixa de entrada falhar, o pedido comercial permanece registado. A interface informa explicitamente que não foi encaminhado para a conversa; a empresa ainda pode responder no painel de pedidos.
- Quando a empresa altera a resposta ou o orçamento, o CRM tenta enviar essa resposta/orçamento para a conversa privada aberta do cliente.
- A remoção de uma resposta/orçamento já não é apresentada falsamente como uma mensagem enviada. O cliente é orientado para consultar a alteração no acompanhamento do pedido.
- Se a sincronização com a conversa falhar, o registo do pedido continua a ser actualizado e a interface informa que a resposta permanece consultável no acompanhamento do pedido.

### Estado de validação

- Commit de integração inicial: `6052c7f2b382be1342ae75060dcaf27a0806a065`.
- Commit de sincronização da resposta CRM: `c17e3c6c004f5b75551ac581b766639e17d8e33d`.
- Commit de precisão dos avisos ao utilizador: `4f52c68ca032c2fd054ea542bef6a9abee0fdefe`.
- Commit mais recente da integração anterior: `783bbf45766bb28084a9b47db66566eefc4b1cd5`.
- Correcção adicional de mensagens de resposta removidas: commit registado no histórico da branch após esta actualização do plano.
- Pré-visualização Vercel da branch: https://angola-connect-africa-business-r2g5siizh.vercel.app — estado READY, ambiente preview.
- Produção: não alterada.

**Ainda não aprovado como teste de aceitação concluído.** Em 15 de dezembro, a ligação de gestão ao Supabase voltou a responder que a base de dados poderia não estar acessível. Por isso, ainda não foi possível confirmar as políticas RLS, colunas obrigatórias, restrição única `(business_id, customer_id)`, nem testar o percurso com sessões separadas de proprietário e cliente. Não foram criados registos fictícios nem alterados dados reais.

### Critério técnico pendente para desbloquear o teste

1. Confirmar que o cliente autenticado pode inserir uma conversa apenas para si e para uma empresa elegível, sem poder atribuir-se outra identidade.
2. Confirmar que o cliente autenticado pode inserir mensagens apenas na conversa em que é participante.
3. Confirmar que o proprietário só pode consultar conversas da sua empresa e inserir mensagens como o próprio utilizador.
4. Confirmar a restrição única por empresa/cliente ou outra garantia equivalente contra conversas duplicadas.
5. Confirmar que as políticas de leitura e actualização de `customer_service_requests` isolam o cliente e a empresa destinatária.
6. Executar o percurso completo com uma conta proprietária e uma conta cliente separadas, verificando a mensagem inicial, a resposta, o orçamento e a privacidade perante ADM/moderador.

Até estes seis pontos passarem, a ACAB continua em fase de preparação e não deve ser anunciada como pronta para receber empresas-piloto reais.

## Actualização de reactivação e validação — 15 de dezembro de 2026

### Estado confirmado após reactivação do Supabase
- Projecto Angola Connect: ACTIVE_HEALTHY (PostgreSQL 17).
- Os dados existentes foram preservados: 5 perfis, 2 empresas, 2 leads, 1 cliente CRM, 2 pedidos comerciais, 0 conversas e 0 mensagens.
- RLS continua activo nas tabelas críticas: businesses, business_customers, leads, customer_service_requests, conversations e conversation_messages.
- A restrição única UNIQUE (business_id, customer_id) continua presente em conversations.

### Simulações de leitura RLS (transacções revertidas, sem alterar dados)
- Proprietário: 2 empresas, 2 leads, 1 cliente CRM e 2 pedidos visíveis; 0 conversas/mensagens.
- Cliente: 0 leads, 0 clientes CRM, 0 pedidos, 0 conversas e 0 mensagens visíveis para a conta testada. A consulta pública de empresas devolveu 1 registo.
- ADM: 0 leads, 0 clientes CRM, 0 conversas e 0 mensagens privadas; 2 pedidos comerciais visíveis para gestão da plataforma.
- Estas são simulações de leitura com o papel PostgreSQL authenticated, não substituem testes de navegador com sessões reais separadas nem validam inserções de ponta a ponta.

### Correcção de sincronização em tempo real
- Foi confirmado que customer_service_requests ainda não fazia parte da publicação supabase_realtime.
- Aplicada a migração add_customer_service_requests_to_realtime para incluir essa tabela na publicação.
- Actualizado CustomerMessagesPortal.tsx para subscrever alterações dos pedidos do próprio cliente e recarregar o acompanhamento quando a empresa altera estado, resposta ou orçamento.
- A tabela mantém RLS activo; a subscrição filtra por customer_id do utilizador autenticado. A migração não altera dados comerciais existentes.

### Bloqueio para teste ponta-a-ponta
- As duas empresas existentes continuam com estado suspended e verificação unverified; não podem ser usadas como empresas públicas elegíveis para pedidos de clientes.
- Não foram alterados os estados das empresas nem criados dados fictícios.
- É necessário aprovar/verificar uma empresa-piloto legítima e usar uma conta cliente separada para confirmar pedido, mensagem inicial, resposta da empresa, orçamento, actualização em tempo real e isolamento ADM.
- A alteração foi feita apenas na branch de trabalho e deverá ser validada na nova pré-visualização Vercel. Produção permanece inalterada.
### Correcção adicional de permissões territoriais — 15 de dezembro de 2026
- A auditoria detectou uma conta com perfil Cliente que tinha uma atribuição activa de connect_manager; essa combinação permitia consultar uma empresa suspensa através do âmbito territorial.
- A função can_manage_connect_country passou a exigir simultaneamente uma atribuição activa e o perfil moderator.
- A política de leitura de businesses passou a usar essa função, evitando uma verificação paralela que ignorava o perfil.
- Foi criado um trigger que impede futuras atribuições activas de gestão territorial a perfis que não sejam moderator.
- A aceitação de convites territoriais agora exige email confirmado e perfil moderator previamente autorizado pelo ADM.
- A atribuição inválida encontrada foi revogada e registada em access_audit. O perfil do utilizador não foi alterado.
- Teste RLS: a conta Cliente passou a ter can_manage_connect_country=false e 0 empresas visíveis; ADM manteve can_manage_connect_country=true e acesso às 2 empresas.
- Teste temporário dentro de transacção revertida: ao simular a conta como moderator e activar a atribuição, o helper autorizou o país e mostrou apenas 1 empresa do âmbito; a transacção foi revertida, sem alterar o perfil real.
- A correcção não promove contas de clientes nem concede permissões automaticamente. O ADM deve autorizar o perfil moderator antes de atribuir gestão territorial.
### Teste técnico ponta-a-ponta CRM — 15 de dezembro de 2026
- A primeira execução revelou que as políticas RLS existiam, mas faltavam privilégios SQL INSERT/UPDATE do papel authenticated em conversations e conversation_messages.
- Aplicada a migração grant_authenticated_crm_conversation_operations: INSERT e UPDATE concedidos nessas duas tabelas; o acesso continua limitado pelas políticas RLS de participantes.
- Repetido o fluxo dentro de uma transacção revertida: conta Cliente criou pedido, conversa e mensagem inicial; proprietário actualizou o pedido com resposta e orçamento AOA 12.500 e inseriu a resposta privada; Cliente leu o próprio pedido, conversa e ambas as mensagens.
- Resultado de leitura final: 1 pedido com resposta, 1 conversa e 2 mensagens. A transacção foi revertida; nenhum registo de teste permaneceu.
- O teste confirma a autorização SQL/RLS e a sequência de operações da base de dados. Não confirma ainda a interface do browser, notificações Realtime ao vivo ou sessões autenticadas reais.