-- Revoke default PUBLIC/anon execution on admin-only role RPC and cache auth.uid() in RLS policies.
revoke all on function public.set_profile_role(uuid, text) from public, anon;
grant execute on function public.set_profile_role(uuid, text) to authenticated;

alter policy self_profile on public.profiles
  using (id = (select auth.uid()) or public.is_admin());

alter policy relevant_org on public.organizations
  using (
    requested_by = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.memberships m
      where m.organization_id = organizations.id
        and m.user_id = (select auth.uid())
        and m.approved
    )
  );

alter policy self_membership on public.memberships
  using (user_id = (select auth.uid()) or public.is_admin());

alter policy offer_owner on public.issued_offers
  using (candidate_id = (select auth.uid()) or public.issuer_member(issuer_id) or public.is_admin());

alter policy document_owner on public.submitted_documents
  using (
    candidate_id = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.issued_offers o
      where o.id = submitted_documents.offer_id
        and public.issuer_member(o.issuer_id)
    )
  );

alter policy request_participant on public.access_requests
  using (candidate_id = (select auth.uid()) or recruiter_id = (select auth.uid()));

alter policy grant_owner on public.consent_grants
  using (candidate_id = (select auth.uid()));

alter policy report_subject on public.fraud_reports
  using (
    subject_id = (select auth.uid())
    or reporter_id = (select auth.uid())
    or public.is_admin()
    or public.issuer_member(organization_id)
  );

alter policy appeal_subject on public.appeals
  using (subject_id = (select auth.uid()) or public.is_admin());

alter policy restriction_private on public.restricted_entries
  using (subject_id = (select auth.uid()) or public.is_admin());

alter policy own_audit on public.audit_events
  using (candidate_id = (select auth.uid()) or public.is_admin());
