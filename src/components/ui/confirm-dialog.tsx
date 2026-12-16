import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Удалить',
  cancelLabel = 'Отмена',
  destructive = true,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const { palette, styles } = useThemedStyles(createStyles);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onCancel} />
        <View style={styles.dialog}>
          <View
            style={[
              styles.icon,
              { backgroundColor: destructive ? palette.coralSoft : palette.limeSoft },
            ]}>
            <Ionicons
              name={destructive ? 'trash-outline' : 'checkmark'}
              size={24}
              color={destructive ? palette.coral : palette.ink}
            />
          </View>
          <AppText variant="heading" style={styles.title}>
            {title}
          </AppText>
          {message ? (
            <AppText variant="small" color={palette.muted} style={styles.message}>
              {message}
            </AppText>
          ) : null}
          <View style={styles.buttons}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}>
              <AppText variant="bodyStrong">{cancelLabel}</AppText>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: destructive ? palette.coral : palette.forest },
                pressed && styles.pressed,
              ]}>
              <AppText variant="bodyStrong" color={palette.white}>
                {confirmLabel}
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    root: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: palette.scrim,
    },
    dialog: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: palette.surface,
      borderRadius: Radii.xl,
      padding: 22,
      alignItems: 'center',
      gap: 10,
      shadowColor: '#000',
      shadowOpacity: 0.18,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: 16 },
      elevation: 8,
    },
    icon: {
      width: 54,
      height: 54,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    title: {
      textAlign: 'center',
    },
    message: {
      textAlign: 'center',
      maxWidth: 280,
    },
    buttons: {
      flexDirection: 'row',
      gap: 10,
      width: '100%',
      marginTop: 12,
    },
    button: {
      flex: 1,
      height: 48,
      borderRadius: Radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancel: {
      backgroundColor: palette.surfaceMuted,
    },
    pressed: {
      opacity: 0.75,
    },
  });
