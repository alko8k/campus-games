import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { brackets } from './brackets.mjs';
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE students (id INTEGER PRIMARY KEY, alias TEXT UNIQUE)');
const { tournament } = brackets(db);
let now = 0;
function call(id, body = {}) { return tournament({ player:{ id }, now, body }); }
for (let i=1; i<=5; i++) {
  db.prepare('INSERT INTO students VALUES(?,?)').run(i, 'Player' + i);
  assert.equal(call(i,{join:true}).cup, i <= 4 ? 1 : 2);
}
const result = (stage,winner) => ({ cup:1, stage, winner:'Player'+winner, action:'report' });
const confirm = (stage,winner) => ({...result(stage,winner),action:'confirm'});
assert(call(5,result(0,2)).error);
assert(call(3,result(0,2)).error);
assert.equal(call(2,result(0,2)).matches[0].winner,'Player2');
assert(call(2,confirm(0,2)).error);
assert(call(1,confirm(0,1)).error);
assert(call(1,confirm(0,2)).matches[0].confirmed);
call(3,result(1,3));
assert.deepEqual(call(4,confirm(1,3)).matches[2].names,['Player2','Player3']);
call(3,result(2,2));
assert.equal(call(2,confirm(2,2)).summaries[0].alias,'Player2');
db.exec('DELETE FROM students WHERE id=2');
assert.equal(call(1).cup,undefined);
now += 86400000;
assert.equal(call(5).cup,undefined);
db.close();
