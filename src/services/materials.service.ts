import { StorageKeys, readJSON, updateJSON } from '@/services/storage';
import type { ID, Material, MaterialAnalysis, MaterialFormat } from '@/types';

/**
 * Study material the student pasted and analysed. Saved so Home can count
 * what is still "da riordinare" (no `organizedAt`); the analysis is stored
 * with it so the result is not lost when the screen closes.
 */

export async function getMaterials(): Promise<Material[]> {
  return readJSON<Material[]>(StorageKeys.materials, []);
}

let counter = 0;
const nextId = () => `materiale-${Date.now().toString(36)}-${counter++}`;

export type AddMaterialInput = {
  title: string;
  sourceText: string;
  format?: MaterialFormat;
  sourceName?: string;
  examId?: ID;
  topicId?: ID;
  analysis?: MaterialAnalysis;
};

export async function addMaterial(input: AddMaterialInput): Promise<Material> {
  const createdAt = new Date().toISOString();
  const material: Material = { id: nextId(), kind: 'text', createdAt, ...input };
  // Team decision: a material is "riordinato" as soon as it belongs to an exam or a topic,
  // so one saved with that context never shows up as "da riordinare" on Home.
  if ((input.examId || input.topicId) && !material.organizedAt) material.organizedAt = createdAt;
  await updateJSON<Material[]>(StorageKeys.materials, [], (materials) => [...materials, material]);
  return material;
}

export async function markMaterialOrganized(id: ID): Promise<void> {
  const organizedAt = new Date().toISOString();
  await updateJSON<Material[]>(StorageKeys.materials, [], (materials) =>
    materials.map((material) =>
      material.id === id && !material.organizedAt ? { ...material, organizedAt } : material,
    ),
  );
}

export async function getMaterialById(id: ID): Promise<Material | undefined> {
  return (await getMaterials()).find((material) => material.id === id);
}

export async function getMaterialsForTopic(topicId: ID): Promise<Material[]> {
  return (await getMaterials()).filter((material) => material.topicId === topicId);
}

export type MaterialPatch = Partial<
  Pick<Material, 'title' | 'sourceText' | 'format' | 'sourceName' | 'examId' | 'topicId' | 'analysis'>
>;

/**
 * Updates a material in place, so re-analysing the same text never creates a
 * duplicate. Assigning an exam or a topic sets `organizedAt` — once: an existing
 * value is never overwritten, same rule as `markMaterialOrganized`.
 * Resolves to the updated material, or undefined when the id is gone (deleted meanwhile).
 */
export async function updateMaterial(id: ID, patch: MaterialPatch): Promise<Material | undefined> {
  let updated: Material | undefined;
  await updateJSON<Material[]>(StorageKeys.materials, [], (materials) =>
    materials.map((material) => {
      if (material.id !== id) return material;
      const next: Material = { ...material, ...patch };
      if ((patch.examId || patch.topicId) && !next.organizedAt) next.organizedAt = new Date().toISOString();
      updated = next;
      return next;
    }),
  );
  return updated;
}

export async function deleteMaterial(id: ID): Promise<void> {
  await updateJSON<Material[]>(StorageKeys.materials, [], (materials) =>
    materials.filter((material) => material.id !== id),
  );
}

export async function getMaterialsForExam(examId: ID): Promise<Material[]> {
  return (await getMaterials())
    .filter((material) => material.examId === examId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
