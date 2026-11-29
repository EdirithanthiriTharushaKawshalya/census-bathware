-- Included by authorization.sql inside its rolled-back transaction.
reset role;
insert into auth.users(id,email,email_confirmed_at) values
 ('f0000000-0000-4000-8000-000000000001','admin-credit@example.invalid',now()),
 ('f0000000-0000-4000-8000-000000000002','accounts-credit@example.invalid',now());
insert into public.profiles(id,full_name,role,active) values
 ('f0000000-0000-4000-8000-000000000001','Credit Admin','admin',true),
 ('f0000000-0000-4000-8000-000000000002','Credit Accounts','accounts',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('f0000000-0000-4000-8000-000000000003','registered@example.invalid','{"registration":"customer","full_name":"New Buyer","shop_name":"New Shop","phone":"0111234567","address":"123 Test Road","role":"admin","active":true}'),
 ('f0000000-0000-4000-8000-000000000004','rejected@example.invalid','{"registration":"customer","full_name":"Rejected Buyer","shop_name":"Rejected Shop","phone":"0111234567","address":"123 Test Road"}');
select pg_temp.assert_true((select role='customer' and not active from public.profiles where id='f0000000-0000-4000-8000-000000000003'),'registration ignores attacker role and active metadata');
select pg_temp.assert_true((select not approved from public.customers where user_id='f0000000-0000-4000-8000-000000000003'),'registration starts unapproved');
select id as new_customer from public.customers where user_id='f0000000-0000-4000-8000-000000000003' \gset
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
select pg_temp.assert_true((select count(*)=0 from public.variants),'pending signup cannot read prices');
select pg_temp.assert_true((select count(*)=0 from public.orders),'pending signup cannot read orders');
select pg_temp.denied($q$select public.review_account(auth.uid(),'approved','Self approval')$q$,'customer cannot approve themself');
select pg_temp.denied('select public.collections_report(current_date,current_date)','pending customer cannot read finance reports');
select pg_temp.assert_true((select count(*)=1 from public.account_requests),'applicants can read only their own request');
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
select pg_temp.denied($q$select public.review_account('f0000000-0000-4000-8000-000000000003','approved','Accounts approval')$q$,'accounts cannot approve registrations');
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000001',true);
select public.review_account('f0000000-0000-4000-8000-000000000004','rejected','Business details not accepted');
select public.review_account('f0000000-0000-4000-8000-000000000003','approved','Business details verified');
select pg_temp.denied($q$select public.review_account('f0000000-0000-4000-8000-000000000003','rejected','Repeated decision')$q$,'review cannot overwrite completed decision');
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
select pg_temp.assert_true(public.can_catalogue(),'approved signup can access catalogue');
select pg_temp.denied(format('select public.set_customer_credit(%L,true,100000,30,''Self credit approval'')',:'new_customer'),'customer cannot grant credit');
select pg_temp.denied(format('select public.submit_order(%L,''[{"variant_id":"d0000000-0000-4000-8000-000000000001","quantity":1}]'',gen_random_uuid(),null,''credit'','''')',:'new_customer'),'credit orders require approved credit');
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
select public.set_customer_credit(:'new_customer',true,150000,30,'Verified thirty day terms');
reset role;
update public.variants set price_minor=10000 where id='d0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
select public.submit_order(:'new_customer','[{"variant_id":"d0000000-0000-4000-8000-000000000001","quantity":10}]',gen_random_uuid(),null,'credit','Credit test') as credit_order \gset
select public.submit_order(:'new_customer','[{"variant_id":"d0000000-0000-4000-8000-000000000001","quantity":10}]',gen_random_uuid(),null,'credit','Second credit test') as second_credit_order \gset
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
select public.issue_invoice(:'credit_order',gen_random_uuid()) as credit_invoice \gset
select pg_temp.assert_true((select terms='credit' and due_on=current_date+30 from public.invoices where id=:'credit_invoice'),'credit invoice snapshots repayment period');
select pg_temp.assert_true(public.issue_invoice(:'credit_order',gen_random_uuid())=:'credit_invoice'::uuid,'credit invoice retry does not consume credit twice');
select pg_temp.denied(format('select public.issue_invoice(%L,gen_random_uuid())',:'second_credit_order'),'unpaid exposure blocks invoice above credit limit');
select public.record_payment(:'credit_invoice',50000,'cheque',current_date,'CREDIT-CHEQUE','Bank',current_date,'Pending settlement',gen_random_uuid()) as credit_cheque \gset
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'credit_outstanding_minor')::bigint=100000,'pending cheque does not reduce credit outstanding');
select pg_temp.denied(format('select public.issue_invoice(%L,gen_random_uuid())',:'second_credit_order'),'pending cheque does not release credit limit');
select public.correct_payment(:'credit_cheque','cleared','Bank confirmed clearance');
select public.issue_invoice(:'second_credit_order',gen_random_uuid()) as second_credit_invoice \gset
select pg_temp.assert_true((public.sales_report(current_date,current_date)->>'credit_sales_minor')::bigint=200000,'credit sales include both issued credit invoices');
select pg_temp.assert_true((public.sales_report(current_date,current_date)->>'cash_sales_minor')::bigint=0,'void cash invoice excluded from cash sales');
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'cheque_received_minor')::bigint=50000,'cleared cheque included in separate cheque receipt summary');
select public.record_payment(:'credit_invoice',20000,'cash',current_date,null,null,null,'Cash instalment',gen_random_uuid()) as cash_instalment \gset
select public.record_payment(:'credit_invoice',10000,'bank',current_date,null,null,null,'Bank instalment',gen_random_uuid());
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'cash_received_minor')::bigint=20000,'cash receipt classified independently of credit terms');
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'bank_received_minor')::bigint=10000,'bank receipts separately classified');
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'credit_outstanding_minor')::bigint=120000,'partial credit settlements reconcile exactly');
select pg_temp.assert_true((public.collections_report(current_date-2,current_date-1)->>'cash_received_minor')::bigint=0,'receipt dates obey selected range');
select pg_temp.assert_true((public.collections_report(current_date-2,current_date-1)->>'credit_outstanding_minor')::bigint=120000,'current debt remains independent of date filter');
select public.correct_payment(:'cash_instalment','void','Reverse incorrect cash instalment');
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'cash_received_minor')::bigint=0,'void payment disappears from cash received');
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'credit_outstanding_minor')::bigint=140000,'void payment restores credit debt');
reset role;
update public.invoices set due_on=current_date-1 where id=:'second_credit_invoice';
set local role authenticated;
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'overdue_credit_minor')::bigint=100000,'overdue credit uses due date and unpaid balance');
select public.void_invoice(:'second_credit_invoice','Incorrect second credit invoice');
select pg_temp.assert_true((public.sales_report(current_date,current_date)->>'credit_sales_minor')::bigint=100000,'void invoice removed from credit sales');
select pg_temp.assert_true((public.collections_report(current_date,current_date)->>'overdue_credit_minor')::bigint=0,'void invoice removed from overdue credit');
select public.set_customer_credit(:'new_customer',false,150000,30,'Suspend further credit purchases');
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
select pg_temp.denied(format('select public.submit_order(%L,''[{"variant_id":"d0000000-0000-4000-8000-000000000001","quantity":1}]'',gen_random_uuid(),null,''credit'','''')',:'new_customer'),'suspended credit blocks new credit orders');
select pg_temp.denied('select public.sales_report_base(current_date,current_date)','internal sales report is not exposed');
select pg_temp.denied('select public.collections_report_base(current_date,current_date)','internal collections report is not exposed');
reset role;
select pg_temp.assert_true((select count(*)=2 from public.audit_records where action in ('account.approved','account.rejected')),'account review decisions audited');
