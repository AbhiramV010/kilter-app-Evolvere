# Kilter: features

Kilter is an Android app for students. It learns what is usual for one person from their sleep, resting heart rate and heart rate variability (HRV), and offers a check-in when those numbers stay off their usual for several days.

It never diagnoses. It only describes changes compared with the person's own usual.

This file describes what the code does. Setup is in [README.md](README.md#setup) and [docs/SETUP.md](docs/SETUP.md).

## 1. App flow

| Order | Screen | Shown when |
|---|---|---|
| 1 | Sign in / Sign up | Nobody is signed in |
| 2 | Consent | Signed in, consent or age not recorded |
| 3 | Connect | Consent recorded, no data source chosen |
| 4 | Today, Tools, History and Settings tabs, plus Check-in and the five tools | A data source is set |

- Guards in `app/_layout.tsx` choose the screen from the signed-in user and their `users/{uid}` document. When either changes, the app moves on by itself.
- A spinner shows until both are known, so the wrong screen never flashes up. If the document can't be loaded, the app says so, keeps trying, and offers "Try again" and "Sign out".
- Connect stays reachable after setup, for an expired Fitbit login or to change source.
- Consent and Connect both offer "Sign out" and "Delete my account", so nobody has to agree or connect anything to leave.
- Links that don't lead anywhere open a "Page not found" screen.

## 2. Accounts

Files: `src/lib/auth.ts`, `app/(auth)/`

- **Sign up:** optional first name (shown in Settings), email, and a password of at least 6 characters. Creates `users/{uid}` straight away.
- **Sign in:** email and password. The password field clears after a failed attempt.
- **Forgot password:** sends a reset email to the address typed in. The confirmation is worded the same whether or not the account exists.
- **Stay signed in:** the session is kept in AsyncStorage after the app closes.
- **Sign out:** from Settings, Consent or Connect. It also signs Google out of Kilter on this phone, so the next person can't import the last person's Fitbit data.
- **Delete account:** from the same places, after entering the password again (see section 11).
- **Checks before sending:** empty fields, the shape of the email, and password length on sign up. The form can't be sent twice while it is working.
- **Error messages:** Firebase error codes are turned into plain English, including wrong password, email in use, too many attempts and no connection.

There is no Google sign-in for accounts. Google is only used to connect Fitbit data.

## 3. Consent

Files: `app/consent.tsx`, `src/lib/consent.ts`

- Shown before any data is connected. It covers what is read, why, everything that is stored, where, and who could read it, that notes appear in History, what is sent to Gemini, the crisis check, how to delete everything, and that Kilter is not a medical device.
- **Asks "Are you 18 or older?"** Either answer is fine. Under 18, Gemini is never called.
- Saves `consentedAt`, `isAdult` and `consentScope`.
- Shows again for accounts that were never asked their age, or that agreed before real numbers could be sent (if the paid Gemini setting is later turned on).

## 4. Data sources

Files: `app/connect.tsx`, `src/lib/sync.ts`

There are three sources. Check-ins are kept when the source changes.

| Choice on Connect | Source | What happens to stored days |
|---|---|---|
| Connect Fitbit | `google-health` | Replaced by the import, but only once it has returned data. Sleep the user typed in is kept |
| I don't have a wearable | `manual` | Real days are kept, demo days are removed |
| Demo month | `demo` | Replaced. The app asks first if there is typed-in sleep |

A switch is written in one step that either happens completely or not at all, so a lost connection can't leave made-up and real days mixed. Choosing manual entry or demo data also gives up any Google Health access.

### Fitbit, through the Google Health API

File: `src/lib/googleHealth.ts`

- Asks for two read-only scopes: sleep, and health metrics. If the user unticks one, the app asks again. Google's sign-in also shares the user's name and email, which are not stored.
- Reads three daily values: minutes asleep, resting heart rate, and average HRV (RMSSD). Raw heart rate samples are never requested.
- Sleep counts towards the local date it ended on. Several sleeps on one day are added together. Google merges copies of the same night from different devices first, so they aren't counted twice.
- **First connection** imports the last 35 days.
- **Later refreshes** re-read the last 7 days, so late-syncing devices fill in. This happens when Today opens or the app is reopened, at most every 15 minutes, or on pull to refresh. Stored numbers show first.
- **No data returned:** Connect explains that the Fitbit may not have synced. Stored days are not touched. The source is set to Fitbit unless demo days are stored, which would then be mislabelled.
- **Expired or revoked login:** the user goes back to Connect. The message explains that Google requires a new sign-in every 7 days while the app is in testing mode, and after signing out. "Go to Today" still shows the stored numbers.
- **No connection, or a problem at Google:** the stored numbers stay on screen with a notice. The same goes for Expo Go and web, where Fitbit can't connect or refresh.
- **Cancelled or refused login:** a message says that only approved accounts can connect for now, and suggests a demo month.
- While Google sign-in is in testing mode, only listed test users can connect.
- There is no client secret in the app.

### Manual sleep entry

Files: `src/components/SleepEntry.tsx`, `src/lib/manualSleep.ts`

- Today asks "How long did you sleep last night?" until that day's sleep is saved. It can be changed later the same day.
- Hours and minutes (in steps of 5) start at the user's usual sleep, or 8 hours before there is one. The most is 16 hours.
- Heart rate and HRV say "Connect a device to see this" and open Connect.
- The usual values and flags work from sleep alone.
- If a Fitbit is connected later, its sleep wins where it has some. Otherwise the typed-in sleep stays.

### Demo month

File: `src/lib/demoData.ts`

Three made-up months of 30 days, under **Demo month** on Connect. No Fitbit or Google login needed.

| Demo month | Days | Flag |
|---|---|---|
| Steady month | 30 usual days | No |
| Exam crunch | 26 usual days, then 4 off | Yes |
| Bouncing back | 20 usual days, 5 off, then 5 usual | No |

- Usual days are about 7 h 20 min of sleep, 62 bpm and 45 ms HRV, with day-to-day noise. Off days have about 90 min less sleep, 7 bpm more and 20% lower HRV.
- A fixed seed gives the same numbers every time. If the app is opened on a later day, the month is rebuilt to end today.
- Today shows a "Demo data" label.

## 5. Rules for "usual"

Files: `src/lib/usual.ts` (pure functions), `src/config/thresholds.ts` (every number)

| Setting | Value | Meaning |
|---|---|---|
| `windowDays` | 28 | Days used to work out the usual value |
| `minDaysBeforeFlags` | 10 | Days with data needed before any flag |
| `streakDays` | 3 | Off days in a row that trigger a check-in |
| `maxDaysSinceLatest` | 1 | The newest data must be from today or yesterday to flag |
| `sleepDropMin` | 60 | Sleep is off when more than 60 min under usual |
| `restingHrRiseBpm` | 5 | Resting heart rate is off when more than 5 bpm over usual |
| `hrvDropRatio` | 0.85 | HRV is off when under 85% of usual |

These are starting points for testing, not clinical cutoffs.

- **Usual value:** the median of each metric over the 28 calendar days ending on the newest day with data. Missing values are ignored.
- **Off day:** any one metric crosses its threshold. Only the direction in the table counts, so extra sleep is never off.
- **Missing values** never count as off. A missing day breaks the streak.
- **Flagged:** at least 10 days have data, and at least 3 calendar days in a row, ending on the newest day, are off. That newest day must be today or yesterday, so an old streak never flags.
- **Usual range:** the threshold on the watched side, mirrored on the other side. Charts and labels use it.

## 6. Today

File: `app/(tabs)/today.tsx`

- **Headline** on one line: "4 days off your usual", "A bit off your usual", "Different from usual", "Close to your usual", "Learning your usual", "No recent numbers", "No numbers yet" or "Numbers not loaded".
- **Check-in panel** when flagged. It is the only solid block of colour on the screen. Otherwise there is a "Check in anyway" button, or "Check in" while there are no numbers yet, because a check-in doesn't need any. After checking in today, a thank-you message and "Check in again" replace both.
- **Sleep:** the latest night in very large type, how far it is from usual, and a 14-night bar chart with a dashed line at the usual value.
- **Resting heart rate and HRV:** side by side in one card, with how far each is from usual.
- Values and bars are bright when off the usual. The text says so too.
- Tapping a metric opens it in History.
- **Learning progress:** a 10-step bar and "Day X of 10" until there is enough data.
- The date of the newest numbers when they are not from today.
- Pull down to refresh. It also reloads when the app is reopened, so it never stays on yesterday.

## 7. Check-in

Files: `app/check-in.tsx`, `src/lib/checkInRouter.ts`

1. Pick a mood from 1 to 5: Very low, Low, Okay, Good, Very good. This is required, except to reach the crisis screen.
2. **What's going on?** (optional, any number): Sleep, School, People, Worry, Low energy, Not sure, I don't feel safe.
3. Add an optional note of up to 500 characters.
4. See a short summary, one main button for a tool, a reason, and a smaller backup link. Nothing opens by itself.

With demo data the screen says "Demo: use made-up answers".

### Crisis screen

Files: `src/lib/crisis.ts`, `src/config/crisisPhrases.ts`

Mood 1, "I don't feel safe", or a crisis phrase in the note (English and some French) opens "Talk to someone now", with buttons to call or text 9-8-8 and Kids Help Phone, and a line about 9-1-1. This is plain code on the phone, with no network needed. Gemini is not called and nobody is alerted.

The phrase check covers wanting to die or not wake up, wanting it all to end, feeling that nobody would care, self-harm, and being hurt, threatened or followed by someone ("my dad hits me", for any family member, partner or other person).

- It ignores capitals, accents, punctuation, stretched letters ("dieeee"), common spellings ("can not", "wanna", "noone") and filler words in the middle ("I don't even want to be here").
- If a phrase could go either way, such as "end things", it shows the crisis lines. A false alarm only shows two phone numbers.
- A short list of everyday wordings is left alone, such as "in danger of failing" and "ran 5 kms". They never hide a real phrase in the same note.
- The text is never logged or sent anywhere. Brain dump runs the same check and shows the same lines.

The check-in is saved after the result is on screen. If it can't be saved within 10 seconds, the result still shows with a warning. If no mood was picked, the crisis lines show and nothing is saved.

## 8. Gemini router

Files: `src/lib/gemini.ts`, `src/lib/checkInRouter.ts`, `src/config/routes.ts`

**When Gemini is called:** only for users who said they are 18 or older, and only on demo data unless `EXPO_PUBLIC_GEMINI_PAID=1`. Never on web or in Expo Go, and never after a crisis check.

- Uses Firebase AI Logic with the model `gemini-3.1-flash-lite`. The Gemini key is not in the app.
- Firebase App Check: the debug provider in dev builds, Play Integrity in release builds.
- **Sent:** the mood score, the options picked, the last 7 days of numbers without dates, the usual values, and the five destinations. For demo data the numbers come straight from the generator, not from storage, so real ones can't be sent as sample data.
- **Never sent:** name, email or the note.
- **Prompt rules:** describe patterns only, never diagnose, guess causes or give medical advice, keep the summary under 40 words, be kind.
- **Asked for:** `{ summary, primaryRouteId, backupRouteId, reason }`.

**Every reply is checked:**

- It must be valid JSON with a non-empty summary and reason.
- Both ids must be in the list, and different.
- A reply naming a condition or treatment, such as "anxiety", "insomnia" or "medication", is thrown away. So is one with a phone number or a link.
- A reason of 15 words or more is thrown away. A summary over 40 words is cut.

**Lookup table**, used when Gemini isn't allowed, anything fails, or there is no answer within 12 seconds:

| Picked | Suggests |
|---|---|
| Sleep | Wind-down |
| School, Worry | Brain dump |
| People | Reach out |
| Low energy | Reset |
| Not sure | Resources |
| Nothing | Reset |

With several picks, the first in screen order is the main suggestion and the next different one is the backup. Otherwise the backup is Resources (or Reset if Resources is the main one).

## 9. Tools

The Tools tab lists the same five destinations the router can suggest (`src/config/routes.ts`).

| Tool | File | What it does |
|---|---|---|
| Wind-down | `app/wind-down.tsx` | Set tonight's bedtime (starts at 10:30 pm, steps of 15 min) and tick off three things. No reminder is set |
| Brain dump | `app/brain-dump.tsx` | Write worries and sort each into Today, Later or Let go. Kept in memory only, gone on close. Shows the crisis lines if a worry contains a crisis phrase |
| Reach out | `app/reach-out.tsx` | Edit a draft text, then open the messages app with no recipient filled in. Nothing sends by itself |
| Reset | `app/reset.tsx` | 2 minutes of breathing, 4 seconds in and 6 out, with a countdown and Stop. The screen stays on. The circle stays still when reduce motion is on |
| Resources | `app/resources.tsx` | 10 Canadian and general services that open in the browser |

Nothing from Wind-down, Brain dump, Reach out or Reset is saved.

The resource list is read from Firestore, with a bundled copy (`src/config/resources.ts`) if that is empty, broken or takes over 4 seconds. `npm run seed:resources` writes it to Firestore, because the app itself cannot.

## 10. History

File: `app/(tabs)/history.tsx`

- A switch between Sleep, Heart rate and HRV, showing one 30-day chart at a time.
- The usual value and the number of days off it.
- Sleep is a bar chart with a dashed line at the usual value. The others are line charts over the shaded usual range.
- Days off the usual are bright, missing days are gaps, and dots under the chart mark check-in days.
- The 10 most recent check-ins from the last 35 days, with date, mood, summary and the note if there is one, or a line saying there are none yet.
- Pull down to reload.

## 11. Settings

Files: `app/(tabs)/settings.tsx`, `app/delete-account.tsx`, `src/lib/deleteEverything.ts`

- **Data source:** shows the current one.
- **Disconnect Fitbit:** revokes Google access and returns to Connect. Stored days stay until they are deleted or replaced. If Google doesn't confirm, a message says so and how to remove the access by hand.
- **Change data source:** shown for the other sources. Opens Connect. The current source stays until another is picked.
- **Account:** shows the first name and email, with sign out.
- **Delete my data:** asks for the password again, and nothing is deleted unless it is right. Closing the screen while the password is being checked cancels it. It then revokes Google access, deletes all days, check-ins and the profile, and last of all the sign-in account.
- If the connection drops part-way through deleting, the account is still there and the user is told to delete again to finish.
- **Messages that outlast a screen** (`src/lib/message.tsx`): disconnecting and deleting close the screen they start from, so their messages are pinned to the top of whichever screen comes next, including sign-in, until they are closed.

## 12. Crisis footer

File: `src/components/CrisisFooter.tsx`

Pinned to the bottom of every screen, including loading and error screens. Every link opens the phone or SMS app:

- Call or text 9-8-8
- Kids Help Phone: call 1-800-668-6868, or text CONNECT to 686868

## 13. Design: Material 3, always dark

Files: `src/theme.ts`, `src/components/`

- **Always dark.** There is no light theme or theme setting. System dialogs are set to dark too.
- **Colour:** one fixed green Material 3 dark scheme, the same on every phone. Wallpaper colours (Material You) are not used.
- **Off the usual:** bright (`primary`), while usual days are muted.
- **Shape:** Material 3 corners, with pill buttons, 28 px cards and pill-shaped selected options. Depth comes from surface tones, not shadows.
- **Fonts:** a custom bolder cut of Doto (`assets/fonts/DotoHeavy.ttf`, built by `scripts/build-doto-heavy.py`) for headings and big numbers, never under 20 px. Fraunces for everything else.
- **Errors and deleting** use the Material error colours.
- **Wide screens:** content is capped at 480 px and centred.

## 14. Stored data and access

| Path | Fields |
|---|---|
| `users/{uid}` | `displayName`, `source`, `demoScenario`, `baseline` (the usual values, under the field's first name), `consentedAt`, `isAdult`, `consentScope`, `updatedAt` |
| `users/{uid}/days/{YYYY-MM-DD}` | `date`, `sleepMin`, `restingHr`, `hrv`, `source` (`google-health`, `manual` or `demo`) |
| `users/{uid}/checkins/{id}` | `date`, `mood`, `options`, `note`, `summary`, `primaryRouteId`, `backupRouteId`, `sample`. The `id` is the time it was saved, in milliseconds |
| `resources/{id}` | `title`, `url`, `category` |

`firestore.rules` lets users read and write only their own `users/{uid}` data, and checks the name, type and size of every field. Check-ins can be added or deleted but not changed. Signed-in users can read resources, and nobody can write them from the app. Everything else is denied. The rules limit app users: whoever runs the Firebase project can read everything in it.

Nothing but the sign-in is kept on the phone. Android backups are off, so it isn't copied to Google Drive.

## 15. Developer features

- **Local emulators:** `npm run emulators` with `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=1` runs Auth and Firestore locally, in dev builds only.
- **Config check:** the app stops with a clear error if a Firebase value in `.env` is missing or still a placeholder.
- **Windows build fix:** `plugins/withWindowsLongPathCMake.js` uses CMake 3.31.6 when it is installed, to avoid long-path errors.
- **Tests:** `npm test` covers the usual-value rules, demo months, manual sleep, Fitbit import, what gets stored and deleted, crisis checks, opening every screen without the native modules (as in Expo Go), check-in routing, the tools, email checks, sign-in error messages, password reset, Gemini prompt and reply checks, and Google Health parsing. `npm run typecheck` checks types.

## 16. Current limits

- Android is the main target. iOS is not set up. Web and Expo Go have no Gemini or Fitbit, so check-ins there use the lookup table.
- Kilter needs a connection to open. Numbers and check-ins are not kept on the phone.
- Fitbit has to be connected again after signing out.
- Sleep can only be typed in for today, not for earlier nights.
- Data only syncs while the app is open. There are no notifications.
- The launch screen is white before the dark app appears.
