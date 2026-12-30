# Engineering standards

These rules apply to every contributor, including Claude and Codex. `CLAUDE.md` imports this file, so there is one copy of the rules.

## Roles

- **Owner (Fas)** approves design, architecture, spending and anything public. The owner does not write code: explain decisions in plain language.
- **Claude** leads: architecture, implementation, final technical decisions.
- **Codex** reviews pull requests on GitHub and challenges architecture. If it contributes code, it works on its own branch.

## Before you start

1. Read `docs/MASTER_PLAN.md` and the document for the area you are changing.
2. Inspect the code. Do not assume a feature works until you have run it.
3. Check current library documentation (Context7) before writing version-sensitive code.

## Rules

- Never invent company facts, prices, fleet, availability, reviews, awards or certifications. Use a `[bracketed placeholder]`.
- Demonstration vehicles carry `is_demo = true`, are labelled on screen and cannot be booked in production.
- Follow `docs/DESIGN_SYSTEM.md`. Do not change an approved design without the owner's agreement.
- TypeScript strict mode. Validate every input on the server with Zod.
- Every Server Action and Route Handler checks who the caller is and what they may do. A page-level check is not enough.
- Money is an integer number of pence. Times are stored in UTC and shown in `Europe/London`.
- Prices, payment amounts and booking status are decided on the server.
- Every table has Row Level Security, with a test for each role.
- Build and check mobile first: 375, 390, 430, 768, 1024 and 1440 px. No horizontal scrolling.
- Respect `prefers-reduced-motion`. Keep text contrast at 4.5:1 or better.
- No secrets or personal data in the repository, logs or tests. It is public.
- Add a dependency only when it clearly earns its place.

## Git

- One feature, one branch, one pull request. Never two agents on the same files at once.
- Before merging: lint, types and tests pass, and the review has been answered.
- Say a push or deployment happened only after it succeeded. Report failing tests as failing.
- Finish each task by stating what changed, which files, which tests ran, their results, and what is still limited.

## Code Review Rules

### Block the merge
- A secret, key or real customer's data in the diff.
- A table without Row Level Security, or a policy that lets one customer, driver or partner read another's records.
- A Server Action or Route Handler without its own authentication and authorisation check.
- A price, amount, role or booking status taken from the browser and trusted.
- A booking shown as confirmed before the payment is verified on the server.
- A webhook without signature verification, or one that acts twice on the same event.
- A path that can double-book a vehicle or driver, including one that relies on "check, then insert" instead of the database constraint.
- A demonstration vehicle that could be booked in production, or invented business facts on a public page.

### Also check
- Time handling around the clocks changing, and journeys that cross midnight.
- Refund and cancellation paths, not only successful payment.
- Form labels, keyboard use, and layouts at 375 px.
