# Setup

Firebase is needed to run Kilter on your own project. Gemini and Fitbit are optional. First clone and install, as in the [README](../README.md#setup).

- [Run it without Firebase](#run-it-without-firebase)
- [Firebase](#firebase)
- [Gemini](#gemini)
- [Fitbit, through Google Health](#fitbit-through-google-health)
- [Run the app](#run-the-app)

## Run it without Firebase

This runs the app in a browser against a local copy of Firebase, so sign up, sign in and Demo month work with nothing to register for. You need Node 22.18 or newer and Java 25 or newer (the one bundled with current Android Studio works).

1. Put this in `.env` instead of the placeholders:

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

## Firebase

In the [Firebase console](https://console.firebase.google.com):

1. Create a project.
2. **Authentication:** turn on the Email/Password provider.
3. **Firestore:** create a database.
4. **Add a Web app** and copy its config values into `.env`. [.env.example](../.env.example) explains each variable.
5. **Add an Android app** with package name `com.baseline.app` (the app's earlier name, kept so existing config still works). Download `google-services.json` into the repo root. It is gitignored.
6. Deploy the security rules:

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
```

Optional: `npm run seed:resources` copies the resource list into Firestore (see the notes in [scripts/seed-resources.mjs](../scripts/seed-resources.mjs)). The app has a built-in copy, so you can skip this.

If you see "Can't load your account" after signing in, check that the Firestore database exists and the rules are deployed.

## Gemini

There is no Gemini API key to put in the app or in `.env`.

1. In the Firebase console, open **AI Logic** and set it up with the Gemini Developer API. Firebase holds the key.
2. Run the app and do a check-in in a Demo month. A dev build prints an App Check debug token in logcat.
3. Add that token under **App Check > Manage debug tokens**.

Without this, check-ins still work and use the lookup table. Leave `EXPO_PUBLIC_GEMINI_PAID=0` unless the project is on a paid Gemini plan.

## Fitbit, through Google Health

Skip this to use Demo month or typed-in sleep. In the [Google Cloud console](https://console.cloud.google.com), in the same project as Firebase:

1. Turn on the **Google Health API**.
2. Set up the **OAuth consent screen** in testing mode. Add your Google account as a test user, and add the scopes `googlehealth.sleep.readonly` and `googlehealth.health_metrics_and_measurements.readonly`.
3. Create an **Android OAuth client** with package `com.baseline.app` and your signing SHA-1 (`cd android && ./gradlew signingReport`, after the first build). Add the same SHA-1 to the Android app in Firebase.

There is no OAuth client secret in the app.

## Run the app

You need an Android phone, or an emulator with a Google Play image.

```bash
npm run android   # builds and installs the dev build (first run, and after native changes)
npm start         # later runs
```

After changing `app.config.ts`, run `npx expo prebuild --platform android --no-clean` before `npm run android`, which otherwise keeps the native folder it already has.

For a quick look without building anything, run `npm start`, then press `w` for a browser, or press `s` to switch to Expo Go and scan the code with your phone. Neither has Gemini or Fitbit, which need native code that only the Android build includes.
