import { brackets } from './brackets.mjs';
import { standings } from './standings.mjs';
// Optional campus service. Only a trusted, student-authenticating gateway may write the socket.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

export function createCampus(database) {
  const db = new DatabaseSync(database);
  db.exec(`PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY, subject TEXT UNIQUE NOT NULL, alias TEXT UNIQUE COLLATE NOCASE NOT NULL
    );`);
  const find = db.prepare('SELECT id, alias FROM students WHERE subject = ?');
  const actions = {
    ...standings(db),
    ...brackets(db),
    profile: ({ player }) => ({ alias: player?.alias || null }),
    register({ player, subject, body }) {
      if (player) return { alias: player.alias };
      const alias = body.alias;
      if (typeof alias !== 'string' || !/^[a-z0-9_-]{2,12}$/i.test(alias) || /^computer$/i.test(alias)) {
        return { error: 'Use 2–12 letters, numbers, underscores or hyphens. Computer is reserved.' };
      }
      const result = db.prepare('INSERT OR IGNORE INTO students(subject, alias) VALUES(?, ?)').run(subject, alias);
      return result.changes ? { alias } : { error: 'That nickname is already taken.' };
    },
    forget({ subject }) {
      db.prepare('DELETE FROM students WHERE subject = ?').run(subject);
      return { alias: null };
    },
  };
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    function send(status, value) {
      res.writeHead(status, { 'Content-Type':'application/json' });
      res.end(JSON.stringify(value));
    }
    const student = req.headers['x-campus-subject'];
    if (!student) return send(401, { error:'Student sign-in required.' });
    if (req.method === 'GET' && req.url === '/campus/connect') {
      res.writeHead(200, { 'Content-Type':'text/plain; charset=utf-8' });
      return res.end('Signed in. Return to Clubhouse and choose Check sign-in.');
    }
    if (req.method !== 'POST' || req.headers['x-campus-request'] !== '1' ||
        req.headers['content-type'] !== 'application/json') return send(403, {});
    const action = req.url.split('/')[2];
    if (req.url !== '/campus/' + action || !Object.hasOwn(actions, action)) return send(404, {});
    let body;
    try {
      let text = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 1024) return send(413, {});
      }
      body = JSON.parse(text);
      if (!body || Array.isArray(body) || typeof body !== 'object') return send(400, {});
    } catch { return send(400, {}); }
    try {
      const subject = createHash('sha256').update(student).digest('hex');
      const player = find.get(subject);
      if (!player && !['profile', 'register'].includes(action)) return send(403, { error:'Register first.' });
      if (body.signedInAs && player?.alias !== body.signedInAs) {
        return send(409, { error:'School account changed. Disconnect and check sign-in again.' });
      }
      const result = actions[action]({ player, subject, body, now: Date.now() });
      send(result.error ? 400 : 200, result);
    } catch { send(500, { error: 'Could not save. Try again later.' }); }
  });
  server.on('close', () => db.close());
  return server;
}

if (import.meta.main) {
  const [, , database, socket] = process.argv;
  if (!database?.startsWith('/') || !socket?.startsWith('/')) {
    throw new Error('Pass absolute paths for the SQLite database and the private Unix socket.');
  }
  createCampus(database).listen(socket);
}
