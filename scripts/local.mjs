import { Readable } from 'node:stream';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

await mkdir('.local', { recursive: true });
const db = new DatabaseSync(process.env.NOLAN_TEST_DB === '1' ? ':memory:' : '.local/nolan.sqlite');
const migration = await readFile('drizzle/0000_nolan_saves.sql', 'utf8');
db.exec(migration.replace('CREATE TABLE', 'CREATE TABLE IF NOT EXISTS'));
const DB = {
  prepare(sql) {
    const statement = db.prepare(sql);
    return {
      bind(...values) {
        return {
          first: async () => statement.get(...values),
          run: async () => ({ meta: statement.run(...values) })
        };
      }
    };
  }
};
export function handler(worker) {
  return async (req, res) => {
    try {
      const options = { method: req.method, headers: req.headers };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        options.body = Readable.toWeb(req);
        options.duplex = 'half';
      }
      const result = await worker.fetch(new Request(`http://localhost${req.url}`, options), { DB });
      res.writeHead(result.status, Object.fromEntries(result.headers));
      if (result.body) Readable.fromWeb(result.body).pipe(res);
      else res.end();
    } catch {
      res.writeHead(500).end();
    }
  };
}
