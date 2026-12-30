import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, asc, count, eq, ne, or, sql } from 'drizzle-orm';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createAccessToken,
  hashPassword,
  verifyPassword,
  type SessionRole,
} from './src/lib/auth-tokens.ts';
import { db, listMissingTables } from './src/db/index.ts';
import {
  auditLogs,
  crewMembers,
  depot,
  missions,
  users,
  vehicles,
  type UserRow,
} from './src/db/schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

class DomainError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type RateBucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateBucket>();
function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}
function clientRateKey(req: express.Request, scope: string, identity = ''): string {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded || req.ip || 'unknown')
    .split(',')[0]
    .trim();
  return `${scope}:${ip}:${identity.toLowerCase()}`;
}

function sanitizeText(value: unknown, maxLen = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function sanitizeNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeRole(value: unknown): SessionRole {
  return value === 'admin' ? 'admin' : 'operador';
}

const USERNAME_FORMAT = /^[a-z0-9._-]{3,40}$/;
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateUsername(username: string): void {
  if (!USERNAME_FORMAT.test(username)) {
    throw new DomainError(
      400,
      'O login deve ter de 3 a 40 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.'
    );
  }
}

function validateEmail(email: string): void {
  if (email && (email.length > 254 || !EMAIL_FORMAT.test(email))) {
    throw new DomainError(400, 'Informe um e-mail válido ou deixe o campo vazio.');
  }
}

function validatePassword(password: string): void {
  if (password.length < 8 || password.length > 128) {
    throw new DomainError(400, 'A senha deve ter entre 8 e 128 caracteres.');
  }
}

/** Erros do Postgres traduzidos sem vazar detalhe interno nem credenciais. */
function handleRouteError(res: express.Response, err: unknown, fallback: string): void {
  if (err instanceof DomainError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // O Drizzle embrulha o erro do Postgres em `cause`; o código pode estar lá.
  const codeOf = (value: unknown): string =>
    value && typeof value === 'object' && 'code' in value
      ? String((value as { code: unknown }).code)
      : '';
  const code =
    codeOf(err) ||
    codeOf(err && typeof err === 'object' ? (err as { cause?: unknown }).cause : undefined);
  if (code === '42P01') {
    // undefined_table: schema ainda não aplicado via cloudsql.UpdateSchema.
    res.status(503).json({
      error:
        'Banco de dados ainda não criado. As tabelas precisam ser criadas no AI Studio (UpdateSchema) antes do primeiro acesso.',
      code: 'DATABASE_NOT_READY',
    });
    return;
  }
  if (code === '23505') {
    res.status(409).json({ error: 'Já existe um registro com esse login ou e-mail.' });
    return;
  }
  if (
    ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', '28P01', '3D000', '57P03'].includes(code)
  ) {
    console.error('Banco de dados indisponível:', code);
    res.status(503).json({
      error: 'Banco de dados indisponível no momento. Tente novamente em instantes.',
      code: 'DATABASE_UNAVAILABLE',
    });
    return;
  }
  console.error(fallback, err);
  res.status(500).json({ error: fallback });
}

function toAccountUser(row: UserRow) {
  return {
    id: row.uid,
    name: row.name,
    username: row.username,
    email: row.email || undefined,
    role: normalizeRole(row.role),
    active: row.active,
    createdAt: row.createdAt,
  };
}

function issueToken(row: UserRow): string {
  return createAccessToken({
    userId: row.id,
    uid: row.uid,
    username: row.username,
    name: row.name,
    role: normalizeRole(row.role),
  });
}

async function countUsers(): Promise<number> {
  const rows = await db.select({ value: count() }).from(users);
  return Number(rows[0]?.value ?? 0);
}

/** Usuário da sessão conferido no banco (ativo e perfil atuais, não os do token). */
async function requireActiveUser(req: AuthRequest): Promise<UserRow> {
  const rows = await db
    .select()
    .from(users)
    .where(and(eq(users.id, req.user!.userId), eq(users.uid, req.user!.uid)))
    .limit(1);
  const row = rows[0];
  if (!row) {
    throw new DomainError(401, 'Sessão inválida. Faça login novamente.');
  }
  if (!row.active) {
    throw new DomainError(403, 'Esta conta foi desativada pelo administrador.');
  }
  return row;
}

async function requireAdminUser(req: AuthRequest): Promise<UserRow> {
  const row = await requireActiveUser(req);
  if (normalizeRole(row.role) !== 'admin') {
    throw new DomainError(403, 'Acesso restrito a administradores.');
  }
  return row;
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function recordAudit(
  tx: DbTransaction,
  actor: UserRow,
  entityType: string,
  entityId: string,
  action: string,
  details = ''
): Promise<void> {
  await tx.insert(auditLogs).values({
    entityType,
    entityId,
    action,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: normalizeRole(actor.role),
    details: details.slice(0, 500),
    createdAt: nowIso(),
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: nowIso() });
});

// ---------------------------------------------------------------------------
// Autenticação: cadastro público fechado; bootstrap do admin só com zero
// contas (primeiro acesso). Sem senha padrão no código.
// ---------------------------------------------------------------------------

app.get('/api/auth/bootstrap-status', async (_req, res) => {
  try {
    res.json({ registrationOpen: (await countUsers()) === 0 });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao verificar o cadastro inicial.');
  }
});

app.post('/api/auth/bootstrap', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const name = sanitizeText(body.name, 120);
    const username = sanitizeText(body.username, 40).toLowerCase();
    const email = sanitizeText(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!rateLimit(clientRateKey(req, 'bootstrap', username), 5, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Muitas tentativas. Aguarde e tente novamente.' });
      return;
    }
    if (name.length < 3) {
      throw new DomainError(400, 'Informe o nome completo do administrador.');
    }
    validateUsername(username);
    validateEmail(email);
    validatePassword(password);

    const passwordHash = await hashPassword(password);
    const created = await db.transaction(async (tx) => {
      // Trava consultiva: dois primeiros acessos simultâneos não criam dois admins.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(727001)`);
      const rows = await tx.select({ value: count() }).from(users);
      if (Number(rows[0]?.value ?? 0) > 0) {
        throw new DomainError(
          403,
          'O cadastro inicial já foi concluído. Entre com sua conta ou peça acesso ao administrador.'
        );
      }
      const ts = nowIso();
      const inserted = await tx
        .insert(users)
        .values({
          uid: `usr-${crypto.randomUUID()}`,
          name,
          username,
          email: email || null,
          passwordHash,
          role: 'admin',
          active: true,
          createdAt: ts,
          updatedAt: ts,
        })
        .returning();
      const admin = inserted[0];
      await recordAudit(tx, admin, 'user', admin.uid, 'bootstrap_admin_created', username);
      return admin;
    });

    res.status(201).json({ token: issueToken(created), user: toAccountUser(created) });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao criar a conta do administrador.');
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const identifier = sanitizeText(body.username, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Informe usuário e senha.' });
      return;
    }
    if (!rateLimit(clientRateKey(req, 'login', identifier), 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Muitas tentativas de login. Aguarde 15 minutos.' });
      return;
    }

    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.username, identifier), eq(users.email, identifier)))
      .limit(1);
    const found = rows[0];
    if (!found || !(await verifyPassword(password, found.passwordHash))) {
      res.status(401).json({ error: 'Usuário ou senha incorretos. Verifique suas credenciais.' });
      return;
    }
    if (!found.active) {
      res.status(403).json({ error: 'Esta conta foi desativada pelo administrador.' });
      return;
    }

    res.json({ token: issueToken(found), user: toAccountUser(found) });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao autenticar.');
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const row = await requireActiveUser(req);
    res.json({ user: toAccountUser(row) });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao validar sessão.');
  }
});

