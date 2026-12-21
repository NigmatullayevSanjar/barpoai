# BARPO AI — Database spetsifikatsiyasi

Holat: ushbu DDL migratsiyalari haqiqiy PostgreSQL 17 da tekshiriladi. `verification.json` oxirgi natijani saqlaydi.

## Umumiy qoidalar

UUID PK — gen_random_uuid(); pul numeric(20,2); miqdor numeric(24,6); UTC timestamptz; biznes sanasi date. JSON decimal — string. FK lar ON DELETE/UPDATE NO ACTION (RESTRICT semantikasi, statement oxirida). Arxivlash alohida ustun/status; ledgerlar o‘chirilmaydi. Pastdagi bajariladigan DDL har ustun type, nullability, default, PK/FK/UNIQUE/CHECK, indeks, trigger va RLS siyosatining normativ manbasidir. `NOT NULL` yozilmagan ustun nullable; PRIMARY KEY esa implicit NOT NULL. Foreign key indeksi avtomatik yaratilmaydi; asosiy scope/join indekslari DDLda ko‘rsatilgan.

Auth/platform jadvallari umumiy: tenant_id ilova tomonidan parametr bilan cheklanadi. Operatsion jadvallarda FORCE RLS bor. Runtime barpo_app — NOSUPERUSER, NOBYPASSRLS, DDL vakolatisiz. Migratsiya credentiali APIga berilmaydi.

## Domenlar va jadvallar vazifasi

### Identity va billing

- `tenants`
- `users`
- `sessions`
- `invites`
- `password_resets`
- `tenant_aliases`
- `plan_versions`
- `subscriptions`
- `billing_invoices`
- `billing_entries`
- `support_requests`
- `telegram_link_tokens`
- `telegram_accounts`
- `telegram_bot_state`

### Resurs va ruxsat

- `projects`
- `project_assignments`
- `zones`
- `permission_overrides`
- `role_page_permissions`
- `permission_versions`
- `warehouses`
- `warehouse_assignments`

### Katalog va smeta

- `units`
- `unit_conversions`
- `catalog_categories`
- `catalog_materials`
- `materials`
- `estimates`
- `estimate_revisions`
- `estimate_lines`
- `estimate_months`
- `import_previews`

### Ombor

- `stock_accounts`
- `stock_balances`
- `stock_commands`
- `stock_ledger`

### Moliya

- `counterparties`
- `cash_accounts`
- `finance_documents`
- `journal_entries`
- `budgets`

### Ish va transport

- `tasks`
- `reports`
- `progress_entries`
- `files`
- `integration_connections`
- `integration_mappings`
- `integration_inbox`
- `outbox`
- `notifications`
- `idempotency_keys`
- `audit_events`

## 001_core.sql

