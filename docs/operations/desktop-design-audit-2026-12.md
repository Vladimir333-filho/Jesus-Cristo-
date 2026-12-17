# ACAB — Auditoria visual desktop e responsividade

Data: 17 de Dezembro de 2026  
Branch: `work/desktop-design-audit-2026-12`

## Objectivo

Auditar e corrigir problemas de apresentação nos painéis do ACAB, com prioridade para ecrãs desktop, sem alterar regras de negócio, permissões, dados ou publicação de produção.

## Componentes incluídos na revisão estática

- Aplicação principal, cabeçalho, navegação e rodapé.
- Registo e verificação de empresas.
- CRM empresarial e mensagens de clientes.
- Directório e perfil público de empresas.
- Painel de governação e painéis administrativos de pagamentos, comissões e avaliações.
- Oportunidades comerciais e de investimento.
- Rede de investidores, perfil de investidor e autenticação adicional.
- Eventos, delegações comerciais e perfis de talentos.

## Problemas confirmados e correcções nesta fase

1. **Navegação desktop comprimida:** os onze destinos de navegação eram apresentados na mesma linha que a marca e os controlos da conta. Em larguras desktop intermédias, isso podia comprimir ou fazer desaparecer opções. A navegação passou para uma segunda linha própria, horizontalmente percorrível, mantendo os itens acessíveis.
2. **Fundação visual global:** adicionadas salvaguardas de largura mínima, prevenção de overflow de elementos de formulário, foco visível, comportamento para movimento reduzido e regras base de imagem/vídeo.
3. **Links do rodapé sem correspondência de perfil:** os links CRM e Mensagens eram apresentados independentemente do perfil. Agora respeitam o perfil autenticado: CRM apenas para proprietário de empresa; Mensagens apenas para cliente; visitantes continuam a poder ver os destinos que pedem autenticação.
4. **Destino errado no rodapé:** o link com o rótulo “Delegações e Roteiros” apontava para Eventos. Foram separados os destinos de Eventos e Delegações Comerciais.
5. **Grelhas não adaptáveis:** encontrados blocos de três e duas colunas sem breakpoint em oportunidades comerciais, oportunidades de investimento, candidatura de investidor e delegações. As grelhas agora passam a uma coluna em ecrãs pequenos e abrem progressivamente em ecrãs maiores.
6. **Modais de conteúdo alto:** a janela de convite de investidores e a pré-visualização de documentos empresariais podiam exceder a altura útil do ecrã. Agora têm limite de altura e scroll interno/vertical para não esconder os controlos.
7. **Modal de autenticação:** formulários de registo/recuperação podiam ficar cortados em ecrãs desktop com pouca altura. O modal agora alinha pelo topo quando necessário e permite scroll interno sem perder os botões.

## Segunda ronda — CRM, mensagens e registo

8. **Caixa de entrada do CRM em larguras intermédias:** a grelha de conversas passou a abrir em duas colunas apenas em ecrãs extra largos; em ecrãs menores, a lista de conversas fica limitada em altura e pode ser percorrida sem empurrar a conversa activa para baixo.
9. **Mensagens longas:** o texto das mensagens passa a quebrar palavras/URLs muito extensas, evitando alargar cartões e colunas.
10. **Compositor de mensagens do cliente:** o formulário passa a empilhar a caixa de texto e o botão em ecrãs estreitos, mantendo-os lado a lado quando existe espaço.
11. **Formulário de registo empresarial:** a barra de separadores ocupa a largura disponível e permite quebra de linha, evitando que os rótulos longos aumentem a largura mínima da página.
12. **Grelhas auxiliares do CRM:** tarefas, clientes e catálogo passam a usar o layout lateral apenas em ecrãs extra largos; em larguras intermédias, o formulário fica abaixo da lista para preservar espaço útil.

## Terceira ronda — administração e ecossistema