// ---------------------------------------------------------------------------
// Usuários (somente administrador)
// ---------------------------------------------------------------------------

app.get('/api/users', requireAuth, async (req: AuthRequest, res) => {
  try {
    await requireAdminUser(req);
    const rows = await db.select().from(users).orderBy(asc(users.createdAt), asc(users.id));
    res.json({ users: rows.map(toAccountUser) });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao listar usuários.');
  }
});

app.post('/api/users', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireAdminUser(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const name = sanitizeText(body.name, 120);
    const username = sanitizeText(body.username, 40).toLowerCase();
    const email = sanitizeText(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const role = normalizeRole(body.role);
    const active = body.active !== false;

    if (name.length < 3) {
      throw new DomainError(400, 'O nome completo deve ter pelo menos 3 caracteres.');
    }
    validateUsername(username);
    validateEmail(email);
    validatePassword(password);

    const conflicts = await db
      .select({ username: users.username, email: users.email })
      .from(users)
      .where(email ? or(eq(users.username, username), eq(users.email, email)) : eq(users.username, username));
    if (conflicts.some((row) => row.username === username)) {
      throw new DomainError(409, `O login "${username}" já está cadastrado. Escolha outro.`);
    }
    if (email && conflicts.some((row) => row.email === email)) {
      throw new DomainError(409, `O e-mail "${email}" já está cadastrado para outro usuário.`);
    }

    const passwordHash = await hashPassword(password);
    const created = await db.transaction(async (tx) => {
      const ts = nowIso();
      const inserted = await tx
        .insert(users)
        .values({
          uid: `usr-${crypto.randomUUID()}`,
          name,
          username,
          email: email || null,
          passwordHash,
          role,
          active,
          createdAt: ts,
          updatedAt: ts,
        })
        .returning();
      await recordAudit(tx, actor, 'user', inserted[0].uid, 'user_created', `${username} (${role})`);
      return inserted[0];
    });

    res.status(201).json({ user: toAccountUser(created) });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao cadastrar usuário.');
  }
});