```sql
CREATE TABLE tenants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), legal_name text NOT NULL, registration_key text NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','blocked','archived')),
 block_reason text, trial_started_at timestamptz, trial_ends_at timestamptz, paid_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), version integer NOT NULL DEFAULT 1,
 CHECK ((trial_started_at IS NULL) = (trial_ends_at IS NULL)), CHECK (trial_ends_at = trial_started_at + interval '14 days')
);
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid REFERENCES tenants(id), login text NOT NULL UNIQUE CHECK(login=lower(login)),
 display_name text NOT NULL, password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('super_admin','platform_owner','support','tenant_admin','foreman','brigadier','warehouse_manager','financier','accountant','manager')),
 active boolean NOT NULL DEFAULT true, must_change_password boolean NOT NULL DEFAULT false,
 telegram_id text UNIQUE, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id), CHECK ((tenant_id IS NULL) = (role IN ('super_admin','platform_owner','support')))
);
CREATE UNIQUE INDEX one_tenant_admin ON users(tenant_id) WHERE role='tenant_admin' AND active;
CREATE TABLE sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL,
 revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE invites (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL, used_at timestamptz, revoked_at timestamptz,
 created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_live_invite ON invites(tenant_id) WHERE used_at IS NULL AND revoked_at IS NULL;
CREATE TABLE password_resets (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE TABLE tenant_aliases (
 owner_id uuid NOT NULL REFERENCES users(id), tenant_id uuid NOT NULL REFERENCES tenants(id), alias text NOT NULL,
 PRIMARY KEY(owner_id,tenant_id)
);
CREATE TABLE plan_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL, version integer NOT NULL CHECK(version>0),
 monthly_price numeric(20,2) NOT NULL CHECK(monthly_price>=0), currency text NOT NULL DEFAULT 'UZS' CHECK(currency='UZS'),
 limits jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(code,version)
);
CREATE TABLE subscriptions (
 tenant_id uuid PRIMARY KEY REFERENCES tenants(id), plan_version_id uuid NOT NULL REFERENCES plan_versions(id),
 next_period_start timestamptz NOT NULL, auto_block boolean NOT NULL DEFAULT false
);
CREATE TABLE billing_invoices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), plan_version_id uuid NOT NULL REFERENCES plan_versions(id),
 period_start timestamptz NOT NULL, period_end timestamptz NOT NULL, due_at timestamptz NOT NULL,
 amount numeric(20,2) NOT NULL CHECK(amount>0), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,period_start), UNIQUE(tenant_id,id), CHECK(period_end>period_start)
);
CREATE TABLE billing_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), invoice_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('payment','credit','refund')), amount numeric(20,2) NOT NULL CHECK(amount>0),
 external_ref text NOT NULL UNIQUE, reason text NOT NULL, created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(tenant_id,invoice_id) REFERENCES billing_invoices(tenant_id,id)
);
CREATE TABLE support_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), user_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('support','plan_change')), message text NOT NULL, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id)
);
CREATE TABLE projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), name text NOT NULL,
 planned_start date, planned_end date, actual_start date, actual_end date, forecast_end date,
 archived_at timestamptz, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id),
 CHECK(planned_end>=planned_start), CHECK(actual_end>=actual_start)
);
CREATE TABLE project_assignments (
 tenant_id uuid NOT NULL, project_id uuid NOT NULL, user_id uuid NOT NULL,
 PRIMARY KEY(tenant_id,project_id,user_id), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id)
);
CREATE TABLE zones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, parent_id uuid, name text NOT NULL,
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,id), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id,parent_id) REFERENCES zones(tenant_id,project_id,id), CHECK(id<>parent_id)
);
CREATE TABLE permission_overrides (
 tenant_id uuid NOT NULL, user_id uuid NOT NULL, permission text NOT NULL, effect text NOT NULL CHECK(effect IN ('grant','deny')),
 PRIMARY KEY(tenant_id,user_id,permission), FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id)
);
CREATE TABLE units (id text PRIMARY KEY, name text NOT NULL, dimension text NOT NULL);
INSERT INTO units VALUES ('kg','Kilogramm','mass'),('t','Tonna','mass'),('m','Metr','length'),('m2','Kvadrat metr','area'),('m3','Kub metr','volume'),('pcs','Dona','count'),('hour','Soat','time');
CREATE TABLE unit_conversions (
 from_id text NOT NULL REFERENCES units(id), to_id text NOT NULL REFERENCES units(id), factor numeric(24,9) NOT NULL CHECK(factor>0), PRIMARY KEY(from_id,to_id)
);
INSERT INTO unit_conversions VALUES ('t','kg',1000),('kg','t',0.001);
CREATE TABLE catalog_categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid REFERENCES catalog_categories(id), name text NOT NULL, CHECK(id<>parent_id));
CREATE TABLE catalog_materials (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), category_id uuid REFERENCES catalog_categories(id), name text NOT NULL, unit_id text NOT NULL REFERENCES units(id), archived_at timestamptz);
CREATE TABLE materials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), catalog_id uuid REFERENCES catalog_materials(id), name text NOT NULL,
 unit_id text NOT NULL REFERENCES units(id), archived_at timestamptz, UNIQUE(tenant_id,id)
);
CREATE TABLE warehouses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, name text NOT NULL,
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,id), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id)
);
CREATE TABLE warehouse_assignments (
 tenant_id uuid NOT NULL, warehouse_id uuid NOT NULL, user_id uuid NOT NULL, PRIMARY KEY(tenant_id,warehouse_id,user_id),
 FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id), FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id)
);
CREATE TABLE estimates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, name text NOT NULL,
 revision integer NOT NULL DEFAULT 1, archived_at timestamptz, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,id), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE estimate_revisions (
 tenant_id uuid NOT NULL, estimate_id uuid NOT NULL, revision integer NOT NULL, snapshot jsonb NOT NULL,
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant_id,estimate_id,revision),
 FOREIGN KEY(tenant_id,estimate_id) REFERENCES estimates(tenant_id,id), FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE estimate_lines (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, estimate_id uuid NOT NULL,
 zone_id uuid, material_id uuid, kind text NOT NULL CHECK(kind IN ('material','labor','equipment','service')),
 description text NOT NULL, unit_id text NOT NULL REFERENCES units(id), quantity numeric(24,6) NOT NULL CHECK(quantity>=0),
 norm numeric(24,6) CHECK(norm>=0), work_quantity numeric(24,6) CHECK(work_quantity>=0), loss_percent numeric(10,6) NOT NULL DEFAULT 0 CHECK(loss_percent>=0),
 effective_quantity numeric(24,6) NOT NULL CHECK(effective_quantity>=0), unit_price numeric(20,2) NOT NULL CHECK(unit_price>=0),
 total numeric(20,2) NOT NULL CHECK(total>=0), archived_at timestamptz, UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,id),
 CHECK ((norm IS NULL)=(work_quantity IS NULL)), CHECK((kind='material')=(material_id IS NOT NULL)),
 FOREIGN KEY(tenant_id,project_id,estimate_id) REFERENCES estimates(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id), FOREIGN KEY(tenant_id,material_id) REFERENCES materials(tenant_id,id)
);
CREATE TABLE estimate_months (
 tenant_id uuid NOT NULL, line_id uuid NOT NULL, month date NOT NULL CHECK(extract(day FROM month)=1), quantity numeric(24,6) NOT NULL CHECK(quantity>=0),
 PRIMARY KEY(tenant_id,line_id,month), FOREIGN KEY(tenant_id,line_id) REFERENCES estimate_lines(tenant_id,id)
);
CREATE TABLE import_previews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, created_by uuid NOT NULL,
 payload jsonb NOT NULL, digest text NOT NULL, expires_at timestamptz NOT NULL, committed_estimate_id uuid,
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id),
 FOREIGN KEY(tenant_id,committed_estimate_id) REFERENCES estimates(tenant_id,id)
);
CREATE TABLE stock_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, warehouse_id uuid, custodian_id uuid,
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,id), UNIQUE(tenant_id,warehouse_id), UNIQUE(tenant_id,project_id,custodian_id),
 CHECK((warehouse_id IS NULL)<>(custodian_id IS NULL)),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,project_id,warehouse_id) REFERENCES warehouses(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,custodian_id) REFERENCES users(tenant_id,id)
);
CREATE TABLE stock_balances (
 tenant_id uuid NOT NULL, account_id uuid NOT NULL, material_id uuid NOT NULL, quantity numeric(24,6) NOT NULL DEFAULT 0 CHECK(quantity>=0),
 reserved numeric(24,6) NOT NULL DEFAULT 0 CHECK(reserved>=0 AND reserved<=quantity), value numeric(20,2) NOT NULL DEFAULT 0 CHECK(value>=0),
 minimum_quantity numeric(24,6) NOT NULL DEFAULT 0 CHECK(minimum_quantity>=0), PRIMARY KEY(tenant_id,account_id,material_id),
 FOREIGN KEY(tenant_id,account_id) REFERENCES stock_accounts(tenant_id,id), FOREIGN KEY(tenant_id,material_id) REFERENCES materials(tenant_id,id)
);
CREATE TABLE stock_commands (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('opening','receipt','transfer','consumption','return','adjustment','reversal')),
 material_id uuid NOT NULL, from_account_id uuid, to_account_id uuid, quantity numeric(24,6) NOT NULL CHECK(quantity>0),
 unit_cost numeric(20,6) CHECK(unit_cost>=0), accepted_quantity numeric(24,6) NOT NULL DEFAULT 0 CHECK(accepted_quantity>=0 AND accepted_quantity<=quantity),
 status text NOT NULL CHECK(status IN ('pending','partial','posted','cancelled','disputed')), estimate_line_id uuid, zone_id uuid,
 reverses_id uuid, reason text NOT NULL, created_by uuid NOT NULL, reviewed_by uuid, version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id), UNIQUE(tenant_id,reverses_id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,material_id) REFERENCES materials(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id,from_account_id) REFERENCES stock_accounts(tenant_id,project_id,id), FOREIGN KEY(tenant_id,project_id,to_account_id) REFERENCES stock_accounts(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,project_id,estimate_line_id) REFERENCES estimate_lines(tenant_id,project_id,id), FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,reverses_id) REFERENCES stock_commands(tenant_id,id), FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id), FOREIGN KEY(tenant_id,reviewed_by) REFERENCES users(tenant_id,id),
 CHECK(from_account_id IS DISTINCT FROM to_account_id)
);
CREATE TABLE stock_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, command_id uuid NOT NULL, account_id uuid NOT NULL, material_id uuid NOT NULL,
 effect_key text NOT NULL, quantity_delta numeric(24,6) NOT NULL, value_delta numeric(20,2) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,effect_key,account_id), FOREIGN KEY(tenant_id,command_id) REFERENCES stock_commands(tenant_id,id),
 FOREIGN KEY(tenant_id,account_id) REFERENCES stock_accounts(tenant_id,id), FOREIGN KEY(tenant_id,material_id) REFERENCES materials(tenant_id,id)
);
CREATE INDEX stock_ledger_balance ON stock_ledger(tenant_id,account_id,material_id,created_at);
CREATE TABLE counterparties (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), name text NOT NULL, kind text NOT NULL CHECK(kind IN ('supplier','contractor','customer')), UNIQUE(tenant_id,id)
);
CREATE TABLE cash_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), name text NOT NULL, kind text NOT NULL CHECK(kind IN ('bank','cash')), UNIQUE(tenant_id,id)
);
CREATE TABLE finance_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, zone_id uuid, counterparty_id uuid,
 kind text NOT NULL CHECK(kind IN ('allocation','purchase_order','supplier_invoice','opening_debt','labor','equipment','service','payment','receipt','advance','cash_transfer','reversal')),
 amount numeric(20,2) NOT NULL CHECK(amount>0), currency text NOT NULL DEFAULT 'UZS' CHECK(currency='UZS'),
 cash_account_id uuid, target_cash_account_id uuid, matched_receipt_id uuid, allocated_invoice_id uuid, reverses_id uuid,
 external_ref text, description text NOT NULL, document_date date NOT NULL, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,id), UNIQUE(tenant_id,external_ref), UNIQUE(tenant_id,reverses_id), UNIQUE(tenant_id,matched_receipt_id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,counterparty_id) REFERENCES counterparties(tenant_id,id), FOREIGN KEY(tenant_id,cash_account_id) REFERENCES cash_accounts(tenant_id,id),
 FOREIGN KEY(tenant_id,target_cash_account_id) REFERENCES cash_accounts(tenant_id,id), FOREIGN KEY(tenant_id,matched_receipt_id) REFERENCES stock_commands(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id,allocated_invoice_id) REFERENCES finance_documents(tenant_id,project_id,id), FOREIGN KEY(tenant_id,reverses_id) REFERENCES finance_documents(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE journal_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, finance_document_id uuid, stock_command_id uuid,
 account text NOT NULL CHECK(account IN ('inventory','expense','cash','payable','advance','income','clearing','opening_equity')),
 cash_account_id uuid, counterparty_id uuid, amount numeric(20,2) NOT NULL CHECK(amount<>0), created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((finance_document_id IS NULL)<>(stock_command_id IS NULL)), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
 FOREIGN KEY(tenant_id,finance_document_id) REFERENCES finance_documents(tenant_id,id), FOREIGN KEY(tenant_id,stock_command_id) REFERENCES stock_commands(tenant_id,id),
 FOREIGN KEY(tenant_id,cash_account_id) REFERENCES cash_accounts(tenant_id,id), FOREIGN KEY(tenant_id,counterparty_id) REFERENCES counterparties(tenant_id,id)
);
CREATE INDEX journal_project ON journal_entries(tenant_id,project_id,account,created_at);
CREATE TABLE budgets (
 tenant_id uuid NOT NULL, project_id uuid NOT NULL, month date NOT NULL CHECK(extract(day FROM month)=1), amount numeric(20,2) NOT NULL CHECK(amount>=0),
 PRIMARY KEY(tenant_id,project_id,month), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id)
);
CREATE TABLE tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, zone_id uuid,
 title text NOT NULL, assignee_id uuid NOT NULL, reviewer_id uuid NOT NULL, priority text NOT NULL CHECK(priority IN ('low','normal','high','urgent')),
 deadline timestamptz, status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','submitted','returned','accepted')),
 version integer NOT NULL DEFAULT 1, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,assignee_id) REFERENCES users(tenant_id,id), FOREIGN KEY(tenant_id,reviewer_id) REFERENCES users(tenant_id,id), FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, zone_id uuid, author_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('daily','weekly')), report_date date NOT NULL, content text NOT NULL, progress_quantity numeric(24,6) CHECK(progress_quantity>=0),
 estimate_line_id uuid, forecast_end date, status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','returned','accepted')),
 version integer NOT NULL DEFAULT 1, reviewed_by uuid, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,project_id,estimate_line_id) REFERENCES estimate_lines(tenant_id,project_id,id), FOREIGN KEY(tenant_id,author_id) REFERENCES users(tenant_id,id), FOREIGN KEY(tenant_id,reviewed_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE progress_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, report_id uuid NOT NULL, estimate_line_id uuid NOT NULL,
 quantity numeric(24,6) NOT NULL CHECK(quantity>=0), UNIQUE(tenant_id,report_id),
 FOREIGN KEY(tenant_id,report_id) REFERENCES reports(tenant_id,id), FOREIGN KEY(tenant_id,estimate_line_id) REFERENCES estimate_lines(tenant_id,id)
);
CREATE TABLE files (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, report_id uuid, name text NOT NULL,
 mime_type text NOT NULL, size integer NOT NULL CHECK(size>0 AND size<=5242880), sha256 text NOT NULL, storage_key text NOT NULL UNIQUE,
 uploaded_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,report_id) REFERENCES reports(tenant_id,id), FOREIGN KEY(tenant_id,uploaded_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE integration_connections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), provider text NOT NULL CHECK(provider IN ('telegram','uysot','bank','didox','ihamkor','camera','saas_payment')),
 status text NOT NULL DEFAULT 'not_configured' CHECK(status IN ('not_configured','healthy','stale','error')), cursor text, last_success_at timestamptz, last_error_code text,
 UNIQUE(tenant_id,provider), UNIQUE(tenant_id,id)
);
CREATE TABLE integration_mappings (
 tenant_id uuid NOT NULL, connection_id uuid NOT NULL, external_id text NOT NULL, project_id uuid NOT NULL,
 PRIMARY KEY(tenant_id,connection_id,external_id), FOREIGN KEY(tenant_id,connection_id) REFERENCES integration_connections(tenant_id,id), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id)
);
CREATE TABLE integration_inbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, connection_id uuid NOT NULL, external_event_id text NOT NULL,
 event_type text NOT NULL, payload jsonb NOT NULL, occurred_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processed','dead')), attempts integer NOT NULL DEFAULT 0, error_code text,
 UNIQUE(tenant_id,connection_id,external_event_id), FOREIGN KEY(tenant_id,connection_id) REFERENCES integration_connections(tenant_id,id)
);
CREATE TABLE outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), project_id uuid, recipient_id uuid,
 kind text NOT NULL, payload jsonb NOT NULL, dedup_key text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','done','dead')),
 attempts integer NOT NULL DEFAULT 0, available_at timestamptz NOT NULL DEFAULT now(), error_code text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,dedup_key), FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,recipient_id) REFERENCES users(tenant_id,id)
);
CREATE INDEX outbox_pending ON outbox(tenant_id,available_at) WHERE status='pending';
CREATE TABLE idempotency_keys (
 tenant_id uuid NOT NULL, actor_id uuid NOT NULL, key text NOT NULL, request_hash text NOT NULL, response jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant_id,actor_id,key), FOREIGN KEY(tenant_id,actor_id) REFERENCES users(tenant_id,id)
);
CREATE TABLE audit_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid REFERENCES tenants(id), actor_id uuid REFERENCES users(id),
 action text NOT NULL, resource_id uuid, details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_tenant ON audit_events(tenant_id,created_at,id);

CREATE FUNCTION reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'IMMUTABLE_LEDGER' USING ERRCODE='23514'; END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['stock_ledger','journal_entries','billing_entries','audit_events','estimate_revisions','progress_entries','finance_documents','plan_versions'] LOOP
  EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_mutation()',t);
 END LOOP;
END $$;
CREATE FUNCTION check_journal_balance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE net numeric;
BEGIN
 SELECT coalesce(sum(amount),0) INTO net FROM journal_entries
 WHERE tenant_id=NEW.tenant_id AND ((NEW.finance_document_id IS NOT NULL AND finance_document_id=NEW.finance_document_id) OR (NEW.stock_command_id IS NOT NULL AND stock_command_id=NEW.stock_command_id));
 IF net<>0 THEN RAISE EXCEPTION 'UNBALANCED_JOURNAL' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balanced_journal AFTER INSERT ON journal_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_journal_balance();

-- Auth/platform tables are deliberately separate: no tenant context exists before login.
-- All operational tenant tables fail closed without SET LOCAL app.tenant_id.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['projects','project_assignments','zones','permission_overrides','materials','warehouses','warehouse_assignments','estimates','estimate_revisions','estimate_lines','estimate_months','import_previews','stock_accounts','stock_balances','stock_commands','stock_ledger','counterparties','cash_accounts','finance_documents','journal_entries','budgets','tasks','reports','progress_entries','files','integration_connections','integration_mappings','integration_inbox','outbox','idempotency_keys'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = nullif(current_setting(''app.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''app.tenant_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;

```

