-- SimulAdapt — schéma PostgreSQL (idempotent : peut être relancé sans risque)

create table if not exists artisans (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  company_name text not null,
  slug text not null unique,
  contact_name text not null default '',
  phone text not null default '',
  address text not null default '',
  postal_code text not null default '',
  city text not null default '',
  siret text not null default '',
  legal_form text not null default '',
  vat_number text not null default '',
  vat_exempt boolean not null default false,
  insurance text not null default '',
  iban text not null default '',
  intro text not null default '',
  service_area text not null default '',
  default_amo_name text not null default '',
  default_amo_email text not null default '',
  quote_validity_days int not null default 30,
  payment_terms_days int not null default 30,
  legal_mentions text not null default '',
  reminders_client boolean not null default true,
  reminders_amo boolean not null default true,
  weekly_digest boolean not null default true,
  onboarded boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  artisan_id uuid not null references artisans(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_artisan_idx on sessions(artisan_id);

create table if not exists password_resets (
  token_hash text primary key,
  artisan_id uuid not null references artisans(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists dossiers (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references artisans(id) on delete cascade,
  source text not null default 'manuel',            -- 'simulateur' | 'manuel'
  status text not null default 'nouveau',           -- nouveau | devis_envoye | devis_accepte | facture | paye | perdu
  first_name text not null default '',
  last_name text not null,
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  postal_code text not null default '',
  city text not null default '',
  project text not null default '',
  notes text not null default '',
  -- Résultat du simulateur (on ne conserve ni le revenu exact ni le détail médical)
  sim_eligible boolean,
  sim_category text,                                -- tres_modeste | modeste | superieur
  sim_rate int,                                     -- 70 | 50 | 0
  sim_age_bracket text,
  sim_household int,
  sim_occupancy text,
  consent_at timestamptz,
  -- Suivi AMO (l'AMO ne se connecte jamais : tout passe par des liens dans les e-mails)
  amo_name text not null default '',
  amo_email text not null default '',
  amo_token text not null unique,
  amo_status text not null default 'aucun',         -- aucun | devis_transmis | depose | accord | refus
  amo_reminder_count int not null default 0,
  amo_last_email_at timestamptz,
  amo_paused boolean not null default false,
  amo_status_at timestamptz,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists dossiers_artisan_idx on dossiers(artisan_id, created_at desc);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references artisans(id) on delete cascade,
  dossier_id uuid not null references dossiers(id) on delete cascade,
  type text not null,                               -- devis | facture | avoir
  number text,                                      -- attribué à la création (devis) ou à l'émission (facture, avoir)
  status text not null default 'brouillon',         -- brouillon | envoye | accepte | refuse | paye | annule
  title text not null default '',
  lines jsonb not null default '[]',
  total_ht bigint not null default 0,               -- en centimes
  total_tva bigint not null default 0,
  total_ttc bigint not null default 0,
  issue_date date not null default current_date,
  valid_until date,
  due_date date,
  show_aid boolean not null default false,
  parent_id uuid references documents(id) on delete set null,
  invoice_kind text,                                -- totale | acompte | solde
  public_token text not null unique,
  snapshot jsonb,                                   -- coordonnées figées à l'émission
  sent_at timestamptz,
  viewed_at timestamptz,
  accepted_at timestamptz,
  accepted_name text,
  accepted_ip text,
  refused_at timestamptz,
  paid_at timestamptz,
  reminder_count int not null default 0,
  last_reminder_at timestamptz,
  created_at timestamptz not null default now(),
  unique (artisan_id, type, number)
);
create index if not exists documents_dossier_idx on documents(dossier_id);
create index if not exists documents_artisan_idx on documents(artisan_id, type, status);

-- Numérotation continue et sans trou (obligation légale pour les factures)
create table if not exists counters (
  artisan_id uuid not null references artisans(id) on delete cascade,
  type text not null,
  year int not null,
  last int not null default 0,
  primary key (artisan_id, type, year)
);

create table if not exists catalog_items (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references artisans(id) on delete cascade,
  label text not null,
  unit text not null default 'u',
  unit_price bigint not null default 0,
  vat_rate numeric(4,1) not null default 10,
  position int not null default 0
);
create index if not exists catalog_artisan_idx on catalog_items(artisan_id, position);

create table if not exists events (
  id bigserial primary key,
  artisan_id uuid not null references artisans(id) on delete cascade,
  dossier_id uuid references dossiers(id) on delete cascade,
  kind text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists events_dossier_idx on events(dossier_id, created_at desc);

create table if not exists emails (
  id bigserial primary key,
  artisan_id uuid references artisans(id) on delete cascade,
  dossier_id uuid references dossiers(id) on delete cascade,
  kind text not null,
  to_email text not null,
  subject text not null,
  html text not null,
  status text not null default 'en_attente',        -- envoye | simule | erreur
  error text,
  created_at timestamptz not null default now()
);
create index if not exists emails_artisan_idx on emails(artisan_id, created_at desc);

create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

-- ───────── Version 2 : site vitrine, abonnement, suivi du référencement ─────────
alter table artisans add column if not exists site_domain text;
alter table artisans add column if not exists zones text[] not null default '{}';
alter table artisans add column if not exists years_experience int not null default 0;
alter table artisans add column if not exists certifications text not null default '';
alter table artisans add column if not exists google_review_url text not null default '';
alter table artisans add column if not exists hours text not null default '';
alter table artisans add column if not exists stripe_customer_id text;
alter table artisans add column if not exists subscription_status text not null default 'aucun';
alter table artisans add column if not exists trial_ends_at timestamptz not null default now() + interval '14 days';
alter table artisans add column if not exists current_period_end timestamptz;
create unique index if not exists artisans_site_domain_idx on artisans(site_domain) where site_domain is not null;

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references artisans(id) on delete cascade,
  data bytea not null,
  caption text not null default '',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists photos_artisan_idx on photos(artisan_id, position);

create table if not exists keywords (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references artisans(id) on delete cascade,
  keyword text not null,
  last_position int,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (artisan_id, keyword)
);

create table if not exists rank_checks (
  id bigserial primary key,
  keyword_id uuid not null references keywords(id) on delete cascade,
  position int,                                     -- null = absent des 100 premiers résultats
  url text not null default '',
  checked_at timestamptz not null default now()
);
create index if not exists rank_checks_kw_idx on rank_checks(keyword_id, checked_at desc);

create table if not exists cron_runs (
  id bigserial primary key,
  ran_at timestamptz not null default now(),
  result jsonb not null default '{}',
  error text
);

create table if not exists stripe_events (
  id text primary key,
  received_at timestamptz not null default now()
);

-- ───────── Version 3 : dossiers sans aide, commission sur le chiffre d'affaires apporté ─────────
alter table dossiers add column if not exists no_aid boolean not null default false;
alter table artisans add column if not exists commission_rate numeric(4,1) not null default 0;
create table if not exists commissions (
  artisan_id uuid not null references artisans(id) on delete cascade,
  month date not null,
  base bigint not null,                             -- chiffre d'affaires HT apporté par le site, en centimes
  rate numeric(4,1) not null,
  amount bigint not null,
  stripe_item text,
  created_at timestamptz not null default now(),
  primary key (artisan_id, month)
);

-- Supabase expose automatiquement les tables via son API publique (PostgREST).
-- On active RLS sans aucune règle : l'API publique ne voit donc rien ;
-- seule l'application (connexion directe côté serveur) accède aux données.
do $$
declare t text;
begin
  foreach t in array array['artisans','sessions','password_resets','dossiers','documents','counters','catalog_items','events','emails','rate_limits','photos','keywords','rank_checks','cron_runs','stripe_events','commissions']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
