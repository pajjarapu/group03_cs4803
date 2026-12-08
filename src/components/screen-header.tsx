import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { BackButton } from './button';

type ScreenHeaderProps = {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
};

/** Keeps page titles aligned whether or not the screen has a back button. */
export function ScreenHeader({ title, onBack, backLabel = 'Back', right }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      {onBack && (
        <BackButton
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={styles.back}
        />
      )}
      <View style={styles.titleWrap}>
        <AppText accessibilityRole="header" variant="display">{title}</AppText>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  back: { marginTop: -2 },
  titleWrap: { flex: 1, minWidth: 0 },
});
