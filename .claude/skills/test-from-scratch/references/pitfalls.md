# Pitfalls (from the original project)

Each of these cost real debugging time. Apply the fix up front.

## Test data and environment

| Symptom | Cause | Fix |
|---|---|---|
| Tests pass alone, fail in parallel or on rerun | App data is shared (in-memory/DB) and tests change seed records | Every test creates its own entity through the API; seed data is read-only; unique names (timestamp + random) |
| Tests run against old behaviour after an app change | The runner reuses an already-running dev server | Restart the app after changing it, or run on another port (`PORT=3456`) so a fresh server starts |
| Server won't start: port in use | Another (unrelated) app on that port | Pick a free port; never kill processes you didn't start |
| A REST client gets 500 where the tests get 400 | Client sent the body without `Content-Type: application/json`, server didn't parse it | Always set the content type explicitly in API clients and collections; record a missing-body 500 as a defect |
| Network errors on fetch/push ("Empty reply from server") | Transient network | Retry once before investigating |

## Timing and rendering

| Symptom | Cause | Fix |
|---|---|---|
| Toast/timer test flaky even with a fake clock | Installing the clock alone keeps time flowing | Pause the clock (`pauseAt`) before triggering, then advance only with `runFor` / an explicit tick |
| Accessibility contrast scan fails now and then right after a theme toggle | CSS colour transitions; axe measured mid-fade | Wait until `document.getAnimations()` has no running animations (or disable transitions) before scanning |
| "Console has no errors" check flaky | Checked before images/async content finished | Wait for the real end state first (e.g. every image `naturalWidth > 0`) |
| XSS test passes or fails at random | `onerror`/script handlers fire asynchronously | Assert structurally: the injected element (e.g. `<img>`) must not exist in the DOM; render text must show the literal payload |
| Text assertion fails on `Name×2` vs `Name ×2` | Whitespace between inline elements normalises to one space | Expect the normalised text, or assert parts separately |
| Focus lands back at the page start after clicking +/- | The UI re-renders with `innerHTML` | That's a real accessibility defect; record it, don't paper over it in the test |

## Assertions and defects

| Symptom | Cause | Fix |
|---|---|---|
| An expected-failure test "passes" for the wrong reason | Expected-failure markers pass on *any* failure, typos included | Phase 11 check: run throwaway copies without the marker and read each real error |
| A defect test asserts something the app doesn't do | Assumed behaviour from reading code | Probe with curl/browser first, write the observed status/body in the plan |
| A real low-contrast failure | e.g. `#ff6b35` headings on white = 2.84:1 (< 3:1 for large text) | It's a defect: expected failure for that theme only, recorded in §5 |
| Test compares UI with a *second* API call and flakes | Data changed in between | Capture the page's own response (wait for response) and compare with that |

## Tooling (TypeScript project, generalise where relevant)

| Symptom | Cause | Fix |
|---|---|---|
| `npm init playwright` fails | `--install-deps=false` is not a valid flag | Use `npm init playwright@latest -- --quiet --lang=ts --browser=chromium` |
| Type-check complains about missing Node types | No tsconfig; `--types node` not passed | Use the full tsc command in stack §9 |
| Strict type-check rejects `await import('../x')` in tests | `nodenext` wants an extension in ESM-style imports | Use the test runner's import helper (e.g. `vi.importActual`) |
| Browser runner picks up unit tests | Playwright's default pattern also matches `*.test.ts` | Add the unit folder to the browser project's `testIgnore` with a regex matching `/` and `\` |
| Initialiser writes files into the wrong folder | Ran a generator in a scratch dir that resolved to the repo | Run generators only in the intended project root; check `git status` after |
| Bruno extension can't load a collection | Used "Import" | Use "Open Collection" and pick the folder |
| Bruno post-response script crashes | Script read `body.data.id` when the request failed | Check status and body before `bru.setVar`; log instead of throwing |
| Dependency audit warnings from dev tools | Transitive dev deps (e.g. Bruno CLI) | Don't apply fixes that downgrade tools (breaking); note it in the docs |
