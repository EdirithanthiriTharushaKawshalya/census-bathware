-- Public registration never grants an active role. Only an existing admin can approve it.
create table public.account_requests (
  user_id uuid primary key references public.profiles(id),
  email text not null, status text not null default 'pending' check(status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  reason text not null default '', created_at timestamptz not null default now()
);
alter table public.account_requests enable row level security;
revoke all on public.account_requests from anon,authenticated;
grant select on public.account_requests to authenticated;
create policy requests_read on public.account_requests for select to authenticated
  using(user_id=auth.uid() or public.has_role(array['admin']::public.app_role[]));

create function public.register_customer() returns trigger language plpgsql security definer set search_path='' as $$
begin
  -- Staff created through trusted provisioning have no registration marker.
  if new.raw_user_meta_data->>'registration' is distinct from 'customer' then return new; end if;
  if length(trim(coalesce(new.raw_user_meta_data->>'full_name',''))) not between 2 and 150
    or length(trim(coalesce(new.raw_user_meta_data->>'shop_name',''))) not between 2 and 200
    or length(trim(coalesce(new.raw_user_meta_data->>'phone',''))) not between 5 and 40
    or length(trim(coalesce(new.raw_user_meta_data->>'address',''))) not between 5 and 1000 then
    raise exception 'Provide your name, business, phone and address';
  end if;
  insert into public.profiles(id,full_name,role,active)
    values(new.id,trim(new.raw_user_meta_data->>'full_name'),'customer',false);
  insert into public.customers(user_id,shop_name,phone,address,approved)
    values(new.id,trim(new.raw_user_meta_data->>'shop_name'),trim(new.raw_user_meta_data->>'phone'),trim(new.raw_user_meta_data->>'address'),false);
  insert into public.account_requests(user_id,email) values(new.id,new.email);
  return new;
end $$;
revoke execute on function public.register_customer() from public,anon,authenticated;
create trigger customer_registration after insert on auth.users for each row execute function public.register_customer();

create function public.review_account(p_user_id uuid,p_status text,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.account_requests;
begin
  if not public.has_role(array['admin']::public.app_role[]) then raise exception 'Access denied'; end if;
  if p_status is null or p_status not in ('approved','rejected') or p_reason is null or length(trim(p_reason)) not between 5 and 2000 then raise exception 'Choose a decision and provide a reason'; end if;
  select * into previous from public.account_requests where user_id=p_user_id for update;
  if not found then raise exception 'Registration not found'; end if;
  if previous.status<>'pending' then raise exception 'Registration already reviewed'; end if;
  if not exists(select 1 from auth.users where id=p_user_id and email_confirmed_at is not null) and p_status='approved' then raise exception 'Customer must confirm their email before approval'; end if;
  update public.profiles set active=(p_status='approved') where id=p_user_id and role='customer';
  if not found then raise exception 'Customer profile not found'; end if;
  update public.customers set approved=(p_status='approved') where user_id=p_user_id;
  update public.account_requests set status=p_status,reason=trim(p_reason),reviewed_by=auth.uid(),reviewed_at=now() where user_id=p_user_id;
  insert into public.audit_records(actor_id,action,entity_id,before_data,after_data)
    values(auth.uid(),'account.'||p_status,p_user_id,to_jsonb(previous),jsonb_build_object('reason',trim(p_reason)));
  return p_user_id;
end $$;

alter table public.customers add column credit_enabled boolean not null default false,
  add column credit_limit_minor bigint not null default 0 check(credit_limit_minor between 0 and 900000000000000),
  add column credit_days integer not null default 30 check(credit_days between 1 and 365);
alter table public.invoices add column terms text not null default 'cash' check(terms in ('cash','credit')),
  add column due_on date;
update public.invoices i set terms=o.terms from public.orders o where o.id=i.order_id;
-- Historical credit due dates stay unknown until explicitly agreed; do not invent overdue debt.

create function public.check_order_credit() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.terms='credit' and not exists(select 1 from public.customers where id=new.customer_id and approved and credit_enabled) then
    raise exception 'Trade credit is not approved for this customer. Contact accounts or choose cash terms';
  end if;
  return new;
end $$;
revoke execute on function public.check_order_credit() from public,anon,authenticated;
create trigger order_credit_approval before insert on public.orders for each row execute function public.check_order_credit();

create function public.set_customer_credit(p_customer_id uuid,p_enabled boolean,p_limit_minor bigint,p_days integer,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous public.customers;
begin
  if not public.has_role(array['admin','accounts','management']::public.app_role[]) then raise exception 'Access denied'; end if;
  if p_enabled is null or p_limit_minor is null or p_limit_minor not between 0 and 900000000000000 or p_days is null or p_days not between 1 and 365
    or (p_enabled and p_limit_minor=0) or p_reason is null or length(trim(p_reason)) not between 5 and 2000 then raise exception 'Provide valid credit terms and a reason'; end if;
  select * into previous from public.customers where id=p_customer_id and approved for update;
  if not found then raise exception 'Approved customer not found'; end if;
  update public.customers set credit_enabled=p_enabled,credit_limit_minor=p_limit_minor,credit_days=p_days where id=p_customer_id;
  insert into public.audit_records(actor_id,action,entity_id,before_data,after_data)
    values(auth.uid(),'customer.credit',p_customer_id,to_jsonb(previous),jsonb_build_object('enabled',p_enabled,'limit_minor',p_limit_minor,'days',p_days,'reason',trim(p_reason)));
  return p_customer_id;
end $$;

create or replace function public.issue_invoice(p_order_id uuid,p_key uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare o public.orders; c public.customers; result uuid; exposure numeric;
begin
  if not public.has_role(array['office','accounts','management','admin']::public.app_role[]) then raise exception 'Access denied'; end if;
  select * into o from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  select id into result from public.invoices where order_id=p_order_id;
  if result is not null then return result; end if;
  select * into c from public.customers where id=o.customer_id for update;
  if not c.approved then raise exception 'Customer is not approved'; end if;
  if o.terms='credit' then
    if not c.credit_enabled then raise exception 'Trade credit must first be approved by accounts or an administrator'; end if;
    select coalesce(sum(i.total_minor-coalesce((select sum(p.amount_minor) from public.payments p where p.invoice_id=i.id and p.state='cleared'),0)),0)
      into exposure from public.invoices i where i.customer_id=c.id and i.state='issued';
    if exposure+o.total_minor>c.credit_limit_minor then raise exception 'Customer credit limit exceeded; collect payment or review their limit'; end if;
  end if;
  insert into public.invoices(order_id,customer_id,issued_by,total_minor,idempotency_key,terms,due_on)
    values(o.id,o.customer_id,auth.uid(),o.total_minor,p_key,o.terms,current_date+case when o.terms='credit' then c.credit_days else 0 end) returning id into result;
  insert into public.invoice_lines(invoice_id,order_line_id,sku,description,quantity,unit_price_minor)
    select result,id,sku,description,quantity,unit_price_minor from public.order_lines where order_id=o.id;
  insert into public.audit_records(actor_id,action,entity_id,after_data)
    select auth.uid(),'invoice.issued',result,to_jsonb(i) from public.invoices i where id=result;
  return result;
end $$;

-- Preserve the established reports and add database-wide summaries (never totals of a paginated UI).
alter function public.sales_report(date,date) rename to sales_report_base;
revoke execute on function public.sales_report_base(date,date) from public,anon,authenticated;
create function public.sales_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; summary jsonb;
begin
  result:=public.sales_report_base(p_from,p_to);
  select jsonb_build_object(
    'cash_sales_minor',coalesce(sum(i.total_minor) filter(where i.terms='cash'),0)::text,
    'credit_sales_minor',coalesce(sum(i.total_minor) filter(where i.terms='credit'),0)::text
  ) into summary from public.invoices i join public.orders o on o.id=i.order_id
    where i.state='issued' and i.issued_at>=p_from::timestamptz and i.issued_at<(p_to+1)::timestamptz
    and public.can_customer(i.customer_id) and (public.current_role()<>'rep' or o.rep_id=auth.uid());
  return result||summary;
end $$;
alter function public.collections_report(date,date) rename to collections_report_base;
revoke execute on function public.collections_report_base(date,date) from public,anon,authenticated;
create function public.collections_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; receipts jsonb; debt jsonb;
begin
  result:=public.collections_report_base(p_from,p_to);
  select jsonb_build_object(
    'cash_received_minor',coalesce(sum(p.amount_minor) filter(where p.method='cash'),0)::text,
    'bank_received_minor',coalesce(sum(p.amount_minor) filter(where p.method='bank'),0)::text,
    'cheque_received_minor',coalesce(sum(p.amount_minor) filter(where p.method='cheque'),0)::text
  ) into receipts from public.payments p join public.invoices i on i.id=p.invoice_id
    where i.state='issued' and p.state='cleared' and p.paid_on between p_from and p_to;
  with ledger as (
    select i.*,i.total_minor-coalesce((select sum(p.amount_minor) from public.payments p where p.invoice_id=i.id and p.state='cleared'),0) balance
    from public.invoices i where i.state='issued'
  ) select jsonb_build_object(
    'credit_outstanding_minor',coalesce(sum(balance) filter(where terms='credit'),0)::text,
    'cash_outstanding_minor',coalesce(sum(balance) filter(where terms='cash'),0)::text,
    'overdue_credit_minor',coalesce(sum(balance) filter(where terms='credit' and due_on<current_date),0)::text
  ) into debt from ledger;
  return result||receipts||debt;
end $$;
revoke execute on function public.review_account(uuid,text,text),public.set_customer_credit(uuid,boolean,bigint,integer,text),public.sales_report(date,date),public.collections_report(date,date) from public,anon;
grant execute on function public.review_account(uuid,text,text),public.set_customer_credit(uuid,boolean,bigint,integer,text),public.sales_report(date,date),public.collections_report(date,date) to authenticated;
