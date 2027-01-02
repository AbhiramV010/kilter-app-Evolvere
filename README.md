# Kilter

<img src="assets/icon.png" alt="Kilter app icon" width="96">

Kilter is an Android app for students. It learns what is usual for one person from their sleep, resting heart rate and heart rate variability (HRV), and offers a check-in when those numbers stay off their usual for 3 days. The check-in then points to one tool in the app that might help. Kilter never diagnoses: it only describes changes compared with the person's own usual.

It is a take-home project for the EVOLVERE Mental Health dev team.

## Features

- **Sign up and sign in** with email and password (Firebase Auth), password reset, and stay signed in.
- **Consent screen** that says what is read and sent, and asks whether you are 18 or older.
- **Three data sources:** Fitbit through the Google Health API, sleep you type in yourself, or **Demo month** (made-up data, no Fitbit needed).
- **Today and History:** each number compared with your usual, with 14-night and 30-day charts.
- **Check-in** (mood, what's going on, optional note) with a **Gemini router** that suggests one tool.
- **Tools:**
  - **Wind-down:** pick a bedtime and tick off three small things.
  - **Brain dump:** sort worries into Today, Later or Let go. Never saved.
  - **Reach out:** opens your messages app with a draft. Nothing sends by itself.
  - **Reset:** 2 minutes of slow breathing.
  - **Resources:** outside services, opened in the browser.
- **Crisis lines** (9-8-8 and Kids Help Phone) at the bottom of every screen.
- **Delete my data:** removes your stored data and your account.

[FEATURES.md](FEATURES.md) describes every screen and rule.

## How the Gemini router works

**What it takes in:** your mood (1 to 5), the options you picked, the last 7 days of numbers, your usual values, and the fixed list of five destinations. It never gets your note, name or email.

**How it decides, in order:**

1. **Crisis check, in plain code on the phone.** Mood 1, "I don't feel safe", or certain phrases in the note open the crisis lines. Gemini is not called.
2. **Is Gemini allowed?** Only if you said you are 18 or older, and you are using demo data (or the project is on a paid Gemini plan).
3. **Ask Gemini** for `{ summary, primaryRouteId, backupRouteId, reason }`. The reply is used only if both ids are known and different, the text names no condition or treatment, holds no phone number or link, and passes the length checks.
4. **Otherwise use a lookup table** from what you picked. This also covers errors, no answer within 12 seconds, no connection and web.

**Where it sends you:** Wind-down, Brain dump, Reach out, Reset or Resources. It shows one main button and a smaller backup link, and never opens anything by itself.

| File | What it does |
|---|---|
| [src/lib/checkInRouter.ts](src/lib/checkInRouter.ts) | The order above and the lookup table |
| [src/lib/gemini.ts](src/lib/gemini.ts) | Prompt, Gemini call and reply checks |
| [src/lib/crisis.ts](src/lib/crisis.ts) | Crisis checks |
| [src/config/routes.ts](src/config/routes.ts) | The five destinations |
| [app/check-in.tsx](app/check-in.tsx) | The screen |

## Tech stack

- Expo SDK 58, React Native, TypeScript, Expo Router
- Firebase Auth and Cloud Firestore (JS SDK)
- Gemini (`gemini-3.1-flash-lite`) through Firebase AI Logic, protected by App Check
- Google Health API for Fitbit data, with Google's Android sign-in library
- Jest

## Setup

You need Node 22.18 or newer, Android Studio (SDK, JDK and an emulator with a Google Play image) or an Android phone, and your own Firebase project. The Firebase config is not in this repo. To look around in a browser without a Firebase project, see [For reviewers](#for-reviewers).

### 1. Clone and install

```bash
git clone https://github.com/AbhiramV010/kilter-app-Evolvere.git
cd kilter-app-Evolvere
npm install
cp .env.example .env
```

### 2. Firebase

In the [Firebase console](https://console.firebase.google.com):

1. Create a project.
2. **Authentication:** turn on the Email/Password provider.
3. **Firestore:** create a database.
4. **Add a Web app** and copy its config values into `.env`. [.env.example](.env.example) explains each variable.
5. **Add an Android app** with package name `com.baseline.app` (the app's earlier name, kept so existing config still works). Download `google-services.json` into the repo root. It is gitignored.
6. Deploy the security rules:

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
```

Optional: `npm run seed:resources` copies the resource list into Firestore (see the notes in [scripts/seed-resources.mjs](scripts/seed-resources.mjs)). The app has a built-in copy, so you can skip this.

### 3. Gemini

There is no Gemini API key to put in the app or in `.env`.

1. In the Firebase console, open **AI Logic** and set it up with the Gemini Developer API. Firebase holds the key.
2. Run the app and do a check-in in a Demo month. A dev build prints an App Check debug token in logcat.
3. Add that token under **App Check > Manage debug tokens**.

Without this, check-ins still work and use the lookup table. Leave `EXPO_PUBLIC_GEMINI_PAID=0` unless the project is on a paid Gemini plan.

### 4. Fitbit, through Google Health (optional)

Skip this to use Demo month or typed-in sleep. In the [Google Cloud console](https://console.cloud.google.com), in the same project as Firebase:

1. Turn on the **Google Health API**.
2. Set up the **OAuth consent screen** in testing mode. Add your Google account as a test user, and add the scopes `googlehealth.sleep.readonly` and `googlehealth.health_metrics_and_measurements.readonly`.
3. Create an **Android OAuth client** with package `com.baseline.app` and your signing SHA-1 (`cd android && ./gradlew signingReport`, after the first build). Add the same SHA-1 to the Android app in Firebase.

There is no OAuth client secret in the app.

### 5. Run

```bash
npm run android   # builds and installs the dev build (first run, and after native changes)
npm start         # later runs
```

After changing `app.config.ts`, run `npx expo prebuild --platform android --no-clean` before `npm run android`, which otherwise keeps the native folder it already has.

Expo Go will not work, because the app uses native modules. For a quick look in a browser, run `npm start` and press `w`. The web version has no Gemini or Fitbit.

If you see "Can't load your account" after signing in, check that the Firestore database exists and the rules are deployed.

Checks: `npm test` and `npm run typecheck`.

## For reviewers

**You can't connect a Fitbit with your own Google account.** Google sign-in for Fitbit data is in testing mode, so only listed test users can connect.

**Use Demo month instead.** It shows the full app with sample data, and needs no Fitbit and no Google login:

1. Open the app and tap **New here? Create an account**. Use any email and a password of 6 or more characters.
2. On the consent screen, answer the age question and tap **I understand, continue**.
3. On **Connect your data**, scroll to **Demo month** and pick one:

| Demo month | What you see |
|---|---|
| **Exam crunch** (start here) | The last 4 days are off, so a check-in is suggested |
| **Steady month** | 30 usual days, no suggestion |
| **Bouncing back** | A rough patch that has ended, no suggestion |

The app opens on **Today**. History, check-ins, the tools and Settings all work in a Demo month. To switch months, go to **Settings > Change data source**.

- To try another path, tap **Check in again** on Today.
- To see the crisis screen, pick mood 1 or "I don't feel safe".
- Gemini suggests the tool only if you answered 18 or older, on Android, with Firebase AI Logic set up. Otherwise the lookup table does. Use made-up answers.

### Running it without a Firebase project

This runs the app in a browser against a local copy of Firebase, so sign up, sign in and Demo month work with nothing to register for. You need Node 22.18 or newer and Java 25 or newer (the one bundled with current Android Studio works).

1. Clone and install as in [Setup](#setup), then put this in `.env` instead of the placeholders:

```bash
EXPO_PUBLIC_FIREBASE_API_KEY=local
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=local
EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-kilter
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=local
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=local
EXPO_PUBLIC_FIREBASE_APP_ID=local
EXPO_PUBLIC_USE_FIREBASE_EMULATORS=1
EXPO_PUBLIC_GEMINI_PAID=0
```

2. Run `npm run emulators` and leave it open. The first run downloads the Firebase tools.
3. In a second terminal, run `npm start` and press `w`.

Accounts made this way are gone when the emulators stop. The browser version has no Gemini or Fitbit, so check-ins use the lookup table.

## Project structure

```
app/              Screens (Expo Router)
  (auth)/         Sign in and sign up
  (tabs)/         Today, Tools, History, Settings
  *.tsx           Consent, Connect, check-in, the tools, delete account
src/
  components/     Shared UI, charts, crisis footer
  config/         Routes, check-in options, crisis phrases, thresholds, resources
  lib/            Auth, data, the usual-value math, sync, Google Health, Gemini
  theme.ts        Colours, fonts, spacing
__tests__/        Jest tests
assets/           Icons and fonts
plugins/          Expo config plugin for a Windows build fix
scripts/          Resource seeding and font build
firestore.rules   Each user can reach only their own data
```

## Privacy

- **Stored in Firebase:** one summary per day (minutes asleep, resting heart rate, HRV), check-ins (mood, options, note, suggestion), and your email, optional first name and age answer. No second-by-second heart rate data.
- **Who can read it:** you, and whoever runs the Firebase project. Other users can't.
- **Sent to Gemini:** only what is listed under the router above, only for adults, and on the free plan only for demo data.
- **Never saved:** brain dump text.
- **On the phone:** only your sign-in, which is left out of Android backups. Signing out also signs Google out of Kilter, so the next person can't load your Fitbit data.
- **Deleting:** Delete my data asks for your password, then removes the data and the account. You can also sign out or delete the account before agreeing to anything.

## Known limits

- Android is the target. iOS is not set up.
- Thresholds are starting points for testing, not clinical cutoffs.
- The crisis phrase list has not been reviewed by a clinician, and nobody is alerted.
- Fitbit has to be connected again after signing out, and every 7 days while Google sign-in is in testing mode.
- Data syncs only while the app is open. There are no notifications.
- Sleep can be typed in only for today.
- Check-in notes are saved but not shown in the app.

## What's next

- A notification when your numbers have been off for 3 days.
- Clinician review of the thresholds, crisis phrases and wording.
- Google's verification for the health scopes, so anyone can connect a Fitbit.
- Entering sleep for earlier nights, and reading past notes in History.

## License

[Unlicense](LICENSE). The Doto font has its own [license](assets/fonts/OFL.txt).