13. **Conexões entre empresas e investidores (`InvestorConnectionsPortal.tsx`):** os dois painéis passam a usar duas colunas apenas em ecrãs extra largos; os cartões de convite permitem quebra de linha sem comprimir os botões.
14. **Delegações comerciais (`TradeDelegationsPortal.tsx`):** o detalhe da missão passa a usar duas colunas em larguras intermédias e três apenas em ecrãs muito largos; cabeçalhos, objectivos e descrições longas podem quebrar linha.
15. **Oportunidades de investimento (`InvestmentOpportunitiesPortal.tsx`):** descrições longas quebram palavras/URLs; o conjunto de montantes mínimo/máximo e moeda ocupa a largura total do formulário em desktop para evitar três campos comprimidos numa meia coluna.
16. **Eventos (`EventsPortal.tsx`):** cabeçalhos e descrições dos cartões passam a permitir quebra de linha.
17. **Moderação de avaliações (`AdminReviewsPortal.tsx`):** comentários extensos já não forçam a largura do cartão.
18. **Perfis profissionais e de investidores (`TalentProfilesPortal.tsx` e `InvestorProfileApplication.tsx`):** cabeçalhos passam a aceitar quebra de linha; biografias longas não alargam os cartões.

## Quarta ronda — autenticação e recuperação

