import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
} from 'drizzle-orm/pg-core';

/**
 * Schema do Rota do Dia no PostgreSQL (Cloud SQL via AI Studio), no mesmo
 * padrão do Projeto BDT. As tabelas são criadas pela ferramenta
 * cloudsql.UpdateSchema do AI Studio a partir deste arquivo — o servidor
 * nunca executa DDL em runtime (o usuário de runtime não tem permissão).
 */

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull().default(''),
  username: text('username').notNull().unique(),
  email: text('email'),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('operador'),
  active: boolean('active').notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const vehicles = pgTable('vehicles', {
  id: text('id').primaryKey(),
  model: text('model').notNull().default(''),
  plate: text('plate').notNull().default(''),
  defaultDriverId: text('default_driver_id').notNull().default(''),
  defaultDriverName: text('default_driver_name').notNull().default(''),
  status: text('status').notNull().default('ativo'),
  color: text('color').notNull().default('#2563EB'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const crewMembers = pgTable('crew_members', {
  id: text('id').primaryKey(),
  name: text('name').notNull().default(''),
  role: text('role').notNull().default('ajudante'),
  phone: text('phone').notNull().default(''),
  status: text('status').notNull().default('disponivel'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const missions = pgTable(
  'missions',
  {
    id: text('id').primaryKey(),
    vehicleId: text('vehicle_id').notNull().default(''),
    date: text('date').notNull(),
    client: text('client').notNull().default(''),
    neighborhood: text('neighborhood').notNull().default(''),
    fullAddress: text('full_address').notNull().default(''),
    latitude: doublePrecision('latitude').notNull().default(0),
    longitude: doublePrecision('longitude').notNull().default(0),
    mechanicNames: text('mechanic_names').notNull().default(''),
    helperNames: text('helper_names').notNull().default(''),
    status: text('status').notNull().default('pendente'),
    priority: text('priority').notNull().default('normal'),
    orderIndex: integer('order_index').notNull().default(1),
    timeWindow: text('time_window').notNull().default(''),
    serviceType: text('service_type').notNull().default(''),
    notes: text('notes').notNull().default(''),
    distanceKm: doublePrecision('distance_km').notNull().default(0),
    durationMinutes: doublePrecision('duration_minutes').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_missions_date').on(table.date),
    index('idx_missions_vehicle_date').on(table.vehicleId, table.date),
  ]
);

/** Base/depot: registro único (id fixo 1). */
export const depot = pgTable('depot', {
  id: integer('id').primaryKey().default(1),
  name: text('name').notNull().default(''),
  address: text('address').notNull().default(''),
  latitude: doublePrecision('latitude').notNull().default(0),
  longitude: doublePrecision('longitude').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull().default(''),
    action: text('action').notNull(),
    actorUserId: integer('actor_user_id').notNull(),
    actorName: text('actor_name').notNull().default(''),
    actorRole: text('actor_role').notNull().default(''),
    details: text('details').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_rota_audit_created').on(table.createdAt),
    index('idx_rota_audit_actor_created').on(table.actorUserId, table.createdAt),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type VehicleRow = typeof vehicles.$inferSelect;
export type CrewMemberRow = typeof crewMembers.$inferSelect;
export type MissionRow = typeof missions.$inferSelect;
export type DepotRow = typeof depot.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;
