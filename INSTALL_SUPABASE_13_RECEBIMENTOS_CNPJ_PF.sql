-- ==============================================================================
-- ATUALIZAÇÃO SGF: CAMPO CNPJ OPCIONAL PARA PESSOA FÍSICA EM RECEBIMENTOS
-- ==============================================================================
-- Execute este script em uma NOVA aba ("New query") no SQL Editor do Supabase.
-- Permite preencher um CNPJ opcional mesmo quando o recebimento é marcado como
-- Pessoa Física.

-- 1. Adicionar coluna pagador_cnpj
ALTER TABLE public.pagamentos_recebidos
    ADD COLUMN IF NOT EXISTS pagador_cnpj text;

-- 2. Recarregar cache do PostgREST (API do Supabase)
NOTIFY pgrst, 'reload schema';
