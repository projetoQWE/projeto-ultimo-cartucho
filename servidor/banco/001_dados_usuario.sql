-- Tabela onde cada conta guarda seus projetos, conversas e configurações.
-- Cada pessoa só lê e muda a própria linha (regras de segurança RLS).
create table public.dados_usuario (
  user_id uuid primary key references auth.users (id) on delete cascade,
  estado jsonb not null default '{}'::jsonb,
  atualizado timestamptz not null default now()
);
alter table public.dados_usuario enable row level security;
create policy "ler os próprios dados" on public.dados_usuario for select to authenticated using ((select auth.uid()) = user_id);
create policy "criar os próprios dados" on public.dados_usuario for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "mudar os próprios dados" on public.dados_usuario for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apagar os próprios dados" on public.dados_usuario for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.dados_usuario to authenticated;
revoke all on public.dados_usuario from anon;
