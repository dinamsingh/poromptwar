-- Private-product schema. Demo is a separate synthetic-only SQLite deployment.
-- Apply with supabase db push. No service key is ever sent to the browser.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Candidate',
 request_code uuid not null unique default gen_random_uuid(),
 created_at timestamptz not null default now()
);
create table public.platform_admins (user_id uuid primary key references public.profiles(id));
create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null,
 requested_by uuid not null references public.profiles(id), evidence_path text not null,
 approved boolean not null default false, approved_by uuid references public.profiles(id), approved_at timestamptz,
 check ((approved and approved_by is not null and approved_at is not null) or not approved)
);
create table public.memberships (
 organization_id uuid references public.organizations(id), user_id uuid references public.profiles(id),
 role text not null check(role in ('issuer','recruiter')), approved boolean not null default false,
 approved_by uuid references public.profiles(id), primary key(organization_id,user_id),
 check(not approved or approved_by is not null)
);
create table public.issued_offers (
 id uuid primary key default gen_random_uuid(), issuer_id uuid not null references public.organizations(id),
 candidate_id uuid not null references public.profiles(id), reference text not null unique, role text not null,
 ctc bigint not null check(ctc>=0), fixed bigint not null check(fixed>=0), variable bigint not null check(variable>=0),
 valid_until timestamptz not null, original_path text not null unique, original_sha256 text not null check(original_sha256 ~ '^[a-f0-9]{64}$'),
 verification text not null default 'Verified' check(verification in ('Pending Verification','Verified','Rejected','Expired')),
 lifecycle text not null default 'Offered' check(lifecycle in ('Offered','Accepted','Declined','Withdrawn','Joined')),
 created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(),
 check(ctc=fixed+variable)
);
create table public.submitted_documents (
 id uuid primary key default gen_random_uuid(), candidate_id uuid not null references public.profiles(id),
 offer_id uuid references public.issued_offers(id), reference text not null, digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 private_path text not null unique, verification text not null default 'Pending Verification' check(verification in ('Pending Verification','Verified','Rejected','Expired')),
 reason text not null, evidence jsonb, created_at timestamptz not null default now(),
 unique(candidate_id,reference,digest)
);
create table public.access_requests (
 id uuid primary key default gen_random_uuid(), candidate_id uuid not null references public.profiles(id),
 recruiter_id uuid not null references public.profiles(id), created_at timestamptz not null default now(),
 unique(candidate_id,recruiter_id)
);
create table public.consent_grants (
 id uuid primary key default gen_random_uuid(), candidate_id uuid not null references public.profiles(id),
 offer_id uuid not null references public.issued_offers(id), recruiter_id uuid not null references public.profiles(id),
 fields text[] not null check(cardinality(fields)>0 and fields <@ array['existence','ctc','fixed','variable']::text[]),
 expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now()
);
create table public.fraud_reports (
 id uuid primary key default gen_random_uuid(), reporter_id uuid not null references public.profiles(id),
 subject_id uuid not null references public.profiles(id), subject_type text not null check(subject_type in ('candidate','recruiter','company')),
 organization_id uuid references public.organizations(id), evidence_path text not null,
 investigation text not null check(length(investigation)>=12), status text not null default 'Investigating' check(status in ('Investigating','Dismissed','Confirmed','Appealed','Overturned','Upheld')),
 decision_reason text, decided_by uuid references public.profiles(id), created_at timestamptz not null default now(),
 check(status='Investigating' or (length(decision_reason)>=12 and decided_by is not null))
);
create table public.appeals (
 id uuid primary key default gen_random_uuid(), report_id uuid not null references public.fraud_reports(id),
 subject_id uuid not null references public.profiles(id), reason text not null check(length(reason)>=12),
 outcome text check(outcome in ('Overturned','Upheld')), decision_reason text,
 decided_by uuid references public.profiles(id), created_at timestamptz not null default now()
);
create table public.restricted_entries (
 report_id uuid primary key references public.fraud_reports(id), subject_id uuid not null references public.profiles(id),
 active boolean not null default true, created_at timestamptz not null default now()
);
create table public.audit_events (
 id uuid primary key default gen_random_uuid(), actor_id uuid not null references public.profiles(id),
 candidate_id uuid references public.profiles(id), action text not null, object_id uuid, outcome text not null, created_at timestamptz not null default now()
);
create index offer_candidate on public.issued_offers(candidate_id);
create index offer_issuer on public.issued_offers(issuer_id);
create index submission_offer on public.submitted_documents(offer_id);
create index grant_lookup on public.consent_grants(recruiter_id,candidate_id,offer_id) where revoked_at is null;
create index audit_subject on public.audit_events(candidate_id,created_at desc);
create index report_org on public.fraud_reports(organization_id);

