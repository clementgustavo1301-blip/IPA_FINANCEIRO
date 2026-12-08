-- Migration 21: Suporte a Pessoa Física e Forma de Pagamento em pagamentos_recebidos

ALTER TABLE public.pagamentos_recebidos
    ALTER COLUMN empresa_pagadora_id DROP NOT NULL;

ALTER TABLE public.pagamentos_recebidos
    ADD COLUMN IF NOT EXISTS tipo_pagador text NOT NULL DEFAULT 'juridica',
    ADD COLUMN IF NOT EXISTS pagador_nome text,
    ADD COLUMN IF NOT EXISTS pagador_cpf text,
    ADD COLUMN IF NOT EXISTS forma_pagamento text NOT NULL DEFAULT 'pix';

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

CREATE INDEX IF NOT EXISTS idx_pag_recebidos_forma_pag ON public.pagamentos_recebidos(forma_pagamento);
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_tipo_pagador ON public.pagamentos_recebidos(tipo_pagador);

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

NOTIFY pgrst, 'reload schema';
