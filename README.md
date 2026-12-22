# Owezy E2E tests (Playwright)

Selected end-to-end tests for **Owezy**, a group expense app I am building as a personal project. The stack is Playwright, TypeScript and Next.js. App and tests are developed with AI assistance.

The application code is private, so this repository is a **code sample**: the tests need the Owezy app and its database to run. The interface is in Turkish, which is why the selectors use Turkish labels.

## What is covered

| File | Tests | Focus |
| --- | --- | --- |
| `expenses.spec.ts` | 16 | Split types, validation, filters, delete and restore, CSV export |
| `collaboration.spec.ts` | 9 | Invites, balances, permissions, editing conflicts |
| `groups.spec.ts` | 5 | Create, edit, validation, layout |
| `language.spec.ts` | 5 | Turkish/English switching and saved preference |
| `notifications.spec.ts` | 3 | Who gets notified, read state |
| `itemized.spec.ts` | 2 | Splitting a bill item by item, with tip |
| `comments.spec.ts` | 1 | Two users commenting, delete permission |

## Good places to start

- **Two devices, one expense:** `collaboration.spec.ts` edits the same expense from two sessions and checks that the second one sees the conflict.
- **Money rounding:** 100 split three ways must give 33.34 + 33.33 + 33.33.
- **UI and API together:** the two-payer test in `expenses.spec.ts` creates data in the UI, then checks that an outdated API request is rejected with 409.

## How the suite works

- **Three users:** `global.setup.ts` creates an owner, a member and an outsider, signs them in through the real form and saves their sessions.
- **Isolation:** every test creates its own uniquely named group.
- **Separate database:** `db-cleanup.ts` refuses to run if the test and development databases are the same.
- **No retries:** a flaky test should be visible.
- **User-facing selectors:** roles and labels come first; CSS and `data-slot` selectors are used only where needed.

## Checks

```bash
npm ci
npm run typecheck
cp .env.example .env.local   # any placeholder values are enough for listing
npm run test:list
```

GitHub Actions runs the same type check and test listing. It does not run the tests, because the app is private.
