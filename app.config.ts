import type { ConfigContext, ExpoConfig } from 'expo/config';

// Dynamic config so build-time paths can come from .env instead of being hard-coded.
// google-services.json is gitignored; GOOGLE_SERVICES_JSON lets you keep it anywhere.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Kilter',
  slug: 'kilter',
  scheme: 'kilter',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  web: { favicon: './assets/favicon.png' },
  android: {
    // Must match the Android app in Firebase and the Android OAuth client in Google Cloud,
    // so it keeps the app's old name.
    package: 'com.baseline.app',
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json',
    // Keeps the saved sign-in and any other app data out of Google Drive backups.
    allowBackup: false,
    // Expo adds these to every app. Kilter uses none of them. (Dev builds get the overlay one back.)
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
    adaptiveIcon: {
      backgroundColor: '#A1D0C1', // the app's green, as in src/components/Brand.tsx
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    ['expo-router', { sitemap: false }], // the generated list of screens has no crisis footer
    '@react-native-firebase/app',
    '@react-native-firebase/app-check',
    '@react-native-google-signin/google-signin',
    './plugins/withWindowsLongPathCMake', // fixes Windows long-path C++ build errors
  ],
});
