# Kilter pre-submission report

Read on January 1, 2027. Code reading only: no tests, builds, app or emulators were run. BUILT means the code is there and connected from start to finish. It says nothing about how it behaves when run.

# Part 1: For the master chat

## Summary

Kilter is an Expo / React Native Android app that learns a student's usual sleep, resting heart rate and HRV, and offers a check-in when the numbers stay off usual for 3 days. All the main features exist in code and are wired together, and nothing was found BROKEN. The important finding is about git, not features: **the repo has two versions, and the better one is not on `main`.** `main` (commit `95c91e1`, the version checked out now and the GitHub default) has no README, still has the old indigo icon, and has several safety, privacy and offline gaps. The branch `readme-and-submission-docs` (commit `a54ef89`, pushed, 4 commits ahead) closes every one of those gaps in code. Its one remaining item is that the README has no screenshots. `main` is a direct ancestor of the branch, so merging is a fast-forward with no conflicts. **Main recommendation: merge that branch before submitting, then test the merged version.**

## The two versions

| | `main` at `95c91e1` | Branch `readme-and-submission-docs` at `a54ef89` |
|---|---|---|
| Checked out now | Yes | No |
| Pushed to GitHub | Yes | Yes |
| README | None, and `/README.md` is gitignored | Yes, full setup and reviewer steps |
| Screenshots | 8 old ones: they show the name "Baseline" and a light indigo design | None (the old ones were deleted) |
| Difference | | 71 files, about 1,750 lines added and 500 removed |

In this report, a plain path such as `app/check-in.tsx:158` means `main`. A path starting with `branch:` means the other branch.

## Stack

Versions marked * were read from `node_modules`. The rest are the ranges in `package.json`.

