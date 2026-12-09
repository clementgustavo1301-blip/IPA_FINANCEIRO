-- ==============================================================================
-- ATUALIZAÇÃO SGF: MARCAÇÃO "LANÇADO / NÃO LANÇADO" EM PAGAMENTOS RECEBIDOS
-- ==============================================================================
-- Execute este script em uma NOVA aba ("New query") no SQL Editor do Supabase.
-- Permite que a equipe do Financeiro marque cada recebimento como Lançado ou
-- Não Lançado (registrando também quem lançou e a data/hora).

-- 1. Adicionar colunas de controle de lançamento pelo Financeiro
ALTER TABLE public.pagamentos_recebidos
    ADD COLUMN IF NOT EXISTS lancado boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS lancado_por_nome text,
    ADD COLUMN IF NOT EXISTS lancado_em timestamptz;

-- 2. Índice para filtro rápido de Lançados / Não Lançados
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_lancado
    ON public.pagamentos_recebidos(lancado);

-- 3. Recarregar cache do PostgREST (API do Supabase)
NOTIFY pgrst, 'reload schema';
