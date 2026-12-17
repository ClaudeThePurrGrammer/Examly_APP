jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import AsyncStorage from '@react-native-async-storage/async-storage';

import { completeSession, getSessionById, reopenSession } from '@/services/sessions.service';
import { StorageKeys } from '@/services/storage';
import type { StudySession, Topic } from '@/types';

const planned: StudySession = {
  id: 's1',
  topicId: 't1',
  examId: 'e1',
  title: 'Ripassa i Generics',
  date: '2026-10-08',
  durationMinutes: 30,
  status: 'planned',
};
const topic: Topic = { id: 't1', examId: 'e1', title: 'Generics', weight: 1, mastery: 0, notes: '' };

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(StorageKeys.sessions, JSON.stringify([planned]));
  await AsyncStorage.setItem(StorageKeys.topics, JSON.stringify([topic]));
});

describe('completeSession', () => {
  it('marks done with completedAt, rounded actualMinutes and rating, and writes mastery', async () => {
    await completeSession('s1', 4, 27.6);
    const session = await getSessionById('s1');
    expect(session).toMatchObject({ status: 'done', rating: 4, actualMinutes: 28 });
    expect(Number.isNaN(Date.parse(session!.completedAt!))).toBe(false);

    const topics = JSON.parse((await AsyncStorage.getItem(StorageKeys.topics))!) as Topic[];
    expect(topics[0].mastery).toBe(3);
  });

  it('omits rating and actualMinutes when not given', async () => {
    await completeSession('s1');
    const session = await getSessionById('s1');
    expect(session!.status).toBe('done');
    expect(session).not.toHaveProperty('rating');
    expect(session).not.toHaveProperty('actualMinutes');
  });
});

describe('reopenSession', () => {
  it('puts the session back to planned and clears completedAt, actualMinutes and rating', async () => {
    await completeSession('s1', 5, 40);
    await reopenSession('s1');
    expect(await getSessionById('s1')).toEqual(planned);
  });

  it('leaves a session that is not done untouched', async () => {
    await reopenSession('s1');
    expect(await getSessionById('s1')).toEqual(planned);
  });
});
