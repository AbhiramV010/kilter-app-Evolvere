# Kilter

<img src="assets/icon.png" alt="Kilter app icon" width="96">

Kilter is an Android app for students. It learns what is usual for you from your sleep, resting heart rate and heart rate variability (HRV), and offers a check-in when those numbers stay off your usual for 3 days. The check-in then points to one tool in the app that might help. It never diagnoses.

It is a take-home project for the EVOLVERE Mental Health dev team.

## Screenshots

Taken on a Pixel 8 with the Exam crunch demo month.

| Today | Check-in | Suggestion |
|---|---|---|
| <img src="docs/screenshots/today.png" alt="Today screen" width="220"> | <img src="docs/screenshots/check-in.png" alt="Check-in screen" width="220"> | <img src="docs/screenshots/result.png" alt="Suggestion screen" width="220"> |
| **Crisis lines** | **History** | **Tools** |
| <img src="docs/screenshots/crisis.png" alt="Crisis lines screen" width="220"> | <img src="docs/screenshots/history.png" alt="History screen" width="220"> | <img src="docs/screenshots/tools.png" alt="Tools screen" width="220"> |

## Why I built it

Most check-in apps wait for you to open them. Kilter uses wearable data as an early signal, so it can offer a check-in when your numbers have been off your usual for a few days. The router follows EVOLVERE's goal of guiding students to the right feature, and the same pattern could point to articles, challenges or a forum.

## For reviewers

Use **Demo month**. It shows the full app with sample data. Connecting a real Fitbit only works for listed test users.

1. Create an account with any email and a password of 6 or more characters.
2. Answer the age question and tap **I understand, continue**.
3. Scroll to **Demo month** and pick **Exam crunch**. Its last 4 days are off, so Today suggests a check-in.

To see the crisis screen, pick mood 1 or "I don't feel safe" in a check-in. If Gemini is unavailable, suggestions come from a lookup table instead.

No Firebase project? [Run it in a browser with local emulators](docs/SETUP.md#run-it-without-firebase).

## How the router works

1. **Crisis check first, in plain code on the phone.** Mood 1, "I don't feel safe" or certain phrases in the note open the crisis lines. Gemini is not called.
2. **Gemini picks one of five tools** from your mood, what you picked and your last 7 days of numbers. It is only called for adults, and only with demo data unless the project is on a paid Gemini plan. It never gets your note, name or email.
3. **The reply is checked.** It must name two known tools, and can't mention a condition, a treatment, a phone number or a link.
4. **A lookup table takes over** if Gemini isn't allowed, fails or takes over 12 seconds.

The app shows the suggestion and never opens anything by itself. The code is in [checkInRouter.ts](src/lib/checkInRouter.ts), [gemini.ts](src/lib/gemini.ts) and [crisis.ts](src/lib/crisis.ts).

## Features

- Email sign up and sign in, with password reset
- Data from a Fitbit, sleep you type in, or a Demo month
- Today and History, with charts against your usual
- Five tools: Wind-down, Brain dump, Reach out, Reset and Resources
- Crisis lines on every screen
- Delete my data, which removes your data and your account

[FEATURES.md](FEATURES.md) describes every screen and rule.

## Privacy

Daily summaries, check-ins and notes are stored in Firebase. Only you and whoever runs the Firebase project can read them. Brain dump text is never saved. The consent screen lists everything that is stored and sent.

## Known limits

- The crisis phrases and thresholds have not been reviewed by a clinician. The phrase check can miss things, and nobody is alerted.
- There are no notifications. Data syncs only while the app is open.
- Browsers and Expo Go have no Gemini or Fitbit.
- iOS is not set up.

## What's next

- A notification when your numbers have been off for 3 days
- Clinician review
- Google's verification, so anyone can connect a Fitbit

## Tech stack

Expo SDK 58, TypeScript, Expo Router, Firebase Auth and Firestore, Gemini through Firebase AI Logic, Google Health API, Jest.

## Setup

You need Node 22.18 or newer, Android Studio and your own Firebase project.

```bash
git clone https://github.com/AbhiramV010/kilter-app-Evolvere.git
cd kilter-app-Evolvere
npm install
cp .env.example .env   # then fill it in
npm run android
```

[docs/SETUP.md](docs/SETUP.md) covers Firebase, Gemini, Fitbit and running the app. Checks: `npm test` and `npm run typecheck`.

## Project structure

```
app/              Screens
src/components/   Shared UI
src/config/       Routes, crisis phrases, thresholds
src/lib/          Auth, data, usual values, Gemini, Google Health
__tests__/        Jest tests
firestore.rules   Each user can reach only their own data
```

## License

[MIT](LICENSE). The Doto font has its own [license](assets/fonts/OFL.txt).
