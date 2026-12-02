import { isDeepStrictEqual } from 'node:util';

const checkTypes = new Set(['contains', 'excludes', 'json', 'equals']);
const invalidPointer = /~(?![01])/u;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateCheck(check, location) {
  if (!isRecord(check) || !checkTypes.has(check.type)) {
    throw new Error(`${location}: expected contains, excludes, json, or equals`);
  }
  if (check.type === 'contains' || check.type === 'excludes') {
    if (typeof check.text !== 'string' || check.text.length === 0) {
      throw new Error(`${location}: expected non-empty text`);
    }
  }
  if (check.type === 'equals') {
    if (typeof check.path !== 'string' ||
      (check.path !== '' && !check.path.startsWith('/')) ||
      invalidPointer.test(check.path) || !Object.hasOwn(check, 'value')) {
      throw new Error(`${location}: expected a JSON Pointer path and a value`);
    }
  }
}

function validateInputs(suite, replies) {
  if (!Array.isArray(suite) || suite.length === 0) {
    throw new Error('suite: expected a non-empty array of cases');
  }
  if (!isRecord(replies)) throw new Error('replies: expected an object keyed by case ID');

  const ids = new Set();
  for (const [index, item] of suite.entries()) {
    const location = `case ${index + 1}`;
    if (!isRecord(item) || typeof item.id !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/u.test(item.id) || ids.has(item.id)) {
      throw new Error(`${location}: expected a unique ID using letters, digits, hyphens, or underscores`);
    }
    if (typeof item.prompt !== 'string' || !item.prompt.trim() ||
      !Array.isArray(item.checks) || item.checks.length === 0) {
      throw new Error(`${location}: expected a prompt and at least one check`);
    }
    item.checks.forEach((check, index) => validateCheck(check, `${location}, check ${index + 1}`));
    ids.add(item.id);
  }

  for (const [id, reply] of Object.entries(replies)) {
    if (!ids.has(id)) throw new Error('replies: found an ID absent from the suite');
    if (typeof reply !== 'string') throw new Error(`replies: expected a string for ${id}`);
  }
}

function matchesJsonValue(document, pointer, expected) {
  let value = document;
  if (pointer !== '') {
    for (const token of pointer.slice(1).split('/')) {
      const key = token.replaceAll('~1', '/').replaceAll('~0', '~');
      if (Array.isArray(value) && !/^(0|[1-9][0-9]*)$/u.test(key)) return false;
      if ((!isRecord(value) && !Array.isArray(value)) || !Object.hasOwn(value, key)) return false;
      value = value[key];
    }
  }
  return isDeepStrictEqual(value, expected);
}

function evaluate(reply, checks) {
  let document;
  let validJson = false;
  if (checks.some(check => check.type === 'json' || check.type === 'equals')) {
    try {
      document = JSON.parse(reply);
      validJson = true;
    } catch {
      // Parsing errors may quote the reply. Keep them out of the report.
    }
  }

  return checks.flatMap((check, index) => {
    let reason;
    if (check.type === 'contains' && !reply.includes(check.text)) reason = 'required text missing';
    if (check.type === 'excludes' && reply.includes(check.text)) reason = 'forbidden text present';
    if (check.type === 'json' || check.type === 'equals') {
      if (!validJson) reason = 'reply is invalid JSON';
      else if (check.type === 'equals' && !matchesJsonValue(document, check.path, check.value)) {
        reason = 'JSON value missing or different';
      }
    }
    return reason ? [{ check: index + 1, type: check.type, reason }] : [];
  });
}

export function runSuite(suite, replies) {
  validateInputs(suite, replies);
  const cases = suite.map(({ id, checks }) => {
    if (!Object.hasOwn(replies, id)) return { id, status: 'missing', failures: [] };
    const failures = evaluate(replies[id], checks);
    return { id, status: failures.length ? 'failed' : 'passed', failures };
  });

  const summary = { passed: 0, failed: 0, missing: 0 };
  for (const item of cases) summary[item.status]++;
  return { summary, cases };
}
