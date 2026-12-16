import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Expense, profileById, profileName } from '@/data/storage';
import { DonutChart } from '@/components/charts/donut-chart';
import { ExpenseDetailSheet } from '@/components/expenses/expense-detail-sheet';
import { ExpenseFormSheet } from '@/components/expenses/expense-form-sheet';
import { ExpenseRow } from '@/components/expenses/expense-row';
import { ParticipantSheet } from '@/components/expenses/participant-sheet';
import { SettlementCard } from '@/components/settlements/settlement-card';
import { Card } from '@/components/ui/card';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { SectionHeader } from '@/components/ui/section-header';
import { Sheet, SheetAction } from '@/components/ui/sheet';
import { InviteCard } from '@/components/trips/invite-card';
import { TripFormSheet } from '@/components/trips/trip-form-sheet';
import { Fonts, Layout, Radii, type PaletteType } from '@/constants/theme';
import { computeBalances, minimizeDebts, naiveTransactionCount, tripTotal } from '@/lib/debts';
import { getCategories } from '@/lib/categories';
import { formatCompact, formatDate, formatMoney, pluralize } from '@/lib/money';
import { shareTripReport } from '@/lib/report';
import { getTripTheme } from '@/lib/trip-themes';
import { useAppStore } from '@/store/app-store';
import { useThemedStyles } from '@/theme/theme-provider';

