-- REVIEW ONLY: restricted membership receipt retention; not part of migrations.
-- No source data is read, copied, updated, deleted, or charged by this file.
-- Deploy only after approved field/retention review, isolated tests and separate rollout authorization.
begin;
create schema gallaspy_retained_finance;
revoke all on schema gallaspy_retained_finance from public,anon,authenticated,service_role;

-- Receipt case is a pseudonymous deletion request ID, not the Auth user ID.
-- Separate from active account rows; approved_by is an accountable staff reference.
-- No default period, no automatic purge: staff must review on the specified date.
create table gallaspy_retained_finance.membership_receipt_cases (
  case_id uuid primary key,
  approved_by uuid not null,
  lawful_purpose text not null check (lawful_purpose in ('accounting_tax','transaction_dispute','legal_obligation')),
  captured_at timestamptz not null default clock_timestamp(),
  review_on date not null,
  check (review_on > (captured_at at time zone 'America/New_York')::date),
  check (case_id <> approved_by)
);

-- Explicitly typed accounting fields, no email, full name, address, card ID,
-- auth ID, bearer token, error payload or arbitrary JSON.
create table gallaspy_retained_finance.membership_receipts (
  case_id uuid not null references gallaspy_retained_finance.membership_receipt_cases(case_id) on delete restrict,
  source_kind text not null check(source_kind in ('initiation_payment','subscription_payment')),
  source_payment_id uuid not null,
  square_payment_id text not null unique check(length(btrim(square_payment_id)) between 1 and 200),
  square_invoice_id text check(square_invoice_id is null or length(btrim(square_invoice_id)) between 1 and 200),
  plan text not null check(plan in ('monthly','annual')),
  amount_cents integer not null check(amount_cents > 0),
  currency text not null check(currency='USD'),
  refunded_amount_cents integer not null check(refunded_amount_cents>=0 and refunded_amount_cents<=amount_cents),
  provider_state text not null check(provider_state in ('completed','partially_refunded','refunded')),
  paid_at timestamptz not null,
  provider_verified_at timestamptz not null check(provider_verified_at>=paid_at),
  billing_period_start timestamptz,
  billing_period_end timestamptz,
  primary key(case_id,source_kind,source_payment_id),
  unique(case_id,square_payment_id),
  unique(source_kind,source_payment_id),
  check ((source_kind<>'initiation_payment') or (plan='monthly' and amount_cents=25000)),
  check ((billing_period_start is null and billing_period_end is null) or
    (billing_period_start is not null and billing_period_end is not null and billing_period_end>billing_period_start)),
  check ((provider_state='completed' and refunded_amount_cents=0) or
    (provider_state='partially_refunded' and refunded_amount_cents>0 and refunded_amount_cents<amount_cents) or
    (provider_state='refunded' and refunded_amount_cents=amount_cents))
);
create table gallaspy_retained_finance.membership_receipt_refunds (
  case_id uuid not null,
  square_payment_id text not null,
  square_refund_id text primary key check(length(btrim(square_refund_id)) between 1 and 200),
  refund_amount_cents integer not null check(refund_amount_cents>0),
  currency text not null check(currency='USD'),
  refunded_at timestamptz not null,
  foreign key(case_id,square_payment_id) references gallaspy_retained_finance.membership_receipts(case_id,square_payment_id) on delete restrict
);
create index membership_receipt_refunds_payment_idx on gallaspy_retained_finance.membership_receipt_refunds(case_id,square_payment_id);

-- The receipt report only checks archived refund arithmetic, not provider
-- reconciliation, proof of ownership, completeness, or permission to delete.
create view gallaspy_retained_finance.membership_receipt_balance_review with (security_invoker=true) as
select p.case_id,p.source_kind,p.source_payment_id,p.amount_cents,p.refunded_amount_cents,
       coalesce(sum(r.refund_amount_cents),0) as archived_refund_total_cents,
       p.refunded_amount_cents=coalesce(sum(r.refund_amount_cents),0) as refund_totals_match
from gallaspy_retained_finance.membership_receipts p
left join gallaspy_retained_finance.membership_receipt_refunds r
  on r.case_id=p.case_id and r.square_payment_id=p.square_payment_id
group by p.case_id,p.source_kind,p.source_payment_id,p.amount_cents,p.refunded_amount_cents;

-- Internal database-owner review only. Do not expose this schema through the
-- Data API or create a public RPC until a separately reviewed staff adapter exists.
alter table gallaspy_retained_finance.membership_receipt_cases enable row level security;
alter table gallaspy_retained_finance.membership_receipts enable row level security;
alter table gallaspy_retained_finance.membership_receipt_refunds enable row level security;
revoke all on all tables in schema gallaspy_retained_finance from public,anon,authenticated,service_role;
commit;
