// One message that outlives the screen that sent it. Disconnecting a Fitbit or deleting an account
// closes the current screen, so the message is kept above all of them and shown by every Screen
// (src/components/ui.tsx) until the user closes it. React Native's Alert does nothing on web.

import { createContext, useContext, useState, type ReactNode } from 'react';

export interface AppMessage {
  title: string;
  text: string;
  tone: 'info' | 'error';
}

const MessageContext = createContext<{ message: AppMessage | null; showMessage: (message: AppMessage | null) => void }>({
  message: null,
  showMessage: () => {},
});

/** Goes around the whole app, outside everything that depends on who is signed in. */
export function MessageProvider({ children }: { children: ReactNode }) {
  const [message, showMessage] = useState<AppMessage | null>(null);
  return <MessageContext.Provider value={{ message, showMessage }}>{children}</MessageContext.Provider>;
}

/** `showMessage(null)` closes it. */
export const useMessage = () => useContext(MessageContext);
