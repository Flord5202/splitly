import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Trip } from '@/data/storage';
import { Sheet, SheetAction } from '@/components/ui/sheet';
import { AppText } from '@/components/ui/app-text';
import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type TripActionsSheetProps = {
  trip: Trip | null;
  onClose: () => void;
  onRename: () => void;
  onComplete: () => void;
  onReopen: () => void;
  onShareReport: () => void;
  onDelete: () => void;
  reportBusy?: boolean;
  reportError?: string;
};

export function TripActionsSheet({
  trip,
  onClose,
  onRename,
  onComplete,
  onReopen,
  onShareReport,
  onDelete,
  reportBusy = false,
  reportError = '',
}: TripActionsSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const completed = trip?.status === 'completed';

  return (
    <Sheet
      visible={trip !== null}
      onClose={onClose}
      title={trip?.name}
      subtitle={completed ? 'Завершённая поездка' : 'Управление поездкой'}>
      <View style={styles.list}>
        {completed ? (
          <>
            <SheetAction
              icon="document-text-outline"
              label="Скачать PDF-отчёт"
              description="Итоговый расчёт, балансы и все траты"
              onPress={onShareReport}
            />
            <View style={styles.divider} />
            <SheetAction
              icon="refresh-outline"
              label="Открыть снова"
              description="Вернуть поездку в активные и продолжить траты"
              onPress={onReopen}
            />
          </>
        ) : (
          <>
            <SheetAction
              icon="create-outline"
              label="Переименовать"
              description="Название, направление и эмодзи"
              onPress={onRename}
            />
            <View style={styles.divider} />
            <SheetAction
              icon="checkmark-done-circle-outline"
              label="Завершить поездку"
              description="Зафиксировать расчёт и получить PDF"
              onPress={onComplete}
            />
            <View style={styles.divider} />
            <SheetAction
              icon="document-text-outline"
              label="Скачать PDF-отчёт"
              description="Итоговый расчёт, балансы и все траты"
              onPress={onShareReport}
            />
          </>
        )}
        <View style={styles.divider} />
        <SheetAction
          icon="trash-outline"
          label="Удалить поездку"
          description="Участники и траты тоже удалятся"
          onPress={onDelete}
          destructive
        />
      </View>

      {reportBusy ? (
        <View style={styles.note}>
          <Ionicons name="document-text-outline" size={15} color={palette.muted} />
          <AppText variant="caption" color={palette.muted}>
            Готовим PDF-отчёт…
          </AppText>
        </View>
      ) : null}

      {reportError ? (
        <View style={styles.error}>
          <Ionicons name="alert-circle-outline" size={15} color={palette.coral} />
          <AppText variant="caption" color={palette.coral} style={styles.errorText}>
            {reportError}
          </AppText>
        </View>
      ) : null}
    </Sheet>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    list: {
      borderRadius: Radii.lg,
      backgroundColor: palette.surfaceMuted,
      paddingHorizontal: 14,
      paddingVertical: 2,
    },
    divider: {
      height: 1,
      backgroundColor: palette.line,
      marginLeft: 54,
    },
    note: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    error: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      backgroundColor: palette.coralSoft,
      borderRadius: Radii.md,
      padding: 11,
    },
    errorText: {
      flex: 1,
      lineHeight: 16,
    },
  });
