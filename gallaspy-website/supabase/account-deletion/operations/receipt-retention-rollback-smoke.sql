-- SYNTHETIC ONLY: run with receipt-retention-review.sql in a single transaction, then rollback.
do $test$ declare role_name text; rel text; begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(role_name,'gallaspy_retained_finance','USAGE') then raise exception 'schema access exposed'; end if;
    foreach rel in array array['membership_receipt_cases','membership_receipts','membership_receipt_refunds','membership_receipt_balance_review'] loop
      if has_table_privilege(role_name,'gallaspy_retained_finance.'||rel,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'table access exposed'; end if;
    end loop;
  end loop;
end $test$;
insert into gallaspy_retained_finance.membership_receipt_cases(case_id,approved_by,lawful_purpose,review_on) values
('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000099','accounting_tax',current_date+30),
('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000099','accounting_tax',current_date+30);
insert into gallaspy_retained_finance.membership_receipts(case_id,source_kind,source_payment_id,square_payment_id,plan,amount_cents,currency,refunded_amount_cents,provider_state,paid_at,provider_verified_at) values
('10000000-0000-4000-8000-000000000001','initiation_payment','20000000-0000-4000-8000-000000000001','synthetic-initiation','monthly',25000,'USD',0,'completed',now()-interval '1 day',now()),
('10000000-0000-4000-8000-000000000001','subscription_payment','20000000-0000-4000-8000-000000000002','synthetic-dues','annual',100000,'USD',10000,'partially_refunded',now()-interval '1 day',now());
do $test$ begin
  if (select refund_totals_match from gallaspy_retained_finance.membership_receipt_balance_review where source_kind='subscription_payment') is distinct from false then
    raise exception 'missing refund not detected';
  end if;
  begin
    insert into gallaspy_retained_finance.membership_receipt_refunds values ('10000000-0000-4000-8000-000000000002','synthetic-dues','synthetic-wrong-case',10000,'USD',now());
    raise exception 'cross-case refund accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into gallaspy_retained_finance.membership_receipts(case_id,source_kind,source_payment_id,square_payment_id,plan,amount_cents,currency,refunded_amount_cents,provider_state,paid_at,provider_verified_at) values
    ('10000000-0000-4000-8000-000000000002','subscription_payment','20000000-0000-4000-8000-000000000003','synthetic-dues','annual',100000,'USD',0,'completed',now(),now());
    raise exception 'duplicate provider receipt accepted';
  exception when unique_violation then null; end;
  begin
    insert into gallaspy_retained_finance.membership_receipt_cases(case_id,approved_by,lawful_purpose,review_on) values
    ('10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000099','accounting_tax',current_date-1);
    raise exception 'past retention review date accepted';
  exception when check_violation then null; end;
end $test$;
insert into gallaspy_retained_finance.membership_receipt_refunds values
('10000000-0000-4000-8000-000000000001','synthetic-dues','synthetic-refund',10000,'USD',now());
do $test$ begin
  if (select count(*) from gallaspy_retained_finance.membership_receipt_balance_review where refund_totals_match)<>2 then raise exception 'expected refund reconciliation did not pass'; end if;
  begin
    delete from gallaspy_retained_finance.membership_receipt_cases where case_id='10000000-0000-4000-8000-000000000001';
    raise exception 'case removal cascaded to retained receipts';
  exception when foreign_key_violation then null; end;
end $test$;
select 'PASS: synthetic receipt isolation, explicit review date, duplicate receipt rejection, cross-case refund rejection, refund arithmetic, restrictive parent relationships' as result;
rollback;
