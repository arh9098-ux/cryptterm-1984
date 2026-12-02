export interface CommandEntry {
  name: string;
  description: string;
  /** Argument placeholder for commands that take arguments, e.g. '<note>'. */
  args?: string;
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
  { name: 'compile',   args: '<note>',  description: 'Compile a note into flashcards' },
  { name: 'stats',                      description: 'Show the study dashboard' },
  { name: 'ls',                         description: 'List notes and decks' },
  { name: 'cat',       args: '<title>', description: 'Print a note to the terminal' },
  { name: 'grep',      args: '<query>', description: 'Search notes and flashcards' },
];