app.patch('/api/users/:uid', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireAdminUser(req);
    const uid = sanitizeText(req.params.uid, 80);
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const target = rows[0];
    if (!target) {
      throw new DomainError(404, 'Usuário não encontrado.');
    }

    const updates: Partial<typeof users.$inferInsert> = { updatedAt: nowIso() };
    const changed: string[] = [];

    if (typeof body.name === 'string') {
      const name = sanitizeText(body.name, 120);
      if (name.length < 3) {
        throw new DomainError(400, 'O nome completo deve ter pelo menos 3 caracteres.');
      }
      updates.name = name;
      changed.push('nome');
    }
    if (typeof body.username === 'string') {
      const username = sanitizeText(body.username, 40).toLowerCase();
      validateUsername(username);
      if (username !== target.username) {
        const conflict = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.username, username), ne(users.id, target.id)))
          .limit(1);
        if (conflict.length > 0) {
          throw new DomainError(409, `O login "${username}" já está em uso por outro usuário.`);
        }
      }
      updates.username = username;
      changed.push('login');
    }
    if (typeof body.email === 'string') {
      const email = sanitizeText(body.email, 254).toLowerCase();
      validateEmail(email);
      if (email && email !== target.email) {
        const conflict = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, email), ne(users.id, target.id)))
          .limit(1);
        if (conflict.length > 0) {
          throw new DomainError(409, `O e-mail "${email}" já está em uso por outro usuário.`);
        }
      }
      updates.email = email || null;
      changed.push('e-mail');
    }
    if (typeof body.role === 'string') {
      updates.role = normalizeRole(body.role);
      changed.push('perfil');
    }
    if (typeof body.active === 'boolean') {
      updates.active = body.active;
      changed.push(body.active ? 'ativado' : 'desativado');
    }
    if (typeof body.password === 'string' && body.password.length > 0) {
      validatePassword(body.password);
      updates.passwordHash = await hashPassword(body.password);
      changed.push('senha redefinida');
    }

    // Nunca deixar o sistema sem administrador ativo (nem o próprio admin se travar).
    const nextRole = normalizeRole(updates.role ?? target.role);
    const nextActive = updates.active ?? target.active;
    if (normalizeRole(target.role) === 'admin' && target.active && (nextRole !== 'admin' || !nextActive)) {
      const admins = await db
        .select({ value: count() })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.active, true), ne(users.id, target.id)));
      if (Number(admins[0]?.value ?? 0) === 0) {
        throw new DomainError(400, 'O sistema deve manter pelo menos um administrador ativo.');
      }
    }

    const updated = await db.transaction(async (tx) => {
      const result = await tx
        .update(users)
        .set(updates)
        .where(eq(users.id, target.id))
        .returning();
      await recordAudit(
        tx,
        actor,
        'user',
        target.uid,
        'user_updated',
        `${target.username}: ${changed.join(', ') || 'sem alterações'}`
      );
      return result[0];
    });

    res.json({ user: toAccountUser(updated) });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao atualizar usuário.');
  }
});

app.delete('/api/users/:uid', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireAdminUser(req);
    const uid = sanitizeText(req.params.uid, 80);

    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const target = rows[0];
    if (!target) {
      throw new DomainError(404, 'Usuário não encontrado.');
    }
    if (target.id === actor.id) {
      throw new DomainError(400, 'Você não pode excluir sua própria conta conectada.');
    }
    if (normalizeRole(target.role) === 'admin' && target.active) {
      const admins = await db
        .select({ value: count() })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.active, true), ne(users.id, target.id)));
      if (Number(admins[0]?.value ?? 0) === 0) {
        throw new DomainError(400, 'Não é possível excluir o único administrador ativo do sistema.');
      }
    }

    await db.transaction(async (tx) => {
      await tx.delete(users).where(eq(users.id, target.id));
      await recordAudit(tx, actor, 'user', target.uid, 'user_deleted', target.username);
    });

    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao excluir usuário.');
  }
});

