import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Profile, profileById, profileName } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { Settlement } from '@/lib/debts';
import { formatMoney, pluralize } from '@/lib/money';
import { useThemedStyles } from '@/theme/theme-provider';

type SettlementCardProps = {
  settlements: Settlement[];
  profiles: Profile[];
  currentProfileId?: string;
  naiveCount: number;
  onShare?: () => void;
};

export function SettlementCard({
  settlements,
  profiles,
  currentProfileId,
  naiveCount,
  onShare,
}: SettlementCardProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const profileFor = (id: string) => profileById(profiles, id);
  const saved = naiveCount - settlements.length;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <AppText variant="subheading">Кто кому</AppText>
            <View style={styles.badge}>
              <AppText variant="caption" color={palette.onAccent}>
                {settlements.length}{' '}
                {pluralize(settlements.length, 'перевод', 'перевода', 'переводов')}
              </AppText>
            </View>
          </View>
          <AppText variant="caption" color={palette.muted}>
            {saved > 0
              ? `Минимум транзакций: экономия ${saved} ${pluralize(saved, 'перевода', 'переводов', 'переводов')}`
              : 'Минимальное количество переводов'}
          </AppText>
        </View>
        {onShare ? (
          <Pressable
            onPress={onShare}
            style={({ pressed }) => [styles.share, pressed && { opacity: 0.65 }]}
            accessibilityLabel="Поделиться планом">
            <Ionicons name="share-outline" size={17} color={palette.ink} />
          </Pressable>
        ) : null}
      </View>

      {settlements.length === 0 ? (
        <View style={styles.settled}>
          <View style={styles.settledIcon}>
            <Ionicons name="checkmark" size={20} color={palette.green} />
          </View>
          <View style={styles.settledText}>
            <AppText variant="bodyStrong">Всё в расчёте</AppText>
            <AppText variant="small" color={palette.muted}>
              Никто никому не должен — можно расходиться.
            </AppText>
          </View>
        </View>
      ) : (
        <View style={styles.rows}>
          {settlements.map((settlement, index) => {
            const fromName = profileName(profiles, settlement.fromId);
            const toName = profileName(profiles, settlement.toId);
            const isMine =
              currentProfileId !== undefined &&
              (settlement.fromId === currentProfileId ||
                settlement.toId === currentProfileId);

            return (
              <View
                key={`${settlement.fromId}-${settlement.toId}-${index}`}
                style={[styles.row, isMine && styles.rowMine]}>
                <View style={styles.people}>
                  <Avatar
                    name={fromName}
                    color={profileFor(settlement.fromId)?.color}
                    avatarUri={profileFor(settlement.fromId)?.avatarUri}
                    size={32}
                  />
                  <AppText variant="smallStrong" numberOfLines={1} style={styles.name}>
                    {fromName}
                  </AppText>
                  <Ionicons name="arrow-forward" size={14} color={palette.muted} />
                  <Avatar
                    name={toName}
                    color={profileFor(settlement.toId)?.color}
                    avatarUri={profileFor(settlement.toId)?.avatarUri}
                    size={32}
                  />
                  <AppText variant="smallStrong" numberOfLines={1} style={styles.name}>
                    {toName}
                  </AppText>
                </View>
                <AppText style={styles.amount}>{formatMoney(settlement.amount)}</AppText>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    card: {
      gap: 15,
      marginTop: 24,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },
    titleBlock: {
      gap: 2,
      flex: 1,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    badge: {
      backgroundColor: palette.lime,
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    share: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rows: {
      gap: 7,
    },
    row: {
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.md,
      paddingVertical: 10,
      paddingHorizontal: 11,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    rowMine: {
      backgroundColor: palette.limeSoft,
    },
    people: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      flex: 1,
    },
    name: {
      maxWidth: 74,
      fontSize: 12.5,
    },
    amount: {
      fontFamily: Fonts.extrabold,
      fontSize: 14.5,
      letterSpacing: -0.3,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    settled: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: palette.greenSoft,
      padding: 14,
      borderRadius: Radii.md,
    },
    settledIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    settledText: {
      flex: 1,
      gap: 1,
    },
  });
