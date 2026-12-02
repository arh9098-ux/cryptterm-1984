import type { Flashcard, SessionRecord } from '../data/types';
import { isDue, isOverdue } from './dueFilter';
import { addDays } from './sm2';

/**
 * ASCII dashboard builder and renderer. Pure and deterministic: `today` is a
 * local YYYY-MM-DD string supplied by the caller and the clock is never read.
 */

export const BAR_WIDTH = 20;
const FOCUS_DAYS = 7;

export type MasteryLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface DashboardModel {
  focusBars: { date: string; minutes: number; filled: number }[]; // 7 entries, oldest first
  masteryBars: { level: MasteryLevel; count: number; filled: number }[];
  dueToday: number;
  overdue: number;
  totalCards: number;
  hasFocusData: boolean;
  hasCards: boolean;
}

/** round(value / max * 20), at least 1 for non-zero values, 0 when max is 0. */
function scaleBar(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  const filled = Math.round((value / max) * BAR_WIDTH);
  return Math.min(BAR_WIDTH, Math.max(1, filled));
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local calendar date (YYYY-MM-DD) of an ISO timestamp, or null if unparsable. */
function localDateOf(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function masteryOf(card: Flashcard): MasteryLevel {
  const raw = Number(card.masteryLevel);
  if (Number.isNaN(raw)) return 0;
  return Math.min(5, Math.max(0, Math.round(raw))) as MasteryLevel;
}

export function buildDashboard(
  sessions: SessionRecord[],
  cards: Flashcard[],
  today: string,
): DashboardModel {
  const dates: string[] = [];
  for (let i = FOCUS_DAYS - 1; i >= 0; i--) dates.push(addDays(today, -i));

  const minutesByDate = new Map<string, number>(dates.map((d) => [d, 0]));
  for (const s of sessions) {
    const date = localDateOf(s.startTime);
    if (date !== null && minutesByDate.has(date)) {
      minutesByDate.set(date, (minutesByDate.get(date) ?? 0) + s.workMinutes);
    }
  }
  const maxMinutes = Math.max(0, ...dates.map((d) => minutesByDate.get(d) ?? 0));
  const focusBars = dates.map((date) => {
    const minutes = minutesByDate.get(date) ?? 0;
    return { date, minutes, filled: scaleBar(minutes, maxMinutes) };
  });

  const counts = [0, 0, 0, 0, 0, 0];
  for (const card of cards) counts[masteryOf(card)] += 1;
  const maxCount = Math.max(0, ...counts);
  const masteryBars = counts.map((count, level) => ({
    level: level as MasteryLevel,
    count,
    filled: scaleBar(count, maxCount),
  }));

  return {
    focusBars,
    masteryBars,
    dueToday: cards.filter((c) => isDue(c, today)).length,
    overdue: cards.filter((c) => isOverdue(c, today)).length,
    totalCards: cards.length,
    hasFocusData: sessions.length > 0,
    hasCards: cards.length > 0,
  };
}

function bar(filled: number): string {
  return '#'.repeat(filled) + '.'.repeat(BAR_WIDTH - filled);
}

export function renderDashboard(model: DashboardModel): string[] {
  const lines: string[] = ['[ STATS DASHBOARD ]', '', 'FOCUS ACTIVITY (last 7 days)'];

  if (!model.hasFocusData) {
    lines.push('NO FOCUS SESSIONS RECORDED');
  } else {
    for (const b of model.focusBars) {
      lines.push(`${b.date}  ${bar(b.filled)}  ${b.minutes}m`);
    }
  }

  lines.push('', 'MASTERY LEVELS');
  if (!model.hasCards) {
    lines.push('NO CARDS IN ANY DECK');
  } else {
    for (const b of model.masteryBars) {
      lines.push(`L${b.level}  ${bar(b.filled)}  ${b.count}`);
    }
  }

  const due = model.hasCards ? model.dueToday : 0;
  const overdue = model.hasCards ? model.overdue : 0;
  const total = model.hasCards ? model.totalCards : 0;
  lines.push(
    '',
    'DUE CARDS',
    `Due today:  ${due}`,
    `Overdue:    ${overdue}`,
    `Total:      ${total}`,
  );

  return lines;
}
