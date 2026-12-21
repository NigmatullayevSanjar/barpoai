import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import YAML from 'yaml';
import { createPool } from '../src/db.js';
import { buildApp } from '../src/app.js';
import { openapi } from '../src/http.js';
import { basePermissions, permissionPage, pages, actions, roles } from '../src/permissions.js';
import { platformPermissions, platformDefaults } from '../src/platform-permissions.js';
await mkdir('../docs/backend', { recursive: true });
const pool = createPool('postgresql://unused:unused@127.0.0.1:1/unused');
const { app, definitions } = await buildApp(pool);
const spec = openapi(definitions);
await writeFile('../docs/backend/BARPO_API_OPENAPI.yaml', YAML.stringify(spec, { lineWidth: 120 }));
const migrations = (await readdir('migrations')).filter((n) => n.endsWith('.sql')).sort();
let schema =
  '# BARPO AI — Database spetsifikatsiyasi\n\nHolat: ushbu DDL migratsiyalari haqiqiy PostgreSQL 17 da tekshiriladi. `verification.json` oxirgi natijani saqlaydi.\n\n## Umumiy qoidalar\n\nUUID PK — gen_random_uuid(); pul numeric(20,2); miqdor numeric(24,6); UTC timestamptz; biznes sanasi date. JSON decimal — string. FK lar ON DELETE/UPDATE NO ACTION (RESTRICT semantikasi, statement oxirida). Arxivlash alohida ustun/status; ledgerlar o‘chirilmaydi. Pastdagi bajariladigan DDL har ustun type, nullability, default, PK/FK/UNIQUE/CHECK, indeks, trigger va RLS siyosatining normativ manbasidir. `NOT NULL` yozilmagan ustun nullable; PRIMARY KEY esa implicit NOT NULL. Foreign key indeksi avtomatik yaratilmaydi; asosiy scope/join indekslari DDLda ko‘rsatilgan.\n\nAuth/platform jadvallari umumiy: tenant_id ilova tomonidan parametr bilan cheklanadi. Operatsion jadvallarda FORCE RLS bor. Runtime barpo_app — NOSUPERUSER, NOBYPASSRLS, DDL vakolatisiz. Migratsiya credentiali APIga berilmaydi.\n\n## Domenlar va jadvallar vazifasi\n\n';
const domains = {
  'Identity va billing': [
    'tenants',
    'users',
    'sessions',
    'invites',
    'password_resets',
    'tenant_aliases',
    'plan_versions',
    'subscriptions',
    'billing_invoices',
    'billing_entries',
    'support_requests',
    'telegram_link_tokens',
    'telegram_accounts',
    'telegram_bot_state',
  ],
  'Resurs va ruxsat': [
    'projects',
    'project_assignments',
    'zones',
    'permission_overrides',
    'role_page_permissions',
    'permission_versions',
    'warehouses',
    'warehouse_assignments',
  ],
  'Katalog va smeta': [
    'units',
    'unit_conversions',
    'catalog_categories',
    'catalog_materials',
    'materials',
    'estimates',
    'estimate_revisions',
    'estimate_lines',
    'estimate_months',
    'import_previews',
  ],
  Ombor: ['stock_accounts', 'stock_balances', 'stock_commands', 'stock_ledger'],
  Moliya: ['counterparties', 'cash_accounts', 'finance_documents', 'journal_entries', 'budgets'],
  'Ish va transport': [
    'tasks',
    'reports',
    'progress_entries',
    'files',
    'integration_connections',
    'integration_mappings',
    'integration_inbox',
    'outbox',
    'notifications',
    'idempotency_keys',
    'audit_events',
  ],
};
for (const [domain, tables] of Object.entries(domains))
  schema += `### ${domain}\n\n${tables.map((t) => '- `' + t + '`').join('\n')}\n\n`;
for (const file of migrations)
  schema += `## ${file}\n\n\`\`\`sql\n${await readFile(`migrations/${file}`, 'utf8')}\n\`\`\`\n\n`;
schema +=
  '## Jadvallararo invariantlar\n\nTenant + resurs composite FK boshqa kompaniya havolasini rad etadi. Ombor/project, zona/project, smeta/project, journal/source/project va file/report/project bog‘lanishlari composite FK bilan yopilgan. Source material ledgerga mosligi FK bilan tekshiriladi. Stock projection va immutable ledger summasi deferred constraint trigger bilan tenglashtiriladi. Oylik smeta miqdori deferred trigger bilan tekshiriladi. Journal har source uchun commit vaqtida nolga teng bo‘lishi shart.\n\nRol/proyekt assignment va qoldiq yetarliligi domain transactionda tekshiriladi. User yaratishdagi unique login global: bitta odamni bir nechta kompaniyada yangi login bilan yaratishga texnik jihatdan to‘sqinlik qilish uchun tashqi verified identity talab etiladi; membership jadvali yo‘q.\n';