## 002_page_permissions.sql

```sql
CREATE TABLE role_page_permissions (
 tenant_id uuid NOT NULL REFERENCES tenants(id), role text NOT NULL CHECK(role IN ('foreman','brigadier','warehouse_manager','financier','accountant','manager')),
 page text NOT NULL CHECK(page IN ('dashboard','projects','employees','estimates','stock','finance','tasks','reports','files','integrations','camera','billing','settings','permissions','audit')),
 action text NOT NULL CHECK(action IN ('create','read','update','delete')), allowed boolean NOT NULL,
 updated_by uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant_id,role,page,action),
 FOREIGN KEY(tenant_id,updated_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE permission_versions (tenant_id uuid PRIMARY KEY REFERENCES tenants(id), version integer NOT NULL DEFAULT 1 CHECK(version>0));
ALTER TABLE role_page_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_page_permissions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON role_page_permissions USING(tenant_id=nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK(tenant_id=nullif(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE permission_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE permission_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON permission_versions USING(tenant_id=nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK(tenant_id=nullif(current_setting('app.tenant_id',true),'')::uuid);

```

## 003_invariants.sql

```sql
ALTER TABLE tasks ADD COLUMN archived_at timestamptz;
ALTER TABLE reports ADD COLUMN archived_at timestamptz;
ALTER TABLE files ADD COLUMN archived_at timestamptz;
ALTER TABLE stock_commands ADD CONSTRAINT stock_command_source_unique UNIQUE(tenant_id,id,material_id);
ALTER TABLE stock_ledger ADD CONSTRAINT ledger_material_source_fk FOREIGN KEY(tenant_id,command_id,material_id) REFERENCES stock_commands(tenant_id,id,material_id);
ALTER TABLE finance_documents ADD CONSTRAINT finance_project_source_unique UNIQUE(tenant_id,id,project_id);
ALTER TABLE stock_commands ADD CONSTRAINT stock_project_source_unique UNIQUE(tenant_id,id,project_id);
ALTER TABLE journal_entries ADD CONSTRAINT journal_finance_project_fk FOREIGN KEY(tenant_id,finance_document_id,project_id) REFERENCES finance_documents(tenant_id,id,project_id);
ALTER TABLE journal_entries ADD CONSTRAINT journal_stock_project_fk FOREIGN KEY(tenant_id,stock_command_id,project_id) REFERENCES stock_commands(tenant_id,id,project_id);
ALTER TABLE reports ADD CONSTRAINT report_project_unique UNIQUE(tenant_id,project_id,id);
ALTER TABLE files ADD CONSTRAINT file_report_project_fk FOREIGN KEY(tenant_id,project_id,report_id) REFERENCES reports(tenant_id,project_id,id);
CREATE FUNCTION check_month_sum() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE t uuid; l uuid; planned numeric; allocated numeric; n integer;
BEGIN
 t=NEW.tenant_id;
 IF TG_TABLE_NAME='estimate_lines' THEN l=NEW.id; ELSE l=NEW.line_id; END IF;
 SELECT effective_quantity INTO planned FROM estimate_lines WHERE tenant_id=t AND id=l FOR UPDATE;
 SELECT count(*),sum(quantity) INTO n,allocated FROM estimate_months WHERE tenant_id=t AND line_id=l;
 IF n>0 AND allocated<>planned THEN RAISE EXCEPTION 'MONTH_QUANTITY_MISMATCH' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER check_month_total AFTER INSERT OR UPDATE ON estimate_months DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_month_sum();
CREATE CONSTRAINT TRIGGER check_line_month_total AFTER INSERT OR UPDATE ON estimate_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_month_sum();
CREATE FUNCTION check_stock_projection() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE q numeric; v numeric; b stock_balances;
BEGIN
 SELECT coalesce(sum(quantity_delta),0),coalesce(sum(value_delta),0) INTO q,v FROM stock_ledger WHERE tenant_id=NEW.tenant_id AND account_id=NEW.account_id AND material_id=NEW.material_id;
 SELECT * INTO b FROM stock_balances WHERE tenant_id=NEW.tenant_id AND account_id=NEW.account_id AND material_id=NEW.material_id;
 IF b.quantity IS DISTINCT FROM q OR b.value IS DISTINCT FROM v THEN RAISE EXCEPTION 'STOCK_PROJECTION_MISMATCH' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balance_matches_ledger AFTER INSERT OR UPDATE ON stock_balances DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_stock_projection();
CREATE CONSTRAINT TRIGGER ledger_matches_balance AFTER INSERT ON stock_ledger DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_stock_projection();
CREATE FUNCTION protect_trial() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF OLD.trial_started_at IS NOT NULL AND (NEW.trial_started_at IS DISTINCT FROM OLD.trial_started_at OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at) THEN RAISE EXCEPTION 'TRIAL_IMMUTABLE' USING ERRCODE='23514'; END IF; RETURN NEW;
END $$;
CREATE TRIGGER trial_once BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION protect_trial();
CREATE INDEX tasks_scope ON tasks(tenant_id,project_id,assignee_id,status);
CREATE INDEX reports_scope ON reports(tenant_id,project_id,author_id,report_date);
CREATE INDEX estimates_scope ON estimates(tenant_id,project_id,created_at);
CREATE INDEX finance_scope ON finance_documents(tenant_id,project_id,document_date);

```

## 004_financial_page_permissions.sql

```sql
ALTER TABLE role_page_permissions DROP CONSTRAINT role_page_permissions_page_check;
ALTER TABLE role_page_permissions ADD CONSTRAINT role_page_permissions_page_check CHECK(page IN (
 'dashboard','projects','employees','estimates','stock','finance','tasks','reports','files','integrations','camera','billing','settings','permissions','audit',
 'accounting_documents','invoices','bank_cash','counterparties','payroll','reconciliation','financial_reports','allocations','budgets','plan_actual','forecast','payment_requests','payment_calendar'
));

```

## 005_budget_version.sql

```sql
ALTER TABLE budgets ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version>0);

```

## 006_identity_telegram_notifications.sql

