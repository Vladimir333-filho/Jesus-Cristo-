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

13. **Conexões entre empresas e investidores:** os dois painéis passam a usar duas colunas apenas em ecrãs extra largos; os cartões de convite permitem quebra de linha sem comprimir os botões.
14. **Delegações comerciais:** o detalhe da missão passa a usar duas colunas em larguras intermédias e três apenas em ecrãs muito largos; cabeçalhos, objectivos e descrições longas podem quebrar linha.
15. **Oportunidades de investimento:** descrições longas quebram palavras/URLs; o conjunto de montantes mínimo/máximo e moeda ocupa a largura total do formulário em desktop para evitar três campos comprimidos numa meia coluna.
16. **Eventos:** cabeçalhos e descrições dos cartões passam a permitir quebra de linha.
17. **Moderação de avaliações:** comentários extensos já não forçam a largura do cartão.
18. **Perfis profissionais e de investidores:** cabeçalhos passam a aceitar quebra de linha; biografias longas não alargam os cartões.

## Verificações automatizadas

- A branch de trabalho deriva da branch de desenvolvimento CRM, não da produção.
- O preview Vercel foi criado para a branch de auditoria.
- O preview Vercel mais recente da segunda ronda está READY: `https://angola-connect-africa-business-c8n4hejui.vercel.app` (commit `998d6fe0a1a3bd42a7e5352de9ad0a42b6e36abf`).
- Os eventos de build confirmam `vite build` concluído com sucesso (`✓ built in 1.26s`). Foi emitido apenas um aviso de configuração npm (`cache-dir`), sem falha do build.
- O estado READY comprova compilação e disponibilização do preview; não comprova validação visual nem testes de fluxo com sessões reais.
- O CI reportou estado success para esse commit.
- Não foram encontrados registos de erro/aviso de runtime no intervalo consultado; isto não substitui teste visual no browser.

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

A revisão de código não comprova por si só que todos os painéis renderizam correctamente com sessões reais, dados longos, anexos, modais e permissões distintas. É necessário completar a inspecção no browser com contas autorizadas para cada perfil e registar capturas dos estados relevantes. Nenhuma alteração foi publicada em produção.
