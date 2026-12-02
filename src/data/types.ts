// ---- Themes ----
export type Theme = 'green' | 'amber' | 'ghost';

export const THEME_COLORS: Record<Theme, string> = {
  green: '#33ff33',
  amber: '#ffb000',
  ghost: '#e6edf3',
} as const;

// ---- Active Module ----
export type ActiveModule = 'terminal' | 'notes' | 'focus' | 'cards' | 'theme' | 'sound' | 'stats';

// ---- Notes ----
export interface Note {
  id: string;        // uuid v4
  title: string;
  body: string;
  tags: string[];
  createdAt: string; // ISO 8601
}

// ---- Focus Timer ----
export interface PomodoroPreset {
  id: string;
  name: string;
  workMinutes: number;
  breakMinutes: number;
}

export interface SessionRecord {
  id: string;
  workMinutes: number;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
}

// ---- Flashcards ----
export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  masteryLevel: number; // 0–5 inclusive
  interval?: number;        // days, integer >= 0
  easeFactor?: number;      // >= 1.3
  repetitions?: number;     // integer >= 0
  nextReviewDate?: string;  // local date YYYY-MM-DD
}

export interface Deck {
  id: string;
  name: string;
  createdAt: string; // ISO 8601
}

// ---- App Settings ----
export interface AppSettings {
  theme: Theme;
  scanlines: boolean;
  audioEnabled: boolean;
}

// ---- Backup Envelope ----
export interface JsonBackup {
  version: 1;
  exportedAt: string; // ISO 8601
  settings: AppSettings;
  notes: Note[];
  presets: PomodoroPreset[];
  sessions: SessionRecord[];
  decks: Deck[];
  flashcards: Flashcard[];
}

// ---- Terminal Output ----
export interface TextSegment {
  text: string;
  highlight: boolean;
}

export interface OutputLine {
  id: string;
  text: string;
  isError?: boolean;
  segments?: TextSegment[];
}

// ---- LocalStorage Key Map ----
// All keys are prefixed with 'ct84_' per Requirement 13.3.
export const STORAGE_KEYS = {
  initialized: 'ct84_initialized',
  theme: 'ct84_theme',
  scanlines: 'ct84_scanlines',
  audio: 'ct84_audio',
  notes: 'ct84_notes',
  presets: 'ct84_presets',
  sessions: 'ct84_sessions',
  decks: 'ct84_decks',
  flashcards: 'ct84_flashcards',
  history: 'ct84_history',
} as const;
