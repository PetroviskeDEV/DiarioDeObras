-- Diário de Obra: tabela de sincronização entre aparelhos.
-- Rodar uma vez no Supabase: SQL Editor → New query → colar → Run.

create table if not exists public.registros (
  colecao       text        not null,          -- usuarios, funcionarios, obras, diarios, config
  id            text        not null,
  dados         jsonb,
  excluido      boolean     not null default false,
  atualizado_em timestamptz not null default now(),
  primary key (colecao, id)
);
create index if not exists registros_atualizado_idx on public.registros (atualizado_em);

-- O servidor carimba a hora de cada gravação (os aparelhos baixam o que mudou depois dela).
create or replace function public.registros_tocar() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := clock_timestamp();
  return new;
end $$;

drop trigger if exists registros_tocar on public.registros;
create trigger registros_tocar before insert or update on public.registros
for each row execute function public.registros_tocar();

-- ATENÇÃO (protótipo): libera leitura e escrita para a chave pública.
-- Qualquer pessoa com o link do app consegue ler os dados, inclusive as senhas.
-- Na versão final, trocar por login do Supabase Auth com regras por perfil.
alter table public.registros enable row level security;
drop policy if exists prototipo_acesso_publico on public.registros;
create policy prototipo_acesso_publico on public.registros
  for all to anon using (true) with check (true);

-- Projetos novos do Supabase não dão acesso automático às tabelas: liberar para a chave pública.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.registros to anon, authenticated;
