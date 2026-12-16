import { Ionicons } from '@expo/vector-icons';
import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Fonts, Layout, Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: React.ComponentProps<typeof Ionicons>['name'];
};

function TabButton({ icon, children, isFocused, ...props }: TabButtonProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const inactive = 'rgba(255,255,255,0.6)';

  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.trigger,
        isFocused && styles.triggerActive,
        pressed && { opacity: 0.85 },
      ]}>
      <Ionicons
        name={icon}
        size={19}
        color={isFocused ? palette.onAccent : inactive}
      />
      <AppText
        style={{
          fontFamily: Fonts.semibold,
          fontSize: 12.5,
          color: isFocused ? palette.onAccent : inactive,
        }}>
        {children}
      </AppText>
    </Pressable>
  );
}

function TabBar({ children, ...props }: TabListProps) {
  const insets = useSafeAreaInsets();
  const { styles } = useThemedStyles(createStyles);

  return (
    <View
      {...props}
      pointerEvents="box-none"
      style={[styles.tabList, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>{children}</View>
    </View>
  );
}

export default function AppTabs() {
  const { styles } = useThemedStyles(createStyles);

  return (
    <Tabs>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="trips" href="/" asChild>
            <TabButton icon="map-outline">Поездки</TabButton>
          </TabTrigger>
          <TabTrigger name="profiles" href="/profile" asChild>
            <TabButton icon="people-outline">Профиль</TabButton>
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    slot: {
      height: '100%',
    },
    tabList: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: Layout.gutter,
      alignItems: 'center',
    },
    bar: {
      width: '100%',
      maxWidth: 430,
      height: 66,
      borderRadius: Radii.xxl,
      backgroundColor: palette.forest,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      padding: 6,
      shadowColor: '#0C1510',
      shadowOpacity: 0.3,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 14 },
      elevation: 10,
    },
    trigger: {
      flex: 1,
      height: 54,
      borderRadius: 26,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    triggerActive: {
      backgroundColor: palette.lime,
    },
  });
