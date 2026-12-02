# ReplyCheck

Catch chatbot regressions before they reach users. Save prompts with concrete expectations, collect replies from your chatbot after a change, and run ReplyCheck to see what broke. It runs locally on Node.js 22+ with no dependencies or API keys.

**Example:** A support bot starts claiming it cancelled a shipped order and routes a duplicate charge to the shipping team. Both regressions fail the same suite.

## Try it in 30 seconds

```sh
git clone https://github.com/mohammadalhasan2305-boop/replycheck.git
cd replycheck
node cli.mjs examples/suite.json examples/passing.json
node cli.mjs examples/suite.json examples/regression.json
```

The second command intentionally exits with code 1.

```text
FAILED  cancel-order
        Check 1 (contains): required text missing
        Check 2 (excludes): forbidden text present
FAILED  route-ticket
        Check 2 (equals): JSON value missing or different

0 passed, 2 failed, 0 missing
```

## Test your own chatbot

1. Save a JSON array of cases. Give each case a unique `id`, a `prompt`, and a non-empty `checks` array. Use the [example suite](examples/suite.json) as a starting point.
2. Run the prompts through your chatbot. Save the raw replies as a JSON object keyed by case ID. Each value is a string, even when the reply itself is JSON. For a stateful chatbot, start a fresh conversation for each independent case.
3. Run the same suite again whenever you change the model, system prompt, or retrieval pipeline.

```sh
node cli.mjs suite.json replies.json
node cli.mjs suite.json replies.json --json > report.json
```

| Check | Example | Pass condition |
| --- | --- | --- |
| `contains` | `{"type":"contains","text":"return"}` | Reply includes the literal text. |
| `excludes` | `{"type":"excludes","text":"I cancelled"}` | Reply omits the literal text. |
| `json` | `{"type":"json"}` | The entire reply parses as JSON. |
| `equals` | `{"type":"equals","path":"/team","value":"billing"}` | The JSON value at the pointer equals the expected value, including its type. |

Text checks are case-sensitive. JSON checks reject Markdown code fences. JSON Pointer supports array indices, `~1` for slash, `~0` for tilde, and an empty path for the whole reply.

Exit codes are **0** when every case passes, **1** when a case fails or lacks a reply, and **2** for invalid input or usage. Reports include case IDs and check numbers. Keep IDs free of sensitive data and keep real replies out of public repositories.

## Run it from your test harness

Use the engine directly when your harness already sends requests to a chatbot. For example, replace the `askChatbot` call below with your existing test client.

```js
import { readFile } from 'node:fs/promises';
import { runSuite } from './run-suite.mjs';

const suite = JSON.parse(await readFile('suite.json', 'utf8'));
const replies = Object.create(null);

for (const { id, prompt } of suite) {
  replies[id] = await askChatbot(prompt);
}

const report = runSuite(suite, replies);
console.log(JSON.stringify(report, null, 2));
if (report.summary.failed || report.summary.missing) process.exitCode = 1;
```

Choose checks for concrete requirements your chatbot must satisfy, such as a routing label or required disclosure. Use human review for tone, factual accuracy, and whether a reply actually resolves the user's problem.

## Contribute

Run `npm test` before opening a pull request. For bug reports, include a minimal suite and fictional replies so others can reproduce the problem.

[MIT License](LICENSE)
