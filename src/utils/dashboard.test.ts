import { describe, expect, it } from 'vitest';
import type { Flashcard, SessionRecord } from '../data/types';
import { buildDashboard, renderDashboard } from './dashboard';

// Timestamps have no zone suffix, so they parse as local time on any machine.
const TODAY = '2025-03-10';
const WINDOW = [
  '2025-03-04',
  '2025-03-05',
  '2025-03-06',
  '2025-03-07',
  '2025-03-08',
  '2025-03-09',
  '2025-03-10',
];

function session(id: string, localDateTime: string, workMinutes: number): SessionRecord {
  return { id, workMinutes, startTime: localDateTime, endTime: localDateTime };
}

function card(id: string, masteryLevel: number, nextReviewDate?: string): Flashcard {
  return { id, deckId: 'd1', front: 'f', back: 'b', masteryLevel, nextReviewDate };
}

const BAR_RE = /^[#.]{20}$/;

/** Extracts the 20-char bar tokens from rendered lines. */
function barsIn(lines: string[]): string[] {
  const bars: string[] = [];
  for (const line of lines) {
    for (const token of line.split(/\s+/)) {
      if (/^[#.]{10,}$/.test(token)) bars.push(token);
    }
  }
  return bars;
}

describe('buildDashboard focus window', () => {
  it('returns 7 days ending on today, oldest first', () => {
    const model = buildDashboard([], [], TODAY);
    expect(model.focusBars.map((b) => b.date)).toEqual(WINDOW);
  });

  it('sums session minutes per local day', () => {
    const sessions = [
      session('a', '2025-03-10T08:00:00', 25),
      session('b', '2025-03-10T20:30:00', 15),
      session('c', '2025-03-08T12:00:00', 50),
      session('d', '2025-03-04T00:30:00', 10),
    ];
    const model = buildDashboard(sessions, [], TODAY);
    const byDate = Object.fromEntries(model.focusBars.map((b) => [b.date, b.minutes]));
    expect(byDate['2025-03-10']).toBe(40);
    expect(byDate['2025-03-08']).toBe(50);
    expect(byDate['2025-03-04']).toBe(10);
    expect(byDate['2025-03-05']).toBe(0);
    expect(model.hasFocusData).toBe(true);
  });

  it('ignores sessions outside the 7-day window', () => {
    const sessions = [
      session('old', '2025-03-03T23:59:00', 99),
      session('future', '2025-03-11T00:01:00', 99),
      session('in', '2025-03-06T10:00:00', 20),
    ];
    const model = buildDashboard(sessions, [], TODAY);
    expect(model.focusBars.reduce((n, b) => n + b.minutes, 0)).toBe(20);
  });

  it('scales the largest day to 20 and floors non-zero values at 1', () => {
    const sessions = [
      session('big', '2025-03-10T09:00:00', 1000),
      session('tiny', '2025-03-09T09:00:00', 1),
      session('half', '2025-03-08T09:00:00', 500),
    ];
    const model = buildDashboard(sessions, [], TODAY);
    const byDate = Object.fromEntries(model.focusBars.map((b) => [b.date, b.filled]));
    expect(byDate['2025-03-10']).toBe(20);
    expect(byDate['2025-03-08']).toBe(10);
    expect(byDate['2025-03-09']).toBe(1);
    expect(byDate['2025-03-07']).toBe(0);
  });
});

describe('buildDashboard cards', () => {
  const cards = [
    card('1', 0), // no review date: due
    card('2', 1, '2025-03-10'), // due today
    card('3', 2, '2025-03-09'), // overdue
    card('4', 2, '2025-03-01'), // overdue
    card('5', 5, '2025-03-11'), // future
    card('6', 3, '2025-04-01'), // future
  ];

  it('counts due, overdue and total', () => {
    const model = buildDashboard([], cards, TODAY);
    expect(model.dueToday).toBe(4);
    expect(model.overdue).toBe(2);
    expect(model.totalCards).toBe(6);
    expect(model.hasCards).toBe(true);
  });

  it('mastery counts sum to the total card count', () => {
    const model = buildDashboard([], cards, TODAY);
    expect(model.masteryBars.map((b) => b.level)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(model.masteryBars.map((b) => b.count)).toEqual([1, 1, 2, 1, 0, 1]);
    expect(model.masteryBars.reduce((n, b) => n + b.count, 0)).toBe(model.totalCards);
  });

  it('mastery sum equals total for varied sizes', () => {
    for (let n = 0; n <= 30; n++) {
      const many = Array.from({ length: n }, (_, i) => card(String(i), i % 6));
      const model = buildDashboard([], many, TODAY);
      expect(model.masteryBars.reduce((s, b) => s + b.count, 0)).toBe(n);
      expect(model.totalCards).toBe(n);
    }
  });
});

describe('renderDashboard', () => {
  it('renders every bar as exactly 20 chars of # and .', () => {
    const sessions = [
      session('a', '2025-03-10T09:00:00', 90),
      session('b', '2025-03-07T09:00:00', 1),
    ];
    const cards = [card('1', 0), card('2', 0), card('3', 0), card('4', 5, '2025-03-01')];
    const lines = renderDashboard(buildDashboard(sessions, cards, TODAY));
    const bars = barsIn(lines);
    expect(bars).toHaveLength(7 + 6);
    for (const b of bars) expect(b).toMatch(BAR_RE);
  });

  it('shows at least one # for every non-zero value', () => {
    const sessions = [
      session('a', '2025-03-10T09:00:00', 10000),
      session('b', '2025-03-09T09:00:00', 1),
    ];
    const cards = [
      ...Array.from({ length: 100 }, (_, i) => card(`x${i}`, 0)),
      card('y', 5),
    ];
    const model = buildDashboard(sessions, cards, TODAY);
    const lines = renderDashboard(model);
    const focusLines = lines.filter((l) => /^\d{4}-\d{2}-\d{2} /.test(l));
    const masteryLines = lines.filter((l) => /^L\d /.test(l));
    expect(focusLines).toHaveLength(7);
    expect(masteryLines).toHaveLength(6);
    for (const line of [...focusLines, ...masteryLines]) {
      const bar = barsIn([line])[0];
      const value = Number(line.trim().split(/\s+/).pop()!.replace('m', ''));
      if (value > 0) expect(bar).toContain('#');
      else expect(bar).not.toContain('#');
    }
  });

  it('renders the focus empty state when there are no sessions', () => {
    const lines = renderDashboard(buildDashboard([], [card('1', 0)], TODAY));
    expect(lines).toContain('NO FOCUS SESSIONS RECORDED');
    expect(lines.some((l) => /^\d{4}-\d{2}-\d{2} /.test(l))).toBe(false);
  });

  it('renders the cards empty state with zero due counts', () => {
    const lines = renderDashboard(
      buildDashboard([session('a', '2025-03-10T09:00:00', 25)], [], TODAY),
    );
    expect(lines).toContain('NO CARDS IN ANY DECK');
    expect(lines.some((l) => /^L\d /.test(l))).toBe(false);
    expect(lines.some((l) => /Due today:\s+0$/.test(l))).toBe(true);
    expect(lines.some((l) => /Overdue:\s+0$/.test(l))).toBe(true);
    expect(lines.some((l) => /Total:\s+0$/.test(l))).toBe(true);
  });

  it('renders due, overdue and total counts', () => {
    const cards = [card('1', 0), card('2', 1, '2025-03-05'), card('3', 2, '2025-04-01')];
    const lines = renderDashboard(buildDashboard([], cards, TODAY));
    expect(lines.some((l) => /Due today:\s+2$/.test(l))).toBe(true);
    expect(lines.some((l) => /Overdue:\s+1$/.test(l))).toBe(true);
    expect(lines.some((l) => /Total:\s+3$/.test(l))).toBe(true);
  });

  it('renders both empty states together', () => {
    const lines = renderDashboard(buildDashboard([], [], TODAY));
    expect(lines).toContain('NO FOCUS SESSIONS RECORDED');
    expect(lines).toContain('NO CARDS IN ANY DECK');
  });
});