```sql
-- Telefon orqali login: E.164 ko'rinishida normalizatsiya qilingan, global unique.
ALTER TABLE users ADD COLUMN phone text UNIQUE CHECK (phone ~ '^\+998[0-9]{9}$');

-- Telegram ulash: bir martalik, qisqa muddatli, hash holida saqlanadigan token.
CREATE TABLE telegram_link_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX telegram_link_tokens_user ON telegram_link_tokens(user_id) WHERE used_at IS NULL;

-- Bir foydalanuvchi = bitta faol Telegram akkaunt; bitta Telegram akkaunt = bitta foydalanuvchi.
CREATE TABLE telegram_accounts (
 user_id uuid PRIMARY KEY REFERENCES users(id), telegram_user_id text NOT NULL UNIQUE CHECK (telegram_user_id ~ '^[0-9]{1,20}$'),
 telegram_username text, telegram_first_name text, telegram_last_name text,
 chat_state jsonb NOT NULL DEFAULT '{}', linked_at timestamptz NOT NULL DEFAULT now(), last_seen_at timestamptz
);
INSERT INTO telegram_accounts(user_id,telegram_user_id) SELECT id,telegram_id FROM users WHERE telegram_id IS NOT NULL;
ALTER TABLE users DROP COLUMN telegram_id;

-- Telegram bot long-polling offset (bitta qator).
CREATE TABLE telegram_bot_state (id boolean PRIMARY KEY DEFAULT true CHECK(id), update_offset bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO telegram_bot_state DEFAULT VALUES;

-- Ilova ichidagi bildirishnomalar markazi. Platforma xodimlari uchun tenant_id NULL.
CREATE TABLE notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid REFERENCES tenants(id), user_id uuid NOT NULL REFERENCES users(id),
 project_id uuid, kind text NOT NULL, title text NOT NULL, body text NOT NULL, payload jsonb NOT NULL DEFAULT '{}',
 read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id)
);
CREATE INDEX notifications_user ON notifications(user_id,created_at DESC) ;
CREATE INDEX notifications_unread ON notifications(user_id) WHERE read_at IS NULL;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON notifications
 USING (tenant_id IS NULL OR tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid)
 WITH CHECK (tenant_id IS NULL OR tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);

-- Outbox: platforma xodimlariga ham yetkazish uchun tenant_id ixtiyoriy bo'ladi.
ALTER TABLE outbox ALTER COLUMN tenant_id DROP NOT NULL;
ALTER TABLE outbox DROP CONSTRAINT outbox_tenant_id_recipient_id_fkey;
ALTER TABLE outbox ADD CONSTRAINT outbox_recipient_fk FOREIGN KEY(recipient_id) REFERENCES users(id);
DROP POLICY tenant_isolation ON outbox;
CREATE POLICY tenant_isolation ON outbox
 USING (tenant_id IS NULL OR tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid)
 WITH CHECK (tenant_id IS NULL OR tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE outbox DROP CONSTRAINT outbox_tenant_id_dedup_key_key;
CREATE UNIQUE INDEX outbox_dedup ON outbox(coalesce(tenant_id,'00000000-0000-0000-0000-000000000000'::uuid),dedup_key);

-- Sessiya kanali: brauzer cookie yoki Bearer. Audit uchun saqlanadi.
ALTER TABLE sessions ADD COLUMN channel text NOT NULL DEFAULT 'bearer' CHECK (channel IN ('bearer','cookie'));

```

## 007_project_profile.sql

```sql
-- Obyekt kartasi: kod, manzil, buyurtmachi, tavsif va ish holati (arxivlash alohida ustun).
ALTER TABLE projects
 ADD COLUMN code text,
 ADD COLUMN address text,
 ADD COLUMN customer_name text,
 ADD COLUMN description text,
 ADD COLUMN status text NOT NULL DEFAULT 'planning' CHECK (status IN ('planning','active','paused','completed'));
CREATE UNIQUE INDEX projects_code_unique ON projects(tenant_id, lower(code)) WHERE code IS NOT NULL AND archived_at IS NULL;
-- Xodim lavozimi (erkin matn) va ish boshlagan sana; rol alohida qoladi.
ALTER TABLE users ADD COLUMN position text, ADD COLUMN hired_at date;

```

## 008_estimate_line_meta.sql

```sql
-- Smeta qatori: kategoriya (guruhlash), izoh va ko'rsatish tartibi. Tarixiy qatorlarga ta'sir qilmaydi.
ALTER TABLE estimate_lines
 ADD COLUMN category text,
 ADD COLUMN note text,
 ADD COLUMN position integer NOT NULL DEFAULT 0;
CREATE INDEX estimate_lines_order ON estimate_lines(tenant_id, estimate_id, position, id) WHERE archived_at IS NULL;

```

## 009_material_requests.sql

```sql
-- Material so'rovi: brigadir/prorab so'raydi, ombor mudiri jo'natish (transfer) bilan bajaradi.
-- So'rovning o'zi qoldiqni o'zgartirmaydi; faqat bajarilganda stock_command yaratiladi.
CREATE TABLE material_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, material_id uuid NOT NULL,
 zone_id uuid, requested_by uuid NOT NULL, quantity numeric(24,6) NOT NULL CHECK(quantity>0), needed_by date, note text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','fulfilled','rejected','cancelled')),
 fulfilled_command_id uuid, reviewed_by uuid, review_note text, reviewed_at timestamptz,
 version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
 FOREIGN KEY(tenant_id,material_id) REFERENCES materials(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,requested_by) REFERENCES users(tenant_id,id),
 FOREIGN KEY(tenant_id,reviewed_by) REFERENCES users(tenant_id,id),
 FOREIGN KEY(tenant_id,fulfilled_command_id) REFERENCES stock_commands(tenant_id,id)
);
CREATE INDEX material_requests_scope ON material_requests(tenant_id,project_id,status,created_at);
ALTER TABLE material_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON material_requests USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);

```

## 010_finance_workflow.sql

```sql
-- Moliya oqimlari: to'lov muddati, kontragent rekvizitlari, to'lov so'rovlari va ish haqi davrlari.
ALTER TABLE finance_documents ADD COLUMN due_date date;
ALTER TABLE finance_documents ADD COLUMN reference text;
CREATE INDEX finance_due ON finance_documents(tenant_id, due_date) WHERE due_date IS NOT NULL;

ALTER TABLE counterparties DROP CONSTRAINT counterparties_kind_check;
ALTER TABLE counterparties ADD CONSTRAINT counterparties_kind_check CHECK (kind IN ('supplier','contractor','customer','employee'));
ALTER TABLE counterparties
 ADD COLUMN inn text, ADD COLUMN phone text, ADD COLUMN contact text, ADD COLUMN bank_details text, ADD COLUMN note text,
 ADD COLUMN employee_id uuid, ADD COLUMN archived_at timestamptz, ADD COLUMN version integer NOT NULL DEFAULT 1,
 ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE counterparties ADD CONSTRAINT counterparties_employee_fk FOREIGN KEY(tenant_id,employee_id) REFERENCES users(tenant_id,id);
CREATE UNIQUE INDEX counterparties_employee_unique ON counterparties(tenant_id, employee_id) WHERE employee_id IS NOT NULL;

ALTER TABLE cash_accounts ADD COLUMN account_number text, ADD COLUMN bank_name text, ADD COLUMN archived_at timestamptz, ADD COLUMN version integer NOT NULL DEFAULT 1;

-- To'lov so'rovi: finansist/prorab so'raydi, tasdiqlanadi, buxgalter kassadan/bankdan to'laydi (payment hujjati).
CREATE TABLE payment_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL, counterparty_id uuid NOT NULL,
 document_id uuid, amount numeric(20,2) NOT NULL CHECK(amount>0), due_date date, purpose text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','paid','cancelled')),
 requested_by uuid NOT NULL, approved_by uuid, approved_at timestamptz, decision_note text,
 payment_document_id uuid, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
 FOREIGN KEY(tenant_id,counterparty_id) REFERENCES counterparties(tenant_id,id),
 FOREIGN KEY(tenant_id,document_id) REFERENCES finance_documents(tenant_id,id),
 FOREIGN KEY(tenant_id,payment_document_id) REFERENCES finance_documents(tenant_id,id),
 FOREIGN KEY(tenant_id,requested_by) REFERENCES users(tenant_id,id),
 FOREIGN KEY(tenant_id,approved_by) REFERENCES users(tenant_id,id)
);
CREATE INDEX payment_requests_scope ON payment_requests(tenant_id,project_id,status,due_date);

-- Ish haqi: oylik davr, xodim bo'yicha oklad/bonus/ushlanma; davr yopilganda labor hujjatlari, to'lovda payment hujjatlari.
CREATE TABLE payroll_periods (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), project_id uuid NOT NULL,
 month date NOT NULL CHECK(extract(day FROM month)=1), status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','posted','closed')),
 posted_at timestamptz, posted_by uuid, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,month),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id), FOREIGN KEY(tenant_id,posted_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE payroll_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, period_id uuid NOT NULL, employee_id uuid NOT NULL,
 position text, base_salary numeric(20,2) NOT NULL DEFAULT 0 CHECK(base_salary>=0), bonus numeric(20,2) NOT NULL DEFAULT 0 CHECK(bonus>=0),
 deduction numeric(20,2) NOT NULL DEFAULT 0 CHECK(deduction>=0), net numeric(20,2) GENERATED ALWAYS AS (base_salary+bonus-deduction) STORED,
 note text, labor_document_id uuid, payment_document_id uuid, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','posted','paid')),
 version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,period_id,employee_id), CHECK(base_salary+bonus-deduction>=0),
 FOREIGN KEY(tenant_id,period_id) REFERENCES payroll_periods(tenant_id,id),
 FOREIGN KEY(tenant_id,employee_id) REFERENCES users(tenant_id,id),
 FOREIGN KEY(tenant_id,labor_document_id) REFERENCES finance_documents(tenant_id,id),
 FOREIGN KEY(tenant_id,payment_document_id) REFERENCES finance_documents(tenant_id,id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['payment_requests','payroll_periods','payroll_entries'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = nullif(current_setting(''app.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''app.tenant_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;

```

## 011_tasks_reports_files.sql

```sql
-- Vazifa tavsifi, vazifaga fayl biriktirish va qabul qilingan progressni o'zgarmas tuzatish yozuvlari.
ALTER TABLE tasks ADD COLUMN description text;
ALTER TABLE files ADD COLUMN task_id uuid;
ALTER TABLE files ADD CONSTRAINT files_task_fk FOREIGN KEY(tenant_id,task_id) REFERENCES tasks(tenant_id,id);
CREATE INDEX files_task ON files(tenant_id,task_id) WHERE task_id IS NOT NULL;
CREATE INDEX files_report ON files(tenant_id,report_id) WHERE report_id IS NOT NULL;

CREATE TABLE progress_corrections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, progress_entry_id uuid NOT NULL,
 quantity_delta numeric(24,6) NOT NULL CHECK(quantity_delta<>0), reason text NOT NULL, created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
ALTER TABLE progress_entries ADD CONSTRAINT progress_entries_tenant_unique UNIQUE(tenant_id,id);
ALTER TABLE progress_corrections ADD CONSTRAINT progress_corrections_entry_fk FOREIGN KEY(tenant_id,progress_entry_id) REFERENCES progress_entries(tenant_id,id);
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON progress_corrections FOR EACH ROW EXECUTE FUNCTION reject_mutation();
ALTER TABLE progress_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE progress_corrections FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON progress_corrections USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);

```

