import { type Db, type Row, one } from './db.js';
import { invariant } from './errors.js';
export const roles = [
  'super_admin',
  'platform_owner',
  'support',
  'tenant_admin',
  'foreman',
  'warehouse_manager',
  'financier',
  'accountant',
  'manager',
  'pto_engineer',
] as const;
export const tenantRoles = [
  'tenant_admin',
  'foreman',
  'warehouse_manager',
  'financier',
  'accountant',
  'manager',
  'pto_engineer',
] as const;
export const permissions = [
  'projects.read',
  'projects.write',
  'employees.read',
  'employees.manage',
  'estimates.read',
  'estimates.import',
  'estimates.edit',
  'prices.read',
  'stock.read',
  'stock.receive',
  'stock.send',
  'stock.accept',
  'stock.consume',
  'stock.review',
  'stock.reverse',
  'finance.read',
  'finance.allocate',
  'finance.post',
  'finance.reverse',
  'tasks.read',
  'tasks.manage',
  'reports.read',
  'reports.submit',
  'reports.review',
  'files.read',
  'files.write',
  'integrations.read',
  'audit.read',
  'pricing.read',
  'pricing.write',
] as const;
export type Permission = (typeof permissions)[number];
export const pages = [
  'dashboard',
  'projects',
  'employees',
  'estimates',
  'stock',
  'finance',
  'tasks',
  'reports',
  'files',
  'integrations',
  'camera',
  'billing',
  'settings',
  'permissions',
  'audit',
  'accounting_documents',
  'invoices',
  'bank_cash',
  'counterparties',
  'payroll',
  'reconciliation',
  'financial_reports',
  'allocations',
  'budgets',
  'plan_actual',
  'forecast',
  'payment_requests',
  'payment_calendar',
  'pricing',
] as const;
export const actions = ['create', 'read', 'update', 'delete'] as const;
export type Page = (typeof pages)[number];
export type Action = (typeof actions)[number];
export const financialPages: Partial<Record<string, Page>> = {
  allocation: 'allocations',
  purchase_order: 'payment_requests',
  supplier_invoice: 'invoices',
  opening_debt: 'accounting_documents',
  labor: 'payroll',
  equipment: 'accounting_documents',
  service: 'accounting_documents',
  payment: 'bank_cash',
  receipt: 'bank_cash',
  advance: 'bank_cash',
  // Avans hisobi pul harakati emas, lekin qarzni yopadi — to'lov qila oladiganlarga beriladi.
  advance_offset: 'bank_cash',
  cash_transfer: 'bank_cash',
  reversal: 'accounting_documents',
};
export const financeSubpages = new Set([
  'accounting_documents',
  'invoices',
  'bank_cash',
  'counterparties',
  'payroll',
  'reconciliation',
  'financial_reports',
  'allocations',
  'budgets',
  'plan_actual',
  'forecast',
  'payment_requests',
  'payment_calendar',
]);
export const permissionPage: Record<Permission, [Page, Action]> = {
  'projects.read': ['projects', 'read'],
  'projects.write': ['projects', 'create'],
  'employees.read': ['employees', 'read'],
  'employees.manage': ['employees', 'update'],
  'estimates.read': ['estimates', 'read'],
  'estimates.import': ['estimates', 'create'],
  'estimates.edit': ['estimates', 'update'],
  'prices.read': ['finance', 'read'],
  'stock.read': ['stock', 'read'],
  'stock.receive': ['stock', 'create'],
  'stock.send': ['stock', 'create'],
  'stock.accept': ['stock', 'update'],
  'stock.consume': ['stock', 'create'],
  'stock.review': ['stock', 'update'],
  'stock.reverse': ['stock', 'delete'],
  'finance.read': ['finance', 'read'],
  'finance.allocate': ['finance', 'create'],
  'finance.post': ['finance', 'create'],
  'finance.reverse': ['finance', 'delete'],
  'tasks.read': ['tasks', 'read'],
  'tasks.manage': ['tasks', 'update'],
  'reports.read': ['reports', 'read'],
  'reports.submit': ['reports', 'create'],
  'reports.review': ['reports', 'update'],
  'files.read': ['files', 'read'],
  'files.write': ['files', 'create'],
  'integrations.read': ['integrations', 'read'],
  'audit.read': ['audit', 'read'],
  'pricing.read': ['pricing', 'read'],
  'pricing.write': ['pricing', 'create'],
};
const common: Permission[] = [
  'projects.read',
  'tasks.read',
  'reports.read',
  'files.read',
  'files.write',
];
/**
 * Egasi qarori (2026-10-16): mijoz admini ombor va materiallarni faqat ko'radi. Ombor amallari (kirim,
 * jo'natish, qabul, sarf, tekshirish, storno, inventarizatsiya) faqat tegishli xodim rollarida; individual
 * grant ham adminga ochmaydi (`allowed` qattiq rad etadi). Ombor yaratish (projects.write) va ombor
 * mudirini biriktirish (employees.manage) adminda qoladi.
 */
