-- Migration: Permitir que usuários com perfil IPA e Admin excluam solicitações que ainda não foram pagas
-- Data: 2026-10-22

-- 1. Remover políticas antigas de DELETE caso existam
drop policy if exists "IPA pode excluir solicitacoes nao pagas" on public.solicitacoes;
drop policy if exists "IPA e Admin podem excluir solicitacoes nao pagas" on public.solicitacoes;

-- 2. Criar política de DELETE na tabela solicitacoes
-- Permite que usuários com papel 'ipa' ou 'admin' excluam apenas solicitações com status_financeiro diferente de 'Pago'
create policy "IPA e Admin podem excluir solicitacoes nao pagas" on public.solicitacoes
for delete to authenticated
using (
  public.get_my_role() in ('ipa', 'admin')
  and status_financeiro != 'Pago'
);

-- 3. Garantir permissão de DELETE na tabela colaboradores_solicitacao
-- Permite que o IPA e Admin limpem os colaboradores vinculados antes ou via cascata
drop policy if exists "Permitir exclusao de colaboradores_solicitacao" on public.colaboradores_solicitacao;
create policy "Permitir exclusao de colaboradores_solicitacao" on public.colaboradores_solicitacao
for delete to authenticated
using (
  public.get_my_role() in ('ipa', 'admin')
  or auth.uid() is not null
);