// ---------------------------------------------------------------------------
// Dados operacionais (veículos, equipe, missões, base)
//
// O frontend trabalha com as listas inteiras (planilha do dia, modal de
// frota), então a gravação substitui a lista inteira numa transação, com
// registro em audit_logs. A leitura devolve o estado completo.
// ---------------------------------------------------------------------------

const VEHICLE_STATUSES = ['ativo', 'reserva', 'manutencao'];
const CREW_ROLES = ['motorista', 'mecanico', 'ajudante', 'eletricista'];
const CREW_STATUSES = ['disponivel', 'em_rota', 'folga'];
const MISSION_STATUSES = ['pendente', 'a_caminho', 'no_local', 'concluido'];
const MISSION_PRIORITIES = ['normal', 'urgente', 'baixa'];

function pickEnum(value: unknown, allowed: string[], fallback: string): string {
  return typeof value === 'string' && allowed.includes(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function sanitizeIdList<T extends { id: string }>(items: T[], label: string): T[] {
  const seen = new Set<string>();
  for (const item of items) {
    if (!item.id) {
      throw new DomainError(400, `Registro de ${label} sem identificador.`);
    }
    if (seen.has(item.id)) {
      throw new DomainError(400, `Identificador duplicado em ${label}: ${item.id}`);
    }
    seen.add(item.id);
  }
  return items;
}

function sanitizeVehicles(input: unknown) {
  if (!Array.isArray(input)) {
    throw new DomainError(400, 'Lista de veículos inválida.');
  }
  if (input.length > 500) {
    throw new DomainError(400, 'Lista de veículos acima do limite suportado (500).');
  }
  const ts = nowIso();
  return sanitizeIdList(
    input.map((raw, index) => {
      const item = asRecord(raw);
      return {
        id: sanitizeText(item.id, 120),
        model: sanitizeText(item.model, 120),
        plate: sanitizeText(item.plate, 30),
        defaultDriverId: sanitizeText(item.defaultDriverId, 120),
        defaultDriverName: sanitizeText(item.defaultDriverName, 120),
        status: pickEnum(item.status, VEHICLE_STATUSES, 'ativo'),
        color: sanitizeText(item.color, 30) || '#2563EB',
        sortOrder: index,
        createdAt: ts,
        updatedAt: ts,
      };
    }),
    'veículos'
  );
}

function sanitizeCrew(input: unknown) {
  if (!Array.isArray(input)) {
    throw new DomainError(400, 'Lista de equipe inválida.');
  }
  if (input.length > 1000) {
    throw new DomainError(400, 'Lista de equipe acima do limite suportado (1000).');
  }
  const ts = nowIso();
  return sanitizeIdList(
    input.map((raw, index) => {
      const item = asRecord(raw);
      return {
        id: sanitizeText(item.id, 120),
        name: sanitizeText(item.name, 120),
        role: pickEnum(item.role, CREW_ROLES, 'ajudante'),
        phone: sanitizeText(item.phone, 40),
        status: pickEnum(item.status, CREW_STATUSES, 'disponivel'),
        sortOrder: index,
        createdAt: ts,
        updatedAt: ts,
      };
    }),
    'equipe'
  );
}

function sanitizeMissions(input: unknown) {
  if (!Array.isArray(input)) {
    throw new DomainError(400, 'Lista de missões inválida.');
  }
  if (input.length > 5000) {
    throw new DomainError(400, 'Lista de missões acima do limite suportado (5000).');
  }
  const ts = nowIso();
  return sanitizeIdList(
    input.map((raw) => {
      const item = asRecord(raw);
      const coordinates = asRecord(item.coordinates);
      const date = sanitizeText(item.date, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new DomainError(400, 'Missão com data inválida. Use o formato AAAA-MM-DD.');
      }
      return {
        id: sanitizeText(item.id, 120),
        vehicleId: sanitizeText(item.vehicleId, 120),
        date,
        client: sanitizeText(item.client, 200),
        neighborhood: sanitizeText(item.neighborhood, 120),
        fullAddress: sanitizeText(item.fullAddress, 400),
        latitude: sanitizeNumber(coordinates.lat),
        longitude: sanitizeNumber(coordinates.lng),
        mechanicNames: sanitizeText(item.mechanicNames, 300),
        helperNames: sanitizeText(item.helperNames, 300),
        status: pickEnum(item.status, MISSION_STATUSES, 'pendente'),
        priority: pickEnum(item.priority, MISSION_PRIORITIES, 'normal'),
        orderIndex: Math.trunc(sanitizeNumber(item.order, 1)),
        timeWindow: sanitizeText(item.timeWindow, 60),
        serviceType: sanitizeText(item.serviceType, 200),
        notes: sanitizeText(item.notes, 1000),
        distanceKm: Math.max(0, sanitizeNumber(item.distanceKm)),
        durationMinutes: Math.max(0, sanitizeNumber(item.durationMinutes)),
        createdAt: ts,
        updatedAt: ts,
      };
    }),
    'missões'
  );
}

function sanitizeDepot(input: unknown) {
  const item = asRecord(input);
  const coordinates = asRecord(item.coordinates);
  const name = sanitizeText(item.name, 160);
  const address = sanitizeText(item.address, 400);
  if (!name && !address) {
    throw new DomainError(400, 'Informe nome ou endereço da base.');
  }
  return {
    id: 1,
    name,
    address,
    latitude: sanitizeNumber(coordinates.lat),
    longitude: sanitizeNumber(coordinates.lng),
    updatedAt: nowIso(),
  };
}

async function insertInChunks<T>(
  tx: DbTransaction,
  table: typeof vehicles | typeof crewMembers | typeof missions,
  rows: T[]
): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    if (chunk.length > 0) {
      // Os tipos das três tabelas diferem; os valores já foram sanitizados.
      await tx.insert(table as never).values(chunk as never);
    }
  }
}

