# Last Label

A receiving desk has four returns and four damaged labels. Three units fit the last label. Only one can take it once the rest of the batch is considered. Which label would you ask someone to read again?

**Try it offline** — Open [Last-Label.html](Last-Label.html) in a modern browser and select English, or append `#en` to the file URL. In the Blurred example, tray T4 is forced to R4 even though its mask fits R2, R3 and R4. Read position 4 on T1. Try 0, then reload and try 1. The resulting assignments disagree about T1 and T2. Either can be internally consistent.

No signup, build, external fonts, network service or model is needed for the interactive demo. The browser shows previously saved receipt summaries. It does not run Knolo. Only synthetic examples ship here.

## Sampling the evidence

| Example | Pattern | Expected outcome |
|---|---|---|
| Unique | T1 reads 0100 | T2 must be R2 and T4 must be R4. |
| Blurred | T1 now reads 010? | Two full assignments, two forced trays. Read T1 again. |
| Conflict | T3 also reads 010? | Three trays compete for two units, despite every row and column having a candidate. |
| Same SKU | Two identical, perfectly legible SKUs | Lookup cannot separate unit identities. Ask for another identifier. |
| Missing unit | One fewer tray | Stop before assigning any unit. |

The first three fixtures share a manifest. The first two differ by just one character. Changing that character from 0 to 1 instead of erasing it yields a different unique assignment. This is why we keep physical observation separate from rule retrieval.

## Use in an agent

1. Apply LL01. Verify that the batch is closed and all legible characters were copied accurately. Use anonymous IDs. Exclude buyer data from searches. If these preconditions are unknown, hold the batch.
2. Import `solve` from `match.mjs`. Pass arrays `[{id,sku}]` and `[{id,mask}]`, 1–500 entries each. Preserve leading zeros as strings. A mask uses one question mark per unreadable character. SKU characters are A–Z, 0–9, underscore and hyphen, 1–64 in total. Both lists require unique IDs within their own namespace. The browser accepts IDs of 1–32 letters, digits, underscores or hyphens and two columns separated by commas or whitespace.
3. Use LL02 for an impossible batch, LL03 for forced pairs and LL04 for ambiguity. For each row, `candidates` ignores every other tray. `possible` includes exactly the units present in at least one full matching. For multi-solution cases the two displayed assignments are witnesses. They need not exhaust all solutions. `rescan` in `scan.mjs` maximizes guaranteed local candidate reduction and breaks ties by the smaller worst-case group.
4. Apply LL05. An agent can cite the rule and separately give the input-dependent evidence. A verified receipt establishes the integrity of a retrieval. It cannot certify the data, program, operator or decision. No stock movements, refunds or actions are triggered.

## Reproduce

Use Node.js 24.24.0 and pnpm 11.25.0, as tested on Windows. Run these from this directory.

```sh
node --test match.test.mjs cases.test.mjs
pnpm install --frozen-lockfile --ignore-scripts
node replay.mjs
```

Only the package installation needs network access on a fresh machine. The matching tests need no packages. They compare all 512 labelled 3 by 3 bipartite graphs to a permutation oracle, exercise a dense 500 by 500 batch, and include an input substitution that preserves uniqueness but reverses two identities.

The replay checks the V5 hash and every stored verify/cite result, then flips one image byte and edits one query term in separate scratch copies. Both corruptions must fail. Scope is limited to five original rule files inside [skills](skills). Each rule has exactly one hit in its saved query. Try one by hand after installing the pinned packages.

```sh
pnpm exec knolo receipt verify proof/LL04.json --pack proof/skills.v5
pnpm exec knolo receipt cite proof/LL04.json --pack proof/skills.v5
```

| Rule | Query | Verification | Citation |
|---|---|---|---|
| LL01 | [manifest intake damaged](proof/LL01.json) | [verify](proof/LL01.verify.txt) | [cite](proof/LL01.cite.txt) |
| LL02 | [deficit witness](proof/LL02.json) | [verify](proof/LL02.verify.txt) | [cite](proof/LL02.cite.txt) |
| LL03 | [forced pairing global](proof/LL03.json) | [verify](proof/LL03.verify.txt) | [cite](proof/LL03.cite.txt) |
| LL04 | [ambiguity explanations](proof/LL04.json) | [verify](proof/LL04.verify.txt) | [cite](proof/LL04.cite.txt) |
| LL05 | [receipt boundary](proof/LL05.json) | [verify](proof/LL05.verify.txt) | [cite](proof/LL05.cite.txt) |

Pinned [image](proof/skills.v5) and [policy](proof/policy.json)

- sha256 `b412dae2d8e8ae870758aeacb1c840332fcf544e702de7732a1b90ccb92ac05b`
- stateRoot `sha256-16ab81eeaff196b18a65e77d2ab803733a2c7821952b73ac2007293a6294730d`

To make new receipts, use a new directory. The build uses an isolated temporary home, exports the skills scope, mounts it by digest and asks the MCP server over stdio. The builder checks the leading hit for each rule before exporting redacted portable receipts. Receipts include times and IDs, so compare semantics on rebuild. Verify the shipped pin using the original bytes.

```sh
node build.mjs fresh
node replay.mjs fresh
```

The workflow follows the Knolo [pack guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md). The builds use the challenge versions in package.json. Run `node render.mjs` to regenerate the HTML from the bundled source and saved proof summaries.

## Why the solver works

Extend a matching one tray at a time. If an augmenting path cannot be found, the visited trays outnumber all their neighboring units. Those two lists form a directly checkable Hall witness. Otherwise contract each matched pair. Direct an edge from each tray to the current owner of a candidate. An unmatched edge can appear in another full matching exactly when it belongs to an alternating cycle. Strongly connected components identify those edges. Forbid one movable pair and rematch to obtain a second witness.

## Provenance

Original synthetic material, implementation, tests and documentation produced with OpenAI Codex. No production records or credentials are included. The intended contribution license is [Apache-2.0](LICENSE). Third-party packages are installed separately under their own licenses.
