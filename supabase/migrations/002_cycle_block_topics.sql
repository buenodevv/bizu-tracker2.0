-- Bizu Tracker - Tópicos dentro dos blocos do Ciclo de Estudos
-- Cada bloco do ciclo passa a apontar para um ou mais tópicos do edital.
-- Execute este SQL no SQL Editor do Supabase (uma única vez).

alter table public.cycle_blocks
  add column if not exists topic_ids uuid[] not null default '{}';

create index if not exists idx_cycle_blocks_topic_ids
  on public.cycle_blocks using gin (topic_ids);
