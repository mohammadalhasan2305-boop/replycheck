#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { runSuite } from './run-suite.mjs';

const usage = 'Usage: node cli.mjs <suite.json> <replies.json> [--json]';
const args = process.argv.slice(2);

function readJson(file, label) {
  let input;
  try {
    input = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`${label}: could not read file (${error.code ?? 'unknown error'})`);
  }
  try {
    return JSON.parse(input.replace(/^\uFEFF/u, ''));
  } catch {
    throw new Error(`${label}: invalid JSON file`);
  }
}

function printReport({ summary, cases }) {
  for (const item of cases) {
    console.log(`${item.status.toUpperCase().padEnd(7)} ${item.id}`);
    for (const failure of item.failures) {
      console.log(`        Check ${failure.check} (${failure.type}): ${failure.reason}`);
    }
  }
  console.log(`\n${summary.passed} passed, ${summary.failed} failed, ${summary.missing} missing`);
}

if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
  console.log(usage);
} else if (args.length !== 2 && !(args.length === 3 && args[2] === '--json')) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    const report = runSuite(readJson(args[0], 'suite'), readJson(args[1], 'replies'));
    if (args[2] === '--json') console.log(JSON.stringify(report, null, 2));
    else printReport(report);
    process.exitCode = Number(report.summary.failed + report.summary.missing > 0);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
