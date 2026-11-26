-- ==============================================================================
-- ATUALIZAÇÃO SGF: SUPORTE A MÚLTIPLAS EMPRESAS CLIENTES POR SOLICITAÇÃO
-- ==============================================================================
-- Execute este script no SQL Editor do Supabase para permitir que uma mesma
-- solicitação agendada para uma clínica possua mais de uma Empresa Cliente vinculada.

-- 1. Criar tabela associativa solicitacao_empresas (N:N entre solicitacoes e empresas_clientes)
CREATE TABLE IF NOT EXISTS public.solicitacao_empresas (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    solicitacao_id uuid NOT NULL REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
    empresa_cliente_id uuid NOT NULL REFERENCES public.empresas_clientes(id) ON DELETE RESTRICT,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (solicitacao_id, empresa_cliente_id)
);

-- 2. Criar índices para performance em consultas e filtros RLS
CREATE INDEX IF NOT EXISTS idx_solicitacao_empresas_solicitacao
    ON public.solicitacao_empresas(solicitacao_id);

CREATE INDEX IF NOT EXISTS idx_solicitacao_empresas_empresa
    ON public.solicitacao_empresas(empresa_cliente_id);

-- 3. Migrar vínculos já existentes da coluna legada empresa_cliente_id (retrocompatibilidade)
INSERT INTO public.solicitacao_empresas (solicitacao_id, empresa_cliente_id)
SELECT id, empresa_cliente_id
FROM public.solicitacoes
WHERE empresa_cliente_id IS NOT NULL
ON CONFLICT (solicitacao_id, empresa_cliente_id) DO NOTHING;

-- 4. Habilitar Row Level Security (RLS) na tabela solicitacao_empresas
ALTER TABLE public.solicitacao_empresas ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas caso o script seja reexecutado
DROP POLICY IF EXISTS "Visibilidade de Solicitacao Empresas" ON public.solicitacao_empresas;
DROP POLICY IF EXISTS "Insercao de Solicitacao Empresas" ON public.solicitacao_empresas;
DROP POLICY IF EXISTS "Exclusao de Solicitacao Empresas" ON public.solicitacao_empresas;
DROP POLICY IF EXISTS "Atualizacao de Solicitacao Empresas" ON public.solicitacao_empresas;

-- SELECT: IPA, Financeiro e Admin visualizam todos os vínculos; Empresa vê os seus próprios vínculos
-- (Sem referenciar public.solicitacoes para evitar qualquer recursão em políticas RLS)
CREATE POLICY "Visibilidade de Solicitacao Empresas" ON public.solicitacao_empresas
FOR SELECT TO authenticated
USING (
    public.get_my_role() IN ('ipa', 'financeiro', 'admin')
    OR (
        public.get_my_role() = 'empresa'
        AND empresa_cliente_id = public.get_my_empresa_id()
    )
);

-- INSERT: IPA e Admin podem vincular quaisquer empresas; perfil Empresa pode vincular a própria empresa
CREATE POLICY "Insercao de Solicitacao Empresas" ON public.solicitacao_empresas
FOR INSERT TO authenticated
WITH CHECK (
    public.get_my_role() IN ('ipa', 'admin')
    OR (
        public.get_my_role() = 'empresa'
        AND empresa_cliente_id = public.get_my_empresa_id()
    )
);

-- UPDATE: IPA e Admin podem atualizar vínculos
CREATE POLICY "Atualizacao de Solicitacao Empresas" ON public.solicitacao_empresas
FOR UPDATE TO authenticated
USING (
    public.get_my_role() IN ('ipa', 'admin')
)
WITH CHECK (
    public.get_my_role() IN ('ipa', 'admin')
);

-- DELETE: IPA e Admin podem remover vínculos ao editar/excluir solicitações; Empresa nos próprios registros
CREATE POLICY "Exclusao de Solicitacao Empresas" ON public.solicitacao_empresas
FOR DELETE TO authenticated
USING (
    public.get_my_role() IN ('ipa', 'admin')
    OR (
        public.get_my_role() = 'empresa'
        AND empresa_cliente_id = public.get_my_empresa_id()
    )
);

-- 5. Atualizar política de SELECT em public.solicitacoes para que o perfil 'empresa'
--    também visualize solicitações agrupadas onde sua empresa esteja listada em solicitacao_empresas
DROP POLICY IF EXISTS "Visibilidade de Solicitacoes" ON public.solicitacoes;

CREATE POLICY "Visibilidade de Solicitacoes" ON public.solicitacoes
FOR SELECT TO authenticated
USING (
    (public.get_my_role() = 'ipa')
    OR (
        public.get_my_role() = 'financeiro'
        AND status_ipa IN ('Enviado', 'Aguardando NF', 'Concluído')
    )
    OR (public.get_my_role() = 'admin')
    OR (
        public.get_my_role() = 'empresa'
        AND (
            empresa_cliente_id = public.get_my_empresa_id()
            OR EXISTS (
                SELECT 1
                FROM public.solicitacao_empresas se
                WHERE se.solicitacao_id = public.solicitacoes.id
                  AND se.empresa_cliente_id = public.get_my_empresa_id()
            )
        )
    )
);
