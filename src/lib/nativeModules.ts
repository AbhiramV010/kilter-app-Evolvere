// Google sign-in, and the Firebase packages behind Gemini, need native code that only Kilter's own
// Android build has. Expo Go and the web version don't have it.
//
// Check this before loading either one. Loading them in Expo Go crashes the app, and try/catch can't
// stop that: React Native reports the crash before the error gets that far.

import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

export const HAS_NATIVE_MODULES = Platform.OS !== 'web' && !isRunningInExpoGo();
