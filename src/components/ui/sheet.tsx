import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollable?: boolean;
};

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  scrollable = true,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { palette, styles } = useThemedStyles(createStyles);
  // Height of the area that is actually visible above the keyboard: padding
  // from KeyboardAvoidingView (or, if the window itself resizes, the window)
  // shrinks it. Measuring it keeps the sheet inside the visible space: the
  // header and the footer stay on screen and only the content between them
  // scrolls while the user is typing.
  const [areaHeight, setAreaHeight] = useState(0);

  const topGap = Math.max(insets.top, 12) + 8;
  const maxHeight =
    areaHeight > 0
      ? Math.min(areaHeight, Math.max(160, areaHeight - topGap))
      : Math.round(height * 0.92);
  // With the keyboard open on a short screen there is little vertical space:
  // hide the subtitle and tighten spacing so the inputs stay visible.
  const compact = areaHeight > 0 && areaHeight < 440;
  // The home indicator / navigation bar sits under the keyboard, so its safe
  // area padding is not needed while the keyboard is open.
  const keyboardOpen = areaHeight > 0 && areaHeight < height - 80;

  const handleAreaLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    setAreaHeight((previous) => (Math.abs(previous - next) > 1 ? next : previous));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Закрыть" />
        {/* Expo apps are edge-to-edge on Android, so the window does not resize
            for the keyboard there — "padding" is required on both platforms. */}
        <KeyboardAvoidingView behavior="padding" style={styles.keyboard}>
          <View style={styles.area} onLayout={handleAreaLayout}>
            <View
              style={[
                styles.sheet,
                {
                  maxHeight,
                  paddingBottom:
                    compact || keyboardOpen ? 14 : Math.max(insets.bottom, 12) + 10,
                },
              ]}>
              <View style={[styles.handle, compact && styles.handleCompact]} />
              {(title || subtitle) && (
                <View style={[styles.header, compact && styles.headerCompact]}>
                  <View style={styles.headerText}>
                    {title ? <AppText variant="heading">{title}</AppText> : null}
                    {subtitle && !compact ? (
                      <AppText variant="small" color={palette.muted} style={styles.subtitle}>
                        {subtitle}
                      </AppText>
                    ) : null}
                  </View>
                  <IconButton
                    icon="close"
                    onPress={onClose}
                    size={36}
                    iconSize={18}
                    backgroundColor={palette.surfaceMuted}
                    accessibilityLabel="Закрыть"
                  />
                </View>
              )}

              {scrollable ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={styles.scroll}
                  contentContainerStyle={[
                    styles.scrollContent,
                    compact && styles.scrollContentCompact,
                  ]}>
                  {children}
                </ScrollView>
              ) : (
                <View style={[styles.scrollContent, compact && styles.scrollContentCompact]}>
                  {children}
                </View>
              )}

              {footer ? (
                <View style={[styles.footer, compact && styles.footerCompact]}>{footer}</View>
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

type SheetActionProps = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  description?: string;
  onPress: () => void;
  destructive?: boolean;
};

export function SheetAction({ icon, label, description, onPress, destructive }: SheetActionProps) {
  const { palette, styles } = useThemedStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.65 }]}>
      <View
        style={[
          styles.actionIcon,
          { backgroundColor: destructive ? palette.coralSoft : palette.surfaceMuted },
        ]}>
        <Ionicons name={icon} size={19} color={destructive ? palette.coral : palette.ink} />
      </View>
      <View style={styles.actionText}>
        <AppText variant="bodyStrong" color={destructive ? palette.coral : palette.ink}>
          {label}
        </AppText>
        {description ? (
          <AppText variant="small" color={palette.muted}>
            {description}
          </AppText>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={palette.muted} />
    </Pressable>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: palette.scrim,
    },
    keyboard: {
      flex: 1,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    area: {
      flex: 1,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    sheet: {
      width: '100%',
      maxWidth: 540,
      backgroundColor: palette.surface,
      borderTopLeftRadius: Radii.xxl,
      borderTopRightRadius: Radii.xxl,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    handle: {
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: palette.surfaceStrong,
      alignSelf: 'center',
      marginBottom: 16,
    },
    handleCompact: {
      marginBottom: 8,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 14,
      marginBottom: 18,
    },
    headerCompact: {
      marginBottom: 10,
    },
    headerText: {
      flex: 1,
      gap: 4,
    },
    subtitle: {
      maxWidth: 330,
    },
    scroll: {
      flexGrow: 0,
      // Let the scroll area shrink when the sheet hits its max height (e.g.
      // with the keyboard open) instead of pushing the header off screen.
      flexShrink: 1,
      minHeight: 0,
    },
    scrollContent: {
      gap: 18,
      paddingBottom: 4,
    },
    scrollContentCompact: {
      gap: 12,
    },
    footer: {
      paddingTop: 14,
      gap: 10,
    },
    footerCompact: {
      paddingTop: 10,
    },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
    },
    actionIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionText: {
      flex: 1,
      gap: 1,
    },
  });