## 012_settings_support_diagnostics.sql

```sql
-- 09-bosqich: kompaniya sozlamalari, support javobi, texnik panel uchun xato jurnali.
ALTER TABLE tenants
 ADD COLUMN address text,
 ADD COLUMN phone text CHECK (phone ~ '^\+998[0-9]{9}$'),
 ADD COLUMN settings jsonb NOT NULL DEFAULT '{}';
ALTER TABLE support_requests
 ADD COLUMN response text,
 ADD COLUMN responded_by uuid REFERENCES users(id),
 ADD COLUMN responded_at timestamptz;
-- 5xx javoblar; faqat platforma texnik xodimi o'qiydi. Tenant ma'lumotlari saqlanmaydi.
CREATE TABLE error_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id text NOT NULL, method text NOT NULL, path text NOT NULL,
 status integer NOT NULL CHECK(status>=500), code text NOT NULL, message text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX error_events_created_idx ON error_events(created_at DESC);

```

## 013_billing_credit_auto_invoice.sql

```sql
-- 10-bosqich: avtomatik 30 kunlik invoys va ortiqcha to'lov krediti.
-- Kredit ledgeri append-only: musbat — kompaniya foydasiga qoldiq (ortiqcha to'lov, qo'lda kredit), manfiy — invoysga qo'llangan.
CREATE TABLE billing_credits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
 kind text NOT NULL CHECK(kind IN ('overpayment','applied','manual')), amount numeric(20,2) NOT NULL CHECK(amount<>0),
 entry_id uuid REFERENCES billing_entries(id), invoice_id uuid, note text NOT NULL,
 created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,invoice_id) REFERENCES billing_invoices(tenant_id,id),
 CHECK((kind='applied') = (amount<0))
);
CREATE INDEX billing_credits_tenant_idx ON billing_credits(tenant_id, created_at);
-- Tizim (worker) yozadigan kredit qo'llash yozuvlari uchun created_by ixtiyoriy.
ALTER TABLE billing_entries ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE billing_invoices ADD COLUMN source text NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','auto'));

```

## 014_project_zone_profile.sql

```sql
-- 1.3 (TZ OBJ-02, OBJ-04): obyekt maydoni va rasmi; zona turi, qavatlar soni va tahrir uchun versiya.
ALTER TABLE projects
 ADD COLUMN area_m2 numeric(12,2) CHECK(area_m2>0),
 ADD COLUMN image_file_id uuid;
-- Rasm faqat shu obyektga yuklangan fayl bo'la oladi (kompozit FK; files jadvali o'chirilmaydi, arxivlanadi).
ALTER TABLE files ADD CONSTRAINT files_tenant_project_id_unique UNIQUE(tenant_id,project_id,id);
ALTER TABLE projects ADD CONSTRAINT projects_image_file_fk FOREIGN KEY(tenant_id,id,image_file_id) REFERENCES files(tenant_id,project_id,id);
-- Zona turi: blok, kirish yo'lagi, qavat, boshqa. Qavatlar soni faqat blok uchun. Parent o'zgarmas qoladi.
ALTER TABLE zones
 ADD COLUMN kind text NOT NULL DEFAULT 'other' CHECK(kind IN ('block','entrance','floor','other')),
 ADD COLUMN floors_count integer CHECK(floors_count>0),
 ADD COLUMN version integer NOT NULL DEFAULT 1,
 ADD CONSTRAINT zones_floors_only_block CHECK(floors_count IS NULL OR kind='block');

```

## 015_premises.sql

```sql
-- Bosqich 3 (TZ OBJ-07, D1, D2): obyektdagi xonadon va joylar ro'yxati. CRM emas: holat, mijoz, bron va narx yo'q.
-- R2: raqam blok ichida takrorlanmaydi. Blok — xonadon zonasining eng yaqin kind='block' ota zonasi (zonaning o'zi ham);
-- blok yo'q bo'lsa raqam obyekt ichida takrorlanmaydi. block_zone_id faqat trigger bilan hisoblanadi.
CREATE TABLE premises (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL,
 zone_id uuid, block_zone_id uuid,
 number text NOT NULL CHECK(number = btrim(number) AND length(number) BETWEEN 1 AND 20),
 kind text NOT NULL CHECK(kind IN ('apartment','commercial','parking','storage')),
 rooms integer CHECK(rooms BETWEEN 0 AND 50),
 floor integer CHECK(floor BETWEEN -10 AND 500),
 area_m2 numeric(12,2) NOT NULL CHECK(area_m2>0),
 archived_at timestamptz, version integer NOT NULL DEFAULT 1,
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
 FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,project_id,block_zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE UNIQUE INDEX premises_number_block ON premises(tenant_id,block_zone_id,lower(number))
 WHERE archived_at IS NULL AND block_zone_id IS NOT NULL;
CREATE UNIQUE INDEX premises_number_project ON premises(tenant_id,project_id,lower(number))
 WHERE archived_at IS NULL AND block_zone_id IS NULL;
CREATE INDEX premises_scope ON premises(tenant_id,project_id,block_zone_id,floor);
ALTER TABLE premises ENABLE ROW LEVEL SECURITY;
ALTER TABLE premises FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON premises USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);

-- Eng yaqin blok: zonaning o'zi yoki ota zonalardan birinchi kind='block'.
CREATE FUNCTION premise_block(p_tenant uuid, p_zone uuid) RETURNS uuid LANGUAGE sql STABLE AS $$
 WITH RECURSIVE up AS (
  SELECT id,parent_id,kind,0 AS depth FROM zones WHERE tenant_id=p_tenant AND id=p_zone
  UNION ALL
  SELECT z.id,z.parent_id,z.kind,up.depth+1 FROM zones z JOIN up ON z.tenant_id=p_tenant AND z.id=up.parent_id
 )
 SELECT id FROM up WHERE kind='block' ORDER BY depth LIMIT 1
$$;
-- Obyekt bo'yicha qulf: zona turi o'zgarishi va xonadon yozilishi navbat bilan bajariladi (blok hisobi eskirmaydi).
CREATE FUNCTION premises_set_block() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(1503, hashtext(NEW.project_id::text));
 NEW.block_zone_id := CASE WHEN NEW.zone_id IS NULL THEN NULL ELSE premise_block(NEW.tenant_id, NEW.zone_id) END;
 RETURN NEW;
END $$;
CREATE TRIGGER premises_block BEFORE INSERT OR UPDATE ON premises FOR EACH ROW EXECUTE FUNCTION premises_set_block();
-- Zona turi o'zgarsa obyekt xonadonlarining bloki qayta hisoblanadi; raqam to'qnashsa unikal indeks zona tahririni bekor qiladi.
CREATE FUNCTION zones_recompute_premises() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(1503, hashtext(NEW.project_id::text));
 UPDATE premises SET zone_id=zone_id WHERE tenant_id=NEW.tenant_id AND project_id=NEW.project_id AND zone_id IS NOT NULL;
 RETURN NULL;
END $$;
CREATE TRIGGER zones_premises_block AFTER UPDATE OF kind ON zones FOR EACH ROW
 WHEN (OLD.kind IS DISTINCT FROM NEW.kind) EXECUTE FUNCTION zones_recompute_premises();

-- Import preview jadvali endi smeta va xonadon importi uchun umumiy.
ALTER TABLE import_previews
 ADD COLUMN kind text NOT NULL DEFAULT 'estimate' CHECK(kind IN ('estimate','premises')),
 ADD COLUMN result jsonb;

```

## 016_exchange_rates.sql

```sql
-- Bosqich 2 (D7): CBU valyuta kursi. Umumiy jadval (tenant ma'lumoti emas, RLS yo'q) — faqat ko'rsatish uchun.
-- Saqlash va kiritish UZS'da qoladi; kurs bo'lmasa USD ko'rsatilmaydi, 0 hech qachon yozilmaydi.
CREATE TABLE exchange_rates (
 currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
 rate_date date NOT NULL,
 rate numeric(18,4) NOT NULL CHECK(rate>0),
 source text NOT NULL,
 fetched_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(currency,rate_date)
);

```

## 017_price_lists.sql

