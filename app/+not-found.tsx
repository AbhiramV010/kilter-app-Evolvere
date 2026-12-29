import { router } from 'expo-router';
import { Body, Button, Screen, Title } from '../src/components/ui';
import { useHome } from '../src/lib/session';

/** For links that don't lead anywhere. Expo Router's own page for this has no crisis footer. */
export default function NotFound() {
  const home = useHome();
  return (
    <Screen>
      <Title>Page not found</Title>
      <Body muted>That link doesn't open anything in Kilter.</Body>
      <Button title="Go to Kilter" onPress={() => router.replace(home)} />
    </Screen>
  );
}
