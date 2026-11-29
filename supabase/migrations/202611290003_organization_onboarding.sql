-- Multi-company onboarding: public registration does not create issuer/recruiter privileges.
-- Only a backend upload processor may register scanned, private evidence receipts.
create table public.private_upload_receipts (
 id uuid primary key default gen_random_uuid(),
 uploader_id uuid not null references public.profiles(id),
 private_path text not null unique,
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 purpose text not null check(purpose in ('organization-evidence','issued-offer','candidate-submission','fraud-evidence')),
 scan_status text not null default 'Pending' check(scan_status in ('Pending','Clean','Rejected')),
 created_at timestamptz not null default now()
);
alter table public.private_upload_receipts enable row level security;
revoke all on public.private_upload_receipts from public,anon,authenticated;

alter table public.organizations add column verification_state text not null default 'Pending' check(verification_state in ('Pending','Approved','Rejected'));
alter table public.organizations add column review_reason text;
update public.organizations set verification_state='Approved' where approved;
alter table public.organizations add constraint organization_state_consistent check(approved=(verification_state='Approved'));
create unique index unique_org_evidence on public.organizations(evidence_path);
create index organization_review_queue on public.organizations(verification_state);
-- Platform-admin privileges require a provider-verified MFA session, not profile metadata.
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(select 1 from public.platform_admins where user_id=auth.uid());
$$;
-- A company requester sees its application; another recruiter cannot browse companies/people.
drop policy relevant_org on public.organizations;
create policy relevant_org on public.organizations for select to authenticated using(
 requested_by=auth.uid() or public.is_admin() or exists(
 select 1 from public.memberships m where m.organization_id=organizations.id and m.user_id=auth.uid() and m.approved
 ));

create function public.request_organization(company_name text,evidence_receipt uuid,requested_role text)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt public.private_upload_receipts; existing uuid; result uuid;
begin
 if auth.uid() is null or requested_role not in ('issuer','recruiter') or length(trim(company_name))<2 or length(company_name)>160 then raise exception 'Invalid application'; end if;
 -- Serialize retries by applicant; receipt ownership and scan results come from server records.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select * into receipt from public.private_upload_receipts where id=evidence_receipt and uploader_id=auth.uid() and purpose='organization-evidence' and scan_status='Clean';
 if receipt.id is null or not exists(select 1 from storage.objects where bucket_id='offer-documents' and name=receipt.private_path) then raise exception 'Private evidence is not ready'; end if;
 select id into existing from public.organizations where evidence_path=receipt.private_path and requested_by=auth.uid();
 if existing is not null then return existing; end if;
 insert into public.organizations(name,requested_by,evidence_path) values(trim(company_name),auth.uid(),receipt.private_path) returning id into result;
 insert into public.memberships(organization_id,user_id,role) values(result,auth.uid(),requested_role);
 insert into public.audit_events(actor_id,action,object_id,outcome) values(auth.uid(),'Organization requested',result,'Pending approval');
 return result;
end;
$$;

create function public.review_organization(organization uuid,approve boolean,reason text)
returns void language plpgsql security definer set search_path='' as $$
declare org public.organizations;
begin
 if not public.is_admin() then raise exception 'Forbidden'; end if;
 if reason is null or length(trim(reason))<12 or length(reason)>2000 then raise exception 'A review reason is required'; end if;
 select * into org from public.organizations where id=organization for update;
 if org.id is null or org.requested_by=auth.uid() then raise exception 'Forbidden'; end if;
 if org.verification_state<>'Pending' then raise exception 'Application already reviewed'; end if;
 update public.organizations set approved=approve,verification_state=case when approve then 'Approved' else 'Rejected' end,approved_by=auth.uid(),approved_at=now(),review_reason=trim(reason) where id=organization;
 -- Only the original applicant's requested membership is included in this approval.
 update public.memberships set approved=approve,approved_by=auth.uid() where organization_id=organization and user_id=org.requested_by;
 insert into public.audit_events(actor_id,action,object_id,outcome) values(auth.uid(),'Organization reviewed',organization,case when approve then 'Approved' else 'Rejected' end);
end;
$$;
revoke all on function public.request_organization(text,uuid,text),public.review_organization(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.request_organization(text,uuid,text),public.review_organization(uuid,boolean,text) to authenticated;
