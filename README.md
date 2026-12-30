# Inventory reconciliation rulebook — portable Knolo evidence
**Lane 3 · Knolo Open-Source Challenge · Apache-2.0**

An AI agent can retrieve a legitimate inventory rule yet still apply it to the
wrong record. This small, runnable pack demonstrates a harder boundary:
**verified retrieval is not the same as a correct inventory decision.**

Consider a fictional stock clerk importing deliveries, issues and corrections
from two disconnected warehouse systems. A half case of bolts is six items,
while a half case of washers is four. A retry of an already-seen movement must
not count twice. A correction replaces a movement rather than adding another
movement. A final positive balance does not excuse a negative earlier balance.
An agent should be able to retrieve the applicable rules offline, show exactly
which rules it used and independently evaluate the arithmetic and event graph.

## Quick review

Requirements: Node.js 22+ (tested on Linux x64, Node 24.24.0 and npm 11.21.3).
The simple evaluator has no dependencies. Install the pinned official Knolo
tools only for the receipt demonstrations. No registry login, API key, hosted
model, wallet, database, or paid service is needed.

    npm ci --ignore-scripts --no-audit --no-fund
    node --test reconcile.test.mjs
    node demo.mjs
    node review.mjs
    node replay.mjs .work/fresh-evidence
    node review.mjs .work/fresh-evidence

After dependency installation, these commands work locally without network
access. Open `index.html` to browse the captured synthetic cases and real
receipts; its result cards are precomputed from the tested fixture runner, not
claims of live execution in your browser. The CLI commands above replay them.

`replay.mjs` uses only the `rules/` directory as its source and creates isolated
publisher and receiver homes in `.work`. It builds with `knolo-box`, performs
a clean independent rebuild, verifies SHA-256 of the exported image, and
copies it into the receiver home. The receiver runs published `knolo-mcp`
against the pinned image and queries each rule over standard MCP stdio. The
receipt is exported (caller redacted), verified and cited using the real
published `knolo` CLI. The fresh audit records remain local; they are not
included with the published artifact. No real home, memory or transcript
scope is read. Published query text contains only four non-sensitive synthetic
rule keywords.

## Four independently searchable rules

| ID | Exact MCP query | Rule |
|--|--|--|
| IR-1 | `inventory-unit-boundary` | Integer conversion without floating-point rounding; SKU-specific pack sizes |
| IR-2 | `inventory-duplicate-identity` | Idempotent semantic retry vs conflicting event identity |
| IR-3 | `inventory-correction-chain` | Full replacements, valid chains, no forks or cross-scope correction |
| IR-4 | `inventory-balance-gate` | Reject historical negative stock and quarantine the whole batch |

The two-column separation is intentional: the markdown rulebook is the Knolo
image; `reconcile.mjs` independently evaluates the same fictional rules, with
a fixed explicit catalogue. The tool does not execute code from retrieved
text or treat a receipt as authorization to change inventory.

## Example

`fixtures/scenarios.mjs` supplies original, synthetic records. In the mixed-unit
case, A means 12 bolts (1 case), another row for A is the same 12 items and is
suppressed as a retry; B issues 8 items, but C explicitly replaces B with a
half-case issue (6 items). The result is 6 bolts, not −2 or 18. The WASHER
case independently uses an 8-items case size. If a delivery follows an
earlier issue that would have driven the balance negative, withhold even a
positive end balance.

Cases include fractional individuals, numeric ambiguity, repeated IDs with
conflicting quantities, corrections arriving out of order, forks, missing
predecessors, cycles, cross-item corrections, ambiguous sequence, whole-batch
quarantine, unknown units and bounds. Twenty fixture tests run forward and
in reverse; a permutation test checks complete result invariance, an independent
integer oracle checks all 2,000 conversions between 0.001 and 1.000 cases for
the two SKUs, and a 2,500-node chain checks stack-safe traversal. All **23**
tests passed. Recorded test output and semantic fixture results are in
`proof/semantic-tests.txt` and `proof/semantic-demo.json`.

## Image (pinned)

- V5 image: `proof/files.v5` (7,108 bytes)
- SHA-256: `dc64e6af95fe65cacbc75f980af7123a7a3587e61702f09fa04f2eaf2c468513`
- State root: `sha256-e516563f4d3bd464012abd9a6695d5e0b0fb76874d8ae5fb3cf4b7b824bc318e`
- Published tools: @knolo/box 0.1.2, @knolo/mcp 0.2.4, @knolo/cli 6.2.11; dependencies and exact transitive versions in package-lock.json.
- Clean rebuild produced byte-for-byte identical image.
- Four live searches produced real portable receipts. One-byte image mutation
  and altered receipt pin were each rejected by CLI verify.
- `review.mjs` re-verifies every supplied bundle and checks the exact
  rule query, replay plan, image pin, authorization, returned hit and cited
  bundle file digest. It rejects a different rule's otherwise-valid receipt,
  even when that receipt refers to the same pinned image. A valid receipt
  for IR-2 is not proof that IR-4 was retrieved.

Replay individual proof directly:

    npx --no-install knolo receipt verify proof/IR-1.receipt.json --pack proof/files.v5
    npx --no-install knolo receipt cite proof/IR-1.receipt.json --pack proof/files.v5

The actual output JSON is captured in `proof/IR-1.verify.json` and
`proof/IR-1.cite.json` (and corresponding files for IR-2 through IR-4).
`proof/report.json` carries the returned excerpts and all four proof records.
`proof/review-output.json` records the separate successful review.
A fresh replay produces new receipt IDs and bundle hashes because creation
times and receipt IDs change, while the image pin is stable.

## Limits and safe use

This is an educational, synthetic example, not an ERP or a production ledger.
The catalogue, opening balances, maximum movement quantity and event semantics
are invented for this demonstration. It does not read private customer records,
authorize stock movement, reconcile against physical counts, prove completeness
or authenticate the external record source. A `READY` result means only that
the supplied test-batch passes the narrow implemented rules; a `HOLD` result
withholds all balances and identifies the first detected rule violation.
Knolo receipts validate retrieval, image and policy integrity, not semantic
truth or authorization to act. Real inventories require independently validated
source records, correction approvals, authorization and business-specific
policies. This example does not provide those integrations.

## Source and license

Original code, prose, and synthetic fixture data prepared for permitted,
disclosed AI-assisted contribution to the challenge. Apache-2.0; see LICENSE.
Use of official Knolo tools follows the existing published guides:

- [Pack share and mount](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md)
- [Portable receipt bundle](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md)
- [Challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294)

No upstream source code has been copied into this project; the pinned
dependencies are installed separately.