export const adminReadOnlyStock: readonly Permission[] = [
  'stock.receive',
  'stock.send',
  'stock.accept',
  'stock.consume',
  'stock.review',
  'stock.reverse',
];
export const basePermissions: Record<string, readonly Permission[]> = {
  tenant_admin: permissions.filter((p) => !adminReadOnlyStock.includes(p)),
  // Brigadir roli yo'q (egasi, 2026-11-23): prorab omborchidan materialni qabul qiladi va o'zi sarf qiladi
  // (tasdiqsiz), hisobotni yozadi; hisobotni bosh muhandis yoki admin tasdiqlaydi.
  foreman: [
    ...common,
    'stock.read',
    'stock.accept',
    'stock.consume',
    'tasks.manage',
    'reports.submit',
    'estimates.read',
  ],
  // stock.reverse: storno va inventarizatsiya endi ombor mudirida (admin ombor amallarini bajarmaydi).
  warehouse_manager: [...common, 'stock.read', 'stock.receive', 'stock.send', 'stock.reverse'],
  financier: [
    ...common,
    'estimates.read',
    'estimates.import',
    'prices.read',
    'finance.read',
    'finance.allocate',
    'pricing.read',
    'pricing.write',
  ],
  // finance.allocate: Figma bo'yicha buxgalter talabnomalarga mablag' ajratadi (egasi, 2026-10-16).
  // stock.read (2026-10-17): yetkazib beruvchi invoysi ombor kirimiga bog'lanadi — kirimlar ro'yxatini o'qimasa
  // buxgalter invoys yarata olmasdi; Figma "Hisob hisobotlari"da "Ombor hisoboti" ham bor. Ombor amallari yo'q.
  accountant: [
    ...common,
    'stock.read',
    'estimates.read',
    'prices.read',
    'finance.read',
    'finance.allocate',
    'finance.post',
    'finance.reverse',
  ],
  // Bosh muhandis (Figma, egasi 2026-10-16): obyekt va blok yaratadi, smeta tuzadi va tahrirlaydi, narxni
  // ko'radi, xodimlar ro'yxatini faqat ko'radi (boshqarish adminda), ombor qoldig'ini ko'radi, hisobot
  // yuboradi va tekshiradi. Moliya sahifalari yo'q.
  manager: [
    ...common,
    'projects.write',
    'employees.read',
    'estimates.read',
    'estimates.import',
    'estimates.edit',
    'prices.read',
    'stock.read',
    'tasks.manage',
    'reports.submit',
    'reports.review',
  ],
  // PTO injeneri (D44, egasi 2026-11-24): smetani import qiladi va tahrirlaydi, narxni va F-2/F-3 dalolatnomani
  // ko'radi, ombor qoldig'ini ko'radi. Obyekt yaratmaydi, vazifalarni boshqarmaydi, moliya sahifalari va ombor amallari
  // yo'q. Smeta arxivi mijoz adminida (D24). Egasi (2026-11-29): obyekt vazifalarini va faqat qabul qilingan
  // hisobotlarni ko'radi; hisobot yubormaydi va tasdiqlamaydi.
  pto_engineer: [
    ...common,
    'estimates.read',
    'estimates.import',
    'estimates.edit',
    'prices.read',
    'stock.read',
  ],
  super_admin: [],
  platform_owner: [],
  support: [],
};
async function permissionContext(db: Db, actor: Row) {
  db.permissionCache ??= new Map();
  const key = `${actor.tenant_id}:${actor.id}:${actor.role}`;
  const cached = db.permissionCache.get(key);
  if (cached) return cached;
  const overrides = (
    await db.query(
      'SELECT permission,effect FROM permission_overrides WHERE tenant_id=$1 AND user_id=$2',
      [actor.tenant_id, actor.id],
    )
  ).rows;
  const policies = (
    await db.query(
      'SELECT page,action,allowed FROM role_page_permissions WHERE tenant_id=$1 AND role=$2',
      [actor.tenant_id, actor.role],
    )
  ).rows;
  const result = { overrides, policies };
  db.permissionCache.set(key, result);
  return result;
}
export async function allowed(
  db: Db,
  actor: Row,
  permission: Permission,
  requestedAction?: Action,
  requestedPage?: Page,
) {
  if (!actor.tenant_id) return false;
  // D21: platforma tuzatishi (routes-platform-admin.ts) — ruxsat platforma tomonida (tenants.correct) tekshirilgan.
  if (actor.correction) return true;
  if (actor.role === 'tenant_admin' && adminReadOnlyStock.includes(permission)) return false;
  const context = await permissionContext(db, actor);
  const override = context.overrides.find((o) => o.permission === permission);
  if (override?.effect === 'deny') return false;
  const [defaultPage, defaultAction] = permissionPage[permission];
  const page = requestedPage ?? defaultPage;
  const action = requestedAction ?? defaultAction;
  const policy = context.policies.filter(
    (p) => p.page === page && ['read', action].includes(p.action),
  );
  if (policy.some((p) => p.action === 'read' && !p.allowed)) return false;
  if (override?.effect === 'grant') return true;
  const match = policy.find((p) => p.action === action);
  if (match) return match.allowed;
  return basePermissions[actor.role]?.includes(permission) ?? false;
}
export async function pageAllowed(db: Db, actor: Row, page: Page, action: Action) {
  if (!actor.tenant_id) return false;
  if (actor.correction) return true;
  if (actor.role === 'tenant_admin') return !(page === 'stock' && action !== 'read');
  if (page === 'permissions') return false;
  const domainPage = financeSubpages.has(page) ? 'finance' : page;
  let bindings = permissions.filter(
    (p) =>
      permissionPage[p][0] === domainPage &&
      (permissionPage[p][1] === action ||
        ((p === 'projects.write' || p === 'tasks.manage' || p === 'employees.manage') &&
          action !== 'read') ||
        (p === 'employees.manage' && action === 'read') ||
        (p === 'reports.submit' && action === 'update')),
  );
  if (financeSubpages.has(page) && action === 'create')
    bindings = bindings.filter(
      (p) =>
        p ===
        (['allocations', 'budgets', 'payment_requests'].includes(page)
          ? 'finance.allocate'
          : 'finance.post'),
    );
  if (domainPage === 'finance' && action === 'read')
    bindings = bindings.filter((p) => p === 'finance.read');
  const context = await permissionContext(db, actor);
  const denied = context.overrides.filter((o) => o.effect === 'deny').map((r) => r.permission);
  if (bindings.length > 0 && bindings.every((p) => denied.includes(p))) return false;
  const rows = context.policies.filter((p) => p.page === page);
  if (rows.some((r) => r.action === 'read' && !r.allowed)) return false;
  const explicit = rows.find((r) => r.action === action);
  if (explicit) return explicit.allowed;
  if (page === 'dashboard') return action === 'read';
  if (page === 'tasks' && action === 'update') return allowed(db, actor, 'tasks.read');
  if (
    page === 'stock' &&
    action === 'update' &&
    ((await allowed(db, actor, 'stock.send')) || (await allowed(db, actor, 'stock.receive')))
  )
    return true;
  if (page === 'camera') return false;
  for (const p of bindings) if (await allowed(db, actor, p, action, page)) return true;
  return false;
}
export async function effectivePages(db: Db, actor: Row) {
  const result: Record<string, Record<string, boolean>> = {};
  for (const page of pages) {
    const entry: Record<string, boolean> = {};
    for (const action of actions) entry[action] = await pageAllowed(db, actor, page, action);
    result[page] = entry;
  }
  return result;
}
export async function delegatableRole(db: Db, actor: Row, role: string) {
  if (actor.role === 'tenant_admin') return;
  const target = { ...actor, id: '00000000-0000-0000-0000-000000000000', role };
  for (const permission of permissions)
    if (await allowed(db, target, permission))
      invariant(await allowed(db, actor, permission), 'DELEGATION_EXCEEDS_OWN_PERMISSIONS', 403);
}
export async function permit(
  db: Db,
  actor: Row,
  permission: Permission,
  action?: Action,
  page?: Page,
) {
  invariant(await allowed(db, actor, permission, action, page), 'FORBIDDEN', 403);
}
export async function projectScope(db: Db, actor: Row, id: string) {
  const project = await one(
    db,
    'SELECT * FROM projects WHERE tenant_id=$1 AND id=$2 AND archived_at IS NULL',
    [actor.tenant_id, id],
  );
  if (actor.role !== 'tenant_admin')
    invariant(
      (
        await db.query(
          'SELECT 1 FROM project_assignments WHERE tenant_id=$1 AND project_id=$2 AND user_id=$3',
          [actor.tenant_id, id, actor.id],
        )
      ).rowCount,
      'NOT_FOUND',
      404,
    );
  return project;
}
/**
 * Xodimlar doirasi (egasi, 2026-12-15): admin hammani ko'radi; boshqa rol (bosh muhandis) faqat o'zini va
 * o'zi biriktirilgan faol obyektlardagi xodimlarni. `sql(p)` — `users u` uchun shart, `p` o'rniga `userId` beriladi.
 */
