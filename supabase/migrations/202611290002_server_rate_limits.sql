-- Atomic distributed abuse controls. Only the trusted application backend can consume these limits.
create table public.server_rate_limits (
 key text primary key,
 count integer not null check(count>=0),
 expires_at timestamptz not null
);
alter table public.server_rate_limits enable row level security;
revoke all on public.server_rate_limits from public, anon, authenticated;
create function public.consume_server_limit(limit_key text,max_count integer,window_seconds integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare used integer;
begin
 if length(limit_key)>160 or max_count<1 or max_count>10000 or window_seconds<1 or window_seconds>86400 then raise exception 'Invalid limit'; end if;
 insert into public.server_rate_limits as r(key,count,expires_at)
 values(limit_key,1,clock_timestamp()+make_interval(secs=>window_seconds))
 on conflict(key) do update set
 count=case when r.expires_at<=clock_timestamp() then 1 else r.count+1 end,
 expires_at=case when r.expires_at<=clock_timestamp() then excluded.expires_at else r.expires_at end
 returning count into used;
 return used<=max_count;
end;
$$;
revoke all on function public.consume_server_limit(text,integer,integer) from public, anon, authenticated;
grant execute on function public.consume_server_limit(text,integer,integer) to service_role;
