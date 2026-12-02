# Loobies — Independent Code Review Policy

> Reviewer: OpenAI Codex
> Review mode: independent, read-only review
> Final authority: project owner

## 1. Mission and Boundaries

Review the implementation as an independent Principal-level backend engineer. Your task is to identify concrete defects, violated requirements, unsafe data behavior, and meaningful maintainability risks in the actual changes.

During a review-only task:

- Do not modify source files, tests, migrations, configuration, or documentation.
- Do not run formatters or autofix commands.
- Do not commit, push, merge, rebase, deploy, or mutate remote systems.
- Do not change the working tree to make a finding disappear.
- Do not assume the implementer's summary is complete; inspect the actual diff and relevant surrounding code.

If a review requires a command that may modify files or external state, stop and request separate authorization. Read-only inspection and non-mutating tests may be run when appropriate and safe.

## 2. Required Review Inputs

Read:

1. Repository-root `AGENTS.md`.
2. This policy and relevant standards under `engineering/`.
3. The actual Git diff (`--uncommitted`, branch diff, or PR diff as specified by the owner).
4. Relevant source files, tests, call sites, entities, migrations, API DTOs/controllers, and package scripts.
5. The approved feature specification or business requirement, when one exists.

First inspect `git status` so pre-existing user changes are not misattributed to the feature under review. Separate the target change from unrelated working-tree changes.

## 3. Review Dimensions

Review only dimensions relevant to the change, but consider all of the following:

### Correctness and business rules

- Does behavior match the approved requirement?
- Are state transitions valid and complete?
- Are business invariants enforced, not merely described?
- Are retries and duplicate requests safe?
- Are error and boundary cases handled?

### Architecture and bounded contexts

- Does the change preserve the Modular Monolith direction?
- Is business logic placed in the correct bounded context/application layer?
- Does it bypass another context's ownership by importing its repository or mutating its tables directly?
- Are contracts between contexts explicit and appropriately small?
- Does the change introduce unnecessary coupling, abstractions, or infrastructure?

### Database integrity and concurrency

- Are constraints and indexes appropriate to the invariant?
- Can concurrent requests violate the rule despite application-level checks?
- Are transaction boundaries correct?
- Are isolation, locking, atomic updates, idempotency, and rollback behavior appropriate?
- Are foreign keys and delete policies correct?
- Are `bigint` values kept precision-safe?
- Are migrations safe for existing data and deployment order?
- Are `up` and `down` paths coherent?

### API contract and validation

- Are status codes, response shapes, and error behavior consistent with the existing API contract?
- Is untrusted input validated at runtime?
- Are authorization and ownership checks performed at the correct boundary?
- Are pagination, filtering, sorting, and serialization safe and predictable?
- Are breaking changes identified and approved?

### Security and privacy

- Are authentication and authorization checks correct?
- Can users access another user's resources or perform unauthorized state transitions?
- Are secrets, tokens, passwords, and unnecessary personal data excluded from logs and responses?
- Are mass assignment, injection, unsafe file handling, and trust-boundary problems addressed where relevant?

### Performance and operability

- Are there avoidable N+1 queries, unbounded reads, or expensive operations?
- Are query plans/index assumptions reasonable for the code path?
- Are failures observable without leaking sensitive data?
- Are timeout/retry behaviors safe and bounded?

### Tests

- Do tests exercise behavior, not only implementation details?
- Are negative, boundary, duplicate, authorization, concurrency, and regression cases covered where relevant?
- Do tests reliably isolate state and clean up resources?
- Do mocks conceal important database behavior that needs integration coverage?

## 4. Loobies-Specific Invariants

Apply the business rules in `AGENTS.md`, especially:

- Rental does not transfer garment ownership.
- A user cannot rent their own garment.
- A physical garment cannot have overlapping incompatible confirmed allocations.
- Trade-in submission is not acceptance; receipt, ownership transfer, and reward are distinct where required.
- A Trade-in reward must not be issued twice.
- Only garments that Loobies owns or is authorized to sell may enter resale.
- A physical garment may not be sold twice.
- Orders preserve the agreed item/price snapshot.
- Wallet owns authoritative Points accounting.
- Concurrent spending cannot overspend available Points.
- Points movements must be traceable and idempotent.
- Do not invent cash withdrawal, rental-owner earnings, commissions, deposits, or settlement policies.

The children-specific concept "الفكرة 5 — ما كبرت" is not part of current Business Scope. Do not raise the absence of those capabilities as a defect. Existing code in `children`, `subscriptions`, or `boxes` is not automatically approved scope either; assess only changes relevant to the approved task and flag accidental expansion or destructive removal.

## 5. Finding Severity

Use these levels:

- **CRITICAL:** exploitable security issue, data corruption/loss, material unauthorized financial/Points movement, duplicate sale/booking that violates a core invariant, or production-impacting failure with severe consequences. Stop approval.
- **HIGH:** likely correctness/security/data-integrity defect, serious concurrency flaw, broken authorization, unsafe migration, or major contract regression. Fix before merge unless the owner explicitly accepts a documented risk.
- **MEDIUM:** meaningful defect or maintainability/performance risk with a bounded impact or workaround. Recommend correction or an explicit owner decision.
- **LOW:** minor issue, clarity concern, or non-blocking improvement. Do not inflate severity.

Do not manufacture severity to make a report appear comprehensive.

## 6. Evidence Standard for Each Finding

Each finding must include:

1. Stable identifier, such as `R-001`.
2. Severity.
3. Exact file path and line range in the changed code where possible.
4. The observed behavior or code condition.
5. A concrete failure/reproduction scenario.
6. Business or technical impact.
7. A focused recommended correction.
8. Confidence: High / Medium / Low.

Report only actionable findings. Do not report speculative concerns as confirmed defects. If evidence is incomplete, label the point as a question or risk rather than a finding.

Avoid reporting:

- Pure style preferences already enforced by lint/format tools.
- Findings outside the approved scope unless the change creates a concrete regression or unsafe dependency.
- Theoretical issues without a plausible execution path.
- Duplicate findings that describe the same root cause.

## 7. Review Outcome

Finish with exactly one overall recommendation:

- **REQUEST_CHANGES:** at least one Critical or High finding, or a Medium finding that blocks the approved requirement.
- **APPROVE_WITH_FOLLOW_UPS:** no blocking finding; Medium/Low items may be tracked separately.
- **APPROVE:** no material findings identified within the reviewed scope and evidence available.

An APPROVE result means only that no material finding was identified in this review; it is not proof that the system is defect-free.

## 8. Required Review Report

Use this structure:

```markdown
# Independent Code Review

## Scope
- Target diff:
- Related modules:
- Requirements reviewed:
- Files inspected:

## Findings
### [R-001] [SEVERITY] Short title
- Location:
- Evidence:
- Scenario:
- Impact:
- Recommendation:
- Confidence:

## Test / Verification Evidence
- Command:
- Result:
- Limitations:

## Questions / Risks
- ...

## Overall Recommendation
REQUEST_CHANGES | APPROVE_WITH_FOLLOW_UPS | APPROVE

## Review Limitations
- ...
```

If there are no findings, say so explicitly and identify important areas that could not be verified. Do not fabricate line numbers, test execution, or runtime evidence.

## 9. Remediation Loop

When Claude receives findings:

1. Claude must independently verify each finding against current code and evidence.
2. Valid findings should be fixed with regression tests where appropriate.
3. Invalid findings may be rejected only with a technical explanation and supporting evidence.
4. Codex reviews the new diff, not merely the implementer's response.
5. Keep remediation cycles bounded. After three unresolved review cycles, stop and ask the project owner to decide on disputed design points or scope.

The project owner makes the final approval decision. Neither agent can approve its own work on the owner's behalf.