app.get('/api/state', requireAuth, async (req: AuthRequest, res) => {
  try {
    await requireActiveUser(req);
    const [vehicleRows, crewRows, missionRows, depotRows] = await Promise.all([
      db.select().from(vehicles).orderBy(asc(vehicles.sortOrder), asc(vehicles.id)),
      db.select().from(crewMembers).orderBy(asc(crewMembers.sortOrder), asc(crewMembers.id)),
      db
        .select()
        .from(missions)
        .orderBy(asc(missions.date), asc(missions.orderIndex), asc(missions.id)),
      db.select().from(depot).where(eq(depot.id, 1)).limit(1),
    ]);

    res.json({
      vehicles: vehicleRows.map((row) => ({
        id: row.id,
        model: row.model,
        plate: row.plate,
        defaultDriverId: row.defaultDriverId || undefined,
        defaultDriverName: row.defaultDriverName || undefined,
        status: row.status,
        color: row.color,
      })),
      crew: crewRows.map((row) => ({
        id: row.id,
        name: row.name,
        role: row.role,
        phone: row.phone || undefined,
        status: row.status,
      })),
      missions: missionRows.map((row) => ({
        id: row.id,
        vehicleId: row.vehicleId,
        date: row.date,
        client: row.client,
        neighborhood: row.neighborhood,
        fullAddress: row.fullAddress || undefined,
        coordinates: { lat: row.latitude, lng: row.longitude },
        mechanicNames: row.mechanicNames,
        helperNames: row.helperNames,
        status: row.status,
        priority: row.priority,
        order: row.orderIndex,
        timeWindow: row.timeWindow || undefined,
        serviceType: row.serviceType || undefined,
        notes: row.notes || undefined,
        distanceKm: row.distanceKm,
        durationMinutes: row.durationMinutes,
      })),
      depot: depotRows[0]
        ? {
            id: String(depotRows[0].id),
            name: depotRows[0].name,
            address: depotRows[0].address,
            coordinates: { lat: depotRows[0].latitude, lng: depotRows[0].longitude },
          }
        : null,
    });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao carregar os dados do sistema.');
  }
});

app.put('/api/vehicles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireActiveUser(req);
    const rows = sanitizeVehicles(asRecord(req.body).vehicles);
    await db.transaction(async (tx) => {
      await tx.delete(vehicles);
      await insertInChunks(tx, vehicles, rows);
      await recordAudit(tx, actor, 'vehicles', '', 'vehicles_replaced', `${rows.length} veículo(s)`);
    });
    res.json({ ok: true, count: rows.length });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao salvar os veículos.');
  }
});