export function employeeScope(actor: Row) {
  return {
    userId: actor.role === 'tenant_admin' ? null : (actor.id as string),
    sql: (p: string) =>
      `(${p}::uuid IS NULL OR u.id=${p}::uuid OR EXISTS(SELECT 1 FROM project_assignments a1
         JOIN project_assignments a2 ON a2.tenant_id=a1.tenant_id AND a2.project_id=a1.project_id AND a2.user_id=${p}::uuid
         JOIN projects sp ON sp.tenant_id=a1.tenant_id AND sp.id=a1.project_id AND sp.archived_at IS NULL
         WHERE a1.tenant_id=u.tenant_id AND a1.user_id=u.id))`,
  };
}
export async function accountScope(db: Db, actor: Row, id: string, custodySelf = true) {
  const account = await one(db, 'SELECT * FROM stock_accounts WHERE tenant_id=$1 AND id=$2', [
    actor.tenant_id,
    id,
  ]);
  await projectScope(db, actor, account.project_id);
  if (actor.role !== 'tenant_admin' && account.warehouse_id && actor.role === 'warehouse_manager') {
    invariant(
      (
        await db.query(
          'SELECT 1 FROM warehouse_assignments WHERE tenant_id=$1 AND warehouse_id=$2 AND user_id=$3',
          [actor.tenant_id, account.warehouse_id, actor.id],
        )
      ).rowCount,
      'NOT_FOUND',
      404,
    );
  }
  // Prorab ombor qoldig'ini ko'rmaydi, faqat o'z qo'lidagi hisobni (egasi, 2026-11-29); qaytarishda ombor
  // faqat manzil sifatida (custodySelf=false) tanlanadi.
  if (custodySelf && actor.role === 'foreman')
    invariant(account.custodian_id === actor.id, 'NOT_FOUND', 404);
  return account;
}
/**
 * Egasi (2026-11-29): bitta obyektda bosh muhandis, prorab, PTO injeneri, finansist va ombor mudiridan bittadan
 * (faol) xodim. Ikkinchisi biriktirilmaydi — avval eskisini obyektdan olib tashlash kerak.
 */
