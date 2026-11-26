-- ==============================================================================
-- ATUALIZAÇÃO SGF: SUPORTE A MÚLTIPLAS EMPRESAS CLIENTES POR SOLICITAÇÃO
-- ==============================================================================
-- IMPORTANTE: Cole TODO este conteúdo em uma NOVA aba ("New query") no SQL Editor
-- do Supabase e clique em "Run" SEM deixar nenhuma linha selecionada parcialmente.

-- 1. Criar a tabela associativa solicitacao_empresas
CREATE TABLE IF NOT EXISTS public.solicitacao_empresas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    solicitacao_id uuid NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
    empresa_cliente_id uuid NOT NULL REFERENCES public.empresas_clientes(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (solicitacao_id, empresa_cliente_id)
);

-- 2. Criar índices de performance
CREATE INDEX IF NOT EXISTS idx_solicitacao_empresas_solicitacao
    ON public.solicitacao_empresas(solicitacao_id);

CREATE INDEX IF NOT EXISTS idx_solicitacao_empresas_empresa
    ON public.solicitacao_empresas(empresa_cliente_id);

-- 3. Preencher vínculos das solicitações já existentes
INSERT INTO public.solicitacao_empresas (solicitacao_id, empresa_cliente_id)
SELECT id, empresa_cliente_id
FROM public.solicitacoes
WHERE empresa_cliente_id IS NOT NULL
ON CONFLICT (solicitacao_id, empresa_cliente_id) DO NOTHING;

-- 4. Habilitar RLS e criar política de acesso (mesmo padrão de colaboradores_solicitacao)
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

-- 5. Atualizar o cache da API do Supabase imediatamente
NOTIFY pgrst, 'reload schema';
