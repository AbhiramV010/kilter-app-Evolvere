# Kilter: submission status

Audited December 31, 2026, on the `readme-and-submission-docs` branch. The audit used static checks. Afterwards a release APK was built and installed on a Pixel 8, where it opens to the sign-in screen. No flows have been tested on the phone yet.

Passes run: 2. The last pass had 0 FAILs.

**Tools run on the last pass:** `tsc --noEmit` with unused-code checks (clean), Jest (13 suites, 272 tests, all passing), `expo export` for Android and web (both bundle), `npm ci --dry-run` (the lockfile resolves), and a script that compares README, FEATURES.md, `.env.example` and `firestore.rules` with the code.

## Results

| Check | Status | Notes |
|---|---|---|
| A1 | PASS | `.gitignore` covers env files, keys, build output, `node_modules` and IDE folders |
| A2 | PASS | No secrets in the tree or in the history of any branch |
| A3 | PASS | Every variable the code reads is in `.env.example` with a placeholder and a comment |
| A4 | PASS | No build output, stray files or large dead blocks |
| A5 | PASS | `LICENSE` is the Unlicense, and the README says so. See assumptions |
| B1 | PASS | Fixed: the old name is gone from code, comments and file names. README names the Android package ID, which is protected |
| B2 | PASS | What remains is listed below |
| B3 | PASS | `src/lib/usual.ts` and its test were renamed. Types, tests and both bundles resolve every import |
| C1 | PASS | Form, checks, Firebase call, messages, then the consent screen |
| C2 | PASS | Sign in, sign out, and a session kept in AsyncStorage |
| C3 | PASS | Fixed: "Sign out" on the "Can't load your account" screen now shows a message if it fails |
| C4 | PASS | All six errors have their own message, now covered by tests. Added one for email sign-in being off in Firebase |
| C5 | PASS | Fixed: the email format is checked before calling Firebase. There is no confirm-password field |
| C6 | PASS | Fixed: the keyboard's Done key can no longer send the form twice |
| C7 | PASS | `Stack.Protected` guards in `app/_layout.tsx` |
| D1 | PASS | Not connected, expired, offline and API errors are handled. A refused account is now pointed to Demo month |
| D2 | PASS | 12 second limit, reply checks, and a lookup table as the fallback |
| D3 | PASS | Ignores empty input. Kept in memory only, by design |
| D4 | PASS | Reached from Tools and from check-in suggestions |
| D5 | PASS | Fixed: labelled "Demo month" on Connect and mentioned at the top of that screen. Uses no Google code to load |
| D6 | PASS | Every screen is reachable. No placeholder text |
| D7 | PASS | Fixed: History now says when there are no check-ins |
| E1 | PASS | Type check is clean. No linter is configured |
| E2 | PASS | No unused imports or variables |
| E3 | PASS | Logs run in dev builds only, and print no tokens or readings |
| E4 | PASS | Only `example.com` addresses, in tests |
| E5 | PASS | No breaking mismatches. See assumptions |
| E6 | PASS | JavaScript bundles build, and the native release build succeeds (arm64) |
| F1 | PASS | Sections are in the requested order |
| F2 | PASS | Fixed: names Demo month and gives the exact steps |
| F3 | PASS | Fixed: added a way to run the app without a Firebase project |
| F4 | PASS | Updated for the changes above |
| F5 | PASS | The only images are icons. The README shows the app icon |
| F6 | PASS | Every relative link and anchor resolves |
| G1 | PASS | |
| G2 | PASS | Everything except connecting a Fitbit |
| G3 | PASS | Consent, then Connect, then Today |
| G4 | PASS | An empty account opens on Consent. No crash path found in the code |

## Web test on local emulators (December 31, 2026)

The type check is clean and all 273 tests pass after the fixes below.

Run in a browser with Firebase's Auth and Firestore emulators, with the README's settings passed as environment variables instead of written to `.env`.

- **Worked:** sign up, consent, the Exam crunch and Steady month demos, a check-in, all three crisis triggers on a check-in and one in Brain dump, the five tools opening, History, sign out, sign in, a wrong password, and account deletion (the database was empty afterwards).
- **Fixed:** the emulators need Java 25, not 21. The README now says so.
- **Fixed:** check-ins made on the same day were listed in random order in History. New ones are named by the time they're saved, and were listed newest first on the emulators. Ones saved before this keep their old random IDs.
- **Not covered:** Android, Gemini, Fitbit, typed-in sleep, and the Bouncing back demo.

## Assumptions

- The work sits on top of the open pull request's branch, because it already held most of the submission fixes.
- The stored Firestore field `baseline` keeps its name. The security rules only accept that exact field, so renaming it would block saving until new rules were deployed, and older profiles would keep the old field.
- The Unlicense stays. It puts the code in the public domain, which is the opposite of private to EVOLVERE, so changing it is the owner's decision.
- `expo`, `expo-router`, `expo-linking` and `jest-expo` are each one patch release behind what Expo suggests. They were left alone, because an upgrade can't be tested on a phone here.
- "Brain dump saves where expected" is taken to mean that it saves nothing, as its own screen says.

## What still contains "baseline"

- `com.baseline.app`: the Android package ID, in `app.config.ts` and the README setup steps.
- `baseline`: the Firestore field on `users/{uid}`, in `firestore.rules`, `src/lib/types.ts`, `src/lib/data.ts`, `__tests__/data.test.ts` and FEATURES.md.
- `baseline-browser-mapping`: someone else's npm package, in `package-lock.json`.

## BLOCKED-ON-HUMAN

- Give reviewers a way to run the Android app: an APK, or `.env` and `google-services.json` sent privately. The repo has no Firebase config, so sign up can't work from the repo alone without their own Firebase project or the local emulators.
- Test sign up, sign in and Demo month on the phone. The app is installed.
- Deploy the current `firestore.rules` if that hasn't been done since they last changed.
- Rename the app on the Google OAuth consent screen to Kilter.
- Add new screenshots, if wanted.
- Send the submission by January 4, 2027.

Already done: the GitHub repo is now `kilter-app-Evolvere`, and the Firebase public-facing name is now Kilter. No keys were found in git history, so there is nothing to rotate.
