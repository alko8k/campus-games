// Groups of four students play two semi-finals and a final. A fresh draw each UTC day.
const DAY = 86400000;
const games = ['pong','sword','hoops','bowling','boxing','longboat','geese','wall'];

export function brackets(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS cups (id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS entries (
      cup INTEGER REFERENCES cups ON DELETE CASCADE, student INTEGER UNIQUE REFERENCES students ON DELETE CASCADE,
      seat INTEGER NOT NULL, PRIMARY KEY(cup,seat)
    );
    CREATE TABLE IF NOT EXISTS rounds (
      cup INTEGER REFERENCES cups ON DELETE CASCADE, stage INTEGER NOT NULL, reporter INTEGER,
      winner INTEGER, confirmed INTEGER DEFAULT 0, PRIMARY KEY(cup,stage)
    );
    CREATE TRIGGER IF NOT EXISTS leave_draw BEFORE DELETE ON students BEGIN
      DELETE FROM cups WHERE id IN (SELECT cup FROM entries WHERE student=OLD.id);
    END;`);
  function tournament({ player, body, now }) {
    const day = Math.floor(now / DAY);
    db.prepare('DELETE FROM cups WHERE day < ?').run(day);
    const kind = games[day % games.length];
    let cup = db.prepare('SELECT cup FROM entries WHERE student=?').get(player.id)?.cup;
    if (body.action && (!cup || body.cup !== cup)) return { error:'Refresh your draw.' };
    if (!cup && body.join === true) {
      const next = db.prepare('SELECT cup, COUNT(*) AS size FROM entries GROUP BY cup HAVING COUNT(*)<4 LIMIT 1').get();
      cup = next?.cup ?? db.prepare('INSERT INTO cups(day) VALUES(?)').run(day).lastInsertRowid;
      db.prepare('INSERT INTO entries VALUES(?,?,?)').run(cup, player.id, next?.size || 0);
    }
    const summaries = db.prepare(`SELECT rounds.cup, alias FROM rounds JOIN students ON students.id=winner
      WHERE stage=2 AND confirmed=1 ORDER BY cup DESC LIMIT 20`).all();
    const data = { kind, cup, summaries, resets: (day+1)*DAY };
    if (!cup) return data;
    const players = db.prepare('SELECT id, alias FROM entries JOIN students ON students.id=student WHERE cup=? ORDER BY seat').all(cup);
    data.names = players.map(p => p.alias);
    data.matches = [];
    if (players.length < 4) return data;
    const standings = new Map(db.prepare('SELECT * FROM rounds WHERE cup=?').all(cup).map(r => [r.stage,r]));
    const pairs = [players.slice(0,2), players.slice(2)];
    const byId = id => players.find(p => p.id === id);
    if (standings.get(0)?.confirmed && standings.get(1)?.confirmed) {
      pairs.push([0,1].map(i => byId(standings.get(i).winner)));
    }
    if (body.action) {
      const pair = Number.isInteger(body.stage) && pairs[body.stage], r = standings.get(body.stage);
      if (body.cup !== cup || !pair || !pair.some(p => p.id === player.id) || r?.confirmed) {
        return { error:'Refresh the bracket to check your match.' };
      }
      const winner = pair.find(p => p.alias === body.winner);
      if (body.action === 'report' && winner && !r) {
        db.prepare('INSERT INTO rounds(cup,stage,reporter,winner) VALUES(?,?,?,?)').run(cup,body.stage,player.id,winner.id);
      } else if (body.action === 'confirm' && r && r.reporter !== player.id && r.winner === winner?.id) {
        db.prepare('UPDATE rounds SET confirmed=1 WHERE cup=? AND stage=?').run(cup,body.stage);
      } else if (body.action === 'cancel' && r) {
        db.prepare('DELETE FROM rounds WHERE cup=? AND stage=?').run(cup,body.stage);
      } else return { error:'Check the result with your opponent and refresh.' };
      return tournament({ player, body:{}, now });
    }
    data.matches = pairs.map((pair, i) => {
      const r = standings.get(i);
      return { names:pair.map(p => p.alias), reporter:byId(r?.reporter)?.alias,
        winner:byId(r?.winner)?.alias, confirmed:!!r?.confirmed };
    });
    return data;
  }
  return { tournament };
}
