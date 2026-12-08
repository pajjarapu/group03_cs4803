import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Brand, Fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const markLight = require('../../assets/images/stove-mark.png');
const markDark = require('../../assets/images/stove-mark-dark.png');

export function Wordmark({ compact = false }: { compact?: boolean }) {
  const { isDark } = useTheme();
  const markSize = compact ? 28 : 48;

  return (
    <View
      style={[styles.wordmark, compact && styles.wordmarkCompact]}
      accessibilityLabel="Stoveside"
      accessible>
      <View style={[styles.mark, compact && styles.markCompact]}>
        <Image
          source={isDark ? markDark : markLight}
          style={{ width: markSize, height: markSize }}
          contentFit="contain"
        />
      </View>
      <AppText style={[styles.name, compact && styles.nameCompact]}>
        stoveside<AppText style={[styles.period, compact && styles.nameCompact]}>.</AppText>
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 9, alignSelf: 'flex-start' },
  wordmarkCompact: { alignSelf: 'center', gap: 6 },
  mark: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  markCompact: { width: 28, height: 28 },
  name: { fontFamily: Fonts.extrabold, fontSize: 29, lineHeight: 35, letterSpacing: -1.7 },
  nameCompact: { fontSize: 22, lineHeight: 27, letterSpacing: -1.2 },
  period: { fontFamily: Fonts.extrabold, fontSize: 29, lineHeight: 35, color: Brand.tomato },
});