| Package | Version | Used for |
|---|---|---|
| expo | 58.1.4* | App framework |
| expo-router | 58.1.1* | Screens and navigation |
| expo-dev-client | ~58.0.23 | Dev builds (Expo Go can't run this app) |
| react-native / react | 0.88.2* / 19.3.0 | UI |
| react-native-web | ^0.21.4 | Browser version |
| firebase | 13.5.1* | Auth and Firestore (JS SDK) |
| @react-native-firebase/app, ai, app-check | 27.2.0* (ai) | Gemini through Firebase AI Logic |
| @react-native-google-signin/google-signin | 17.0.0* | Google permission for Fitbit data |
| react-native-svg | 15.16.0 | Charts |
| typescript / jest | 6.0.3* / 30.5.2* | Checks |

Gemini model id in code: `gemini-3.1-flash-lite` (`src/lib/gemini.ts:26`). Whether that model is still offered can't be told from the code.

## File map (`main`)

```
app/_layout.tsx             Guards: signed in? consented? data source chosen?
app/(auth)/                 sign-in, sign-up
app/(tabs)/                 today, tools, history, settings
app/consent.tsx             Consent text and 18+ question
app/connect.tsx             Fitbit, manual sleep, three sample months
app/check-in.tsx            Check-in form, crisis screen, result screen
app/wind-down, brain-dump, reach-out, reset, resources .tsx   The five destinations
app/delete-account.tsx      Delete my data
src/config/                 routes, check-in options, crisis phrases, thresholds, resources, AI flag
src/lib/checkInRouter.ts    Crisis check, then Gemini, then lookup table
src/lib/gemini.ts           Prompt, call, reply checks
src/lib/crisis.ts           Crisis checks
src/lib/baseline.ts         Median, thresholds, streak (renamed usual.ts on the branch)
src/lib/data.ts             All Firestore reads and writes
src/lib/googleHealth.ts     Google permission and Fitbit data
src/lib/sync.ts             Import, refresh, sample data
src/lib/session.tsx         Signed-in user and live profile
src/components/ui.tsx       Shared UI; Screen adds the crisis footer
src/theme.ts                Colours, fonts, spacing
firestore.rules             Access rules
__tests__/                  10 test files on main, 13 on the branch
```

## Feature table

| # | Feature | `main` | Branch | Where (`main` unless marked) | Note |
|---|---|---|---|---|---|
| 1.1 | Sign up | BUILT | BUILT | `app/(auth)/sign-up.tsx:14`, `src/lib/auth.ts:20` | Email, password of 6+, optional first name. Creates the profile document |
| 1.2 | Sign in | BUILT | BUILT | `app/(auth)/sign-in.tsx:14`, `src/lib/auth.ts:29` | The guard in `app/_layout.tsx:32` moves the user on |
| 1.3 | Sign out | BUILT | BUILT | `app/(tabs)/settings.tsx:37` | The branch also signs Google out and adds sign-out on Consent and Connect |
| 1.4 | Forgot password | BUILT | BUILT | `app/(auth)/sign-in.tsx:32`, `src/lib/auth.ts:38` | Same message whether or not the account exists |
| 1.5 | Staying signed in | BUILT | BUILT | `src/lib/firebase.ts:34` | Session kept in AsyncStorage. See 2.1 for opening offline |
| 1.6 | Clear errors | BUILT | BUILT | `src/lib/auth.ts:64` | 12 Firebase error codes plus a default |
| 2.1 | Consent shown once | PARTIAL | BUILT | `app/_layout.tsx:35`, `src/lib/session.tsx:43` | On `main`, opening offline can show it again |
| 2.2 | 18+ question | BUILT | BUILT | `app/consent.tsx:76-81` | Required before the button turns on |
| 2.3 | Consent matches what is stored and sent | PARTIAL | BUILT | `app/consent.tsx:58-61` | `main` says "Only you can read them" and leaves out email, name and age answer |
| 3.1 | Fitbit through Google Health | BUILT | BUILT | `src/lib/googleHealth.ts:57,215`, `src/lib/sync.ts:16` | Two read-only scopes, 35-day import. `main` may count a night twice (see "Smaller things") |
| 3.2 | Manual sleep entry | BUILT | BUILT | `src/components/SleepEntry.tsx:30`, `src/lib/data.ts:107` | Today only, not earlier nights |
| 3.3 | Three sample scenarios | BUILT | BUILT | `src/lib/demoData.ts:10`, `app/connect.tsx:112` | Steady month, Exam crunch, Bouncing back |
| 3.4 | Empty Fitbit import never deletes | BUILT | BUILT | `src/lib/sync.ts:20`, `src/lib/data.ts:89` | Checked twice: before the call and inside it |
| 3.5 | Typed-in sleep is never deleted without asking | PARTIAL | BUILT | `app/connect.tsx:67`, `src/lib/data.ts:116` | On `main` the check can wrongly say "none" when offline |
| 4.1 | Median and thresholds | BUILT | BUILT | `src/lib/baseline.ts:15,71`, `src/config/thresholds.ts:4` | 28-day window. Sleep 60 min under, heart rate 5 bpm over, HRV under 85% |
| 4.2 | 3-day streak | BUILT | BUILT | `src/lib/baseline.ts:147-156` | A missing day breaks it. Needs 10 days of data first |
| 4.3 | Only flags recent data | BUILT | BUILT | `src/lib/baseline.ts:145,165` | Newest day must be today or yesterday |
| 5.1 | Today screen | BUILT | BUILT | `app/(tabs)/today.tsx:71` | Headline, check-in invitation, sleep chart, two tiles |
| 5.2 | History screen | BUILT | BUILT | `app/(tabs)/history.tsx:17` | 30-day charts and last 10 check-ins |
| 5.3 | Settings screen | BUILT | BUILT | `app/(tabs)/settings.tsx:16` | Source, account, sign out, delete |
| 6.1 | Mood 1 to 5 | BUILT | BUILT | `app/check-in.tsx:16,121` | |
| 6.2 | "What's going on?" options | BUILT | BUILT | `src/config/checkInOptions.ts:4`, `app/check-in.tsx:142` | 7 options, pick any number |
| 6.3 | Optional note | BUILT | BUILT | `app/check-in.tsx:147` | Up to 500 characters. Saved, but not shown anywhere later |
| 6.4 | Result screen | BUILT | BUILT | `app/check-in.tsx:95-112` | Summary, one main button, one backup link |
| 7.1 | Gemini picks from a fixed route list | BUILT | BUILT | `src/config/routes.ts:4`, `src/lib/gemini.ts:136` | Android only. Web always uses the lookup table |
| 7.2 | Unknown ids rejected | BUILT | BUILT | `src/lib/gemini.ts:96` | Also rejects the same id twice |
| 7.3 | Lookup table covers failures | PARTIAL | BUILT | `src/lib/checkInRouter.ts:66-74` | `main` has no time limit of its own, so a stuck request can spin for up to 3 minutes |
| 7.4 | Every route opens a real screen | BUILT | BUILT | `src/config/routes.ts:5-9`, `app/_layout.tsx:41-45` | All five screen files exist |
| 8.1 | Wind-down | BUILT | BUILT | `app/wind-down.tsx:13` | Bedtime and three ticks, not saved |
| 8.2 | Brain dump | BUILT | BUILT | `app/brain-dump.tsx:17` | Memory only. The branch adds the crisis phrase check here |
| 8.3 | Reach out | BUILT | BUILT | `app/reach-out.tsx:9` | Opens the messages app with a draft |
| 8.4 | Reset | BUILT | BUILT | `app/reset.tsx:11` | 2-minute breathing. The branch keeps the screen awake |
| 8.5 | Tools list | BUILT | BUILT | `app/(tabs)/tools.tsx:11` | Same list as the router |
| 9.1 | Mood 1 opens crisis screen, no Gemini | BUILT | BUILT | `src/lib/crisis.ts:25`, `src/lib/checkInRouter.ts:64` | Returns before the Gemini code |
| 9.2 | "I don't feel safe" opens crisis screen | PARTIAL | BUILT | `app/check-in.tsx:54,158` | On `main` the button stays off until a mood is picked |
| 9.3 | Note phrase match opens crisis screen | PARTIAL | BUILT | `src/lib/crisis.ts:19`, `src/config/crisisPhrases.ts:6` | `main` misses common wordings such as "I do not feel safe" |
| 9.4 | Crisis footer on every screen | PARTIAL | BUILT | `src/components/ui.tsx:58,71`, `src/components/CrisisFooter.tsx:11` | All app screens have it, with all three contacts. `main` misses two built-in router pages |
| 9.5 | No text that diagnoses | PARTIAL | BUILT | `src/lib/gemini.ts:79` | The app's own text is fine. `main`'s filter on Gemini's text lets "anxiety" and "burnout" through |
| 10.1 | Delete asks for the password | BUILT | BUILT | `src/lib/deleteEverything.ts:11`, `src/lib/auth.ts:46` | A wrong password stops everything |
| 10.2 | Removes days, check-ins, profile, account | BUILT | BUILT | `src/lib/data.ts:140-145`, `src/lib/deleteEverything.ts:13-15` | On `main` it can only be reached after choosing a data source |
| 11.1 | Paid flag is 0 and blocks real data | PARTIAL | BUILT | `src/config/ai.ts:3`, `src/lib/checkInRouter.ts:31` | One narrow way around it on `main` |
| 11.2 | Under 18 never reaches Gemini | BUILT | BUILT | `src/lib/checkInRouter.ts:32` | An unanswered age also blocks it. Enforced in the app, not on a server |
| 11.3 | Rules limit users to their own data | BUILT | BUILT | `firestore.rules:10,34-62` | The branch also checks every field. Deployment can't be seen from code |
| 11.4 | No secrets in files or history | BUILT | BUILT | All 12 commits searched | See "Secrets check" |
| 12.1 | One theme file | BUILT | BUILT | `src/theme.ts` | No colours hard-coded in `app/` or `src/` outside it |
| 12.2 | Doto and Fraunces | BUILT | BUILT | `app/_layout.tsx:58-63`, `src/theme.ts:30` | Doto is a custom heavier cut |
| 12.3 | No leftover indigo | PARTIAL | BUILT | `app.config.ts:19`, `assets/icon.png` | `main`'s app icon is still indigo |
| 12.4 | No "Baseline" as the app name | PARTIAL | BUILT | `docs/screenshots/sign-in.png`, `docs/screenshots/settings.png` | In-app name is Kilter. The package id stays `com.baseline.app` on purpose |
| 13.1 | Dev build config | BUILT | BUILT | `app.config.ts`, `package.json` (`expo-dev-client`) | Local builds with `npm run android`. No `eas.json`, so no cloud builds |
| 13.2 | README with setup and screenshots | MISSING | PARTIAL | `.gitignore:100`; `branch:README.md` | The branch has setup steps but no screenshots |
| 13.3 | `.env.example` | BUILT | BUILT | `.env.example` | Lists every variable the code reads |
| 13.4 | Everything committed, pushed and merged | PARTIAL | BUILT | git | Nothing uncommitted or unpushed, but 4 commits are not on `main` |
| 13.5 | No private files tracked | BUILT | BUILT | `.gitignore` | CLAUDE.md and INSTRUCTION.md were never committed on any branch |

**Status counts (53 items)**

| | BUILT | PARTIAL | BROKEN | MISSING |
|---|---|---|---|---|
| `main` | 40 | 12 | 0 | 1 |
| Branch | 52 | 1 | 0 | 0 |

## Exactly what gets sent to Gemini

Gemini is called only when all of these are true: Android, the user said 18 or older, no crisis check matched, and the source is sample data (or `EXPO_PUBLIC_GEMINI_PAID=1`).

The prompt is one block of text (`src/lib/gemini.ts:46-76`) containing:

1. Fixed instructions: never diagnose, keep it short, use only the given ids, reply in JSON.
2. The usual (median) values for sleep minutes, resting heart rate and HRV.
3. The last 7 days of those three numbers, labelled "Most recent day", "1 day before" and so on. No calendar dates.
4. The mood number, 1 to 5.
5. The labels of the "What's going on?" options that were picked.
6. The five routes: id, title and description.

Sent alongside it: the JSON shape for the reply, including the allowed ids. The library also adds technical headers: the Firebase API key, a library version, an App Check token and, when data collection is on, the Firebase app id. An IP address is visible to Google as with any request.

**Not in the prompt:** the note, name, email, user id, dates, age answer and brain dump text. The note stops at `src/lib/checkInRouter.ts:65`.

With sample data the health numbers are made up, but the mood and options are whatever the person really picked. The consent screen and the check-in banner both ask for made-up answers.

## Secrets check

- All 12 commits on both branches were searched for Google API keys, OAuth client secrets, private keys, GitHub tokens and service accounts. The only match is a filename pattern in the branch's `.gitignore`.
- None of the six values in the local `.env` appear anywhere in git history.
- `.env` (Firebase web config) and `google-services.json` (Firebase Android config) exist locally and are both ignored.
- The local `.env` does **not** contain `EXPO_PUBLIC_GEMINI_PAID`. Missing counts as off, because the code checks for exactly `'1'` (`src/config/ai.ts:3`). `.env.example` has it set to `0`. Adding the line makes it explicit.

## Everything that is not BUILT

Items 1 to 12 are all closed in code by merging the branch. Item 13 needs new work.

### 1. README: MISSING on `main` (13.2)

`main` has no README, and this line stops a new one from being added:

```
# To be rewritten later
/README.md
```

`.gitignore:99-100`. Anyone opening the repo on GitHub sees no setup steps.

**Fix:** merge the branch, which adds the README and removes the line.

### 2. Submission fixes not on `main` (13.4)

Four commits (`f28864d`, `499970a`, `1bd6b39`, `a54ef89`) exist only on `readme-and-submission-docs`.

**Fix:** merge the pull request on GitHub if it is open, or:

```bash
git checkout main
git merge --ff-only readme-and-submission-docs
git push
```

### 3. "I don't feel safe" needs a mood first (9.2)

```tsx
async function onSubmit() {
  if (!user || mood == null) return;
...
<Button title="Check in" onPress={onSubmit} loading={busy} disabled={mood == null} />
```

`app/check-in.tsx:53-54,158`. Someone who taps "I don't feel safe" or writes a crisis note, but skips the mood, faces a button that does nothing. The footer is still there.

**Fix (on the branch):** `const canSubmit = mood != null || needsCrisisScreen(answers);` at `branch:app/check-in.tsx:42`.

### 4. Crisis phrases miss common wordings (9.3)

```ts
'not safe',
'dont feel safe',
'unsafe',
```

`src/config/crisisPhrases.ts:45-47`. Phrases must match word for word, and `main` only removes apostrophes. So "I don't feel safe" matches, but "I do not feel safe", "can not go on" and "I want to end it" do not.

**Fix (on the branch):** `branch:src/lib/crisis.ts` treats "do not" and "don't" as the same, along with similar pairs, and the list is about twice as long. No clinician has reviewed either list, which the code comments say too.

### 5. Real numbers could reach Gemini in one narrow case (11.1)

```ts
await writeDays(uid, days, source);            // real Fitbit days are saved first
const newDates = new Set(days.map((d) => d.date));
const stored = await getDocs(daysCol(uid));
...
await deleteDocs(stored.docs.filter((d) => !keep(d)).map((d) => d.ref));
await updateBaseline(uid, source);             // the label changes from 'demo' only here
```

`src/lib/data.ts:88-98`. If someone switches from sample data to Fitbit and the connection drops between the first and last line, real days are stored while the profile still says `demo`. The gate at `src/lib/checkInRouter.ts:33` trusts that label, and the check-in reads the stored days (`app/check-in.tsx:28-39`), so real numbers would be sent on the free plan.

**Fix (on the branch):** the switch is one all-or-nothing write, and sample numbers are generated fresh instead of read from storage (`branch:src/lib/checkInNumbers.ts`).

### 6. Consent can come back when offline (2.1)

```ts
return onSnapshot(
  doc(db, 'users', user.uid),
  (snap) => setProfileState({ uid: user.uid, profile: snap.exists() ? (snap.data() as Profile) : null }),
```

`src/lib/session.tsx:41-43`. Firestore keeps nothing on the phone between launches here. Opened offline, it reports the profile as not existing, and the app reads that as "never consented".

**Fix (on the branch):** it only believes "doesn't exist" when the server says so, and otherwise shows a "Can't load your account" screen (`branch:src/lib/session.tsx:61`, `branch:app/_layout.tsx:19`).

### 7. Consent text is not fully accurate (2.3)

```tsx
Daily summaries and your check-ins (mood, what you picked, and optional note) are saved to your account in Google Firebase. Only
you can read them. We never store second-by-second heart rate data.
```

`app/consent.tsx:59-60`. Whoever runs the Firebase project can also read the data. The text also leaves out the stored email, first name and age answer (`src/lib/auth.ts:25`, `src/lib/data.ts:40`). The Gemini part of the text does match the code.

**Fix (on the branch):** rewritten at `branch:app/consent.tsx:61`. It still doesn't mention three small stored items: the chosen data source, the sample month and the calculated usual values. Adding "your settings and usual values" would complete it.

### 8. No time limit on the Gemini call (7.3)

```ts
try {
  const suggestion = await askGemini({ mood, options, ...(await loadNumbers()) });
  if (suggestion) return { kind: 'suggestion', ...suggestion };
} catch (e) { ... }
return { kind: 'suggestion', ...lookUpRoute(options) };
```

`src/lib/checkInRouter.ts:67-74`. Errors and bad replies do fall back to the lookup table. A request that hangs waits for the library's own limit, which is 180 seconds.

**Fix (on the branch):** a 12-second limit around the whole step (`branch:src/lib/checkInRouter.ts:11,72`).

### 9. Filter on Gemini's text has gaps (9.5)

```ts
const DIAGNOSTIC_WORDS =
  /\b(diagnos\w*|disorder\w*|depress\w*|anxiety disorder|bipolar|ptsd|adhd|insomnia|illness|disease|symptom\w*|patholog\w*|clinical\w*)\b/i;
```

`src/lib/gemini.ts:79-80`. The prompt tells Gemini never to diagnose, and this is the backstop. It lets "anxiety" alone, "burnout" and "panic" through. It also doesn't block phone numbers or links that Gemini might invent.

**Fix (on the branch):** a much wider word list plus a block on phone numbers and links (`branch:src/lib/gemini.ts:82-88`).

### 10. Typed-in sleep can be lost without a warning (3.5)

```ts
if (!confirmed && (await hasManualDays(uid))) {
  setConfirmDemo(scenario);
```

`app/connect.tsx:67-68`, using a plain read at `src/lib/data.ts:116`. Offline, Firestore answers that kind of read from an empty cache, so the check says there is no typed-in sleep. The sample data load then waits, and deletes the entries once the phone is back online, without ever asking. Typed-in sleep can't be fetched again. This is separate from the empty Fitbit import, which is protected.

**Fix (on the branch):** these reads must come from the server, and fail if they can't (`branch:src/lib/data.ts:84`).

### 11. Footer missing on two built-in pages (9.4)

`app.config.ts:27` lists plain `'expo-router'`, and there is no `app/+not-found.tsx`. Expo Router then adds its own "not found" page and a `/_sitemap` page. Neither has the crisis footer. They are only reachable through a bad link or a typed URL.

**Fix (on the branch):** `['expo-router', { sitemap: false }]` and a custom `branch:app/+not-found.tsx`.

### 12. Indigo icon and old name (12.3, 12.4)

```ts
adaptiveIcon: {
  backgroundColor: '#3D5AFE',
  foregroundImage: './assets/android-icon-foreground.png',
  backgroundImage: './assets/android-icon-background.png',
```

`app.config.ts:18-21`. `assets/icon.png` is indigo with an orange dot. The screenshots in `docs/screenshots/` show the name "Baseline", a light indigo design, no Tools tab and an old check-in result.

**Fix (on the branch):** green icon, old screenshots deleted. The package id `com.baseline.app` stays on both, because Firebase and the Google OAuth client are tied to it. Don't change it now.

### 13. README has no screenshots: PARTIAL on the branch (13.2)

The only image in `branch:README.md` is the app icon (line 3). There are no current screenshots anywhere in the repo.

**Fix:** after merging, take about six on the Pixel 8 using sample data and a fake email: Today (Exam crunch), check-in, result, crisis screen, History, Tools. Save them in `docs/screenshots/` and add:

```md
## Screenshots
<img src="docs/screenshots/today.png" width="220"> <img src="docs/screenshots/check-in.png" width="220">
```

## Smaller things worth knowing

- **Shared phones (`main`).** Signing out of Kilter does not sign Google out. If the next person's account also uses Fitbit, the refresh could load the first person's Fitbit data into it (`src/lib/auth.ts:34`, `src/lib/googleHealth.ts:97`). The branch fixes this.
- **Sleep could be counted twice (`main`).** All sleep records for a date are added up (`src/lib/googleHealth.ts:185`). If two devices or apps record the same night, both count. The branch asks Google for merged records instead. Only a real Fitbit account can show whether either gives the right total.
- **No way out before choosing a source (`main`).** Sign out and delete only live in Settings, which opens after consent and a data source. The branch adds both links to Consent and Connect.
- **Failed delete in the browser (both).** If deleting fails part-way, the message uses `Alert.alert` (`app/delete-account.tsx:40`), which does nothing in React Native Web. Android is not affected.
- **Notes are write-only (both).** They are saved, but no screen shows them.
- **Gemini in a shared release APK (both).** Release builds use Play Integrity for App Check (`src/lib/gemini.ts:124`). An APK installed outside the Play Store may not pass. If App Check is enforced in Firebase, reviewers would then see only lookup-table suggestions. This is a likely outcome, not a confirmed one.

## Differences from INSTRUCTION.md and CLAUDE.md

**Neither file is in the project folder or in git history**, so they could not be compared. Both names are gitignored. If the master chat has INSTRUCTION.md, compare it with the feature table above.

What could be compared is FEATURES.md on `main`, which is out of date:

| FEATURES.md on `main` says | The code does |
|---|---|
| Three tabs: Today, History, Settings (line 16) | Four, including Tools |
| Consent has no age question (line 40) | Asks 18 or older |
| Gemini writes a summary and picks web resources (section 8) | Gemini picks one of five in-app routes |
| Crisis lines show at mood 1 only, from `src/lib/checkInResult.ts` (line 140) | Three triggers and a full crisis screen. That file doesn't exist |
| The rules don't restrict source values (line 223) | They do |

The branch has a rewritten FEATURES.md.

The branch also adds `SUBMISSION_STATUS.md`. It says 273 tests pass, that the main flows were tried in a browser on local emulators, and that a release APK opens on a Pixel 8. Those are that file's claims. None were checked here, and they conflict with "nothing has been tested", so treat everything in Part 2 as still to do.

## Questions that need an answer

1. **Merge `readme-and-submission-docs` into `main` before submitting?** Recommended: yes. Otherwise reviewers land on a repo with no README and the gaps above.
2. **How will reviewers run it?** The repo has no Firebase config, so a fresh clone can't sign up against the real project. Options: send an APK, send the two config files privately, or rely on the README's local emulator steps. An APK is the easiest for them.
3. **Should reviewers see Gemini respond?** If so, check App Check enforcement and try the exact APK you plan to send. Otherwise, say in the README that suggestions may come from the lookup table.
4. **Keep `SUBMISSION_STATUS.md` in the public repo?** It is an internal checklist. Recommended: remove it before submitting.
5. **Is the Unlicense intended?** It gives the code away with no conditions. Keep it only if that is what you want.
6. **Are the current `firestore.rules` deployed?** The branch's rules are stricter than `main`'s. Deploy them after merging.
7. **Two author names in the history** (`Abhiram Vadali` and `24k-zilxh`). Fine if both are yours, but worth knowing if reviewers look.

---

# Part 2: For Abhiram, what's left to test

Nothing was run for this report, so everything here is open. Merge the branch first, then test, or you will be testing the wrong version. The steps describe the merged version. Times are rough.

**Before you start (10 min)**

- [ ] Merge the branch, run `npm install`, and add `EXPO_PUBLIC_GEMINI_PAID=0` to `.env`.
- [ ] Deploy the rules (see "Firebase or Google console").
- [ ] Rebuild the Android app, because the icon and a native package changed. The commands are at the end.

## Do these first

### 1. Crisis screens (Pixel 8, 10 min)

- [ ] **Mood 1.** Load a sample month, open a check-in, pick 1, tap Check in. You should see "Talk to someone now" straight away, with no loading screen first.
- [ ] **"I don't feel safe" with no mood picked.** The Check in button should turn on and open the same screen.
- [ ] **Note phrase.** Pick mood 4 and write "I do not feel safe". Same screen.
- [ ] **Airplane mode.** Repeat mood 1. The crisis screen should still open. A "not saved yet" message may follow after about 10 seconds.
- [ ] **Buttons.** Tap each call and text button, **but don't press call or send**. You should see 988, 1-800-668-6868, and a text to 686868 with CONNECT filled in.
- [ ] **Footer.** Check that it shows on sign in, sign up, Consent, Connect, all four tabs, check-in, each tool and Delete my data, and that its links open the same numbers.

### 2. Sign up and sign in (Pixel 8, 10 min)

- [ ] Create an account with a throwaway email. You should land on Consent, with the button off until you answer the age question.
- [ ] Sign out, then sign in with a wrong password. You should see "Wrong email or password", and the password field clears.
- [ ] Sign up again with the same email. You should see "That email is already in use".
- [ ] Sign in correctly, close the app fully and reopen it. You should still be signed in, with no Consent screen.
- [ ] Turn on airplane mode and reopen the app. You should see "Can't load your account", not Consent.
- [ ] Tap Forgot password with a real email you own. The reset email should arrive, and the new password should sign you in.

### 3. Sample data check-in (Pixel 8, 10 min)

- [ ] Load **Exam crunch**. Today should say "4 days off your usual" with a "Want to check in?" panel and a "Demo data" label.
- [ ] Check in with mood 3 and School. You should get a short summary, one main button and one backup link within about 12 seconds.
- [ ] Tap the main button. The matching tool should open.
- [ ] Open History. The check-in should be listed and marked "Demo".
- [ ] Load **Steady month**, then **Bouncing back**. Neither should show the "Want to check in?" panel.

### 4. Real Fitbit connection (Pixel 8, 15 min)

- [ ] On Connect, tap Connect Fitbit and use a Google account that is listed as a test user. After Google's permission screens you should land on Today with real numbers.
- [ ] Compare last night's sleep, resting heart rate and HRV with the Fitbit app. Sleep should not be doubled.
- [ ] Do a check-in with your real data. The summary should be the fixed line "Thanks for checking in. Here's one thing you could try right now." That means Gemini was not used.
- [ ] In Settings, disconnect Fitbit. You should land on Connect, and Kilter should be gone from myaccount.google.com/connections.
- [ ] If you can, connect a test account that has no Fitbit data. You should see "Nothing you had stored was changed", and your earlier days should still be in History.

### 5. Delete my data (Pixel 8, throwaway account only, 10 min)

- [ ] Enter a wrong password. You should see "Wrong password. Nothing was deleted."
- [ ] Enter the right one. You should see "Deleting your data…" and then the sign-in screen.
- [ ] Before deleting, note the user id in Firebase. Afterwards, check that the user is gone from Authentication and that `users/{id}`, including `days` and `checkins`, is gone from Firestore.
- [ ] Try signing in again. It should fail.

## Browser

- [ ] Run `npm start` and press `w`. Sign up, load Exam crunch and check in. You should get the lookup-table suggestion. (5 min)
- [ ] Tap Connect Fitbit. You should see a message that it only connects in the Android app. (1 min)
- [ ] Go to an address that doesn't exist, such as `/nothing`. You should see "Page not found" with the crisis footer. (1 min)
- [ ] Look at the GitHub repo while signed out. README, icon and links should display, and no private files should be listed. (3 min)

## Pixel 8

- [ ] **Gemini replying.** Say you are 18 or older, load a sample month and check in. A summary that mentions your numbers came from Gemini. The fixed "Thanks for checking in…" line means it used the lookup table. (5 min)
- [ ] **Under 18.** Make a second account, answer "No, under 18", load a sample month and check in. You should always get the fixed line. (5 min)
- [ ] **Manual sleep.** Choose "Enter sleep myself" and save a night. Today should show it, with "Day 1 of 10" and "Connect a device to see this" on the heart tiles. (3 min)
- [ ] **Keeping typed-in sleep.** With that night saved, tap a sample month. It should ask before deleting your entry. (2 min)
- [ ] **Tools.** (10 min)
  - Wind-down: change the bedtime and tick all three items.
  - Brain dump: add and sort a worry, then close and reopen. It should be empty.
  - Reach out: the messages app opens with your text and no recipient.
  - Reset: the full 2 minutes run, and the screen stays on.
  - Resources: the links open.
- [ ] **Look.** The home screen icon is green and the name is Kilter. Headings use the dotted Doto font. Nothing is cut off with the phone's text size set to largest. (5 min)
- [ ] **Screenshots for the README.** Use sample data and a fake email. (10 min)
- [ ] **The exact APK you plan to send.** Uninstall the dev build, install the APK, then repeat sign up, a sample check-in and one crisis screen. (10 min)

## Android emulator

- [ ] Use an image with Google Play. Install, sign up, load a sample month and check in. (10 min)
- [ ] Try a small phone size. Headlines, mood buttons and the footer should fit. (5 min)
- [ ] Follow the README from a fresh clone in a new folder, as a reviewer would. Note any step that is unclear. (30 min)

## Firebase or Google console

- [ ] **Deploy rules.** Run the deploy command below, then check that Firestore > Rules shows today's date. (3 min)
- [ ] **Test the rules.** In the Rules Playground, try reading `users/someone-else` while signed in as another user id. It should be denied. Reading your own should be allowed. (5 min)
- [ ] **Authentication.** Email/Password is on. (1 min)
- [ ] **AI Logic.** It is set up with the Gemini Developer API, and `gemini-3.1-flash-lite` is still on the supported models list. (3 min)
- [ ] **App Check.** Your debug token from logcat is registered. Note whether enforcement is on for AI Logic. (5 min)
- [ ] **Google consent screen.** The app name is Kilter, your account is a test user, and both Google Health scopes are added. (5 min)
- [ ] **Android OAuth client.** The package is `com.baseline.app`, and the SHA-1 matches the key that signed the build you are testing. Debug and release keys differ. (5 min)

## Commands to run yourself

```bash
# 1. Merge (skip this if you merge the pull request on GitHub, then just pull)
git checkout main
git merge --ff-only readme-and-submission-docs

# 2. Check
npm install
npm run typecheck
npm test

# 3. Deploy rules
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID

# 4. Rebuild and run on Android
npx expo prebuild --platform android --no-clean
npm run android

# 5. Browser
npm start        # then press w

# 6. Push once the checks are clean
git status       # REPORT.md should be untracked: don't commit it
git push
```
