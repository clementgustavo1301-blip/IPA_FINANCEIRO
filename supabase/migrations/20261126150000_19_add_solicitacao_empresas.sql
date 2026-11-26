-- Migration 19: Suporte a múltiplas empresas clientes por solicitação

CREATE TABLE IF NOT EXISTS public.solicitacao_empresas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    solicitacao_id uuid NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
    empresa_cliente_id uuid NOT NULL REFERENCES public.empresas_clientes(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (solicitacao_id, empresa_cliente_id)
);

CREATE INDEX IF NOT EXISTS idx_solicitacao_empresas_solicitacao
    ON public.solicitacao_empresas(solicitacao_id);

CREATE INDEX IF NOT EXISTS idx_solicitacao_empresas_empresa
    ON public.solicitacao_empresas(empresa_cliente_id);

INSERT INTO public.solicitacao_empresas (solicitacao_id, empresa_cliente_id)
SELECT id, empresa_cliente_id
FROM public.solicitacoes
WHERE empresa_cliente_id IS NOT NULL
ON CONFLICT (solicitacao_id, empresa_cliente_id) DO NOTHING;

ALTER TABLE public.solicitacao_empresas ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'solicitacao_empresas'
          AND policyname = 'Acesso autenticado solicitacao_empresas'
    ) THEN
        CREATE POLICY "Acesso autenticado solicitacao_empresas"
        ON public.solicitacao_empresas
        FOR ALL
        TO authenticated
        USING (auth.uid() IS NOT NULL)
        WITH CHECK (auth.uid() IS NOT NULL);
    END IF;
END $$;

NOTIFY pgrst, 'reload schema';
