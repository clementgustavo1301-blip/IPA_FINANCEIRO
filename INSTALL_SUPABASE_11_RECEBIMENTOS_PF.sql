-- ==============================================================================
-- ATUALIZAÇÃO SGF: PESSOA FÍSICA E TIPO DE PAGAMENTO EM PAGAMENTOS RECEBIDOS
-- ==============================================================================
-- Execute este script em uma NOVA aba ("New query") no SQL Editor do Supabase
-- (funciona mesmo se você já executou o INSTALL_SUPABASE_10 anteriormente).

-- 1. Permitir empresa_pagadora_id nulo (para recebimentos de Pessoa Física)
ALTER TABLE public.pagamentos_recebidos
    ALTER COLUMN empresa_pagadora_id DROP NOT NULL;

-- 2. Adicionar colunas de Pessoa Física e Forma de Pagamento
ALTER TABLE public.pagamentos_recebidos
    ADD COLUMN IF NOT EXISTS tipo_pagador text NOT NULL DEFAULT 'juridica',
    ADD COLUMN IF NOT EXISTS pagador_nome text,
    ADD COLUMN IF NOT EXISTS pagador_cpf text,
    ADD COLUMN IF NOT EXISTS forma_pagamento text NOT NULL DEFAULT 'pix';

-- 3. Garantir constraints de domínio (idempotente)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_recebidos_tipo_pagador_check'
    ) THEN
        ALTER TABLE public.pagamentos_recebidos
            ADD CONSTRAINT pagamentos_recebidos_tipo_pagador_check
            CHECK (tipo_pagador IN ('juridica', 'fisica'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_recebidos_forma_pagamento_check'
    ) THEN
        ALTER TABLE public.pagamentos_recebidos
            ADD CONSTRAINT pagamentos_recebidos_forma_pagamento_check
            CHECK (forma_pagamento IN ('pix', 'credito', 'debito', 'dinheiro'));
    END IF;
END $$;

-- 4. Permitir que o IPA gerencie/exclua lançamentos informativos de recebimento se precisar corrigir
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'pagamentos_recebidos'
          AND policyname = 'Exclusao Pagamentos Recebidos Nao Confirmados'
    ) THEN
        ALTER POLICY "Exclusao Pagamentos Recebidos Nao Confirmados"
        ON public.pagamentos_recebidos
        USING (public.get_my_role() IN ('ipa', 'admin'));
    END IF;
END $$;

-- 5. Índice para filtros por forma de pagamento e tipo de pagador
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_forma_pag ON public.pagamentos_recebidos(forma_pagamento);
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_tipo_pagador ON public.pagamentos_recebidos(tipo_pagador);

-- 6. Garantir bucket privado 'comprovantes' no Supabase Storage e políticas de acesso (IPA + Financeiro)
INSERT INTO storage.buckets (id, name, public)
VALUES ('comprovantes', 'comprovantes', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Recebimentos Comprovantes Storage Access'
    ) THEN
        CREATE POLICY "Recebimentos Comprovantes Storage Access"
        ON storage.objects
        FOR ALL
        TO authenticated
        USING (bucket_id = 'comprovantes')
        WITH CHECK (bucket_id = 'comprovantes');
    END IF;
END $$;

-- 7. Recarregar cache do PostgREST (API do Supabase)
NOTIFY pgrst, 'reload schema';
