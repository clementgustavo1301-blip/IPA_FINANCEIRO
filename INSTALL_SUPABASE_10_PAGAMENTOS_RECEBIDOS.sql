-- ==============================================================================
-- ATUALIZAÇÃO SGF: FLUXO DE PAGAMENTOS RECEBIDOS (ECOCLINIC)
-- ==============================================================================
-- Execute este script em uma NOVA aba ("New query") no SQL Editor do Supabase
-- sem deixar texto selecionado parcialmente e clique em "Run".

-- 1. Tabela principal de Pagamentos Recebidos (ECOCLINIC como recebedora)
CREATE TABLE IF NOT EXISTS public.pagamentos_recebidos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    visual_id serial NOT NULL,
    empresa_recebedora text NOT NULL DEFAULT 'ECOCLINIC',
    empresa_pagadora_id uuid NOT NULL REFERENCES public.empresas_clientes(id) ON DELETE RESTRICT,
    estado varchar(2) NOT NULL DEFAULT 'RN',
    cidade text NOT NULL DEFAULT 'Natal',
    qtd_colaboradores integer NOT NULL DEFAULT 0 CHECK (qtd_colaboradores >= 0),
    valor numeric(10, 2) NOT NULL DEFAULT 0.00 CHECK (valor > 0),
    status_ipa text NOT NULL DEFAULT 'Enviado' CHECK (status_ipa IN ('Rascunho', 'Enviado', 'Aguardando NF', 'Concluído')),
    status_financeiro text NOT NULL DEFAULT 'Pendente' CHECK (status_financeiro IN ('Pendente', 'Recebido', 'Cancelado')),
    urgencia text NOT NULL DEFAULT 'nao_urgente' CHECK (urgencia IN ('urgente', 'media', 'nao_urgente')),
    data_atendimento date,
    observacao text,
    chave_pix text,
    recebedor_pix text DEFAULT 'ECOCLINIC',
    comprovante_url text,
    comprovante_size text,
    nota_fiscal_url text,
    nota_fiscal_size text,
    solicitado_por_nome text,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabela associativa para múltiplas Empresas Pagadoras por recebimento
CREATE TABLE IF NOT EXISTS public.pagamento_recebido_empresas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pagamento_recebido_id uuid NOT NULL REFERENCES public.pagamentos_recebidos(id) ON DELETE CASCADE,
    empresa_cliente_id uuid NOT NULL REFERENCES public.empresas_clientes(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (pagamento_recebido_id, empresa_cliente_id)
);

-- 3. Tabela de Colaboradores vinculados a cada pagamento recebido
CREATE TABLE IF NOT EXISTS public.colaboradores_pagamento_recebido (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pagamento_recebido_id uuid NOT NULL REFERENCES public.pagamentos_recebidos(id) ON DELETE CASCADE,
    nome text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Índices para performance
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_status_fin ON public.pagamentos_recebidos(status_financeiro);
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_status_ipa ON public.pagamentos_recebidos(status_ipa);
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_urgencia ON public.pagamentos_recebidos(urgencia);
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_empresa ON public.pagamentos_recebidos(empresa_pagadora_id);
CREATE INDEX IF NOT EXISTS idx_pag_recebidos_created ON public.pagamentos_recebidos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pag_rec_emp_pag ON public.pagamento_recebido_empresas(pagamento_recebido_id);
CREATE INDEX IF NOT EXISTS idx_pag_rec_emp_cli ON public.pagamento_recebido_empresas(empresa_cliente_id);
CREATE INDEX IF NOT EXISTS idx_colab_pag_rec ON public.colaboradores_pagamento_recebido(pagamento_recebido_id);

-- 5. Habilitar Row Level Security (RLS)
ALTER TABLE public.pagamentos_recebidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamento_recebido_empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colaboradores_pagamento_recebido ENABLE ROW LEVEL SECURITY;

-- 6. Políticas RLS (IPA cria/edita/exclui não recebidos; Financeiro confirma recebimento e anexa comprovante)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'pagamentos_recebidos' AND policyname = 'Visibilidade Pagamentos Recebidos'
    ) THEN
        CREATE POLICY "Visibilidade Pagamentos Recebidos" ON public.pagamentos_recebidos
        FOR SELECT TO authenticated
        USING (public.get_my_role() IN ('ipa', 'financeiro', 'admin'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'pagamentos_recebidos' AND policyname = 'Criacao Pagamentos Recebidos'
    ) THEN
        CREATE POLICY "Criacao Pagamentos Recebidos" ON public.pagamentos_recebidos
        FOR INSERT TO authenticated
        WITH CHECK (public.get_my_role() IN ('ipa', 'admin'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'pagamentos_recebidos' AND policyname = 'Atualizacao Pagamentos Recebidos'
    ) THEN
        CREATE POLICY "Atualizacao Pagamentos Recebidos" ON public.pagamentos_recebidos
        FOR UPDATE TO authenticated
        USING (public.get_my_role() IN ('ipa', 'financeiro', 'admin'))
        WITH CHECK (public.get_my_role() IN ('ipa', 'financeiro', 'admin'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'pagamentos_recebidos' AND policyname = 'Exclusao Pagamentos Recebidos Nao Confirmados'
    ) THEN
        CREATE POLICY "Exclusao Pagamentos Recebidos Nao Confirmados" ON public.pagamentos_recebidos
        FOR DELETE TO authenticated
        USING (public.get_my_role() IN ('ipa', 'admin') AND status_financeiro != 'Recebido');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'pagamento_recebido_empresas' AND policyname = 'Acesso Pagamento Recebido Empresas'
    ) THEN
        CREATE POLICY "Acesso Pagamento Recebido Empresas" ON public.pagamento_recebido_empresas
        FOR ALL TO authenticated
        USING (public.get_my_role() IN ('ipa', 'financeiro', 'admin'))
        WITH CHECK (public.get_my_role() IN ('ipa', 'financeiro', 'admin'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'colaboradores_pagamento_recebido' AND policyname = 'Acesso Colaboradores Pagamento Recebido'
    ) THEN
        CREATE POLICY "Acesso Colaboradores Pagamento Recebido" ON public.colaboradores_pagamento_recebido
        FOR ALL TO authenticated
        USING (public.get_my_role() IN ('ipa', 'financeiro', 'admin'))
        WITH CHECK (public.get_my_role() IN ('ipa', 'financeiro', 'admin'));
    END IF;
END $$;

-- 7. Recarregar schema da API do Supabase imediatamente
NOTIFY pgrst, 'reload schema';
