-- Migration 23: Adicionar campo opcional pagador_cnpj para recebimentos de Pessoa Física

ALTER TABLE public.pagamentos_recebidos
    ADD COLUMN IF NOT EXISTS pagador_cnpj text;

NOTIFY pgrst, 'reload schema';