export const singleProjectRoles: readonly string[] = [
  'manager',
  'foreman',
  'pto_engineer',
  'financier',
  'warehouse_manager',
];
export async function assertProjectRoleFree(
  db: Db,
  tenant: string,
  project: string,
  userId: string,
  role: string,
) {
  if (!singleProjectRoles.includes(role)) return;
  invariant(
    !(
      await db.query(
        `SELECT 1 FROM project_assignments a JOIN users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
         WHERE a.tenant_id=$1 AND a.project_id=$2 AND a.user_id<>$3 AND u.role=$4 AND u.active`,
        [tenant, project, userId, role],
      )
    ).rowCount,
    'PROJECT_ROLE_TAKEN',
    409,
  );
}
/**
 * Hisobot oluvchilari (egasi, 2026-11-29): prorab hisobotini obyektga biriktirilgan bosh muhandisga, boshqa muallif
 * (bosh muhandis, admin) — mijoz adminiga yuboradi. Birinchisi — standart oluvchi.
 */
export async function reportRecipients(db: Db, actor: Row, projectId: string) {
  return (
    await db.query(
      `SELECT u.id,u.display_name,u.role FROM users u
       WHERE u.tenant_id=$1 AND u.active AND u.id<>$3
         AND CASE WHEN $4 THEN u.role='manager' AND EXISTS(SELECT 1 FROM project_assignments a WHERE a.tenant_id=u.tenant_id AND a.project_id=$2 AND a.user_id=u.id)
                  ELSE u.role='tenant_admin' END
       ORDER BY u.display_name,u.id`,
      [actor.tenant_id, projectId, actor.id, actor.role === 'foreman'],
    )
  ).rows as { id: string; display_name: string; role: string }[];
}
/** Yangi hisobot oluvchisi: tanlangani ro'yxatda bo'lishi kerak; tanlanmasa — birinchisi. */
export async function reportRecipient(db: Db, actor: Row, projectId: string, chosen?: string) {
  const list = await reportRecipients(db, actor, projectId);
  invariant(list.length, 'REPORT_RECIPIENT_MISSING');
  if (!chosen) return list[0]!.id;
  invariant(
    list.some((u) => u.id === chosen),
    'REPORT_RECIPIENT_INVALID',
    400,
  );
  return chosen;
}
/**
 * Hisobot ko'rinishi (egasi, 2026-11-29): muallif, oluvchi va mijoz admini; oluvchisiz eski hisobotni `reports.review`
 * egasi; PTO injeneri faqat qabul qilingan hisobotlarni ko'radi. SQL parametrlar: me, admin, reviewer, pto.
 */