create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.platform_admins where user_id=auth.uid());
$$;
create function public.issuer_member(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id where m.user_id=auth.uid() and m.organization_id=org and m.role='issuer' and m.approved and o.approved);
$$;
create function public.recruiter_member() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id where m.user_id=auth.uid() and m.role='recruiter' and m.approved and o.approved);
$$;

-- Ordinary registration can only produce a candidate profile. No role from user metadata.
create function public.register_candidate() returns trigger language plpgsql security definer set search_path='' as $$
 begin insert into public.profiles(id) values(new.id); return new; end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.register_candidate();

do $$ declare t text; begin foreach t in array array['profiles','platform_admins','organizations','memberships','issued_offers','submitted_documents','access_requests','consent_grants','fraud_reports','appeals','restricted_entries','audit_events'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop; end $$;
create policy self_profile on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
create policy admin_rows on public.platform_admins for select to authenticated using(public.is_admin());
create policy relevant_org on public.organizations for select to authenticated using(requested_by=auth.uid() or public.issuer_member(id) or public.is_admin());
create policy self_membership on public.memberships for select to authenticated using(user_id=auth.uid() or public.is_admin());
-- Recruiters are deliberately absent. CTC access is only through projected RPC below.
create policy offer_owner on public.issued_offers for select to authenticated using(candidate_id=auth.uid() or public.issuer_member(issuer_id) or public.is_admin());
create policy document_owner on public.submitted_documents for select to authenticated using(candidate_id=auth.uid() or public.is_admin() or exists(select 1 from public.issued_offers o where o.id=offer_id and public.issuer_member(o.issuer_id)));
create policy request_participant on public.access_requests for select to authenticated using(candidate_id=auth.uid() or recruiter_id=auth.uid());
create policy grant_owner on public.consent_grants for select to authenticated using(candidate_id=auth.uid());
create policy report_subject on public.fraud_reports for select to authenticated using(subject_id=auth.uid() or reporter_id=auth.uid() or public.is_admin() or public.issuer_member(organization_id));
create policy appeal_subject on public.appeals for select to authenticated using(subject_id=auth.uid() or public.is_admin());
create policy restriction_private on public.restricted_entries for select to authenticated using(subject_id=auth.uid() or public.is_admin());
create policy own_audit on public.audit_events for select to authenticated using(candidate_id=auth.uid() or public.is_admin());

create function public.request_access(code uuid) returns jsonb language plpgsql security definer set search_path='' as $$
 declare candidate uuid; begin
 if not public.recruiter_member() then raise exception 'Forbidden'; end if;
 select id into candidate from public.profiles where request_code=code;
 if candidate is not null then
 insert into public.access_requests(candidate_id,recruiter_id) values(candidate,auth.uid()) on conflict do nothing;
 insert into public.audit_events(actor_id,candidate_id,action,outcome) values(auth.uid(),candidate,'Access requested','Request received');
 end if;
 return jsonb_build_object('status','Request received. Consent required.');
 end;
$$;
create function public.grant_access(offer uuid,recipient uuid,allowed_fields text[],expiry timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
 declare result uuid; begin
 if expiry<=now() or expiry>now()+interval '7 days' or not exists(select 1 from public.issued_offers o where o.id=offer and o.candidate_id=auth.uid() and o.verification='Verified' and exists(select 1 from public.organizations org where org.id=o.issuer_id and org.approved) and o.valid_until>now() and o.lifecycle not in ('Declined','Withdrawn') and exists(select 1 from public.access_requests r where r.candidate_id=auth.uid() and r.recruiter_id=recipient)) then raise exception 'Forbidden'; end if;
 update public.consent_grants set revoked_at=now() where candidate_id=auth.uid() and offer_id=offer and recruiter_id=recipient and revoked_at is null;
 insert into public.consent_grants(candidate_id,offer_id,recruiter_id,fields,expires_at) values(auth.uid(),offer,recipient,allowed_fields,expiry) returning id into result;
 insert into public.audit_events(actor_id,candidate_id,action,object_id,outcome) values(auth.uid(),auth.uid(),'Consent granted',result,'Success'); return result;
 end;
$$;
create function public.revoke_access(grant_id uuid) returns void language plpgsql security definer set search_path='' as $$
 begin
 update public.consent_grants set revoked_at=now() where id=grant_id and candidate_id=auth.uid();
 if not found then raise exception 'Forbidden'; end if;
 insert into public.audit_events(actor_id,candidate_id,action,object_id,outcome) values(auth.uid(),auth.uid(),'Consent revoked',grant_id,'Success');
 end;
$$;
create function public.read_shared_offer(candidate_code uuid) returns jsonb language plpgsql security definer set search_path='' as $$
 declare g public.consent_grants; o public.issued_offers; result jsonb; f text; begin
 if not public.recruiter_member() then raise exception 'Forbidden'; end if;
 select cg.* into g from public.consent_grants cg join public.profiles p on p.id=cg.candidate_id where p.request_code=candidate_code and cg.recruiter_id=auth.uid() and cg.revoked_at is null and cg.expires_at>now() order by cg.created_at desc limit 1;
 if g.id is null then return jsonb_build_object('status','Consent required'); end if;
 select * into o from public.issued_offers where id=g.offer_id and candidate_id=g.candidate_id;
 if o.id is null or not exists(select 1 from public.organizations org where org.id=o.issuer_id and org.approved) or o.valid_until<=now() or o.verification<>'Verified' or o.lifecycle in ('Declined','Withdrawn') then return jsonb_build_object('status','No current offer'); end if;
 result=jsonb_build_object('status','Consent active');
 foreach f in array g.fields loop
 if f='existence' then result=result||jsonb_build_object('currentOffer',true);
 elsif f='ctc' then result=result||jsonb_build_object('ctc',jsonb_build_object('amount',o.ctc,'currency','INR','period','year'));
 elsif f='fixed' then result=result||jsonb_build_object('fixed',jsonb_build_object('amount',o.fixed,'currency','INR','period','year'));
 elsif f='variable' then result=result||jsonb_build_object('variable',jsonb_build_object('amount',o.variable,'currency','INR','period','year')); end if;
 end loop;
 insert into public.audit_events(actor_id,candidate_id,action,object_id,outcome) values(auth.uid(),g.candidate_id,'Scoped disclosure',g.id,'Success'); return result;
 end;
$$;
-- Provision first admin out of band; ordinary users have no table write privileges.
-- Issuance, moderation and private file writes remain closed until live service testing.
revoke all on all functions in schema public from public,anon,authenticated;
grant execute on function public.is_admin(),public.issuer_member(uuid),public.recruiter_member(),public.request_access(uuid),public.grant_access(uuid,uuid,text[],timestamptz),public.revoke_access(uuid),public.read_shared_offer(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('offer-documents','offer-documents',false,3145728,array['application/pdf']) on conflict(id) do nothing;
-- No client storage write/download policy: authorized server streaming must mediate access.
-- Other existing buckets are unaffected. This private bucket is deny-by-default.

-- Restrictive guard remains effective even if another bucket has broad permissive policies.
create policy offer_documents_server_only on storage.objects as restrictive for all to anon, authenticated using(bucket_id <> 'offer-documents') with check(bucket_id <> 'offer-documents');
