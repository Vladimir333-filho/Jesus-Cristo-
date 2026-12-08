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
