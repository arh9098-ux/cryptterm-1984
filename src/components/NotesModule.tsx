import { useState, useEffect, useRef } from 'react';
import { createNote, deleteNote, updateNote, searchNotes } from '../utils/noteUtils';
import { exportNoteAsMarkdown } from '../utils/exportImport';
import { readJson } from '../utils/storage';
import { STORAGE_KEYS } from '../data/types';
import type { Note, Theme } from '../data/types';

interface NotesModuleProps {
  theme: Theme;
  onClose: () => void;
  onCompile?: (noteId: string) => void;
}

type NotesView = 'list' | 'edit' | 'new' | 'search';

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export default function NotesModule({ onClose, onCompile }: NotesModuleProps) {
  const [view, setView] = useState<NotesView>('list');
  const [compileError, setCompileError] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  // Edit view state
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editTitleError, setEditTitleError] = useState(false);
  const editTitleRef = useRef<HTMLInputElement>(null);

  // Search view state
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // New-note form state
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newTags, setNewTags] = useState('');
  const [titleError, setTitleError] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);

  function loadNotes() {
    setNotes(readJson<Note[]>(STORAGE_KEYS.notes, []));
  }

  useEffect(() => {
    loadNotes();
  }, []);

  // Clear the list-view compile error whenever the view changes
  useEffect(() => {
    setCompileError(false);
  }, [view]);

  // Focus the title input whenever the new-note view becomes active
  useEffect(() => {
    if (view === 'new') {
      setNewTitle('');
      setNewBody('');
      setNewTags('');
      setTitleError(false);
      setTimeout(() => titleRef.current?.focus(), 0);
    }
  }, [view]);

  // Load selected note into edit form when entering the edit view
  useEffect(() => {
    if (view === 'edit' && selectedNote) {
      setEditTitle(selectedNote.title);
      setEditBody(selectedNote.body);
      setEditTags(selectedNote.tags.join(', '));
      setEditTitleError(false);
      setTimeout(() => editTitleRef.current?.focus(), 0);
    }
  }, [view, selectedNote?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus and clear search input when entering search view
  useEffect(() => {
    if (view === 'search') {
      setSearchQuery('');
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [view]);

  function handleDelete(id: string) {
    deleteNote(id);
    loadNotes();
  }

  function handleEdit(note: Note) {
    setSelectedNote(note);
    setView('edit');
  }

  function handleSaveNew() {
    if (!newTitle.trim()) {
      setTitleError(true);
      titleRef.current?.focus();
      return;
    }
    createNote({
      title: newTitle.trim(),
      body: newBody,
      tags: newTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    });
    loadNotes();
    setView('list');
  }

  // ---- Views ----

  if (view === 'edit') {
    if (!selectedNote) {
      setView('list');
      return null;
    }

    function handleSaveEdit() {
      if (!editTitle.trim()) {
        setEditTitleError(true);
        editTitleRef.current?.focus();
        return;
      }
      updateNote(selectedNote!.id, {
        title: editTitle.trim(),
        body: editBody,
        tags: editTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      loadNotes();
      setView('list');
    }

    return (
      <div className="notes-module">
        <div className="notes-module__header">[ EDIT NOTE ]</div>

        <div className="notes-module__form">
          <label className="notes-module__label" htmlFor="edit-title">
            Title
            {editTitleError && (
              <span className="notes-module__error"> — title is required</span>
            )}
          </label>
          <input
            id="edit-title"
            ref={editTitleRef}
            className="notes-module__input"
            type="text"
            value={editTitle}
            onChange={(e) => {
              setEditTitle(e.target.value);
              if (e.target.value.trim()) setEditTitleError(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            autoComplete="off"
            spellCheck={false}
          />

          <label className="notes-module__label" htmlFor="edit-body">
            Body
          </label>
          <textarea
            id="edit-body"
            className="notes-module__textarea"
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            rows={10}
            spellCheck={false}
          />

          <label className="notes-module__label" htmlFor="edit-tags">
            Tags <span className="notes-module__hint">(comma-separated)</span>
          </label>
          <input
            id="edit-tags"
            className="notes-module__input"
            type="text"
            value={editTags}
            onChange={(e) => setEditTags(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <div className="notes-module__actions">
          <button className="notes-module__btn" onClick={handleSaveEdit}>
            [Save]
          </button>
          <button
            className="notes-module__btn"
            onClick={() => exportNoteAsMarkdown(selectedNote!)}
          >
            [Export .md]
          </button>
          <button
            className="notes-module__btn"
            onClick={() => onCompile?.(selectedNote!.id)}
          >
            [C] Compile
          </button>
          <button className="notes-module__btn" onClick={() => setView('list')}>
            [Cancel]
          </button>
        </div>
      </div>
    );
  }

  if (view === 'search') {
    const results = searchQuery.trim()
      ? searchNotes(notes, searchQuery)
      : notes;

    return (
      <div className="notes-module">
        <div className="notes-module__header">[ SEARCH NOTES ]</div>

        <div className="notes-module__form">
          <label className="notes-module__label" htmlFor="search-query">
            Query
          </label>
          <input
            id="search-query"
            ref={searchInputRef}
            className="notes-module__input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            placeholder="Type to filter notes..."
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <div className="notes-module__list">
          {notes.length === 0 ? (
            <div className="notes-module__empty">No notes to search.</div>
          ) : results.length === 0 ? (
            <div className="notes-module__empty">No notes match &quot;{searchQuery}&quot;.</div>
          ) : (
            results.map((note) => (
              <div key={note.id} className="notes-module__item">
                <div className="notes-module__item-title">{note.title}</div>
                <div className="notes-module__item-meta">
                  {note.tags.length > 0 && (
                    <span className="notes-module__item-tags">
                      {note.tags.join(', ')}
                    </span>
                  )}
                  <span className="notes-module__item-date">
                    {formatDate(note.createdAt)}
                  </span>
                </div>
                <div className="notes-module__item-actions">
                  <button
                    className="notes-module__btn notes-module__btn--inline"
                    onClick={() => {
                      setSelectedNote(note);
                      setView('edit');
                    }}
                  >
                    [Open]
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="notes-module__toolbar notes-module__toolbar--bottom">
          <button className="notes-module__btn" onClick={() => setView('list')}>
            [ESC] Back
          </button>
        </div>
      </div>
    );
  }

  if (view === 'new') {
    return (
      <div className="notes-module">
        <div className="notes-module__header">[ NEW NOTE ]</div>

        <div className="notes-module__form">
          <label className="notes-module__label" htmlFor="note-title">
            Title{titleError && <span className="notes-module__error"> — title is required</span>}
          </label>
          <input
            id="note-title"
            ref={titleRef}
            className="notes-module__input"
            type="text"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (e.target.value.trim()) setTitleError(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            autoComplete="off"
            spellCheck={false}
          />

          <label className="notes-module__label" htmlFor="note-body">
            Body
          </label>
          <textarea
            id="note-body"
            className="notes-module__textarea"
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            rows={10}
            spellCheck={false}
          />

          <label className="notes-module__label" htmlFor="note-tags">
            Tags <span className="notes-module__hint">(comma-separated)</span>
          </label>
          <input
            id="note-tags"
            className="notes-module__input"
            type="text"
            value={newTags}
            onChange={(e) => setNewTags(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setView('list');
            }}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <div className="notes-module__actions">
          <button className="notes-module__btn" onClick={handleSaveNew}>
            [Save]
          </button>
          <button className="notes-module__btn" onClick={() => setView('list')}>
            [Cancel]
          </button>
        </div>
      </div>
    );
  }

  // ---- List view (default) ----
  return (
    <div className="notes-module">
      <div className="notes-module__header">[ NOTES ]</div>

      <div className="notes-module__toolbar">
        <button className="notes-module__btn" onClick={() => setView('new')}>
          [N] New Note
        </button>
        <button className="notes-module__btn" onClick={() => setView('search')}>
          [S] Search
        </button>
        <button className="notes-module__btn" onClick={() => setCompileError(true)}>
          [C] Compile
        </button>
        <button className="notes-module__btn" onClick={onClose}>
          [ESC] Back
        </button>
      </div>

      {compileError && (
        <div className="notes-module__error">
          No note selected. Open a note and press [C] Compile.
        </div>
      )}

      <div className="notes-module__list">
        {notes.length === 0 ? (
          <div className="notes-module__empty">
            No notes found. Press [N] to create one.
          </div>
        ) : (
          notes.map((note) => (
            <div key={note.id} className="notes-module__item">
              <div className="notes-module__item-title">{note.title}</div>
              <div className="notes-module__item-meta">
                {note.tags.length > 0 && (
                  <span className="notes-module__item-tags">
                    {note.tags.join(', ')}
                  </span>
                )}
                <span className="notes-module__item-date">
                  {formatDate(note.createdAt)}
                </span>
              </div>
              <div className="notes-module__item-actions">
                <button
                  className="notes-module__btn notes-module__btn--inline"
                  onClick={() => handleEdit(note)}
                >
                  [E]dit
                </button>
                <button
                  className="notes-module__btn notes-module__btn--inline"
                  onClick={() => onCompile?.(note.id)}
                >
                  [C]ompile
                </button>
                <button
                  className="notes-module__btn notes-module__btn--inline"
                  onClick={() => handleDelete(note.id)}
                >
                  [D]elete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