```sql
-- Bosqich 4 (D2–D8, R1, rejaning 4-bo'limi): narx varaqasi. Har hisob o'zgarmas versiya: sarlavha (ustama, yaxlitlash
-- qadamlari, USD kursi va sanasi, guruhlar yig'masi) va xonadon qatorlari snapshot'i. UPDATE/DELETE taqiqlangan.
CREATE TABLE price_lists (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, project_id uuid NOT NULL,
 version integer NOT NULL CHECK(version>0),
 markup_percent numeric(7,2) NOT NULL CHECK(markup_percent>=0 AND markup_percent<=1000),
 round_uzs numeric(20,2) NOT NULL CHECK(round_uzs>0), round_usd numeric(20,2) NOT NULL CHECK(round_usd>0),
 usd_rate numeric(18,4) CHECK(usd_rate>0), usd_rate_date date,
 premises_count integer NOT NULL CHECK(premises_count>0), area_total numeric(14,2) NOT NULL CHECK(area_total>0),
 plan_total numeric(20,2) NOT NULL, fact_total numeric(20,2) NOT NULL, forecast_total numeric(20,2) NOT NULL CHECK(forecast_total>0),
 groups jsonb NOT NULL, note text,
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,project_id,version),
 CHECK((usd_rate IS NULL)=(usd_rate_date IS NULL)),
 FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE TABLE price_list_lines (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, price_list_id uuid NOT NULL, premise_id uuid NOT NULL,
 position integer NOT NULL CHECK(position>=0),
 number text NOT NULL, kind text NOT NULL CHECK(kind IN ('apartment','commercial','parking','storage')),
 rooms integer, floor integer, area_m2 numeric(12,2) NOT NULL CHECK(area_m2>0),
 zone_id uuid, zone_name text, block_name text, entrance_name text,
 cost numeric(20,2) NOT NULL CHECK(cost>=0), cost_m2 numeric(20,2) NOT NULL, sale_m2 numeric(20,2) NOT NULL, price numeric(20,2) NOT NULL,
 sale_m2_usd numeric(20,2), price_usd numeric(20,2),
 UNIQUE(tenant_id,price_list_id,premise_id), UNIQUE(tenant_id,price_list_id,position),
 CHECK((sale_m2_usd IS NULL)=(price_usd IS NULL)),
 FOREIGN KEY(tenant_id,price_list_id) REFERENCES price_lists(tenant_id,id),
 FOREIGN KEY(tenant_id,premise_id) REFERENCES premises(tenant_id,id)
);
CREATE INDEX price_lists_project ON price_lists(tenant_id,project_id,version DESC);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['price_lists','price_list_lines'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = nullif(current_setting(''app.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''app.tenant_id'',true),'''')::uuid)',t);
  EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_mutation()',t);
 END LOOP;
END $$;
-- Yangi kompaniya sahifasi "pricing" (narx varaqasi): tenant_admin va financier (D8), admin sahifa ruxsati bilan kengaytiradi.
ALTER TABLE role_page_permissions DROP CONSTRAINT role_page_permissions_page_check;
ALTER TABLE role_page_permissions ADD CONSTRAINT role_page_permissions_page_check CHECK(page IN (
 'dashboard','projects','employees','estimates','stock','finance','tasks','reports','files','integrations','camera','billing','settings','permissions','audit',
 'accounting_documents','invoices','bank_cash','counterparties','payroll','reconciliation','financial_reports','allocations','budgets','plan_actual','forecast','payment_requests','payment_calendar',
 'pricing'
));

```

## 018_plan_edit_units.sql

```sql
-- Tariflar tahrirlanadi (egasi qarori, 2026-10-12): narx va limit o'zgarishi keyingi invoysdan qo'llanadi,
-- chiqarilgan invoys o'z summasini saqlaydi. O'chirish taqiqligicha qoladi (invoys va obunalar bog'langan).
DROP TRIGGER immutable ON plan_versions;
CREATE TRIGGER immutable BEFORE DELETE ON plan_versions FOR EACH ROW EXECUTE FUNCTION reject_mutation();
-- Smeta importidagi "kompl." / "комплект" uchun birlik.
INSERT INTO units VALUES ('set','Komplekt','count') ON CONFLICT (id) DO NOTHING;

```

## 019_block_profile.sql

```sql
-- Blok kartasi (TZ OBJ-04–07, Figma "Yangi blok qo'shish"): yer maydoni, reja va fakt sanalari, rasm, mas'ullar.
-- Holat saqlanmaydi: sanalardan hisoblanadi (Kutilmoqda / Faol / Kechikmoqda / Yakunlandi). Smeta jami
-- blokka bog'langan smeta qatorlaridan hisoblanadi, qo'lda kiritilmaydi (egasi qarori, 2026-10-12).
ALTER TABLE zones
 ADD COLUMN area_m2 numeric(12,2) CHECK(area_m2>0),
 ADD COLUMN planned_start date,
 ADD COLUMN planned_end date,
 ADD COLUMN actual_start date,
 ADD COLUMN actual_end date,
 ADD COLUMN image_file_id uuid,
 ADD CONSTRAINT zones_planned_order CHECK(planned_end>=planned_start),
 ADD CONSTRAINT zones_actual_order CHECK(actual_end>=actual_start),
 ADD CONSTRAINT zones_image_file_fk FOREIGN KEY(tenant_id,project_id,image_file_id) REFERENCES files(tenant_id,project_id,id);
CREATE TABLE zone_responsibles (
 tenant_id uuid NOT NULL, project_id uuid NOT NULL, zone_id uuid NOT NULL, user_id uuid NOT NULL,
 PRIMARY KEY(tenant_id,zone_id,user_id),
 FOREIGN KEY(tenant_id,project_id,zone_id) REFERENCES zones(tenant_id,project_id,id),
 FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id)
);
ALTER TABLE zone_responsibles ENABLE ROW LEVEL SECURITY;
ALTER TABLE zone_responsibles FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON zone_responsibles USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
-- Xonadon reja rasmi (planirovka): shu obyektga yuklangan fayl.
ALTER TABLE premises
 ADD COLUMN plan_file_id uuid,
 ADD CONSTRAINT premises_plan_file_fk FOREIGN KEY(tenant_id,project_id,plan_file_id) REFERENCES files(tenant_id,project_id,id);

```

## 020_login_codes_platform_audit.sql

```sql
-- Ikki bosqichli kirish (egasi qarori, 2026-10-13): platforma egasi va super admin uchun Telegram orqali 6 xonali kod.
-- Parol to'g'ri bo'lgach kod yoziladi (hash), 5 daqiqa amal qiladi, 5 marta xato — bekor. Sessiya faqat kod tasdiqlangach.
CREATE TABLE login_codes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 challenge_hash text NOT NULL UNIQUE, code_hash text NOT NULL, channel text NOT NULL CHECK(channel IN ('bearer','cookie')),
 attempts integer NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_codes_user ON login_codes(user_id) WHERE used_at IS NULL;
-- Platforma auditi sahifasi uchun: tenant'siz yozuvlar va platforma xodimlari amallari sana bo'yicha.
CREATE INDEX audit_platform ON audit_events(created_at DESC, id) WHERE tenant_id IS NULL;

```

## 021_telegram_bot_health.sql

```sql
-- Bot polling holati: worker har getUpdates natijasini yozadi. "Conflict: terminated by other getUpdates request" —
-- shu token bilan boshqa joyda ham worker ishlayapti; diagnostika va profil shuni ko'rsatadi (2026-10-13 topilmasi).
ALTER TABLE telegram_bot_state
 ADD COLUMN last_ok_at timestamptz,
 ADD COLUMN last_error text,
 ADD COLUMN last_error_at timestamptz;

```

## 022_main_warehouse.sql

```sql
-- Egasi qarori (2026-10-16): har obyektning "Asosiy ombor"i bo'ladi. Yangi obyektda uni API yaratadi
-- (POST /v1/projects); ombori yo'q mavjud obyektlar (arxivlanganlar ham) uchun shu migratsiya yaratadi.
-- Har ombor uchun stock hisobi ham bo'lishi shart (stock_accounts.warehouse_id unikal).
INSERT INTO warehouses(tenant_id,project_id,name)
SELECT p.tenant_id,p.id,'Asosiy ombor' FROM projects p
WHERE NOT EXISTS(SELECT 1 FROM warehouses w WHERE w.tenant_id=p.tenant_id AND w.project_id=p.id);
INSERT INTO stock_accounts(tenant_id,project_id,warehouse_id)
SELECT w.tenant_id,w.project_id,w.id FROM warehouses w
WHERE NOT EXISTS(SELECT 1 FROM stock_accounts a WHERE a.tenant_id=w.tenant_id AND a.warehouse_id=w.id);

```

## 023_tenant_profile.sql

```sql
-- Figma F6 (2026-10-17): kompaniya profili — mas'ul shaxs, e-mail, tashkiliy shakl (manzil va telefon 012 da).
ALTER TABLE tenants
 ADD COLUMN contact_name text,
 ADD COLUMN email text CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
 ADD COLUMN legal_form text CHECK (legal_form IN ('mchj','aj','yatt','qk','other'));

```

## 024_advance_offset.sql

```sql
-- Egasi qarori (2026-10-26): kontragentga berilgan avans uning qarz hujjatiga (invoys, dalolatnoma) hisoblanadi.
-- Yangi tur `advance_offset`: payable +X, advance −X; kassa va xarajat o'zgarmaydi.
ALTER TABLE finance_documents DROP CONSTRAINT finance_documents_kind_check;
ALTER TABLE finance_documents ADD CONSTRAINT finance_documents_kind_check CHECK (kind IN (
 'allocation','purchase_order','supplier_invoice','opening_debt','labor','equipment','service',
 'payment','receipt','advance','advance_offset','cash_transfer','reversal'));

```

## 024_platform_role_permissions.sql

```sql
-- Platforma rollari ruxsatlari (egasi qarori D21, 2026-10-22). Standart qiymatlar kodda (platform-permissions.ts);
-- bu jadvalda faqat sahifadan o'zgartirilgan qiymatlar turadi. Platforma egasining ruxsatlari o'zgarmaydi (jadvalda yo'q).
CREATE TABLE platform_role_permissions (
 role text NOT NULL CHECK(role IN ('super_admin','support')),
 permission text NOT NULL,
 allowed boolean NOT NULL,
 updated_by uuid NOT NULL REFERENCES users(id),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(role, permission)
);
-- Umumiy audit sahifasi: platforma va barcha kompaniyalar yozuvlari sana bo'yicha.
CREATE INDEX audit_created ON audit_events(created_at DESC, id);

```

## 025_task_estimate_line.sql

