import { useState, useEffect, useRef } from 'react';
import {
  createDeck,
  deleteDeck,
  createFlashcard,
  deleteFlashcard,
  computeDeckStats,
  shuffleCards,
  rateFlashcard,
} from '../utils/cardUtils';
import { todayLocalDateString } from '../utils/sm2';
import { filterDueCards } from '../utils/dueFilter';
import { readJson } from '../utils/storage';
import { STORAGE_KEYS } from '../data/types';
import type { Deck, Flashcard, Theme } from '../data/types';

interface CardsModuleProps {
  theme: Theme;
  onClose: () => void;
}

type CardsView = 'deckList' | 'deckDetail' | 'quiz' | 'quizSummary';

export default function CardsModule({ onClose }: CardsModuleProps) {
  const [view, setView] = useState<CardsView>('deckList');
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);

  const [showNewDeck, setShowNewDeck] = useState(false);
  const [newDeckName, setNewDeckName] = useState('');
  const [deckError, setDeckError] = useState(false);
  const deckInputRef = useRef<HTMLInputElement>(null);

  const [showAddCard, setShowAddCard] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [cardError, setCardError] = useState(false);
  const frontRef = useRef<HTMLInputElement>(null);

  const [quizCards, setQuizCards] = useState<Flashcard[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [ratings, setRatings] = useState<number[]>([]);
  const [quizAll, setQuizAll] = useState(false);
  const [dueMsg, setDueMsg] = useState(false);

  function reload() {
    setDecks(readJson<Deck[]>(STORAGE_KEYS.decks, []));
    setCards(readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []));
  }

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    if (showNewDeck) deckInputRef.current?.focus();
  }, [showNewDeck]);

  useEffect(() => {
    if (showAddCard) frontRef.current?.focus();
  }, [showAddCard]);

  function handleCreateDeck() {
    if (!newDeckName.trim()) {
      setDeckError(true);
      deckInputRef.current?.focus();
      return;
    }
    createDeck(newDeckName.trim());
    setNewDeckName('');
    setDeckError(false);
    setShowNewDeck(false);
    reload();
  }

  function handleDeleteDeck(id: string) {
    deleteDeck(id);
    reload();
  }

  function handleAddCard() {
    if (!selectedDeckId) return;
    if (!front.trim() || !back.trim()) {
      setCardError(true);
      frontRef.current?.focus();
      return;
    }
    createFlashcard({ deckId: selectedDeckId, front: front.trim(), back: back.trim() });
    setFront('');
    setBack('');
    setCardError(false);
    setShowAddCard(false);
    reload();
  }

  function handleDeleteCard(id: string) {
    deleteFlashcard(id);
    reload();
  }

  function openDeck(id: string) {
    setSelectedDeckId(id);
    setDueMsg(false);
    setShowAddCard(false);
    setCardError(false);
    setView('deckDetail');
  }

  function backToList() {
    setView('deckList');
    setDueMsg(false);
    setSelectedDeckId(null);
    setShowAddCard(false);
    reload();
  }

  function startDueToday(pool: Flashcard[], all: boolean) {
    const due = filterDueCards(pool, todayLocalDateString());
    if (due.length === 0) {
      setDueMsg(true);
      return;
    }
    setQuizAll(all);
    startQuiz(due);
  }

  function startQuiz(deckCards: Flashcard[]) {
    setDueMsg(false);
    setQuizCards(shuffleCards(deckCards));
    setQuizIndex(0);
    setRevealed(false);
    setRatings([]);
    setView('quiz');
  }

  function rateCard(rating: number) {
    const card = quizCards[quizIndex];
    if (!card) return;
    rateFlashcard(card.id, rating, todayLocalDateString());
    setRatings((r) => [...r, rating]);
    setRevealed(false);
    if (quizIndex + 1 >= quizCards.length) {
      setView('quizSummary');
    } else {
      setQuizIndex(quizIndex + 1);
    }
  }

  function quitQuiz() {
    reload();
    if (quizAll) {
      setQuizAll(false);
      setSelectedDeckId(null);
      setView('deckList');
    } else {
      setView('deckDetail');
    }
  }

  useEffect(() => {
    if (view !== 'quiz') return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') quitQuiz();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selectedDeck = decks.find((d) => d.id === selectedDeckId) ?? null;

  // ---- Deck detail ----
  const quizTitle = quizAll ? 'ALL DECKS' : (selectedDeck?.name ?? '');
  if ((view === 'deckDetail' || view === 'quiz' || view === 'quizSummary') && (selectedDeck || quizAll)) {
    const deckCards = selectedDeck ? cards.filter((c) => c.deckId === selectedDeck.id) : [];

    if (view === 'quiz') {
      const card = quizCards[quizIndex];
      if (!card) {
        return (
          <div className="cards-module">
            <div className="cards-module__header">[ QUIZ: {quizTitle} ]</div>
            <div className="cards-module__empty">No cards to review.</div>
            <div className="cards-module__toolbar">
              <button className="cards-module__btn" onClick={quitQuiz}>
                [ESC] Quit
              </button>
            </div>
          </div>
        );
      }
      return (
        <div className="cards-module">
          <div className="cards-module__header">[ QUIZ: {quizTitle} ]</div>
          <div className="cards-module__meta">
            Card {quizIndex + 1} of {quizCards.length}
          </div>
          <div className="cards-module__quiz-card">
            <div className="cards-module__quiz-front">{card.front}</div>
            {revealed && <div className="cards-module__quiz-back">{card.back}</div>}
          </div>
          <div className="cards-module__toolbar">
            {!revealed ? (
              <button className="cards-module__btn" onClick={() => setRevealed(true)}>
                [Reveal]
              </button>
            ) : (
              ([0, 1, 2, 3, 4, 5] as const).map((r) => (
                <button key={r} className="cards-module__btn" onClick={() => rateCard(r)}>
                  [{r}]
                </button>
              ))
            )}
            <button className="cards-module__btn" onClick={quitQuiz}>
              [ESC] Quit
            </button>
          </div>
        </div>
      );
    }

    if (view === 'quizSummary') {
      const dist = [0, 0, 0, 0, 0, 0];
      for (const r of ratings) dist[r]++;
      return (
        <div className="cards-module">
          <div className="cards-module__header">[ QUIZ COMPLETE: {quizTitle} ]</div>
          <div className="cards-module__meta">
            {ratings.length} {ratings.length === 1 ? 'card' : 'cards'} reviewed
          </div>
          <div className="cards-module__stats">
            {dist.map((n, i) => `Rating ${i}: ${n}`).join(' | ')}
          </div>
          <div className="cards-module__toolbar">
            <button className="cards-module__btn" onClick={quitQuiz}>
              [Back to Deck]
            </button>
          </div>
        </div>
      );
    }

    if (!selectedDeck) return null;
    const stats = computeDeckStats(deckCards);

    return (
      <div className="cards-module">
        <div className="cards-module__header">[ DECK: {selectedDeck.name} ]</div>
        <div className="cards-module__meta">
          {deckCards.length} {deckCards.length === 1 ? 'card' : 'cards'}
        </div>
        <div className="cards-module__stats">
          {([0, 1, 2, 3, 4, 5] as const).map((l) => `Level ${l}: ${stats[l]}`).join(' | ')}
        </div>

        <div className="cards-module__toolbar">
          <button className="cards-module__btn" onClick={() => setShowAddCard((s) => !s)}>
            [+] Add Card
          </button>
          <button
            className="cards-module__btn"
            onClick={() => startQuiz(deckCards)}
            disabled={deckCards.length === 0}
          >
            [Quiz]
          </button>
          <button
            className="cards-module__btn"
            onClick={() => startDueToday(deckCards, false)}
            disabled={deckCards.length === 0}
          >
            [Due Today]
          </button>
          <button className="cards-module__btn" onClick={backToList}>
            [&lt;-] Back
          </button>
        </div>

        {dueMsg && <div className="cards-module__empty">No cards are due today.</div>}

        {showAddCard && (
          <div className="cards-module__form">
            <label className="cards-module__label" htmlFor="card-front">
              Front
              {cardError && (
                <span className="cards-module__error"> — front and back are required</span>
              )}
            </label>
            <input
              id="card-front"
              ref={frontRef}
              className="cards-module__input"
              type="text"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setShowAddCard(false);
                if (e.key === 'Enter') handleAddCard();
              }}
              autoComplete="off"
              spellCheck={false}
            />
            <label className="cards-module__label" htmlFor="card-back">
              Back
            </label>
            <input
              id="card-back"
              className="cards-module__input"
              type="text"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setShowAddCard(false);
                if (e.key === 'Enter') handleAddCard();
              }}
              autoComplete="off"
              spellCheck={false}
            />
            <div className="cards-module__toolbar">
              <button className="cards-module__btn" onClick={handleAddCard}>
                [Save]
              </button>
              <button className="cards-module__btn" onClick={() => setShowAddCard(false)}>
                [Cancel]
              </button>
            </div>
          </div>
        )}

        <div className="cards-module__list">
          {deckCards.length === 0 ? (
            <div className="cards-module__empty">No cards in this deck.</div>
          ) : (
            deckCards.map((card) => (
              <div key={card.id} className="cards-module__item">
                <span className="cards-module__item-title">{card.front}</span>
                <span className="cards-module__badge">[L{card.masteryLevel}]</span>
                <button
                  className="cards-module__btn cards-module__btn--inline"
                  onClick={() => handleDeleteCard(card.id)}
                >
                  [Delete]
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // ---- Deck list ----
  return (
    <div className="cards-module">
      <div className="cards-module__header">[ CARDS ]</div>

      <div className="cards-module__toolbar">
        <button className="cards-module__btn" onClick={() => setShowNewDeck((s) => !s)}>
          [+] New Deck
        </button>
        <button
          className="cards-module__btn"
          onClick={() => startDueToday(cards, true)}
          disabled={cards.length === 0}
        >
          [Due Today (All)]
        </button>
        <button className="cards-module__btn" onClick={onClose}>
          [ESC] Back
        </button>
      </div>

      {showNewDeck && (
        <div className="cards-module__form">
          <label className="cards-module__label" htmlFor="deck-name">
            Deck name
            {deckError && <span className="cards-module__error"> — name is required</span>}
          </label>
          <input
            id="deck-name"
            ref={deckInputRef}
            className="cards-module__input"
            type="text"
            value={newDeckName}
            onChange={(e) => {
              setNewDeckName(e.target.value);
              if (e.target.value.trim()) setDeckError(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateDeck();
              if (e.key === 'Escape') setShowNewDeck(false);
            }}
            autoComplete="off"
            spellCheck={false}
          />
          <div className="cards-module__toolbar">
            <button className="cards-module__btn" onClick={handleCreateDeck}>
              [Save]
            </button>
            <button className="cards-module__btn" onClick={() => setShowNewDeck(false)}>
              [Cancel]
            </button>
          </div>
        </div>
      )}

      {dueMsg && <div className="cards-module__empty">No cards are due today.</div>}

      <div className="cards-module__list">
        {decks.length === 0 ? (
          <div className="cards-module__empty">
            No decks found. Create one with [+] New Deck.
          </div>
        ) : (
          decks.map((deck) => {
            const count = cards.filter((c) => c.deckId === deck.id).length;
            return (
              <div key={deck.id} className="cards-module__item">
                <span className="cards-module__item-title">{deck.name}</span>
                <span className="cards-module__meta">
                  {count} {count === 1 ? 'card' : 'cards'}
                </span>
                <button
                  className="cards-module__btn cards-module__btn--inline"
                  onClick={() => openDeck(deck.id)}
                >
                  [Open]
                </button>
                <button
                  className="cards-module__btn cards-module__btn--inline"
                  onClick={() => {
                    setSelectedDeckId(deck.id);
                    startDueToday(cards.filter((c) => c.deckId === deck.id), false);
                  }}
                  disabled={count === 0}
                >
                  [Due Today]
                </button>
                <button
                  className="cards-module__btn cards-module__btn--inline"
                  onClick={() => handleDeleteDeck(deck.id)}
                >
                  [Delete]
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
