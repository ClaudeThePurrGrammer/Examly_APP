import { isDue, newSrsState, reviewCard } from '@/services/spaced-repetition';
import { StorageKeys, readJSON, updateJSON } from '@/services/storage';
import type { Deck, Flashcard, ISODate, ReviewGrade } from '@/types';

/**
 * Local store for decks and cards. Scheduling is `spaced-repetition.ts`; this file only persists the
 * result. Writes go through `updateJSON` so two reviews finishing together can't overwrite each other.
 * Not synced to Supabase yet: the tables exist (migration 0007) but `TABLE_ORDER` doesn't list them.
 */

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

export async function getDecks(): Promise<Deck[]> {
  return readJSON<Deck[]>(StorageKeys.decks, []);
}

export async function getFlashcards(): Promise<Flashcard[]> {
  return readJSON<Flashcard[]>(StorageKeys.flashcards, []);
}

export type NewCardInput = { front: string; back: string; explanation?: string };

export type AddDeckInput = {
  title: string;
  topicId?: string;
  materialId?: string;
  cards: NewCardInput[];
  today: ISODate;
};

/** Creates a deck and its cards together; blank cards (e.g. an empty AI answer) are dropped. */
export async function addDeckWithCards(input: AddDeckInput): Promise<{ deck: Deck; cards: Flashcard[] }> {
  const createdAt = new Date().toISOString();
  const deck: Deck = {
    id: nextId('mazzo'),
    topicId: input.topicId,
    materialId: input.materialId,
    title: input.title.trim(),
    createdAt,
  };
  const cards: Flashcard[] = input.cards
    .filter((card) => card.front.trim() && card.back.trim())
    .map((card) => ({
      ...newSrsState(input.today),
      id: nextId('carta'),
      deckId: deck.id,
      front: card.front.trim(),
      back: card.back.trim(),
      explanation: card.explanation?.trim() || undefined,
      createdAt,
    }));

  await updateJSON<Deck[]>(StorageKeys.decks, [], (decks) => [...decks, deck]);
  await updateJSON<Flashcard[]>(StorageKeys.flashcards, [], (all) => [...all, ...cards]);
  return { deck, cards };
}

/** Cards due on or before `today`, most overdue first; optionally for one deck. */
export async function getDueCards(today: ISODate, deckId?: string): Promise<Flashcard[]> {
  const cards = await getFlashcards();
  return cards
    .filter((card) => (deckId ? card.deckId === deckId : true) && isDue(card, today))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** Applies one review and persists it. Returns the updated card, or null if it no longer exists. */
export async function reviewFlashcard(
  cardId: string,
  grade: ReviewGrade,
  today: ISODate,
): Promise<Flashcard | null> {
  let updated: Flashcard | null = null;
  await updateJSON<Flashcard[]>(StorageKeys.flashcards, [], (cards) =>
    cards.map((card) => {
      if (card.id !== cardId) return card;
      updated = { ...card, ...reviewCard(card, grade, today), lastReviewedAt: new Date().toISOString() };
      return updated;
    }),
  );
  return updated;
}

/** Deleting a deck removes its cards too, mirroring the `on delete cascade` in migration 0007. */
export async function deleteDeck(deckId: string): Promise<void> {
  await updateJSON<Deck[]>(StorageKeys.decks, [], (decks) => decks.filter((deck) => deck.id !== deckId));
  await updateJSON<Flashcard[]>(StorageKeys.flashcards, [], (cards) =>
    cards.filter((card) => card.deckId !== deckId),
  );
}