app.put('/api/crew', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireActiveUser(req);
    const rows = sanitizeCrew(asRecord(req.body).crew);
    await db.transaction(async (tx) => {
      await tx.delete(crewMembers);
      await insertInChunks(tx, crewMembers, rows);
      await recordAudit(tx, actor, 'crew_members', '', 'crew_replaced', `${rows.length} membro(s)`);
    });
    res.json({ ok: true, count: rows.length });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao salvar a equipe.');
  }
});

app.put('/api/missions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireActiveUser(req);
    const rows = sanitizeMissions(asRecord(req.body).missions);
    await db.transaction(async (tx) => {
      await tx.delete(missions);
      await insertInChunks(tx, missions, rows);
      await recordAudit(tx, actor, 'missions', '', 'missions_replaced', `${rows.length} missão(ões)`);
    });
    res.json({ ok: true, count: rows.length });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao salvar as missões.');
  }
});

app.put('/api/depot', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireAdminUser(req);
    const row = sanitizeDepot(asRecord(req.body).depot);
    await db.transaction(async (tx) => {
      await tx
        .insert(depot)
        .values(row)
        .onConflictDoUpdate({ target: depot.id, set: row });
      await recordAudit(tx, actor, 'depot', '1', 'depot_updated', row.name);
    });
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao salvar a base.');
  }
});

/**
 * Importação única dos dados que viviam no localStorage do navegador.
 * Só administrador, só com o banco operacional vazio — nunca sobrescreve
 * dados reais já gravados. As contas locais (senhas em texto) NÃO migram.
 */
app.post('/api/import/local', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = await requireAdminUser(req);
    const body = asRecord(req.body);
    const vehicleRows = sanitizeVehicles(body.vehicles ?? []);
    const crewRows = sanitizeCrew(body.crew ?? []);
    const missionRows = sanitizeMissions(body.missions ?? []);
    const depotRow = body.depot ? sanitizeDepot(body.depot) : null;

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(727002)`);
      const vehicleCount = await tx.select({ value: count() }).from(vehicles);
      const crewCount = await tx.select({ value: count() }).from(crewMembers);
      const missionCount = await tx.select({ value: count() }).from(missions);
      const existing =
        Number(vehicleCount[0]?.value ?? 0) +
        Number(crewCount[0]?.value ?? 0) +
        Number(missionCount[0]?.value ?? 0);
      if (existing > 0) {
        throw new DomainError(
          409,
          'O banco já tem dados gravados; a importação do navegador foi recusada para não sobrescrevê-los.'
        );
      }

      await insertInChunks(tx, vehicles, vehicleRows);
      await insertInChunks(tx, crewMembers, crewRows);
      await insertInChunks(tx, missions, missionRows);
      if (depotRow) {
        await tx
          .insert(depot)
          .values(depotRow)
          .onConflictDoUpdate({ target: depot.id, set: depotRow });
      }
      await recordAudit(
        tx,
        actor,
        'import',
        '',
        'local_storage_imported',
        `${vehicleRows.length} veículo(s), ${crewRows.length} membro(s), ${missionRows.length} missão(ões)`
      );
      return {
        vehicles: vehicleRows.length,
        crew: crewRows.length,
        missions: missionRows.length,
        depot: Boolean(depotRow),
      };
    });

    res.status(201).json({ ok: true, imported: result });
  } catch (err) {
    handleRouteError(res, err, 'Erro ao importar os dados do navegador.');
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Rota de API não encontrada.' });
});

// ---------------------------------------------------------------------------
// Inicialização (mesmo padrão do BDT: Vite em dev/preview, dist em produção)
// ---------------------------------------------------------------------------

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);

  // Somente diagnóstico: lista tabelas ausentes, sem executar DDL e sem
  // derrubar o servidor se o banco ainda não existir.
  listMissingTables()
    .then((missing) => {
      if (missing.length > 0) {
        console.warn(
          `Banco de dados: tabelas ausentes (${missing.join(', ')}). ` +
            'Crie-as pelo cloudsql.UpdateSchema do AI Studio a partir de src/db/schema.ts.'
        );
      } else {
        console.log('Banco de dados: todas as tabelas presentes.');
      }
    })
    .catch((err) => {
      console.warn(
        'Banco de dados: não foi possível verificar as tabelas na inicialização.',
        err instanceof Error ? err.message : err
      );
    });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
