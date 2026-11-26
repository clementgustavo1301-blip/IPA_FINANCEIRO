# Múltiplas Empresas por Solicitação

## Goal
Permitir vincular mais de uma Empresa Cliente em uma mesma solicitação para a mesma Clínica Terceirizada, mantendo pagamento único agrupado para o Financeiro e compatibilidade retroativa no Supabase.

## Tasks
- [x] Task 1: Mapear fluxo atual de criação, edição, exclusão, listagem e RLS de solicitações → Verify: pontos de impacto identificados em `src/app/page.tsx` e `INSTALL_SUPABASE_*.sql`.
- [x] Task 2: Criar `INSTALL_SUPABASE_9_MULTIPLAS_EMPRESAS.sql` com tabela associativa `solicitacao_empresas`, migração dos vínculos atuais, índices e políticas RLS sem recursão → Verify: SQL idempotente e compatível com os perfis `ipa`, `financeiro`, `empresa` e `admin`.
- [x] Task 3: Atualizar `NovaSolicitacaoPanel` e `DashboardSGF` em `src/app/page.tsx` para selecionar, cadastrar e remover múltiplas empresas na criação e edição → Verify: seleção direta por dropdown, cadastro via CNPJ anexando à lista e fallback seguro caso a migration ainda não tenha sido aplicada.
- [x] Task 4: Atualizar exibição nas tabelas (Dashboard, Setor IPA, Financeiro), `DetalhesPanel`, `ConfirmExcluirModal` e mensagem do WhatsApp → Verify: múltiplas empresas exibidas claramente com badge de contagem e lista completa nos detalhes.
- [x] Task 5: Executar verificações de código e auditoria do projeto → Verify: checagem estática sem erros nas alterações realizadas.

## Done When
- [x] Usuário do Setor IPA consegue adicionar 1 ou mais empresas clientes na mesma solicitação para uma clínica, com lista única de colaboradores e valor total único.
- [x] Edição e exclusão sincronizam corretamente a tabela `solicitacao_empresas`.
- [x] Tabelas, cards mobile, painel de detalhes e notificação de pagamento exibem todas as empresas vinculadas.
- [x] Script `INSTALL_SUPABASE_9_MULTIPLAS_EMPRESAS.sql` pronto para execução no SQL Editor do Supabase, com fallback automático no frontend.
