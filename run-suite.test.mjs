import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runSuite } from './run-suite.mjs';

const makeCase = (id, checks) => ({ id, prompt: 'Return a result.', checks });

test('resolves escaped JSON Pointer keys and preserves JSON types', () => {
  const suite = [makeCase('ticket', [
    { type: 'equals', path: '/a~1b/~0key/0', value: false },
    { type: 'equals', path: '/a~1b/~0key/0', value: 'false' },
    { type: 'equals', path: '/a~1b/~0key/00', value: false },
    { type: 'equals', path: '/constructor', value: null }
  ])];
  const result = runSuite(suite, { ticket: '{"a/b":{"~key":[false]}}' });
  assert.deepEqual(result.cases[0].failures.map(item => item.check), [2, 3, 4]);
});

test('a missing reply is distinct from an empty reply', () => {
  const checks = [{ type: 'contains', text: 'required' }];
  const suite = [makeCase('missing', checks), makeCase('empty', checks)];
  assert.deepEqual(runSuite(suite, { empty: '' }).summary, { passed: 0, failed: 1, missing: 1 });
});

test('rejects invalid check definitions, duplicate cases and unknown replies', () => {
  const valid = makeCase('ticket', [{ type: 'json' }]);
  assert.throws(() => runSuite([valid, valid], {}), /unique ID/u);
  assert.throws(() => runSuite([valid], { stale: '' }), /ID absent/u);
  assert.throws(() => runSuite([makeCase('ticket', [{ type: 'equals', path: '/~2', value: 1 }])], {}),
    /JSON Pointer/u);
  assert.throws(() => runSuite([makeCase('ticket', [{ type: 'contains', text: '' }])], {}),
    /non-empty text/u);
});

test('omits reply and assertion text from failures', () => {
  const suite = [makeCase('ticket', [{ type: 'json' }, { type: 'contains', text: 'PRIVATE_FIXTURE' }])];
  const result = runSuite(suite, { ticket: 'PRIVATE_REPLY' });
  assert.equal(result.cases[0].failures.length, 2);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_/u);
});

test('CLI demo exercises success, regression, and input errors', () => {
  const cwd = fileURLToPath(new URL('.', import.meta.url));
  const run = file => spawnSync(process.execPath, ['cli.mjs', 'examples/suite.json', file, '--json'],
    { cwd, encoding: 'utf8' });
  assert.equal(run('examples/passing.json').status, 0);
  const regression = run('examples/regression.json');
  assert.equal(regression.status, 1);
  const report = JSON.parse(regression.stdout);
  assert.deepEqual(report.summary, { passed: 0, failed: 2, missing: 0 });
  assert.deepEqual(report.cases[0].failures.map(item => item.type), ['contains', 'excludes']);
  assert.equal(report.cases[1].failures[0].type, 'equals');
  assert.equal(run('run-suite.mjs').status, 2);
});