await writeFile('../docs/backend/BARPO_DATABASE_SPEC.md', schema);
let matrix =
  '# BARPO AI — Ruxsatlar\n\nTasdiqlangan: 10 rol; bitta xodim bitta kompaniya va bitta rol. Yangi foydalanuvchi talabi: mijoz admini har bir rol va sahifa uchun create/read/update/delete huquqlarini alohida belgilaydi. Bazaviy rol jadvali quyida muhandislik defaultidir, biznes tomonidan majburiy tasdiqlangan matritsa emas.\n\n«Rollar va ruxsatlar» sahifasi mijoz admini interfeysidan olib tashlangan (egasi, 2026-11-29); quyidagi API va saqlangan sozlamalar o‘z kuchida. `permissions` sahifasi faqat adminniki: bu rollarni boshqarishni delegatsiya orqali egallab olish va adminni bloklab qo‘yishdan himoya qiladi. Platforma rollarini tenant admin boshqarmaydi.\n\n## Baholash tartibi\n\n1. Sessiya, active user, kompaniya holati va obuna.\n2. Tenant RLS, project/warehouse/own custody scope.\n3. Individual deny ustun. Rolning read=false holati sahifani yopadi.\n4. Individual grant, keyin rol–sahifa–CRUD override, keyin bazaviy rol.\n5. Domain transition va alohida review qoidalari. CREATE huquqi boshqa xodim sarfini o‘z-o‘zidan qabul qilishga ruxsat emas.\n\nPOST /v1/company/role-permissions optimistic version + idempotency bilan saqlaydi. GET /v1/me/permissions frontend menyusi va amallari manbasi. Backend har so‘rovda qayta o‘qiydi; frontend 15 soniyada yoki focusda yangilanadi. UI yashirish xavfsizlik o‘rnini bosmaydi.\n\n## Rol × domain amal\n\n| Permission | Sahifa / CRUD | ' +
  roles.join(' | ') +
  ' |\n|---|---|' +
  roles.map(() => '---').join('|') +
  '|\n';
for (const [permission, [page, action]] of Object.entries(permissionPage))
  matrix += `| ${permission} | ${page} / ${action} | ${roles.map((role) => (basePermissions[role]!.includes(permission as any) ? '✓' : '—')).join(' | ')} |\n`;
matrix +=
  '\n## Sahifalar\n\n' +
  pages.map((p) => '- `' + p + '`: ' + actions.join(', ')).join('\n') +
  '\n\nForma va tafsilotlar o‘z biznes sahifasining huquqini oladi: masalan smeta yaratish va tahrirlash sahifalari estimates.create va estimates.update bilan alohida filtrlanadi. Moliya dizayn ekranlari alohida bank_cash, invoices, payroll, budgets va boshqa sahifa keylariga moslangan; profil self-service hisoblanadi.\n\n## Platforma chegaralari (D21, 2026-10-22)\n\nKo‘rish (kompaniyalar, tariflar, daromad, qarzdorlar, murojaatlar) barcha platforma xodimlariga ochiq. Amallar quyidagi ruxsatlar bilan; platforma egasida hammasi doim bor, super admin va support uchun standart qiymatlar jadvalda, egasi yoki `permissions.manage` ruxsati bor xodim ularni “Platforma ruxsatlari” sahifasida o‘zgartiradi (super admin qatorini faqat egasi yoki super admin). Egasiga tegishli cheklovlar qat’iy: egasini hech kim bloklamaydi va rolini o‘zgartirmaydi; egasining parolini faqat super admin tiklaydi (havola unga ko‘rsatiladi); o‘zini hech kim tiklamaydi. Super admin uchun Telegram 2FA majburiy: bot sozlangan, Telegram ulanmagan bo‘lsa faqat profil va Telegramni ulash ochiq (TWO_FACTOR_SETUP_REQUIRED). Kompaniya tuzatishlari (`tenants.correct`) kompaniya sahifalariga kirishsiz, tayyor amallar bilan: storno, ish hajmini tuzatish, xodimni faolsizlantirish, sessiya va Telegramni uzish, adminlikni o‘tkazish; hujjat kompaniya admini nomidan (created_by), audit platforma xodimiga yoziladi (`platform_correction`). Break-glass o‘chirilgan; super admin PostgreSQL SUPERUSER emas.\n\n| Platforma ruxsati | platform_owner | super_admin | support |\n|---|---|---|---|\n' +
  platformPermissions
    .map(
      (p) =>
        `| ${p} | ✓ | ${platformDefaults.super_admin.includes(p) ? '✓' : '—'} | ${platformDefaults.support.includes(p) ? '✓' : '—'} |`,
    )
    .join('\n') +
  '\n\n## Sezgir maydonlar\n\nprices.read bo‘lmasa unit_price, unit_cost, total, value, value_delta, amount chiqarilmaydi. Finance read alohida huquq. Hash/token/secret hech qachon oddiy employee DTOda yo‘q. RLS faqat tenant chegarasi; project/custodian filtri handlerlarda. Eksport, worker, fayl va jami ham shu chegarani saqlashi kerak.\n';
await writeFile('../docs/backend/BARPO_PERMISSIONS.md', matrix);
await app.close();
await pool.end();
console.log(
  `${definitions.length} endpoint: OpenAPI, database DDL va ruxsatlar hujjati yangilandi.`,
);
