-- Platform persona roles for real Supabase Auth accounts.
-- Ordinary registration still creates only a candidate profile (the
-- register_candidate trigger inserts no role); a role is assigned only by a
-- platform admin through set_profile_role, never from signup metadata.
-- Apply with supabase db push (operator-authenticated CLI) or the dashboard
-- SQL editor. Read-only API tokens cannot apply migrations.
alter table public.profiles add column role text not null default 'candidate'
  check (role in ('candidate','recruiter','issuer','reviewer','coordinator'));

create function public.set_profile_role(target uuid, new_role text) returns void language plpgsql security definer set search_path='' as $$
 begin
  if not public.is_admin() then raise exception 'Forbidden'; end if;
  if new_role is null or new_role not in ('candidate','recruiter','issuer','reviewer','coordinator') then raise exception 'Invalid role'; end if;
  update public.profiles set role=new_role where id=target;
  if not found then raise exception 'Profile not found'; end if;
  insert into public.audit_events(actor_id,candidate_id,action,outcome) values(auth.uid(),target,'Role assigned: '||new_role,'Success');
 end;
$$;
grant execute on function public.set_profile_role(uuid, text) to authenticated;
