import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/store/app-store';
import { Fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const tabs = [
  { name: '(home)', title: 'Home', icon: 'home' },
  { name: 'pantry', title: 'Pantry', icon: 'basket' },
  { name: 'progress', title: 'Progress', icon: 'trophy' },
  { name: 'settings', title: 'Settings', icon: 'settings' },
] as const;

export default function TabsLayout() {
  const { colors } = useTheme();
  const { ready } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && ready && width >= 840;
  const desktopInset = Math.max(24, (width - 1060) / 2);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarPosition: desktop ? 'top' : 'bottom',
        tabBarLabelPosition: desktop ? 'beside-icon' : 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.sub,
        tabBarActiveBackgroundColor: colors.surfaceAlt,
        tabBarItemStyle: { borderRadius: 12, marginHorizontal: 3 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderColor: colors.line,
          height: 64 + (desktop ? 0 : insets.bottom),
          paddingTop: 8,
          paddingBottom: desktop ? 8 : Math.max(insets.bottom, 8),
          paddingHorizontal: desktop ? desktopInset : 9,
        },
        tabBarLabelStyle: { fontSize: desktop ? 15 : 12, fontFamily: Fonts.semibold },
      }}>
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: title,
            href: name === '(home)' ? '/home' : undefined,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? icon : `${icon}-outline`} size={size - 2} color={typeof color === 'string' ? color : colors.sub} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
