import fs from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient, type QueryResult } from 'pg';

export type DbParam = unknown;

export interface DbExecutor {
  all<T = Record<string, unknown>>(sql: string, params?: DbParam[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: DbParam[]): Promise<T | undefined>;
  run(sql: string, params?: DbParam[]): Promise<{ rowCount: number }>;
  exec(sql: string): Promise<void>;
}

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (_pool) return _pool;

  const connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    throw new Error(
      '[DB] Thiếu biến môi trường DATABASE_URL (Supabase Postgres Connection String). Vui lòng cấu hình trong file .env.'
    );
  }

  const isLocal =
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('localhost') ||
    process.env.DATABASE_SSL === 'false';

  _pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30_000,
  });

  return _pool;
}

/**
 * Chuyển đổi SQLite `?` placeholders -> Postgres `$1, $2, ...`
 * (bỏ qua dấu `?` nằm trong chuỗi nháy đơn `'...'`) và `INSERT OR IGNORE` -> `ON CONFLICT DO NOTHING`.
 */
export function toPgSql(rawSql: string): string {
  let sql = rawSql;
  let hasInsertOrIgnore = false;
  if (/INSERT\s+OR\s+IGNORE\s+INTO/i.test(sql)) {
    sql = sql.replace(/INSERT\s+OR\s+IGNORE\s+INTO/gi, 'INSERT INTO');
    hasInsertOrIgnore = true;
  }

  let paramIndex = 0;
  let inSingleQuote = false;
  let out = '';

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (ch === '?' && !inSingleQuote) {
      paramIndex++;
      out += `$${paramIndex}`;
      continue;
    }
    out += ch;
  }

  if (hasInsertOrIgnore && !/ON\s+CONFLICT/i.test(out)) {
    out = out.trimEnd().replace(/;$/, '') + ' ON CONFLICT DO NOTHING';
  }

  return out;
}

function makeExecutor(runner: {
  query: (text: string, values?: unknown[]) => Promise<QueryResult>;
}): DbExecutor {
  return {
    async all<T = Record<string, unknown>>(sql: string, params: DbParam[] = []): Promise<T[]> {
      const res = await runner.query(toPgSql(sql), params);
      return res.rows as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: DbParam[] = []): Promise<T | undefined> {
      const res = await runner.query(toPgSql(sql), params);
      return res.rows[0] as T | undefined;
    },
    async run(sql: string, params: DbParam[] = []): Promise<{ rowCount: number }> {
      const res = await runner.query(toPgSql(sql), params);
      return { rowCount: res.rowCount ?? 0 };
    },
    async exec(sql: string): Promise<void> {
      await runner.query(sql);
    },
  };
}

export const db: DbExecutor = {
  all: (sql, params) => makeExecutor(getPool()).all(sql, params),
  get: (sql, params) => makeExecutor(getPool()).get(sql, params),
  run: (sql, params) => makeExecutor(getPool()).run(sql, params),
  exec: (sql) => makeExecutor(getPool()).exec(sql),
};

export async function withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  const client: PoolClient = await getPool().connect();
  const tx = makeExecutor(client);
  try {
    await client.query('BEGIN');
    const result = await fn(tx);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function initSchema(): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), 'supabase', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await getPool().query(schemaSql);
}
