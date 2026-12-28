import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createCampus } from './service.mjs';
const server = createCampus(':memory:');
server.listen(0, '127.0.0.1');
await once(server, 'listening');
async function post(subject, action, body={}, marker='1') {
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/campus/' + action, {
    method:'POST', headers:{'x-campus-subject':subject, 'x-campus-request':marker, 'content-type':'application/json'},
    body:JSON.stringify(body),
  });
  return { status:response.status, data:await response.json() };
}
try {
  assert.equal((await post('', 'profile')).status, 401);
  assert.equal((await post('one','profile',{},'')).status, 403);
  assert.equal((await post('one','register',{alias:'bad alias'})).status, 400);
  assert.equal((await post('one','register',{alias:'Jo'})).data.alias, 'Jo');
  assert.deepEqual((await post('one','profile')).data, {alias:'Jo'});
  assert.equal((await post('two','register',{alias:'jo'})).status, 400);
  await post('two','register',{alias:'Kai'});
  assert.equal((await post('two','forget',{signedInAs:'Jo'})).status,409);
  const result = { opponent:'Kai', winner:'Jo', kind:'pong' };
  const sent = await post('one','report',result);
  assert.deepEqual(sent.data.rankings, []);
  const id = sent.data.requests[0].id;
  const yes = { id, approve:true };
  assert.equal((await post('one','respond',yes)).status, 400);
  assert.equal((await post('one','report',result)).status, 400);
  assert.deepEqual((await post('two','respond',yes)).data.rankings, [{alias:'Jo',wins:1}]);
  assert.equal((await post('two','respond',yes)).status, 400);
  assert.equal((await post('one','forget')).status, 200);
  assert.deepEqual((await post('two','board')).data.rankings, []);
  assert.equal((await post('one','profile')).data.alias, null);
} finally { server.close(); }
