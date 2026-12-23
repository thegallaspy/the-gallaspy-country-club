-- Synthetic local-only legacy fixture, ONLY when absent in a disposable database.
-- Mirrors the subset of the audited legacy table touched by V4.4C. Not a migration.
-- Requires local Supabase roles anon, authenticated, service_role.
create table public.invitational_registrations (
 id uuid primary key default gen_random_uuid(),
 registration_number text not null unique default ('GI-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 registration_status text not null default 'paid',payment_status text not null default 'completed',
 registration_type text not null,player_quantity integer not null check(player_quantity between 1 and 4),
 price_per_player_cents integer not null default 20000,total_amount_cents integer not null,
 currency text not null default 'USD',square_payment_id text unique,square_receipt_url text,
 primary_first_name text not null,primary_last_name text not null,primary_email text not null,
 primary_phone text,primary_city text,primary_state text,primary_shirt_size text,team_name text,
 additional_players jsonb not null default '[]',
 accepted_terms boolean not null default false,accepted_refund_policy boolean not null default false,
 accepted_waiver boolean not null default false,accepted_rules boolean not null default false,
 media_consent boolean not null default false,policies_accepted_at timestamptz,
 terms_version text,refund_policy_version text,waiver_version text,rules_version text,
 source text not null default 'thegallaspy.com',notes text,handicap_id text,handicap_index numeric,
 net_eligible boolean not null default false,handicap_verification_status text not null default 'not_submitted'
);
alter table public.invitational_registrations enable row level security;
grant all on public.invitational_registrations to anon,authenticated,service_role;
