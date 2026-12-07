import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Brand, Fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const markLight = require('../../assets/images/stove-mark.png');
const markDark = require('../../assets/images/stove-mark-dark.png');

export function Wordmark() {
  const { isDark } = useTheme();
  return (
    <View style={styles.wordmark} accessibilityLabel="Stoveside" accessible>
      <View style={styles.mark}>
        <Image source={isDark ? markDark : markLight} style={{ width: 48, height: 48 }} contentFit="contain" />
      </View>
      <AppText style={styles.name}>stoveside<AppText style={styles.period}>.</AppText></AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 9, alignSelf: 'flex-start' },
  mark: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: Fonts.extrabold, fontSize: 29, lineHeight: 35, letterSpacing: -1.7 },
  period: { fontFamily: Fonts.extrabold, fontSize: 29, lineHeight: 35, color: Brand.tomato },
});
