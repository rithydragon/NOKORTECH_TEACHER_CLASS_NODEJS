import mysql from 'mysql2/promise';
import 'dotenv/config';

const isWorkers = globalThis.navigator?.userAgent === 'Cloudflare-Workers';

// Workers: one connection per use. Hyperdrive does the real pooling.
const createWorkersDb = async () => {
  const { env } = await import('cloudflare:workers');

  const getConnection = async () => {
    const { host, user, password, database, port } = env.HYPERDRIVE;
    const conn = await mysql.createConnection({
      host, user, password, database, port,
      disableEval: true,
    });
    conn.release = () =>
      conn.end().catch((error) => console.error('DB close failed:', error.message));
    return conn;
  };

  const run = (method) => async (sql, values) => {
    const conn = await getConnection();
    try {
      return await conn[method](sql, values);
    } finally {
      await conn.release();
    }
  };

  return { getConnection, query: run('query'), execute: run('execute') };
};

// Node (local scripts, VPS): a normal pool. Connects on first query.
const createNodeDb = () => {
  const { env } = process;
  const prefix = env.NODE_ENV == 'production' ? 'REMOTE' : 'DB';
  console.log("Prefix connect ------------- ", prefix)

  return mysql.createPool({
    host: env[`${prefix}_HOST`] ?? '127.0.0.1',
    user: (prefix === 'REMOTE' ? env.REMOTE_USER : env.DB_ROOT) ?? 'root',
    password: env[`${prefix}_PASSWORD`],
    database: env[`${prefix}_DATABASE`] ?? 'NOKORTECH_LMS_DB',
    port: Number(env[`${prefix}_PORT`] ?? 3306),
    connectionLimit: 10,
  });
};

const db = isWorkers ? await createWorkersDb() : createNodeDb();

export default db;