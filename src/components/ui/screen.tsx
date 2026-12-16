import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Layout, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

export const MAX_CONTENT_WIDTH = Layout.maxContentWidth;

type ScreenProps = {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  bottomExtra?: number;
  tabBar?: boolean;
};

export function Screen({
  children,
  scroll = true,
  style,
  contentStyle,
  bottomExtra = 0,
  tabBar = false,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { styles } = useThemedStyles(createStyles);
  const paddingTop = Platform.OS === 'web' ? 34 : insets.top + 10;
  const paddingBottom =
    (tabBar ? Layout.tabBarSpace : 28) + insets.bottom + bottomExtra;

  const inner = (
    <View style={[styles.inner, contentStyle]}>{children}</View>
  );

  if (!scroll) {
    return (
      <View style={[styles.root, { paddingTop, paddingBottom }, style]}>{inner}</View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={[styles.scroll, style]}
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {inner}
      </ScrollView>
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: palette.canvas,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: Layout.gutter,
      alignItems: 'center',
    },
    inner: {
      width: '100%',
      maxWidth: Layout.maxContentWidth,
    },
  });
