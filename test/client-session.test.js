import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionFor} from '../src/client/session.js';

function setup(options={}) {
  const calls = [];
  const client = {
    async logOut() {calls.push('logout'); return options.logout?.();},
    async destroy() {calls.push('destroy'); return options.destroy?.();},
  };
  return {calls, session:sessionFor(client,{timeout:30})};
}
test('session closes once and destroys local state only after logout', async()=>{
  const {session,calls}=setup();
  await session.login(async()=>calls.push('login'));
  await assert.rejects(session.login(async()=>assert.fail()),/Already started/);
  const a=session.close(), b=session.close();
  assert.equal(a,b);
  assert(session.signal.aborted);
  assert.equal(await a,true);
  assert.deepEqual(calls,['login','logout','destroy']);
  await assert.rejects(session.login(async()=>assert.fail()),{name:'AbortError'});
});
test('a failed login also signs out in case the success response was lost', async()=>{
  const {session,calls}=setup();
  await assert.rejects(session.login(async()=>{throw new Error('test');}));
  assert.equal(await session.close(),true);
  assert.deepEqual(calls,['logout','destroy']);
});
test('a stalled or failed logout never produces a success indication',async()=>{
  for (const logout of [()=>new Promise(()=>{}),()=>{throw new Error('offline');}]) {
    const {session,calls}=setup({logout});
    await session.login(async()=>{});
    assert.equal(await session.close(),false);
    assert.deepEqual(calls,['logout','destroy']);
  }
});
test('an aborted authentication cannot revive the client',async()=>{
  const {session,calls}=setup();
  const login=session.login((client,signal)=>new Promise(resolve=>signal.addEventListener('abort',resolve)));
  const done=session.close();
  await assert.rejects(login,{name:'AbortError'});
  assert.equal(await done,true);
  assert.deepEqual(calls,['logout','destroy']);
});
test('a previously revoked session is closed but failed local destruction is a failure',async()=>{
  const revoked=()=>{throw Object.assign(new Error(),{text:'SESSION_REVOKED'});};
  for(const shouldFail of [false,true]) {
    const {session}=setup({logout:revoked,destroy(){if(shouldFail)throw new Error();}});
    await session.login(async()=>{});
    assert.equal(await session.close(),!shouldFail);
  }
});
