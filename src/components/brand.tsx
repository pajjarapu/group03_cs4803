import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Brand, Fonts } from '@/theme/tokens';

export function Wordmark() {
  return (
    <View style={styles.wordmark} accessibilityLabel="Stoveside" accessible>
      <View style={styles.mark}>
        <Image source={require('../../assets/images/stove-mark.svg')} style={{ width: 26, height: 26 }} />
      </View>
      <AppText style={styles.name}>stoveside<AppText style={styles.period}>.</AppText></AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 9, alignSelf: 'flex-start' },
  mark: {
    width: 38, height: 38, borderRadius: 13, backgroundColor: Brand.basil,
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-7deg' }],
  },
  name: { fontFamily: Fonts.extrabold, fontSize: 29, lineHeight: 35, letterSpacing: -1.7 },
  period: { fontFamily: Fonts.extrabold, fontSize: 29, lineHeight: 35, color: Brand.tomato },
});