```sql
-- V-A (D23, 2026-10-28): vazifa ixtiyoriy smeta qatoriga bog'lanadi (kartada reja, qabul qilingan hajm, sarf)
-- va rejadagi boshlanish sanasiga ega. Qator shu obyektniki bo'lishi shart (kompozit FK).
ALTER TABLE tasks ADD COLUMN estimate_line_id uuid, ADD COLUMN planned_start date;
ALTER TABLE tasks ADD CONSTRAINT tasks_estimate_line_fk FOREIGN KEY(tenant_id,project_id,estimate_line_id) REFERENCES estimate_lines(tenant_id,project_id,id);
CREATE INDEX tasks_estimate_line ON tasks(tenant_id,estimate_line_id) WHERE estimate_line_id IS NOT NULL;

```

## 026_material_request_groups.sql

```sql
-- V-B (D23): ko'p qatorli talabnoma — bitta so'rovda bir nechta material. Har qator alohida yozuv (holati, bajarilishi
-- qatorma-qator), umumiy group_id bilan bitta talabnomaga birlashadi. Eski yozuvlar o'z guruhida qoladi.
ALTER TABLE material_requests ADD COLUMN group_id uuid NOT NULL DEFAULT gen_random_uuid(), ADD COLUMN position smallint NOT NULL DEFAULT 1;
CREATE INDEX material_requests_group ON material_requests(tenant_id,group_id);

```

## 027_brigade_piece_rate.sql

```sql
-- V-C (D23): brigada akkord hisobi. Stavka smeta qatorida (labor_rate, so'm/birlik), bo'lmasa obyektning standart
-- foizi (brigade_percent, smeta birlik narxidan). Hisobot qabulida stavka progress yozuviga qotiriladi; ish haqi davri
-- yopilganda yig'ilgan summa payroll_entries.piece_rate bo'lib yoziladi; qaysi progress yozuvidan qancha davrga kirgani
-- progress_payroll (append-only) jadvalida — progress_entries o'zgarmas ledger.
ALTER TABLE estimate_lines ADD COLUMN labor_rate numeric(20,2) CHECK(labor_rate>=0);
ALTER TABLE projects ADD COLUMN brigade_percent numeric(5,2) CHECK(brigade_percent>=0 AND brigade_percent<=100);
ALTER TABLE payroll_entries ADD CONSTRAINT payroll_entries_tenant_unique UNIQUE(tenant_id,id);
ALTER TABLE payroll_entries ADD COLUMN piece_rate numeric(20,2) NOT NULL DEFAULT 0 CHECK(piece_rate>=0),
 ADD COLUMN advance_offset_document_id uuid,
 ADD CONSTRAINT payroll_entries_offset_fk FOREIGN KEY(tenant_id,advance_offset_document_id) REFERENCES finance_documents(tenant_id,id);
ALTER TABLE payroll_entries DROP COLUMN net;
ALTER TABLE payroll_entries ADD COLUMN net numeric(20,2) GENERATED ALWAYS AS (base_salary+bonus+piece_rate-deduction) STORED;
ALTER TABLE progress_entries ADD COLUMN labor_rate numeric(20,2) CHECK(labor_rate>=0);
CREATE TABLE progress_payroll (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, progress_entry_id uuid NOT NULL, payroll_entry_id uuid NOT NULL,
 amount numeric(20,2) NOT NULL CHECK(amount<>0), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,progress_entry_id) REFERENCES progress_entries(tenant_id,id),
 FOREIGN KEY(tenant_id,payroll_entry_id) REFERENCES payroll_entries(tenant_id,id)
);
CREATE INDEX progress_payroll_entry ON progress_payroll(tenant_id,progress_entry_id);
CREATE INDEX progress_payroll_payroll ON progress_payroll(tenant_id,payroll_entry_id);
ALTER TABLE progress_payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE progress_payroll FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON progress_payroll USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON progress_payroll FOR EACH ROW EXECUTE FUNCTION reject_mutation();

```

## 028_estimate_line_lineage.sql

```sql
-- D26/D27 (2026-11-03): reviziyalar orasida o'zgarmaydigan ish identifikatori. Yangi reviziya qatori mos eski qatorning
-- lineage_id sini oladi (tur, nom, birlik, zona, material, kategoriya bir xil; bir nechta bo'lsa tartibi bo'yicha).
-- Fakt (qabul qilingan progress, tasdiqlangan sarf va uning qiymati) va vazifa bog'lanishi shu identifikator
-- bo'yicha; o'zgarmas jurnallar (progress_entries, stock_commands, journal_entries) qayta yozilmaydi.
-- Mavjud qatorlar o'z (yangi) identifikatorini oladi: oldingi reviziyalar orqaga qarab bog'lanmaydi. UPDATE ishlatilmaydi —
-- ma'lumotli bazada UPDATE dan keyingi ALTER TABLE "pending trigger events" bilan yiqiladi.
ALTER TABLE estimate_lines ADD COLUMN lineage_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE INDEX estimate_lines_lineage ON estimate_lines(tenant_id,lineage_id);

```

## 029_piece_rate_aliases_units.sql

```sql
-- D32 (2026-11-05, egasi qarori): Form 5 smetalari bilan ishlash.
-- 1) Akkord stavkasi Form 5 ish qatorida uning mehnat resurslaridan avtomatik hisoblanadi (ustun yo'q, so'rovda —
--    earnings.ts `lineRateSql`); guruh (smeta, kategoriya, zona) qidiruvi uchun indeks.
-- 2) Material muqobil nomi: nakladnoydagi nom smetadagidan farq qilsa, omborchi tasdiqlagan nom shu materialga bog'lanadi
--    va keyingi qidiruvda topiladi. Nom kompaniya ichida bitta materialga tegishli.
-- 3) Form 5 da uchragan, platformada yo'q birliklar.
INSERT INTO units VALUES ('l','Litr','volume'),('section','Seksiya','count'),('boiler','Qozon','count'),('cycle','Sikl','count'),('end','Uchi','count') ON CONFLICT (id) DO NOTHING;
CREATE INDEX estimate_lines_group ON estimate_lines(tenant_id,estimate_id,category);
CREATE TABLE material_aliases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, material_id uuid NOT NULL,
 name text NOT NULL CHECK(length(btrim(name))>0), created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,material_id) REFERENCES materials(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
CREATE UNIQUE INDEX material_aliases_name ON material_aliases(tenant_id,lower(name));
CREATE INDEX material_aliases_material ON material_aliases(tenant_id,material_id);
ALTER TABLE material_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_aliases FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON material_aliases USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);

```

## 030_tenant_auto_block.sql

```sql
-- D33: obuna muddati (trial yoki to'langan davr) tugab, to'lov qoplamagan bo'lsa worker kompaniyani bloklaydi.
-- auto_blocked — joriy blokni worker qo'ygan: to'lov muddatni qoplasa blok o'zi ochiladi (qo'lda blokka tegilmaydi).
-- auto_blocked_for — shu qoplangan sana tugashi bo'yicha qaror bor (worker bloklagan yoki platforma egasi qo'lda
-- ochgan): shu uzilish uchun qayta avtomatik bloklanmaydi.
ALTER TABLE tenants
  ADD COLUMN auto_blocked boolean NOT NULL DEFAULT false,
  ADD COLUMN auto_blocked_for timestamptz;

```

## 031_estimate_codes_header.sql

```sql
-- S2 (2026-11-07): smeta qatorining kodlari va bo'limi, smeta sarlavhasi (D41).
-- norm_code — ish qatorining to'liq norma shifri (Form 5 B ustuni, «ДОП. … ПР. № 429» qo'shimchasi bilan);
-- resource_code — resurs yoki material kodi (1, 3, 1234, П54889, pcpc…); section_name — «Раздел …» qatorining to'liq matni.
-- category ma'nosi o'zgarmaydi: reviziya moslash (D26/D27), qavat matritsasi (D28) va akkord guruhi (D32) unga tayanadi.
-- Sarlavha: asos (chizmalar), narx darajasi sanasi, ish haqi stavkasi manbai va pudrat shartnomasi (summasi QQS bilan).
-- Faqat ADD COLUMN: eski qatorlar to'ldirilmaydi (egasi qarori, 2026-11-07) — qayta import to'liq ma'lumot beradi.
ALTER TABLE estimate_lines
  ADD COLUMN norm_code text,
  ADD COLUMN resource_code text,
  ADD COLUMN section_name text;
ALTER TABLE estimates
  ADD COLUMN basis text,
  ADD COLUMN price_level_date date,
  ADD COLUMN labor_rate_source text,
  ADD COLUMN contract_number text,
  ADD COLUMN contract_date date,
  ADD COLUMN contract_amount numeric(20,2) CHECK (contract_amount >= 0);

```

## 031_import_target.sql

```sql
-- D42 (2026-11-10, egasi qarori): Excel yoki Form 5 fayli mavjud smetaning yangi reviziyasi sifatida yuklanadi —
-- reja yangi fayldan, fakt (kirim, sarf, bajarilgan hajm) ish identifikatori (lineage_id) bo'yicha saqlanadi.
-- Preview qaysi smetaga va uning qaysi reviziyasiga tayyorlanganini eslab qoladi; commit paytida smeta shu orada
-- o'zgargan bo'lsa yozilmaydi.
ALTER TABLE import_previews
 ADD COLUMN target_estimate_id uuid,
 ADD COLUMN target_revision integer,
 ADD CONSTRAINT import_previews_target_fk FOREIGN KEY(tenant_id,target_estimate_id) REFERENCES estimates(tenant_id,id),
 ADD CONSTRAINT import_previews_target_pair CHECK((target_estimate_id IS NULL)=(target_revision IS NULL));

```

## 032_estimate_price_chain.sql

