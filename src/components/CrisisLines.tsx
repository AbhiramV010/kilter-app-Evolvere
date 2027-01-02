import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { CRISIS_LINES } from '../config/resources';
import { colors, spacing, type } from '../theme';
import { Body, Button, Notice, Title } from './ui';

/** Who to call or text, with large buttons. Shown whenever someone says they might be in danger. */
export function CrisisLines() {
  const [failed, setFailed] = useState(false); // a tablet may have no phone or SMS app
  const open = (url: string) => Linking.openURL(url).then(
    () => setFailed(false),
    () => setFailed(true),
  );
  return (
    <>
      <Title>Talk to someone now</Title>
      <Body>You don't have to handle this alone. These lines are free and open 24/7.</Body>
      {failed && (
        <Notice>This device can't call or text. From any phone, call 9-8-8, or Kids Help Phone at 1-800-668-6868.</Notice>
      )}
      <View style={styles.lines}>
        {CRISIS_LINES.map((line) => (
          <View key={line.id} style={styles.line}>
            <Text style={styles.lineName}>{line.name}</Text>
            <Button title={line.callLabel} onPress={() => open(line.call)} />
            <Button title={line.textLabel} variant="secondary" onPress={() => open(line.text)} style={{ marginBottom: 0 }} />
          </View>
        ))}
      </View>
      <Body muted>If you or someone else is in immediate danger, call 9-1-1.</Body>
    </>
  );
}

const styles = StyleSheet.create({
  lines: { marginBottom: spacing.md },
  line: { marginBottom: spacing.lg },
  lineName: { ...type.strong, color: colors.onSurface, marginBottom: spacing.sm },
});
