import { View } from 'react-native';

import { Brand, Fonts } from '@/theme/tokens';

import { AppText } from './app-text';

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <AppText style={{ fontFamily: Fonts.bold, fontSize: size * 0.42, lineHeight: size * 0.55, color: Brand.ink }}>
        {name.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}
