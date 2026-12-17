jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addDeckWithCards,
  deleteDeck,
  getDueCards,
  getFlashcards,
  reviewFlashcard,
} from '@/services/flashcards.service';

const TODAY = '2026-10-29';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('flashcards.service', () => {
  it('creates cards due today and drops blank ones', async () => {
    const { cards } = await addDeckWithCards({
      title: ' Derivate ',
      today: TODAY,
      cards: [
        { front: 'd/dx x^2', back: '2x' },
        { front: '   ', back: 'vuota' },
      ],
    });
    expect(cards).toHaveLength(1);
    expect((await getDueCards(TODAY)).map((card) => card.front)).toEqual(['d/dx x^2']);
  });

  it('moves a reviewed card out of today and persists the new schedule', async () => {
    const { cards } = await addDeckWithCards({
      title: 'D',
      today: TODAY,
      cards: [{ front: 'a', back: 'b' }],
    });
    const updated = await reviewFlashcard(cards[0].id, 'good', TODAY);

    expect(updated?.dueDate).toBe('2026-10-30');
    expect(await getDueCards(TODAY)).toHaveLength(0);
    expect(await getDueCards('2026-10-30')).toHaveLength(1);
  });

  it('returns null when reviewing a card that no longer exists', async () => {
    expect(await reviewFlashcard('nope', 'good', TODAY)).toBeNull();
  });

  it('deletes a deck together with its cards', async () => {
    const { deck } = await addDeckWithCards({ title: 'D', today: TODAY, cards: [{ front: 'a', back: 'b' }] });
    await deleteDeck(deck.id);
    expect(await getFlashcards()).toHaveLength(0);
  });
});