export default function TripDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const { palette, styles } = useThemedStyles(createStyles);
  const {
    trips,
    details,
    profiles,
    currentProfile,
    cloudMode,
    addParticipant,
    removeParticipant,
    addExpense,
    deleteExpense,
    updateTrip,
    deleteTrip,
    completeTrip,
    reopenTrip,
  } = useAppStore();

  const tripId = Array.isArray(params.id) ? params.id[0] : params.id;
  const trip = trips.find((item) => item.id === tripId);

  const [expenseFormVisible, setExpenseFormVisible] = useState(false);
  const [participantVisible, setParticipantVisible] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [deleteTripVisible, setDeleteTripVisible] = useState(false);
  const [completeVisible, setCompleteVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  if (!trip) {
    return (
      <View style={styles.notFound}>
        <View style={styles.notFoundIcon}>
          <Ionicons name="airplane-outline" size={28} color={palette.onAccent} />
        </View>
        <AppText variant="heading">Поездка не найдена</AppText>
        <AppText variant="small" color={palette.muted} style={styles.notFoundText}>
          Возможно, она была удалена. Вернитесь к списку поездок.
        </AppText>
        <PrimaryButton label="К поездкам" variant="dark" onPress={() => router.replace('/')} />
      </View>
    );
  }

  const tripDetails = details[trip.id] ?? { participants: [], expenses: [] };
  const participants = tripDetails.participants;
  const expenses = [...tripDetails.expenses].sort(
    (a, b) => (b.date ?? b.id) - (a.date ?? a.id),
  );
  const total = tripTotal(tripDetails);
  const balances = computeBalances(participants, expenses);
  const settlements = minimizeDebts(balances);
  const theme = getTripTheme(trip.id);
  const completed = trip.status === 'completed';
  // Cloud trips can be shared: only the creator deletes them for everyone,
  // other members simply leave the trip.
  const isOwner = !trip.ownerId || trip.ownerId === currentProfile?.id;

  const members = participants
    .map((id) => balances.find((balance) => balance.id === id))
    .filter((member): member is NonNullable<typeof member> => member !== undefined);

  const slices = getCategories(palette).map((category) => ({
    key: category.key,
    label: category.label,
    color: category.color,
    value: expenses
      .filter((expense) => (expense.category ?? 'other') === category.key)
      .reduce((sum, expense) => sum + expense.amount, 0),
  }))
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value);

  const selectedSlice = slices.find((slice) => slice.key === selectedCategory);

  const profileFor = (id: string) => profileById(profiles, id);

  const toggleCategory = (key: string) =>
    setSelectedCategory((current) => (current === key ? null : key));

  const sharePlan = async () => {
    const lines =
      settlements.length > 0
        ? settlements
            .map(
              (settlement) =>
                `${profileName(profiles, settlement.fromId)} → ${profileName(profiles, settlement.toId)}: ${formatMoney(settlement.amount)}`,
            )
            .join('\n')
        : 'Все долги закрыты 🎉';
    try {
      await Share.share({
        message: `${trip.name} · ${formatMoney(total)}\n\n${lines}\n\nРасчёт через Splitly`,
      });
    } catch {
      // Пользователь закрыл системное окно — ничего не делаем.
    }
  };

  const exportReport = async () => {
    if (reportBusy) return;
    setReportBusy(true);
    setReportError('');
    const result = await shareTripReport({
      trip,
      details: tripDetails,
      profiles,
      generatedBy: currentProfile,
    });
    if (!result.ok) setReportError(result.error);
    setReportBusy(false);
  };

  const exportFromActions = () => {
    setActionsVisible(false);
    if (Platform.OS === 'web') {
      // On web the report opens in a popup and needs to stay close to the tap.
      void exportReport();
      return;
    }
    // Let the bottom sheet finish dismissing so the native share/print sheet
    // is presented without a modal conflict.
    setTimeout(() => {
      void exportReport();
    }, 300);
  };

  // After a page reload on web (or opening a trip by link) there may be no
  // history entry to go back to — fall back to the trips list.
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const handleDeleteTrip = () => {
    deleteTrip(trip.id);
    setDeleteTripVisible(false);
    goBack();
  };

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 10, paddingBottom: 132 + insets.bottom },
        ]}>
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <IconButton
              icon="arrow-back"
              onPress={goBack}
              accessibilityLabel="Назад"
              size={42}
            />
            <View style={styles.topBarCenter}>
              <AppText variant="label" color={palette.muted}>
                {completed ? 'Архив поездки' : 'Поездка'}
              </AppText>
            </View>
            <IconButton
              icon="ellipsis-horizontal"
              onPress={() => setActionsVisible(true)}
              accessibilityLabel="Действия с поездкой"
              size={42}
            />
          </View>

          <View style={styles.titleBlock}>
            <View style={styles.emojiTile}>
              <AppText style={styles.emoji}>{trip.emoji || '🧳'}</AppText>
            </View>
            <View style={styles.titleText}>
              <AppText variant="title" numberOfLines={2} style={styles.tripName}>
                {trip.name}
              </AppText>
              <View style={styles.titleMeta}>
                <AppText variant="small" color={palette.muted} numberOfLines={1}>
                  {trip.destination || 'Наша поездка'} · {participants.length}{' '}
                  {pluralize(participants.length, 'участник', 'участника', 'участников')}
                </AppText>
                {completed ? (
                  <View style={styles.archivedPill}>
                    <Ionicons name="archive" size={11} color={palette.onAccent} />
                    <AppText variant="caption" color={palette.onAccent}>
                      завершена
                    </AppText>
                  </View>
                ) : null}
              </View>
              {completed && trip.completedAt ? (
                <AppText variant="caption" color={palette.muted}>
                  Завершена {formatDate(trip.completedAt)}
                </AppText>
              ) : null}
            </View>
          </View>

          <LinearGradient
            colors={theme.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}>
            <View style={[styles.heroGlow, { backgroundColor: theme.softAccent }]} />
            <View style={[styles.heroTop, compact && styles.heroTopCompact]}>
              <View style={styles.heroAmountBlock}>
                <AppText variant="label" color="rgba(255,255,255,0.5)">
                  Всего потрачено
                </AppText>
                <AppText style={styles.heroAmount} numberOfLines={1}>
                  {formatMoney(total)}
                </AppText>
                <AppText variant="caption" color="rgba(255,255,255,0.5)">
                  {expenses.length} {pluralize(expenses.length, 'трата', 'траты', 'трат')} ·{' '}
                  {formatMoney(participants.length > 0 ? total / participants.length : 0)} на человека
                </AppText>
              </View>

              <View style={compact && styles.heroChartCompact}>
                <DonutChart
                  slices={slices}
                  size={116}
                  strokeWidth={13}
                  selectedKey={selectedCategory}
                  centerLabel={selectedSlice ? selectedSlice.label : 'всего'}
                  centerValue={formatMoney(selectedSlice ? selectedSlice.value : total)}
                  onSelect={toggleCategory}
                />
              </View>
            </View>

            {slices.length > 0 ? (
              <>
                <View style={styles.heroDivider} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.legendContent}>
                  {slices.map((slice) => (
                    <Pressable
                      key={slice.key}
                      onPress={() => toggleCategory(slice.key)}
                      style={({ pressed }) => [
                        styles.legendChip,
                        selectedCategory === slice.key && styles.legendChipActive,
                        pressed && { opacity: 0.7 },
                      ]}>
                      <View style={[styles.legendDot, { backgroundColor: slice.color }]} />
                      <AppText variant="caption" color="rgba(255,255,255,0.75)">
                        {slice.label}
                      </AppText>
                      <AppText style={styles.legendValue}>{formatMoney(slice.value)}</AppText>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            ) : null}
          </LinearGradient>

          {cloudMode && !completed && trip.inviteCode ? <InviteCard trip={trip} /> : null}

          {completed ? (
            <View style={styles.archiveNote}>
              <View style={styles.archiveIcon}>
                <Ionicons name="archive-outline" size={20} color={palette.inkSoft} />
              </View>
              <View style={styles.archiveText}>
                <AppText variant="bodyStrong">Поездка завершена</AppText>
                <AppText variant="caption" color={palette.muted} style={styles.archiveCaption}>
                  Траты и участники зафиксированы. Итоговый расчёт можно отправить PDF-файлом.
                </AppText>
              </View>
            </View>
          ) : null}

          {reportError ? (
            <View style={[styles.reportError, styles.reportErrorBanner]}>
              <Ionicons name="alert-circle-outline" size={15} color={palette.coral} />
              <AppText variant="caption" color={palette.coral} style={styles.reportErrorText}>
                {reportError}
              </AppText>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader
              title="Участники"
              count={participants.length}
              actionLabel={completed ? undefined : 'Добавить'}
              actionIcon="person-add-outline"
              onAction={completed ? undefined : () => setParticipantVisible(true)}
            />
            {members.length === 0 ? (
              <EmptyState
                compact
                icon="people-outline"
                title="Пока никого нет"
                message={
                  completed
                    ? 'В этой поездке не было участников.'
                    : 'Добавьте друзей, чтобы делить траты и считать баланс.'
                }
                actionLabel={completed ? undefined : 'Добавить участников'}
                onAction={completed ? undefined : () => setParticipantVisible(true)}
              />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.membersContent}>
                {members.map((member) => {
                  const memberProfile = profileFor(member.id);
                  const memberName = memberProfile?.name ?? 'Участник';
                  const isMe = currentProfile ? currentProfile.id === member.id : false;
                  const netColor =
                    member.net > 0.01
                      ? palette.green
                      : member.net < -0.01
                        ? palette.coral
                        : palette.muted;
                  return (
                    <View key={member.id} style={[styles.memberCard, isMe && styles.memberCardMe]}>
                      <View style={styles.memberTop}>
                        <Avatar
                          name={memberName}
                          color={memberProfile?.color}
                          avatarUri={memberProfile?.avatarUri}
                          size={38}
                        />
                        {isMe ? (
                          <View style={styles.mePill}>
                            <AppText variant="caption" color={palette.onAccent}>
                              вы
                            </AppText>
                          </View>
                        ) : null}
                      </View>
                      <AppText variant="bodyStrong" numberOfLines={1} style={styles.memberName}>
                        {memberName}
                      </AppText>
                      <AppText variant="caption" color={netColor} numberOfLines={1}>
                        {member.net > 0.01
                          ? `+ ${formatMoney(member.net)}`
                          : member.net < -0.01
                            ? `− ${formatMoney(-member.net)}`
                            : 'в расчёте'}
                      </AppText>
                      <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                        оплатил {formatMoney(member.paid)}
                      </AppText>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <SettlementCard
            settlements={settlements}
            profiles={profiles}
            currentProfileId={currentProfile?.id}
            naiveCount={naiveTransactionCount(balances)}
            onShare={sharePlan}
          />

          <View style={styles.section}>
            <SectionHeader
              title="Траты"
              count={expenses.length}
              actionLabel={completed ? undefined : 'Добавить'}
              onAction={completed ? undefined : () => setExpenseFormVisible(true)}
            />
            {expenses.length === 0 ? (
              <EmptyState
                icon="receipt-outline"
                title="Ещё ничего не потрачено"
                message={
                  completed
                    ? 'В этой поездке не было трат.'
                    : 'Добавьте первый чек — отель, такси или ужин. Расчёт обновится моментально.'
                }
                actionLabel={completed ? undefined : 'Добавить трату'}
                onAction={completed ? undefined : () => setExpenseFormVisible(true)}
              />
            ) : (
              <Card padded={false} style={styles.expensesCard}>
                {expenses.map((expense, index) => (
                  <View key={expense.id}>
                    {index > 0 ? <View style={styles.expenseDivider} /> : null}
                    <ExpenseRow
                      expense={expense}
                      profiles={profiles}
                      onPress={() => setSelectedExpense(expense)}
                    />
                  </View>
                ))}
              </Card>
            )}
            {expenses.length > 0 ? (
              <AppText variant="caption" color={palette.muted} style={styles.expensesHint}>
                Нажмите на трату, чтобы увидеть детали или удалить её.
              </AppText>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
        {completed ? (
          <Pressable
            onPress={() => void exportReport()}
            disabled={reportBusy}
            style={({ pressed }) => [
              styles.addBar,
              pressed && { opacity: 0.9 },
              reportBusy && { opacity: 0.65 },
            ]}>
            <View style={styles.addBarIcon}>
              <Ionicons name="document-text" size={21} color={palette.onAccent} />
            </View>
            <View style={styles.addBarText}>
              <AppText variant="bodyStrong" color={palette.white}>
                {reportBusy ? 'Готовим PDF…' : 'Скачать PDF-отчёт'}
              </AppText>
              <AppText variant="caption" color="rgba(255,255,255,0.5)">
                итоговый расчёт · отправить друзьям
              </AppText>
            </View>
            <Ionicons name="share-outline" size={18} color={palette.lime} />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              if (participants.length === 0) {
                setParticipantVisible(true);
              } else {
                setExpenseFormVisible(true);
              }
            }}
            style={({ pressed }) => [styles.addBar, pressed && { opacity: 0.9 }]}>
            <View style={styles.addBarIcon}>
              <Ionicons name={participants.length === 0 ? 'person-add' : 'add'} size={22} color={palette.onAccent} />
            </View>
            <View style={styles.addBarText}>
              <AppText variant="bodyStrong" color={palette.white}>
                {participants.length === 0 ? 'Добавить участников' : 'Добавить трату'}
              </AppText>
              <AppText variant="caption" color="rgba(255,255,255,0.5)">
                {participants.length === 0
                  ? 'Сначала соберите компанию'
                  : `общий котёл · ${formatCompact(total)}`}
              </AppText>
            </View>
            <Ionicons name="arrow-forward" size={18} color={palette.lime} />
          </Pressable>
        )}
      </View>

      <ExpenseFormSheet
        visible={expenseFormVisible}
        onClose={() => setExpenseFormVisible(false)}
        participants={participants}
        profiles={profiles}
        defaultPayer={currentProfile?.id}
        onSubmit={(input) => addExpense(trip.id, input)}
      />

      <ParticipantSheet
        visible={participantVisible}
        onClose={() => setParticipantVisible(false)}
        participants={participants}
        profiles={profiles}
        expenses={tripDetails.expenses}
        currentProfile={currentProfile}
        onAdd={(profileId) => addParticipant(trip.id, profileId)}
        onRemove={(profileId) => removeParticipant(trip.id, profileId)}
      />

      <ExpenseDetailSheet
        expense={selectedExpense}
        profiles={profiles}
        onClose={() => setSelectedExpense(null)}
        onDelete={
          completed
            ? undefined
            : () => {
                setExpenseToDelete(selectedExpense);
                setSelectedExpense(null);
              }
        }
      />

      <ConfirmDialog
        visible={expenseToDelete !== null}
        title="Удалить трату?"
        message={`«${expenseToDelete?.description ?? ''}» исчезнет из расчёта для всех участников.`}
        onCancel={() => setExpenseToDelete(null)}
        onConfirm={() => {
          if (expenseToDelete) deleteExpense(trip.id, expenseToDelete.id);
          setExpenseToDelete(null);
        }}
      />

      <Sheet
        visible={actionsVisible}
        onClose={() => setActionsVisible(false)}
        title={trip.name}
        subtitle={completed ? 'Завершённая поездка' : 'Управление поездкой'}>
        <View style={styles.actionsList}>
          {completed ? (
            <>
              <SheetAction
                icon="document-text-outline"
                label="Скачать PDF-отчёт"
                description="Итоговый расчёт, балансы и все траты"
                onPress={exportFromActions}
              />
              <View style={styles.actionDivider} />
              <SheetAction
                icon="share-outline"
                label="Поделиться расчётом"
                description="Отправить план переводов текстом"
                onPress={() => {
                  setActionsVisible(false);
                  void sharePlan();
                }}
              />
              <View style={styles.actionDivider} />
              <SheetAction
                icon="refresh-outline"
                label="Открыть снова"
                description="Вернуть поездку в активные и продолжить траты"
                onPress={() => {
                  setActionsVisible(false);
                  reopenTrip(trip.id);
                }}
              />
            </>
          ) : (
            <>
              <SheetAction
                icon="create-outline"
                label="Редактировать поездку"
                description="Название, направление и эмодзи"
                onPress={() => {
                  setActionsVisible(false);
                  setEditVisible(true);
                }}
              />
              <View style={styles.actionDivider} />
              <SheetAction
                icon="checkmark-done-circle-outline"
                label="Завершить поездку"
                description="Зафиксировать расчёт и получить PDF"
                onPress={() => {
                  setActionsVisible(false);
                  setCompleteVisible(true);
                }}
              />
              <View style={styles.actionDivider} />
              <SheetAction
                icon="document-text-outline"
                label="Скачать PDF-отчёт"
                description="Итоговый расчёт, балансы и все траты"
                onPress={exportFromActions}
              />
              <View style={styles.actionDivider} />
              <SheetAction
                icon="share-outline"
                label="Поделиться расчётом"
                description="Отправить план переводов текстом"
                onPress={() => {
                  setActionsVisible(false);
                  void sharePlan();
                }}
              />
            </>
          )}
          <View style={styles.actionDivider} />
          <SheetAction
            icon={isOwner ? 'trash-outline' : 'exit-outline'}
            label={isOwner ? 'Удалить поездку' : 'Покинуть поездку'}
            description={
              isOwner ? 'Участники и траты тоже удалятся' : 'Поездка останется у остальных участников'
            }
            destructive
            onPress={() => {
              setActionsVisible(false);
              setDeleteTripVisible(true);
            }}
          />
        </View>
      </Sheet>

      <ConfirmDialog
        visible={completeVisible}
        title="Завершить поездку?"
        message="Расчёт зафиксируется, а траты и участники станут недоступны для изменений. Отчёт можно будет скачать в PDF, а поездку — открыть снова."
        confirmLabel="Завершить"
        cancelLabel="Отмена"
        destructive={false}
        onCancel={() => setCompleteVisible(false)}
        onConfirm={() => {
          completeTrip(trip.id);
          setCompleteVisible(false);
        }}
      />

      <TripFormSheet
        visible={editVisible}
        initial={trip}
        onClose={() => setEditVisible(false)}
        onSubmit={(values) => {
          updateTrip(trip.id, values);
          setEditVisible(false);
        }}
      />

      <ConfirmDialog
        visible={deleteTripVisible}
        title={isOwner ? 'Удалить поездку?' : 'Покинуть поездку?'}
        message={
          isOwner
            ? `«${trip.name}» и все траты внутри будут удалены безвозвратно.`
            : `«${trip.name}» и её траты останутся у остальных участников, а у вас поездка исчезнет из списка.`
        }
        confirmLabel={isOwner ? 'Удалить' : 'Покинуть'}
        onCancel={() => setDeleteTripVisible(false)}
        onConfirm={handleDeleteTrip}
      />
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.canvas,
  },
  notFound: {
    flex: 1,
    backgroundColor: palette.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  notFoundIcon: {
    width: 62,
    height: 62,
    borderRadius: 22,
    backgroundColor: palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  notFoundText: {
    textAlign: 'center',
    maxWidth: 280,
    marginBottom: 8,
  },
  scrollContent: {
    paddingHorizontal: Layout.gutter,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  topBarCenter: {
    flex: 1,
    alignItems: 'center',
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginBottom: 20,
  },
  emojiTile: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 27,
    lineHeight: 34,
  },
  titleText: {
    flex: 1,
    gap: 3,
  },
  titleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  archivedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: palette.lime,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  archiveNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginTop: 18,
    backgroundColor: palette.surfaceMuted,
    borderRadius: Radii.lg,
    padding: 14,
  },
  archiveIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archiveText: {
    flex: 1,
    gap: 1,
  },
  archiveCaption: {
    lineHeight: 16,
  },
  tripName: {
    fontSize: 29,
    lineHeight: 34,
  },
  hero: {
    borderRadius: Radii.xl,
    padding: 18,
    overflow: 'hidden',
    gap: 0,
  },
  heroGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    right: -80,
    top: -70,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroTopCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 14,
  },
  heroChartCompact: {
    alignSelf: 'center',
  },
  heroAmountBlock: {
    flex: 1,
    gap: 3,
  },
  heroAmount: {
    fontFamily: Fonts.extrabold,
    fontSize: 31,
    lineHeight: 37,
    letterSpacing: -1.4,
    color: palette.white,
    fontVariant: ['tabular-nums'],
    marginBottom: 2,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginTop: 16,
    marginBottom: 12,
  },
  legendContent: {
    gap: 7,
    paddingRight: 2,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  legendChipActive: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.18)',
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendValue: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: 14,
    marginTop: 24,
  },
  membersContent: {
    gap: 9,
    paddingRight: 2,
  },
  memberCard: {
    width: 138,
    backgroundColor: palette.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: palette.line,
    padding: 12,
    gap: 2,
  },
  memberCardMe: {
    backgroundColor: palette.limeSoft,
    borderColor: palette.limeDeep,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  mePill: {
    backgroundColor: palette.lime,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  memberName: {
    fontSize: 14,
  },
  expensesCard: {
    paddingHorizontal: 16,
  },
  expenseDivider: {
    height: 1,
    backgroundColor: palette.line,
    marginLeft: 56,
  },
  expensesHint: {
    textAlign: 'center',
    marginTop: 2,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Layout.gutter,
    paddingTop: 10,
    backgroundColor: palette.canvas,
    borderTopWidth: 1,
    borderTopColor: palette.line,
    alignItems: 'center',
  },
  addBar: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    height: 60,
    backgroundColor: palette.forest,
    borderRadius: Radii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingRight: 18,
    shadowColor: '#0C1510',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  addBarIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBarText: {
    flex: 1,
    gap: 0,
  },
  actionsList: {
    backgroundColor: palette.surfaceMuted,
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  actionDivider: {
    height: 1,
    backgroundColor: palette.line,
    marginLeft: 54,
  },
  reportError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: palette.coralSoft,
    borderRadius: Radii.md,
    padding: 11,
  },
  reportErrorText: {
    flex: 1,
    lineHeight: 16,
  },
  reportErrorBanner: {
    marginTop: 14,
  },
});