export async function reportAccess(db: Db, actor: Row) {
  return {
    me: actor.id as string,
    admin: actor.role === 'tenant_admin',
    reviewer: await allowed(db, actor, 'reports.review'),
    pto: actor.role === 'pto_engineer',
  };
}
export const reportVisibleSql = (me: string, admin: string, reviewer: string, pto: string) =>
  `(r.author_id=${me} OR r.recipient_id=${me} OR ${admin} OR (r.recipient_id IS NULL AND ${reviewer}) OR (${pto} AND r.status='accepted'))`;
export async function canSeeReport(db: Db, actor: Row, report: Row) {
  const a = await reportAccess(db, actor);
  return (
    report.author_id === a.me ||
    report.recipient_id === a.me ||
    a.admin ||
    (!report.recipient_id && a.reviewer) ||
    (a.pto && report.status === 'accepted')
  );
}
export async function assignedUser(db: Db, tenant: string, project: string, id: string) {
  const user = await one(db, 'SELECT id,role FROM users WHERE tenant_id=$1 AND id=$2 AND active', [
    tenant,
    id,
  ]);
  if (user.role !== 'tenant_admin')
    invariant(
      (
        await db.query(
          'SELECT 1 FROM project_assignments WHERE tenant_id=$1 AND project_id=$2 AND user_id=$3',
          [tenant, project, id],
        )
      ).rowCount,
      'USER_OUTSIDE_PROJECT',
    );
  return user;
}
export function redactPrices(value: any): any {
  if (Array.isArray(value)) return value.map(redactPrices);
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key]) =>
          ![
            'unit_price',
            'labor_rate',
            'unit_cost',
            'total',
            'material_total',
            'work_total',
            'value',
            'value_delta',
            'amount',
            'price',
            'monthly_price',
            'fact_value',
            // S2, D41: smeta sarlavhasidagi pudrat shartnomasi summasi
            'contract_amount',
            // S3 (D36–D39): smeta narxi zanjiri va uning foizlari (prorab va boshqa narxsiz rollar ko'rmaydi)
            'price_summary',
            'other_costs_percent',
            'profit_percent',
            'production_costs_percent',
            'vat_percent',
            // Form 5 preview (D29/S3): platforma jami, Excel jami va qatorma-qator solishtiruv
            'direct_total',
            'excel_total',
            'excel_difference',
            'platform_amount',
            'difference',
            // Narx varaqasi (Bosqich 4)
            'cost',
            'cost_m2',
            'sale_m2',
            'sale_m2_usd',
            'price_usd',
            'plan_value',
            'forecast_value',
            'forecast_m2',
            'plan_total',
            'fact_total',
            'forecast_total',
          ].includes(key),
      )
      .map(([k, v]) => [k, redactPrices(v)]),
  );
}
