# Carton Check

**One more carton saves ¥23. One more shelf slot changes the supplier.**

A buyer needs 241 pens. Jade quotes by the carton and waives freight on carton 12. Pine quotes per pen and bills setup once. Amber has yet to quote delivery. Try [review.html](review.html) locally in English or Chinese. The page shows precomputed evidence and runs the same pure cost functions as the verifier. No account, network or service key is needed to open it.

| Space | Offers | Decision |
|---|---|---|
| 287 pens | Jade and Pine | Jade's 11 cartons cost ¥517 plus ¥70 freight. Pine wins at ¥570. |
| 288 pens | Jade and Pine | Jade's 12 cartons cost ¥564 delivered. Buying more saves ¥23 at Jade, ¥6 against Pine. |
| 288 pens | Add Amber | Ask for freight. Amber's 13 cartons cost ¥540.80 before shipping. At ¥23.20 it ties Jade. At ¥23.19 it wins. |

The quotes are fictional. All offers cover the same item, currency, tax basis and destination. Buy whole cartons from one seller. Extra units have no resale value. The engine uses integer fen. It checks the smallest feasible order and the delivery waiver because the cost increases strictly between these two points. It holds a decision open if missing flat, nonnegative freight could change or tie the lead.

## Replay the evidence

With Node.js 22.14+ and npm, run these commands in the repository root. Tested on Node 26.13.1. Installation fetches the pinned packages. The tests run locally.

```sh
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
npm test
```

[Knolo #294, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294) · [image](proof/skills.v5) · [pin](proof/pins.json) · [export check](proof/report.json)

```text
sha256    4f40c447e16ef379b6f5128539e8c0c0c5d3b4d8eebb6e27cd4fc3819470efc6
stateRoot sha256-299e1b679b8c07fb957711a87abfdfa1b4d5184d1dc7af60dcdcc47cbef3016f
```

To review a single receipt using the locked CLI 6.2.11, run

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/J-zh.receipt.json --pack proof/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/J-zh.receipt.json --pack proof/skills.v5
```

| Query | Terms / hits | Evidence | Outcome |
|---|---:|---|---|
| `翡翠 外箱` | 0 / 0 | [verify](proof/short.verify.json) · [cite](proof/short.cite.json) | Both short words get filtered. Reject. |
| `"翡翠" "外箱"` | 2 / 1 | [receipt](proof/J-zh.receipt.json) · [verify](proof/J-zh.verify.json) · [cite](proof/J-zh.cite.json) | Read the bound [Jade card](skills/jade/SKILL.md). |
| `tangerineunicorn` | 1 / 0 | [verify](proof/absent.verify.json) · [cite](proof/absent.cite.json) | Search ran and found nothing. Reject. |

All three receipts verify. Replay establishes the recorded lookup. A usable quote also requires the expected query and object, a full match, and the source record read from the pinned image. The short-word behavior above describes the locked version and these exact queries. A matching card still leaves price accuracy and commercial relevance for the buyer to check.

## What the tests exercise

1. [host.mjs](host.mjs) mounts the pinned pack in a temporary home over local MCP stdio. Fourteen bilingual lookups must retrieve the seven [cards](skills) and match their source text. Only the synthetic skills enter the pack.
2. [evidence.mjs](evidence.mjs) checks replay, citation, caller redaction and query bindings for [all 16 receipts](proof/index.json). [verify.mjs](verify.mjs) also exercises swapped objects, swapped questions and edited evidence.
3. [engine.mjs](engine.mjs) produces [nine decisions](proof/results.json) from the retrieved records. [Tests](test/cost.test.mjs) compare the optimizer against 210,525 exhaustive offer, quantity and capacity cases. The HTML build must match the supplied data.

To mint a separate edition, choose a directory that does not exist and run

```sh
npm run build -- fresh-proof
node verify.mjs fresh-proof
```

Build time, receipt identifiers and pins may vary between editions. Use each edition's own files. Rebuild the offline reviewer with `node page.mjs` only when intentionally refreshing the checked-in proof or application.

## Provenance

Prepared for release under [Apache-2.0](LICENSE). See [NOTICE](NOTICE) for upstream examples. OpenAI Codex built and tested this example, including the synthetic records, documentation and reviewer. The person entering the challenge must review the work and confirm distribution rights before publishing.
