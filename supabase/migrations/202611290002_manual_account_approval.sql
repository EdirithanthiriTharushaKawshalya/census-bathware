create or replace function public.review_account(p_user_id uuid,p_status text,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.account_requests;
begin
  if not public.has_role(array['admin']::public.app_role[]) then raise exception 'Access denied'; end if;
  if p_status is null or p_status not in ('approved','rejected') or p_reason is null or length(trim(p_reason)) not between 5 and 2000 then raise exception 'Choose a decision and provide a reason'; end if;
  select * into previous from public.account_requests where user_id=p_user_id for update;
  if not found then raise exception 'Registration not found'; end if;
  if previous.status<>'pending' then raise exception 'Registration already reviewed'; end if;
  update public.profiles set active=(p_status='approved') where id=p_user_id and role='customer';
  if not found then raise exception 'Customer profile not found'; end if;
  -- Allow older pending registrations to sign in after manual approval.
  if p_status='approved' then
    update auth.users set email_confirmed_at=now()
      where id=p_user_id and email_confirmed_at is null;
  end if;
  update public.customers set approved=(p_status='approved') where user_id=p_user_id;
  update public.account_requests set status=p_status,reason=trim(p_reason),reviewed_by=auth.uid(),reviewed_at=now() where user_id=p_user_id;
  insert into public.audit_records(actor_id,action,entity_id,before_data,after_data)
    values(auth.uid(),'account.'||p_status,p_user_id,to_jsonb(previous),jsonb_build_object('reason',trim(p_reason)));
  return p_user_id;
end $$;
