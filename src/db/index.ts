import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _rotaPostgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._rotaPostgresPool) {
    global._rotaPostgresPool = new Pool({
      host: process.env['SQL_HOST'],
      port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._rotaPostgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._rotaPostgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export const EXPECTED_TABLES = [
  'users',
  'vehicles',
  'crew_members',
  'missions',
  'depot',
  'audit_logs',
] as const;

/**
 * Confere quais tabelas esperadas existem, via pg_catalog (e não
 * information_schema, que só mostra objetos sobre os quais o usuário atual
 * tem privilégio — tabelas criadas por outro owner pareceriam ausentes).
 * Somente leitura: quem cria as tabelas é o cloudsql.UpdateSchema do
 * AI Studio, com aprovação do administrador. Nunca executa DDL.
 */
export async function listMissingTables(): Promise<string[]> {
  const result = await pool.query<{ relname: string }>(
    `SELECT c.relname
       FROM pg_catalog.pg_class c
       JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
        AND c.relname = ANY($1::text[])`,
    [[...EXPECTED_TABLES]]
  );
  const found = new Set(result.rows.map((row) => row.relname));
  return EXPECTED_TABLES.filter((table) => !found.has(table));
}