```sql
-- S3 (2026-11-07): smetaning yakuniy qismi — foizli zanjir (D36–D39).
-- supplied_by — material qatorini kim beradi: pudratchi (standart) yoki buyurtmachi (bosh pudratchi). Buyurtmachi
-- materiallari boshqa xarajatlar bazasiga kiradi va jami oxirida chegiriladi (VMQ 583, 12-band; D37).
-- Smeta sozlamalari: markup_mode («free» — foizlar qo'lda, «vmq583» — 20 % + 7 % foyda, ishlab chiqarish 2,5 % yoki 5 %),
-- boshqa xarajatlar, foyda va ishlab chiqarish xarajatlari foizi, buyurtmachi materiallarini chegirish, ixtiyoriy QQS
-- (null — QQS yo'q, D36). plan_total va qator jamlari o'zgarmaydi (D38): zanjir alohida «smeta narxi».
-- Faqat ADD COLUMN ... DEFAULT: ma'lumotli bazada UPDATE ishlatilmaydi.
ALTER TABLE estimate_lines
  ADD COLUMN supplied_by text NOT NULL DEFAULT 'contractor' CHECK (supplied_by IN ('contractor', 'customer')),
  ADD CONSTRAINT estimate_lines_supplied_by_material CHECK (supplied_by = 'contractor' OR kind = 'material');
ALTER TABLE estimates
  ADD COLUMN markup_mode text NOT NULL DEFAULT 'free' CHECK (markup_mode IN ('free', 'vmq583')),
  ADD COLUMN other_costs_percent numeric(7,4) NOT NULL DEFAULT 0 CHECK (other_costs_percent BETWEEN 0 AND 100),
  ADD COLUMN profit_percent numeric(7,4) NOT NULL DEFAULT 0 CHECK (profit_percent BETWEEN 0 AND 100),
  ADD COLUMN production_costs_percent numeric(7,4) NOT NULL DEFAULT 0 CHECK (production_costs_percent BETWEEN 0 AND 100),
  ADD COLUMN deduct_customer_materials boolean NOT NULL DEFAULT true,
  ADD COLUMN vat_percent numeric(7,4) CHECK (vat_percent BETWEEN 0 AND 100);

```

## 033_tenant_domain.sql

```sql
-- D43 (2026-11-19): har bir kompaniyaning yagona domeni. Kompaniya xodimi domen + login (yoki telefon) + parol
-- bilan kiradi; platforma xodimlari (tenant_id IS NULL) domensiz kiradi. Login endi kompaniya ichida yagona:
-- ikki kompaniyada bir xil login bo'lishi mumkin, platforma xodimlari loginlari o'zaro yagona.
-- Format: 3–32 belgi, kichik lotin harf, raqam va chiziqcha; chiziqcha bilan boshlanmaydi/tugamaydi.
-- Domen berilmasa (eski skriptlar, seed) ro'yxat raqamidan avtomatik yasaladi; platforma egasi keyin almashtiradi.
ALTER TABLE tenants ADD COLUMN domain text;

CREATE FUNCTION tenant_domain_candidate(key text, self uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  base text := trim(both '-' from left(trim(both '-' from lower(regexp_replace(coalesce(key, ''), '[^a-zA-Z0-9]+', '-', 'g'))), 28));
  candidate text;
  n integer := 1;
BEGIN
  IF length(base) < 3 THEN
    base := 'kompaniya' || CASE WHEN base <> '' THEN '-' || base ELSE '' END;
  END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM tenants WHERE domain = candidate AND id IS DISTINCT FROM self) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;
  RETURN candidate;
END $$;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id, registration_key FROM tenants ORDER BY created_at, id LOOP
    UPDATE tenants SET domain = tenant_domain_candidate(r.registration_key, r.id) WHERE id = r.id;
  END LOOP;
END $$;

ALTER TABLE tenants
  ALTER COLUMN domain SET NOT NULL,
  ADD CONSTRAINT tenants_domain_format CHECK (domain ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'),
  ADD CONSTRAINT tenants_domain_key UNIQUE (domain);

CREATE FUNCTION tenant_default_domain() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.domain IS NULL THEN
    NEW.domain := tenant_domain_candidate(NEW.registration_key, NEW.id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tenant_default_domain BEFORE INSERT ON tenants FOR EACH ROW EXECUTE FUNCTION tenant_default_domain();

ALTER TABLE users DROP CONSTRAINT users_login_key;
CREATE UNIQUE INDEX users_login_platform ON users(login) WHERE tenant_id IS NULL;
CREATE UNIQUE INDEX users_login_tenant ON users(tenant_id, login) WHERE tenant_id IS NOT NULL;

```

## 034_brigadier_to_foreman.sql

```sql
-- Egasi qarori (2026-11-23): brigadir roli olib tashlanadi. Mavjud brigadirlar prorab bo'ladi; ularning qo'lidagi
-- material hisobi (custody) o'zlarida qoladi. Omborchi materialni prorabga chiqim qiladi, prorab qabul qiladi va
-- o'zi sarf qiladi. Har bir prorab biriktirilgan obyektida shaxsiy material hisobi ochiladi.
-- Rol cheklovlari keyingi migratsiyada (UPDATE va ALTER TABLE bir faylda emas).
UPDATE users SET role = 'foreman' WHERE role = 'brigadier';
DELETE FROM role_page_permissions WHERE role = 'brigadier';
INSERT INTO stock_accounts(tenant_id, project_id, custodian_id)
SELECT a.tenant_id, a.project_id, a.user_id
FROM project_assignments a JOIN users u ON u.tenant_id = a.tenant_id AND u.id = a.user_id
WHERE u.role = 'foreman'
ON CONFLICT DO NOTHING;

```

## 035_drop_brigadier_role.sql

```sql
-- Brigadir roli endi yo'q (2026-11-23, 034 dan keyin): rol ro'yxatlaridan chiqariladi.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK(role IN ('super_admin','platform_owner','support','tenant_admin','foreman','warehouse_manager','financier','accountant','manager'));
ALTER TABLE role_page_permissions DROP CONSTRAINT role_page_permissions_role_check;
ALTER TABLE role_page_permissions ADD CONSTRAINT role_page_permissions_role_check CHECK(role IN ('foreman','warehouse_manager','financier','accountant','manager'));

```

## 036_drop_piece_rate_inputs.sql

```sql
-- Brigadir va akkord yo'q (egasi, 2026-11-23): smeta qatori stavkasi va obyekt brigada foizi olib tashlanadi.
-- progress_entries.labor_rate, payroll_entries.piece_rate va progress_payroll tarix (yopilgan ish haqi) uchun qoladi.
ALTER TABLE estimate_lines DROP COLUMN labor_rate;
ALTER TABLE projects DROP COLUMN brigade_percent;

```

## 037_receipt_cost_provisional.sql

```sql
-- Omborchi kirimda narx yozmaydi (egasi, 2026-11-23): narxsiz kirim taxminiy tannarx (smeta narxi yoki oxirgi kirim
-- narxi) bilan yoziladi; haqiqiy narxni buxgalter yetkazuvchi invoysini bog'laganda beradi.
ALTER TABLE stock_commands ADD COLUMN cost_provisional boolean NOT NULL DEFAULT false;

```

## 038_price_allocation_journal.sql

```sql
-- Invoys narx farqining sarflangan qismi (2026-11-23, egasi: «Faktga qo'shilsin»): sarf buyrug'iga jurnal juftligi
-- (inventory −, expense +) yoziladi va qaysi invoysdan kelgani shu ustunda saqlanadi (storno uchun).
ALTER TABLE journal_entries ADD COLUMN price_document_id uuid;
ALTER TABLE journal_entries ADD CONSTRAINT journal_price_document_fk FOREIGN KEY(tenant_id,price_document_id) REFERENCES finance_documents(tenant_id,id);

```

## 039_pto_engineer_role.sql

```sql
-- D44 (2026-11-24): PTO injeneri roli (`pto_engineer`). Smetani import qiladi va tahrirlaydi, narxni va F-2/F-3
-- dalolatnomani ko'radi, ombor qoldig'ini ko'radi, hisobot yuboradi va tasdiqlaydi. Huquqlar `permissions.ts` da.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK(role IN ('super_admin','platform_owner','support','tenant_admin','foreman','warehouse_manager','financier','accountant','manager','pto_engineer'));
ALTER TABLE role_page_permissions DROP CONSTRAINT role_page_permissions_role_check;
ALTER TABLE role_page_permissions ADD CONSTRAINT role_page_permissions_role_check CHECK(role IN ('foreman','warehouse_manager','financier','accountant','manager','pto_engineer'));

```

## 040_report_recipient.sql

```sql
-- Egasi (2026-11-29): hisobot oluvchisi. Prorab hisobotini obyekt bosh muhandisiga, bosh muhandis — mijoz adminiga
-- yuboradi; hisobotni faqat oluvchi qabul qiladi yoki qaytaradi. Eski hisobotlarda oluvchi yo'q (NULL): ularni
-- avvalgidek `reports.review` huquqi borlar tekshiradi.
ALTER TABLE reports ADD COLUMN recipient_id uuid;
ALTER TABLE reports ADD CONSTRAINT reports_recipient_fk FOREIGN KEY(tenant_id,recipient_id) REFERENCES users(tenant_id,id);

```

## Jadvallararo invariantlar

Tenant + resurs composite FK boshqa kompaniya havolasini rad etadi. Ombor/project, zona/project, smeta/project, journal/source/project va file/report/project bog‘lanishlari composite FK bilan yopilgan. Source material ledgerga mosligi FK bilan tekshiriladi. Stock projection va immutable ledger summasi deferred constraint trigger bilan tenglashtiriladi. Oylik smeta miqdori deferred trigger bilan tekshiriladi. Journal har source uchun commit vaqtida nolga teng bo‘lishi shart.

Rol/proyekt assignment va qoldiq yetarliligi domain transactionda tekshiriladi. User yaratishdagi unique login global: bitta odamni bir nechta kompaniyada yangi login bilan yaratishga texnik jihatdan to‘sqinlik qilish uchun tashqi verified identity talab etiladi; membership jadvali yo‘q.