19. **Recuperação de palavra-passe (\`App.tsx\`):** o formulário de definição de nova palavra-passe não apresenta CAPTCHA, como previsto, mas o botão de submissão exigia indevidamente um token CAPTCHA. A condição foi alinhada com a validação do formulário: CAPTCHA continua obrigatório em início de sessão, registo e pedido de recuperação; fica dispensado apenas na definição da nova palavra-passe após o fluxo autenticado de recuperação.

## Quinta ronda — governação e trilha de auditoria

20. **Moderação de avaliações (\`AdminReviewsPortal.tsx\`):** as decisões de aprovação/rejeição passaram a confirmar primeiro a sessão ADM, obter o país da empresa associada e gravar a acção em `access_audit` com actor, recurso, estado anterior/seguinte e classificação. Se a actualização da avaliação tiver sucesso mas o registo de auditoria falhar, o painel apresenta explicitamente o estado parcial e orienta a não repetir a decisão. A operação continua protegida pela política RLS da base de dados.

## Sexta ronda — segurança do registo e documentos empresariais

21. **Cofre de documentos:** a configuração activa confirma o bucket `business-documents` como privado, com limite de 10 MB e MIME PDF/JPG/PNG. As políticas de Storage e de `business_documents` limitam leitura e links assinados ao proprietário da empresa e ao ADM estrito. Gestores de país e moderadores não recebem acesso aos documentos legais.
22. **Dados fiscais privados:** a política activa de `business_private` limita o acesso ao proprietário e ao ADM estrito. A consulta de governação no código foi alinhada com esta regra: moderadores e gestores de país deixam de tentar carregar NIF, licença e notas privadas. O RLS da base de dados continua a ser a barreira efectiva.
23. **Criação de empresas:** a política `businesses_owner_create` exige perfil `business_owner`, proprietário igual a `auth.uid()` e estado inicial pendente/não verificado/plano free/não destacado. O formulário também bloqueia a conta ADM. A autorização efectiva continua na base de dados, não apenas no botão.
24. **Auditoria duplicada:** a base de dados já possui triggers que gravam `access_audit` na mesma transacção das alterações de estado de empresas e revisão de documentos. O código repetia a inserção manual depois do UPDATE, podendo criar dois eventos por decisão e um falso erro parcial se a segunda inserção falhasse. Foram removidas essas inserções redundantes; a trilha passa a depender do trigger transaccional existente.
25. **Limitação de uploads ainda aberta:** os ficheiros são carregados antes da criação dos respectivos registos/metadados. Se o passo seguinte falhar, podem ficar objectos sem referência na Storage. A limpeza automática não foi acrescentada porque as políticas actuais não concedem DELETE ao proprietário no bucket de documentos; alargar essa permissão sem uma política de propriedade cuidadosamente testada seria inseguro. Também existe possibilidade de a criação da empresa ter sucesso e o upsert de `business_private` falhar, deixando um registo empresarial parcial. Uma operação atómica requer RPC/transacção no servidor e migração própria; não foi alterada a base de dados nesta ronda.

## Sétima ronda — coerência do acesso à auditoria por país

26. **Acesso do gestor após alteração de perfil:** a consola já exige perfil `moderator` para apresentar a auditoria de país, além de atribuição activa. A leitura foi endurecida no serviço frontend.
27. **Ponto de segurança pendente na base de dados:** a política RLS actualmente activa de `access_audit_read_scope` verifica atribuição activa e país, mas não confirma que o perfil continua com role `moderator` nem que a atribuição tem `manager_role` autorizado. Se um ADM retirar o role de moderador sem desactivar a atribuição, a API poderá continuar a permitir a leitura de registos de auditoria desse país, apesar de a consola frontend os esconder. A função `can_manage_connect_country` já verifica o role; a política de leitura de `access_audit` ainda não. A correcção definitiva exige actualizar a política RLS no Supabase e testar a negação com uma sessão cujo role foi removido. **Não alterei a base de dados activa nesta ronda**, para manter a separação entre preview e dados reais.

## Verificações automatizadas e publicação

- A branch de trabalho é `work/desktop-design-audit-2026-12`; as alterações permanecem isoladas da produção.
- Preview mais recente: `https://angola-connect-africa-business-clpppw383.vercel.app`.
- Deployment: `dpl_BmuuDFj57jhMhvEpiFV5DMZsnisN`, estado **READY**, alvo **preview**.
- Commit de código: `c9ff66fc5646b29039d6637c1fc61c1c2ce19d97` — “Fix password recovery submit without CAPTCHA token”.
- O commit anterior `55557f0346b055d5037be01ab92604efe2bb23e0` actualizou este relatório com a terceira ronda.
- O deployment de código terminou em READY. O build anterior confirmou Vite com `1727 modules transformed`; o aviso npm (`cache-dir`) é de configuração e não foi uma falha de compilação.
- Um deployment READY confirma build e disponibilização do preview; não comprova validação visual nem testes de fluxo com sessões reais.
- Nenhuma alteração foi publicada em produção.

## Matriz de validação visual ainda necessária

| Área | Desktop 1280×800 | Desktop 1440×900 | Desktop 1920×1080 | Tablet | Mobile |
|---|---|---|---|---|---|
| Cabeçalho, navegação e rodapé | Pendente | Pendente | Pendente | Pendente | Pendente |
| Modal de autenticação e formulários longos | Pendente | Pendente | Pendente | Pendente | Pendente |
| Directório e perfil público | Pendente | Pendente | Pendente | Pendente | Pendente |
| Registo e verificação | Pendente | Pendente | Pendente | Pendente | Pendente |
| CRM e pedidos | Pendente | Pendente | Pendente | Pendente | Pendente |
| Mensagens de clientes | Pendente | Pendente | Pendente | Pendente | Pendente |
| Painel ADM e governação | Pendente | Pendente | Pendente | Pendente | Pendente |
| Investidores e MFA | Pendente | Pendente | Pendente | Pendente | Pendente |
| Oportunidades, eventos, delegações e talentos | Pendente | Pendente | Pendente | Pendente | Pendente |

## Limites desta fase

A revisão de código não comprova por si só que todos os painéis renderizam correctamente com sessões reais, dados longos, anexos, modais e permissões distintas. É necessário completar a inspecção no browser com contas autorizadas para cada perfil e registar capturas dos estados relevantes. O percurso de aceitação CRM `empresa → cliente → pedido → mensagem → resposta` também continua dependente de validação end-to-end no browser com contas reais distintas. Nenhuma alteração foi publicada em produção.
