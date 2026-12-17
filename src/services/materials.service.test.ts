jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addMaterial,
  deleteMaterial,
  getMaterialById,
  getMaterials,
  getMaterialsForTopic,
  markMaterialOrganized,
  updateMaterial,
} from '@/services/materials.service';
import type { MaterialAnalysis } from '@/types';

const analysis: MaterialAnalysis = {
  summary: 'Sintesi',
  suggestedTopics: ['A', 'B'],
  estimatedDifficulty: 3,
};

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('addMaterial', () => {
  it('saves an unorganized material when there is no exam or topic', async () => {
    const material = await addMaterial({ title: 'T', sourceText: 'testo', analysis });
    expect(material.organizedAt).toBeUndefined();
    expect(await getMaterials()).toHaveLength(1);
  });

  it('marks it organized at once when saved with an exam or a topic', async () => {
    const withExam = await addMaterial({ title: 'T', sourceText: 'x', examId: 'e1' });
    const withTopic = await addMaterial({ title: 'T', sourceText: 'x', topicId: 't1' });
    expect(withExam.organizedAt).toBeDefined();
    expect(withTopic.organizedAt).toBeDefined();
  });
});

describe('markMaterialOrganized', () => {
  it('is idempotent: the first timestamp is kept', async () => {
    const { id } = await addMaterial({ title: 'T', sourceText: 'x' });
    await markMaterialOrganized(id);
    const first = (await getMaterialById(id))!.organizedAt;
    expect(first).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await markMaterialOrganized(id);
    expect((await getMaterialById(id))!.organizedAt).toBe(first);
  });
});

describe('updateMaterial', () => {
  it('updates in place without duplicating and keeps it unorganized without context', async () => {
    const { id } = await addMaterial({ title: 'T', sourceText: 'x' });
    const updated = await updateMaterial(id, { analysis });
    expect(updated?.analysis).toEqual(analysis);
    expect(updated?.organizedAt).toBeUndefined();
    expect(await getMaterials()).toHaveLength(1);
  });

  it('sets organizedAt once when an exam or a topic arrives, never overwriting it', async () => {
    const { id } = await addMaterial({ title: 'T', sourceText: 'x' });
    const first = (await updateMaterial(id, { examId: 'e1' }))!.organizedAt;
    expect(first).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = (await updateMaterial(id, { topicId: 't1' }))!.organizedAt;
    expect(second).toBe(first);
  });

  it('resolves to undefined for an unknown id', async () => {
    expect(await updateMaterial('nope', { title: 'x' })).toBeUndefined();
  });
});

describe('getMaterialsForTopic / deleteMaterial', () => {
  it('filters by topic and deletes by id', async () => {
    const a = await addMaterial({ title: 'A', sourceText: 'x', topicId: 't1' });
    await addMaterial({ title: 'B', sourceText: 'x', topicId: 't2' });
    expect((await getMaterialsForTopic('t1')).map((m) => m.id)).toEqual([a.id]);
    await deleteMaterial(a.id);
    expect(await getMaterialById(a.id)).toBeUndefined();
    expect(await getMaterials()).toHaveLength(1);
  });
});
