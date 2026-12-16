import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import {
  Profile,
  Trip,
  TripDetails,
  expenseShare,
  formatPhone,
  profileById,
  profileName,
} from '@/data/storage';
import { computeBalances, minimizeDebts, tripTotal } from '@/lib/debts';
import { formatMoney } from '@/lib/money';

export type ReportResult = { ok: true } | { ok: false; error: string };

type ReportInput = {
  trip: Trip;
  details: TripDetails;
  profiles: Profile[];
  generatedBy?: Profile | null;
};

const CATEGORY_LABELS: Record<string, string> = {
  food: 'Еда',
  transport: 'Транспорт',
  stay: 'Жильё',
  activity: 'Досуг',
  other: 'Другое',
};

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDate = (value?: number) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
};

const memberContact = (profileId: string, profiles: Profile[]) => {
  const profile = profileById(profiles, profileId);
  if (!profile) return '';
  const username = profile.username ? `@${profile.username}` : '';
  const phone = profile.phone ? formatPhone(profile.phone) : '';
  return [username, phone].filter(Boolean).join(' · ');
};

export function buildTripReportHtml({ trip, details, profiles, generatedBy }: ReportInput) {
  const total = tripTotal(details);
  const balances = computeBalances(details.participants, details.expenses);
  const settlements = minimizeDebts(balances);
  const expenses = [...details.expenses].sort((a, b) => (a.date ?? a.id) - (b.date ?? b.id));
  const finishedAt = trip.completedAt ? formatDate(trip.completedAt) : formatDate(Date.now());
  const dateLabel = trip.completedAt ? `завершена ${finishedAt}` : `отчёт от ${finishedAt}`;

  const memberRows = balances
    .map((member) => {
      const memberName = profileName(profiles, member.id);
      const contact = memberContact(member.id, profiles);
      const netClass = member.net > 0.01 ? 'pos' : member.net < -0.01 ? 'neg' : 'zero';
      const netLabel =
        member.net > 0.01
          ? `+${formatMoney(member.net)}`
          : member.net < -0.01
            ? `−${formatMoney(-member.net)}`
            : 'в расчёте';
      return `
        <tr>
          <td>
            <div class="person">${escapeHtml(memberName)}</div>
            ${contact ? `<div class="contact">${escapeHtml(contact)}</div>` : ''}
          </td>
          <td class="num">${escapeHtml(formatMoney(member.paid))}</td>
          <td class="num">${escapeHtml(formatMoney(member.share))}</td>
          <td class="num ${netClass}">${escapeHtml(netLabel)}</td>
        </tr>`;
    })
    .join('');

  const settlementRows = settlements.length
    ? settlements
        .map(
          (settlement) => `
        <li>
          <span class="settle-people">${escapeHtml(profileName(profiles, settlement.fromId))} → ${escapeHtml(profileName(profiles, settlement.toId))}</span>
          <span class="settle-amount">${escapeHtml(formatMoney(settlement.amount))}</span>
        </li>`,
        )
        .join('')
    : '<li class="settled">Все долги закрыты — никто никому не должен.</li>';

  const expenseRows = expenses
    .map((expense) => {
      const participants = Array.isArray(expense.participants) ? expense.participants : [];
      const share = participants.length > 0 ? expenseShare(expense) : 0;
      const category = CATEGORY_LABELS[expense.category ?? 'other'] ?? 'Другое';
      return `
        <tr>
          <td>${escapeHtml(formatDate(expense.date))}</td>
          <td>
            <div class="expense-name">${escapeHtml(expense.description || 'Без описания')}</div>
            <div class="contact">${escapeHtml(category)}</div>
          </td>
          <td>${escapeHtml(expense.payer ? profileName(profiles, expense.payer) : '—')}</td>
          <td class="num">${escapeHtml(formatMoney(expense.amount))}</td>
          <td class="num">${participants.length} · ${escapeHtml(formatMoney(share))}</td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(trip.name)} · отчёт Splitly</title>
  <style>
    @page { margin: 28px; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      color: #111614;
      margin: 0;
      padding: 0 4px;
      font-size: 12px;
      line-height: 1.5;
      background: #FFFFFF;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 22px;
    }
    .brand-mark {
      width: 26px;
      height: 26px;
      border-radius: 9px;
      background: #0E2018;
      color: #D8F26B;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
    }
    .brand-name {
      font-weight: 800;
      letter-spacing: -0.4px;
      font-size: 17px;
    }
    .brand-note {
      margin-left: auto;
      color: #6B716E;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1.2px;
    }
    h1 {
      font-size: 30px;
      letter-spacing: -1.2px;
      line-height: 1.1;
      margin: 0 0 6px;
    }
    .sub {
      color: #6B716E;
      margin: 0 0 20px;
    }
    .summary {
      display: flex;
      border-radius: 16px;
      background: #F0EDE5;
      padding: 16px 18px;
      margin-bottom: 24px;
      gap: 18px;
    }
    .summary-block { flex: 1; }
    .summary-label {
      color: #6B716E;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 3px;
    }
    .summary-value {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.8px;
    }
    .summary-value.small {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: -0.2px;
      padding-top: 4px;
    }
    h2 {
      font-size: 15px;
      letter-spacing: -0.3px;
      margin: 26px 0 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      text-align: left;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.9px;
      color: #6B716E;
      border-bottom: 1px solid #DAD5C8;
      padding: 7px 8px;
    }
    td {
      padding: 9px 8px;
      border-bottom: 1px solid #ECE8DE;
      vertical-align: top;
    }
    .num { text-align: right; white-space: nowrap; }
    .person { font-weight: 700; }
    .contact { color: #6B716E; font-size: 10px; margin-top: 1px; }
    .pos { color: #1F9D6B; font-weight: 700; }
    .neg { color: #D45C44; font-weight: 700; }
    .zero { color: #6B716E; }
    ul.settlements {
      list-style: none;
      margin: 0;
      padding: 0;
      border-radius: 14px;
      background: #F0EDE5;
      overflow: hidden;
    }
    ul.settlements li {
      display: flex;
      justify-content: space-between;
      gap: 14px;
      padding: 11px 14px;
      border-bottom: 1px solid #E2DDD1;
    }
    ul.settlements li:last-child { border-bottom: none; }
    .settle-people { font-weight: 700; }
    .settle-amount { font-weight: 800; white-space: nowrap; }
    .settled { color: #6B716E; }
    .expense-name { font-weight: 600; }
    .footer {
      margin-top: 30px;
      padding-top: 12px;
      border-top: 1px solid #DAD5C8;
      color: #6B716E;
      font-size: 10px;
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
  </style>
</head>
<body>
  <div class="brand">
    <div class="brand-mark">S</div>
    <div class="brand-name">splitly</div>
    <div class="brand-note">отчёт о поездке</div>
  </div>

  <h1>${escapeHtml(trip.name)}</h1>
  <p class="sub">
    ${escapeHtml(trip.destination || 'Поездка')} · ${escapeHtml(dateLabel)}
  </p>

  <div class="summary">
    <div class="summary-block">
      <div class="summary-label">Всего потрачено</div>
      <div class="summary-value">${escapeHtml(formatMoney(total))}</div>
    </div>
    <div class="summary-block">
      <div class="summary-label">Участники</div>
      <div class="summary-value small">${details.participants.length} чел.</div>
    </div>
    <div class="summary-block">
      <div class="summary-label">Трат</div>
      <div class="summary-value small">${expenses.length}</div>
    </div>
    <div class="summary-block">
      <div class="summary-label">Переводов</div>
      <div class="summary-value small">${settlements.length}</div>
    </div>
  </div>

  <h2>Итоговый расчёт</h2>
  <ul class="settlements">${settlementRows}</ul>

  <h2>Балансы участников</h2>
  <table>
    <thead>
      <tr>
        <th>Участник</th>
        <th class="num">Оплатил</th>
        <th class="num">Доля</th>
        <th class="num">Баланс</th>
      </tr>
    </thead>
    <tbody>${memberRows || '<tr><td colspan="4" class="zero">Участников пока нет</td></tr>'}</tbody>
  </table>

  <h2>Все траты</h2>
  <table>
    <thead>
      <tr>
        <th>Дата</th>
        <th>Описание</th>
        <th>Платил</th>
        <th class="num">Сумма</th>
        <th class="num">Делили</th>
      </tr>
    </thead>
    <tbody>${expenseRows || '<tr><td colspan="5" class="zero">Трат пока нет</td></tr>'}</tbody>
  </table>

  <div class="footer">
    <span>Сформировано в Splitly${generatedBy ? ` · ${escapeHtml(generatedBy.name)}` : ''}</span>
    <span>${escapeHtml(formatDate(Date.now()))}</span>
  </div>
</body>
</html>`;
}

const describeError = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'unknown error';
};

const isPrintCancelled = (error: unknown) =>
  /Printing did not complete|PrintIncompleteException/i.test(describeError(error));

const logReportError = (stage: string, error: unknown) => {
  console.warn(`[Splitly] ${stage}:`, describeError(error));
};

async function createPdfFile(html: string): Promise<string | null> {
  try {
    const file = await Print.printToFileAsync({ html });
    return file.uri;
  } catch (error) {
    logReportError('pdf generation failed', error);
  }

  // UIMarkupTextPrintFormatter avoids the WKWebView renderer on iOS. The report
  // has no images, so it is a useful last resort if the WebView render fails.
  if (Platform.OS === 'ios') {
    try {
      const file = await Print.printToFileAsync({ html, useMarkupFormatter: true });
      return file.uri;
    } catch (error) {
      logReportError('markup pdf generation failed', error);
    }
  }

  return null;
}

/**
 * Opens the system print dialog. On both platforms it can save the same HTML
 * as a PDF, so it doubles as a fallback when file sharing is unavailable.
 */
async function printHtml(html: string): Promise<boolean> {
  try {
    await Print.printAsync({ html });
    return true;
  } catch (error) {
    if (isPrintCancelled(error)) return true;
    logReportError('print dialog failed', error);
  }

  if (Platform.OS === 'ios') {
    try {
      await Print.printAsync({ html, useMarkupFormatter: true });
      return true;
    } catch (error) {
      if (isPrintCancelled(error)) return true;
      logReportError('markup print dialog failed', error);
    }
  }

  return false;
}

let reportInFlight = false;

/**
 * Native: renders a PDF file and opens the system share sheet so it can be sent
 * to anyone. If the file cannot be created or the share sheet fails, falls back
 * to the system print dialog, which can also save the report as PDF.
 * Web: opens the report in a new tab and triggers the browser print dialog.
 */
export async function shareTripReport(input: ReportInput): Promise<ReportResult> {
  if (reportInFlight) {
    return { ok: false, error: 'Отчёт уже формируется. Подождите немного.' };
  }
  reportInFlight = true;

  try {
    let html: string;
    try {
      html = buildTripReportHtml(input);
    } catch (error) {
      logReportError('report build failed', error);
      return { ok: false, error: 'Не удалось собрать отчёт. Попробуйте ещё раз.' };
    }

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') {
        return { ok: false, error: 'Печать доступна только в браузере.' };
      }
      const reportWindow = window.open('', '_blank');
      if (!reportWindow) {
        return {
          ok: false,
          error: 'Браузер заблокировал окно отчёта. Разрешите всплывающие окна и попробуйте снова.',
        };
      }

      reportWindow.document.open();
      reportWindow.document.write(html);
      reportWindow.document.close();
      reportWindow.focus();
      reportWindow.setTimeout(() => {
        reportWindow.print();
      }, 400);
      return { ok: true };
    }

    const fileUri = await createPdfFile(html);

    if (fileUri) {
      try {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'application/pdf',
            dialogTitle: `Отчёт · ${input.trip.name}`,
            UTI: 'com.adobe.pdf',
          });
          return { ok: true };
        }
        logReportError('share sheet unavailable', 'Sharing.isAvailableAsync() returned false');
      } catch (error) {
        // Some devices reject sharing a freshly written PDF. Try another share
        // path, then the system print dialog which can also save a PDF.
        logReportError('share sheet failed', error);
      }

      if (Platform.OS === 'ios') {
        try {
          await Share.share({
            url: fileUri,
            title: `Отчёт · ${input.trip.name}`,
          });
          return { ok: true };
        } catch (error) {
          logReportError('native share failed', error);
        }
      }
    }

    if (await printHtml(html)) {
      return { ok: true };
    }

    return {
      ok: false,
      error: 'Не удалось открыть PDF. Попробуйте ещё раз — или проверьте, что печать доступна на устройстве.',
    };
  } finally {
    reportInFlight = false;
  }
}
