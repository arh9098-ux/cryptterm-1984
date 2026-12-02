import type { Note, Deck, Flashcard, PomodoroPreset } from '../data/types';

// ---------------------------------------------------------------------------
// Starter Notes
// ---------------------------------------------------------------------------

export const STARTER_NOTES: Note[] = [
  {
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    title: 'Big-O Complexity Cheat Sheet',
    body: `# Big-O Complexity Cheat Sheet

## Common Time Complexities

| Notation   | Name         | Example                        |
|------------|--------------|--------------------------------|
| O(1)       | Constant     | Hash table lookup              |
| O(log n)   | Logarithmic  | Binary search                  |
| O(n)       | Linear       | Single loop over array         |
| O(n log n) | Linearithmic | Merge sort, heap sort          |
| O(n²)      | Quadratic    | Nested loops (bubble sort)     |
| O(2^n)     | Exponential  | Recursive Fibonacci (naive)    |

## Space Complexity Reminders

- In-place sorting algorithms use O(1) extra space.
- Recursive calls consume O(depth) stack space.
- Always account for auxiliary data structures.

## Study Tip

Draw the growth curves. Seeing how quickly O(2^n) dwarfs O(n log n)
makes the intuition stick faster than memorizing tables.`,
    tags: ['algorithms', 'big-o', 'complexity', 'cs-fundamentals'],
    createdAt: '2024-11-01T09:00:00.000Z',
  },
  {
    id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
    title: 'Git Workflow Essentials',
    body: `# Git Workflow Essentials

## Daily Commands

\`\`\`
git status          # check working tree state
git add -p          # stage hunks interactively
git commit -m "..."  # commit staged changes
git pull --rebase    # rebase local commits on top of remote
git push             # push to remote
\`\`\`

## Branching Strategy

- **main** — always deployable; never commit directly.
- **feature/<ticket>** — short-lived; squash-merge into main.
- **hotfix/<issue>** — branch from main; merge back immediately.

## Undoing Mistakes

| Situation                  | Command                        |
|----------------------------|--------------------------------|
| Undo last commit (keep)    | \`git reset --soft HEAD~1\`   |
| Discard unstaged changes   | \`git restore <file>\`        |
| Remove file from staging   | \`git restore --staged <file>\`|
| Revert a pushed commit     | \`git revert <sha>\`          |

## Note

Prefer \`git revert\` over \`git reset --hard\` on shared branches
to keep history intact for collaborators.`,
    tags: ['git', 'version-control', 'workflow', 'dev-tools'],
    createdAt: '2024-11-03T14:30:00.000Z',
  },
  {
    id: 'd0e1f2a3-b4c5-4789-8abc-890123456789',
    title: 'Study Skills: Compile Me',
    body: `Turn this note into flashcards: run \`compile Study Skills\`

Active recall :: Testing yourself from memory instead of rereading
Spaced repetition :: Reviewing material at increasing intervals

Q: Why does the Pomodoro technique help?
A: Short focused sprints with breaks reduce fatigue and procrastination.

## Feynman Technique
Explain a concept in plain words as if teaching a beginner, then fill the gaps you find.

## Interleaving
Mix different topics in one session instead of blocking one topic at a time.`,
    tags: ['study', 'learning', 'flashcards'],
    createdAt: '2024-11-05T10:00:00.000Z',
  },
];

// ---------------------------------------------------------------------------
// Starter Deck
// ---------------------------------------------------------------------------

export const STARTER_DECK: Deck = {
  id: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
  name: 'Keyboard Shortcuts',
  createdAt: '2024-11-01T09:00:00.000Z',
};

// ---------------------------------------------------------------------------
// Starter Flashcards
// ---------------------------------------------------------------------------

export const STARTER_FLASHCARDS: Flashcard[] = [
  {
    id: 'd4e5f6a7-b8c9-0123-defa-234567890123',
    deckId: STARTER_DECK.id,
    front: 'What keyboard shortcut opens the command palette in VS Code?',
    back: 'Ctrl + Shift + P (Windows/Linux) or Cmd + Shift + P (macOS)',
    masteryLevel: 0,
  },
  {
    id: 'e5f6a7b8-c9d0-1234-efab-345678901234',
    deckId: STARTER_DECK.id,
    front: 'How do you open a new terminal inside VS Code?',
    back: 'Ctrl + ` (backtick) — toggles the integrated terminal panel.',
    masteryLevel: 0,
  },
  {
    id: 'f6a7b8c9-d0e1-2345-fabc-456789012345',
    deckId: STARTER_DECK.id,
    front: 'What shortcut moves a line of code up or down in VS Code?',
    back: 'Alt + Up Arrow (move up) or Alt + Down Arrow (move down)',
    masteryLevel: 0,
  },
  {
    id: 'a7b8c9d0-e1f2-3456-abcd-567890123456',
    deckId: STARTER_DECK.id,
    front: 'How do you duplicate the current line in VS Code without copying to clipboard?',
    back: 'Shift + Alt + Down Arrow duplicates the line below the cursor.',
    masteryLevel: 0,
  },
  {
    id: 'b8c9d0e1-f2a3-4567-bcde-678901234567',
    deckId: STARTER_DECK.id,
    front: 'What shortcut adds a cursor to the next occurrence of the selected text in VS Code?',
    back: 'Ctrl + D (Windows/Linux) or Cmd + D (macOS) — enables multi-cursor editing.',
    masteryLevel: 0,
  },
];

// ---------------------------------------------------------------------------
// Starter Pomodoro Preset
// ---------------------------------------------------------------------------

export const STARTER_PRESET: PomodoroPreset = {
  id: 'c9d0e1f2-a3b4-5678-cdef-789012345678',
  name: 'Classic 25/5',
  workMinutes: 25,
  breakMinutes: 5,
};
