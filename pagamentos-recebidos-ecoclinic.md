# Fluxo de Pagamentos Recebidos (ECOCLINIC)

## Goal
Adicionar uma nova aba no menu lateral para controlar pagamentos recebidos pela **ECOCLINIC** em uma estrutura independente no Supabase (`pagamentos_recebidos`), reutilizando o mesmo padrão visual e operacional do SGF (IPA cria/edita/exclui/anexa NF; Financeiro confirma recebimento e anexa comprovante).

## Tasks
- [x] Task 1: Criar `INSTALL_SUPABASE_10_PAGAMENTOS_RECEBIDOS.sql` e migration `20261208113000_20_add_pagamentos_recebidos.sql` com `pagamentos_recebidos`, `pagamento_recebido_empresas`, `colaboradores_pagamento_recebido`, índices e RLS → Verify: SQL idempotente sem `DROP` destrutivo e com `NOTIFY pgrst, 'reload schema'`.
- [x] Task 2: Criar `src/components/PagamentosRecebidosTab.tsx` com KPI cards independentes, filtros (`Todos · Pendentes · Recebidos`, busca geral, filtro por empresa pagadora), paginação de 15 itens, coluna de data/hora, painéis laterais (Novo / Editar / Detalhes) com recebedora fixa **ECOCLINIC**, múltiplas empresas pagadoras, colaboradores, comprovante, NF e exclusão → Verify: fluxo completo funcional e compatível com Dark/Light mode.
- [x] Task 3: Integrar a aba `recebimentos` no menu lateral (`navItems`) e cabeçalho em `src/app/page.tsx` para perfis `ipa` e `financeiro` → Verify: navegação e atualização de empresas cadastradas funcionando sem interferir nas saídas do Dashboard.
- [x] Task 4: Validar balanceamento sintático e consistência das props/imports → Verify: zero erros de sintaxe ou referências quebradas.

## Done When
- [x] Aba **Recebimentos** aparece no menu lateral para Setor IPA e Financeiro.
- [x] Empresa recebedora é fixa como **ECOCLINIC** e permite selecionar 1 ou mais **Empresas Pagadoras**, **Colaboradores**, **Valor**, **Data**, **Observação**, **Comprovante** e **Nota Fiscal**.
- [x] Dados e totais ficam 100% separados do Dashboard de saídas às clínicas.
