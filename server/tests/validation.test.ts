import assert from 'node:assert/strict';
import { test } from 'node:test';

import { interpretAureyToolCall } from '../lib/aurey/actions';
import { clampNum, clientIp, filterChatMessages, isRealISODate, isValidInstallId } from '../lib/validation';

test('installId', () => {
  assert.ok(isValidInstallId('abcd-1234_XY'));
  for (const bad of ['short', 'a'.repeat(129), 'has space 1234', '', 5, null]) assert.ok(!isValidInstallId(bad));
});

test('clampNum', () => {
  assert.equal(clampNum(500, 0, 100), 100);
  assert.equal(clampNum(-5, 0, 100), 0);
  for (const bad of [NaN, Infinity, '5', null, undefined]) assert.equal(clampNum(bad, 0, 100), null);
});

test('filterChatMessages drops malformed turns', () => {
  const out = filterChatMessages([null, { role: 'user', content: 5 }, { role: 'system', content: 'x' }, { role: 'user', content: 'ok' }]);
  assert.deepEqual(out, [{ role: 'user', content: 'ok' }]);
  assert.deepEqual(filterChatMessages('nope'), []);
});

test('isRealISODate', () => {
  assert.ok(isRealISODate('2026-02-28'));
  for (const bad of ['2026-02-31', '2026-13-01', '26-01-01', 'abcd-ef-gh', 3]) assert.ok(!isRealISODate(bad));
});

test('clientIp prefers x-real-ip', () => {
  assert.equal(clientIp({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 2.2.2.2' }), '1.1.1.1');
  assert.equal(clientIp({ 'x-forwarded-for': '9.9.9.9, 2.2.2.2' }), '9.9.9.9');
  assert.equal(clientIp({}), 'sconosciuto');
});

test('tool call validation', () => {
  const call = (name: string, args: Record<string, unknown>) => interpretAureyToolCall({ name, args }).kind;
  assert.equal(call('propose_add_exam', { examName: 'A', courseName: 'B', date: '2026-02-31' }), 'invalid');
  assert.equal(call('propose_add_exam', { examName: 'A', courseName: 'B', date: '2026-03-01' }), 'action');
  assert.equal(call('propose_start_session', { topicName: 'T', durationMinutes: 4 }), 'invalid');
  assert.equal(call('propose_start_session', { topicName: 'T', durationMinutes: 30.5 }), 'invalid');
  assert.equal(call('propose_start_session', { topicName: 'T', durationMinutes: 241 }), 'invalid');
  assert.equal(call('propose_start_session', { topicName: 'T', durationMinutes: 25 }), 'action');
  assert.equal(call('propose_start_session', { topicName: 'T' }), 'action');
  const r = interpretAureyToolCall({ name: 'propose_create_reminder', args: { title: 'x'.repeat(500), date: '2026-03-01' } });
  assert.ok(r.kind === 'action' && r.action.type === 'create_reminder' && r.action.title.length === 200);
});
