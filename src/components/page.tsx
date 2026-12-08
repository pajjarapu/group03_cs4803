import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppHeader } from './app-header';

type PageProps = {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** Space between the header and the start of the page content. */
  topPadding?: number;
  noHorizontalPadding?: boolean;
  title?: string;
  onBack?: () => void;
  backLabel?: string;
  headerRight?: ReactNode;
  wordmark?: boolean;
};

export function Page({
  children,
  scroll = false,
  footer,
  contentStyle,
  topPadding = 20,
  noHorizontalPadding = false,
  title,
  onBack,
  backLabel,
  headerRight,
  wordmark,
}: PageProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const contentWidth: ViewStyle = {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  };

  const contentMaxWidth = StyleSheet.flatten(contentStyle)?.maxWidth;
  const headerMaxWidth = typeof contentMaxWidth === 'number'
    ? contentMaxWidth
    : MaxContentWidth;

  const padding: ViewStyle = {
    paddingHorizontal: noHorizontalPadding ? 0 : 24,
    paddingTop: topPadding,
    paddingBottom: 28,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader
        title={title}
        onBack={onBack}
        backLabel={backLabel}
        right={headerRight}
        wordmark={wordmark}
        maxWidth={headerMaxWidth}
      />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, contentWidth, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, padding, contentWidth, contentStyle]}>{children}</View>
      )}

      {footer && (
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16),
            borderTopWidth: 1,
            borderTopColor: colors.line,
            backgroundColor: colors.bg,
          }}>
          <View style={contentWidth}>{footer}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
