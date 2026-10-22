-- ==============================================================================
-- ATUALIZAÇÃO SGF: PERMITIR QUE O PERFIL IPA EXCLUA SOLICITAÇÕES NÃO PAGAS
-- ==============================================================================
-- Execute este script no SQL Editor do Supabase para aplicar a regra de segurança RLS.

-- 1. Remover versões anteriores da política de exclusão
DROP POLICY IF EXISTS "IPA pode excluir solicitacoes nao pagas" ON public.solicitacoes;
DROP POLICY IF EXISTS "IPA e Admin podem excluir solicitacoes nao pagas" ON public.solicitacoes;

-- 2. Criar política de DELETE na tabela solicitacoes
-- Regra: Apenas usuários com perfil 'ipa' ou 'admin' podem deletar solicitações,
-- e SOMENTE se o status_financeiro NÃO FOR 'Pago'.
CREATE POLICY "IPA e Admin podem excluir solicitacoes nao pagas" ON public.solicitacoes
FOR DELETE TO authenticated
USING (
  public.get_my_role() IN ('ipa', 'admin')
  AND status_financeiro != 'Pago'
);

-- 3. Garantir política de DELETE na tabela colaboradores_solicitacao
DROP POLICY IF EXISTS "Permitir exclusao de colaboradores_solicitacao" ON public.colaboradores_solicitacao;
CREATE POLICY "Permitir exclusao de colaboradores_solicitacao" ON public.colaboradores_solicitacao
FOR DELETE TO authenticated
USING (
  public.get_my_role() IN ('ipa', 'admin')
  OR auth.uid() IS NOT NULL
);
