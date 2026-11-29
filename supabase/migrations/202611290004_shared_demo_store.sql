-- Persistent, server-only fictional sandboxes for stateless Workers. No browser data API access.
create table public.demo_scenarios (
 token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'), state jsonb not null,
 version integer not null default 0, expires_at timestamptz not null default now()+interval '7 days'
);
create index demo_expiry on public.demo_scenarios(expires_at);
create table public.demo_receipts (
 id uuid primary key, token_hash text not null references public.demo_scenarios(token_hash) on delete cascade,
 candidate text not null, reference text not null, digest text not null,
 unique(token_hash,candidate,reference,digest)
);
alter table public.demo_scenarios enable row level security;
alter table public.demo_receipts enable row level security;
revoke all on public.demo_scenarios,public.demo_receipts from public,anon,authenticated;
create function public.create_demo_scenario(token_hash text,initial_state jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.demo_scenarios(token_hash,state) values(token_hash,initial_state);
 delete from public.demo_scenarios where expires_at<now();
end;
$$;
create function public.load_demo_scenario(token_hash text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('state',state,'version',version) from public.demo_scenarios where demo_scenarios.token_hash=$1 and expires_at>now();
$$;
create function public.save_demo_scenario(token_hash text,expected_version integer,next_state jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare sub jsonb;
begin
 update public.demo_scenarios set state=next_state,version=version+1 where demo_scenarios.token_hash=$1 and version=expected_version and expires_at>now();
 if not found then return false; end if;
 for sub in select * from jsonb_array_elements(next_state->'submissions') loop
 insert into public.demo_receipts(id,token_hash,candidate,reference,digest) values((sub->>'id')::uuid,$1,sub->>'candidateId',sub->>'reference',sub->>'digest') on conflict(id) do nothing;
 end loop;
 return true;
end;
$$;
revoke all on function public.create_demo_scenario(text,jsonb),public.load_demo_scenario(text),public.save_demo_scenario(text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.create_demo_scenario(text,jsonb),public.load_demo_scenario(text),public.save_demo_scenario(text,integer,jsonb) to service_role;
