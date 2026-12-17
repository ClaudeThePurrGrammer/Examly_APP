import type { MasteryLevel, Topic } from '@/types';

/** The most topics a stage ("tappa") of the path holds. */
export const STAGE_SIZE = 4;

/** Horizontal sway of the nodes inside a stage, in points: a gentle S, repeated. */
export const SWAY = [0, 44, 72, 44, 0, -44, -72, -44] as const;

/**
 * `done`: consolidated (mastery 3 or 4). `current`: the first topic not yet consolidated.
 * `started` / `todo`: begun / not begun, still open to the student. `locked`: a generic
 * stand-in, because the exam has no programme or material yet.
 */
export type NodeState = 'done' | 'current' | 'started' | 'todo' | 'locked';

export type PathNode = {
  topic: Topic;
  /** Position in the whole exam, 0-based. */
  index: number;
  state: NodeState;
  /** Horizontal offset in points; the sway restarts at every stage. */
  offset: number;
  /** 0..1, the ring around the current node. */
  ring: number;
  caption: string;
};

export type PathStage = {
  /** 1-based. */
  number: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  solid: number;
  nodes: PathNode[];
};

export type StudyPathModel = {
  stages: PathStage[];
  /** Index of the first topic not yet consolidated; -1 when there is none, or while the path is locked. */
  currentIndex: number;
  /** Number of the stage that holds the current node, 0 when there is none. */
  currentStage: number;
  allSolid: boolean;
  solid: number;
  total: number;
};

/** Same threshold as `topicStatus`: from 3 out of 4 a topic counts as consolidated. */
export function isSolid(mastery: MasteryLevel): boolean {
  return mastery >= 3;
}

export function currentIndexOf(topics: readonly Topic[]): number {
  return topics.findIndex((topic) => !isSolid(topic.mastery));
}

export function nodeCaption(mastery: MasteryLevel, locked: boolean): string {
  if (locked) return 'Segnaposto';
  if (mastery >= 3) return 'Consolidato';
  if (mastery === 2) return 'In corso';
  if (mastery === 1) return 'Padronanza 1 su 4';
  return 'Da iniziare';
}

/** What the bubble over the current node says. */
export function bubbleLabel(mastery: MasteryLevel): 'Inizia' | 'Riprendi' {
  return mastery > 0 ? 'Riprendi' : 'Inizia';
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * Splits `count` topics into stages of near-equal size, none above `STAGE_SIZE`
 * (5 topics are 3 + 2, not 4 + 1, so no stage is a lone node).
 */
export function stageSizes(count: number): number[] {
  if (count <= 0) return [];
  const stages = Math.ceil(count / STAGE_SIZE);
  const base = Math.floor(count / stages);
  const extra = count % stages;
  return Array.from({ length: stages }, (_, index) => base + (index < extra ? 1 : 0));
}

function stateOf(mastery: MasteryLevel, isCurrent: boolean, locked: boolean): NodeState {
  if (locked) return 'locked';
  if (isSolid(mastery)) return 'done';
  if (isCurrent) return 'current';
  return mastery > 0 ? 'started' : 'todo';
}

/**
 * The exam's topics as a path, in the order given (the programme's order). Nothing is
 * locked except the generic stand-ins: a student can open any real topic, and the
 * current node only says where to pick up.
 */
export function buildPath(topics: readonly Topic[], placeholder: boolean): StudyPathModel {
  const currentIndex = placeholder ? -1 : currentIndexOf(topics);
  const sizes = stageSizes(topics.length);
  let cursor = 0;
  let currentStage = 0;

  const stages: PathStage[] = sizes.map((size, stageIndex) => {
    const slice = topics.slice(cursor, cursor + size);
    const nodes: PathNode[] = slice.map((topic, indexInStage) => {
      const index = cursor + indexInStage;
      const state = stateOf(topic.mastery, index === currentIndex, placeholder);
      if (state === 'current') currentStage = stageIndex + 1;
      return {
        topic,
        index,
        state,
        offset: SWAY[indexInStage % SWAY.length],
        ring: state === 'current' ? topic.mastery / 4 : 0,
        caption: nodeCaption(topic.mastery, placeholder),
      };
    });
    cursor += size;

    const solid = placeholder ? 0 : slice.filter((topic) => isSolid(topic.mastery)).length;
    return {
      number: stageIndex + 1,
      eyebrow: sizes.length > 1 ? `Tappa ${stageIndex + 1} di ${sizes.length}` : 'Il tuo percorso',
      title: placeholder ? 'Percorso da costruire' : (slice[0]?.title ?? ''),
      subtitle: placeholder
        ? 'Argomenti segnaposto'
        : `${plural(slice.length, 'argomento', 'argomenti')} · ${plural(solid, 'consolidato', 'consolidati')}`,
      solid,
      nodes,
    };
  });

  const solid = placeholder ? 0 : topics.filter((topic) => isSolid(topic.mastery)).length;
  return {
    stages,
    currentIndex,
    currentStage,
    allSolid: !placeholder && topics.length > 0 && currentIndexOf(topics) === -1,
    solid,
    total: topics.length,
  };
}
