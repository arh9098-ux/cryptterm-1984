export interface CommandEntry {
  name: string;
  description: string;
}

export const COMMAND_LIST: CommandEntry[] = [
  { name: 'notes',     description: 'Open the Study Notes module' },
  { name: 'focus',     description: 'Open the Pomodoro Focus Timer' },
  { name: 'cards',     description: 'Open the Flashcard Trainer' },
  { name: 'theme',     description: 'Open the Theme Selector' },
  { name: 'sound',     description: 'Toggle retro audio on/off' },
  { name: 'help',      description: 'List all available commands' },
  { name: 'scanlines', description: 'Toggle CRT scanline overlay on/off' },
  { name: 'export',    description: 'Export all data as a JSON backup file' },
  { name: 'import',    description: 'Restore data from a JSON backup file' },
  { name: 'clear',     description: 'Clear the terminal output' },
];
