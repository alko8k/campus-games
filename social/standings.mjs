// Monday 00:00 UTC. Only current-week challenges are retained.
const DAY = 86400000;
export const weekStart = now => (Math.floor((now / DAY + 3) / 7) * 7 - 3) * DAY;

export function standings(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender INTEGER NOT NULL REFERENCES students ON DELETE CASCADE,
    receiver INTEGER NOT NULL REFERENCES students ON DELETE CASCADE,
    winner INTEGER NOT NULL REFERENCES students ON DELETE CASCADE,
    kind TEXT NOT NULL, created INTEGER NOT NULL, approved INTEGER NOT NULL DEFAULT 0
  );`);
  const prune = db.prepare('DELETE FROM results WHERE created < ?');
  const requests = db.prepare(`SELECT r.id, s.alias AS sender, t.alias AS receiver, w.alias AS winner, r.kind FROM results r
    JOIN students s ON s.id=r.sender JOIN students t ON t.id=r.receiver JOIN students w ON w.id=r.winner
    WHERE (r.sender=? OR r.receiver=?) AND approved=0 ORDER BY r.id DESC LIMIT 50`);
  const list = db.prepare(`SELECT alias, COUNT(*) AS wins FROM results JOIN students ON students.id=results.winner
    WHERE approved=1 GROUP BY winner ORDER BY wins DESC, alias LIMIT 50`);
  function board({ player, now }) {
    prune.run(weekStart(now));
    return { rankings:list.all(), requests:requests.all(player.id, player.id), end:weekStart(now) + 7 * DAY };
  }
  return {
    board,
    report(ctx) {
      const { player, body, now } = ctx;
      const { opponent, winner, kind } = body;
      if (typeof opponent !== 'string' || typeof kind !== 'string' || !/^[a-z0-9-]{1,32}$/.test(kind)) {
        return { error:'Invalid match.' };
      }
      const other = db.prepare('SELECT id, alias FROM students WHERE alias=?').get(opponent);
      if (!other || other.id === player.id || ![player.alias,other.alias].includes(winner)) {
        return { error:'Both players need different registered campus nicknames.' };
      }
      prune.run(weekStart(now));
      const recent = db.prepare(`SELECT id FROM results WHERE
        ((sender=? AND receiver=?) OR (sender=? AND receiver=?)) AND
        (approved=0 OR created>=?)`).get(player.id,other.id,other.id,player.id,Math.floor(now/DAY)*DAY);
      if (recent) return { error:'One pending result or confirmed game per pair each UTC day.' };
      db.prepare('INSERT INTO results(sender,receiver,winner,kind,created) VALUES(?,?,?,?,?)')
        .run(player.id, other.id, winner === player.alias ? player.id : other.id, kind, now);
      return board(ctx);
    },
    respond(ctx) {
      const { player, body, now } = ctx;
      prune.run(weekStart(now));
      if (!Number.isSafeInteger(body.id) || typeof body.approve !== 'boolean') return { error:'Invalid response.' };
      const result = body.approve ?
        db.prepare('UPDATE results SET approved=1 WHERE id=? AND receiver=? AND approved=0').run(body.id,player.id) :
        db.prepare('DELETE FROM results WHERE id=? AND (receiver=? OR sender=?) AND approved=0').run(body.id,player.id,player.id);
      if (!result.changes) return { error:'This result is no longer available.' };
      return board(ctx);
    },
  };
}
