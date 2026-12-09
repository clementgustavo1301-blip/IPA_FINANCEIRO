-- Migration 22: Controle de lançamento (lancado / nao lancado) pelo Financeiro em pagamentos_recebidos

ALTER TABLE public.pagamentos_recebidos
    ADD COLUMN IF NOT EXISTS lancado boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS lancado_por_nome text,
    ADD COLUMN IF NOT EXISTS lancado_em timestamptz;

CREATE INDEX IF NOT EXISTS idx_pag_recebidos_lancado
    ON public.pagamentos_recebidos(lancado);

NOTIFY pgrst, 'reload schema';
