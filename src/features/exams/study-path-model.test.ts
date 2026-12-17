import type { MasteryLevel, Topic } from '@/types';

import {
  STAGE_SIZE,
  SWAY,
  bubbleLabel,
  buildPath,
  currentIndexOf,
  nodeCaption,
  stageSizes,
} from './study-path-model';

function topic(index: number, mastery: MasteryLevel = 0): Topic {
  return { id: `t${index}`, examId: 'e1', title: `Argomento ${index}`, weight: 1, mastery, notes: '' };
}

const many = (count: number, masteries: MasteryLevel[] = []): Topic[] =>
  Array.from({ length: count }, (_, i) => topic(i, masteries[i] ?? 0));

describe('stageSizes', () => {
  it('has no stage for no topics', () => {
    expect(stageSizes(0)).toEqual([]);
  });

  it('keeps up to STAGE_SIZE topics in a single stage', () => {
    expect(stageSizes(1)).toEqual([1]);
    expect(stageSizes(STAGE_SIZE)).toEqual([STAGE_SIZE]);
  });

  it('never leaves a lone node: 5 is 3 + 2, 9 is 3 + 3 + 3, 13 is 4 + 3 + 3 + 3', () => {
    expect(stageSizes(5)).toEqual([3, 2]);
    expect(stageSizes(9)).toEqual([3, 3, 3]);
    expect(stageSizes(13)).toEqual([4, 3, 3, 3]);
  });

  it('always adds up and never goes above the limit', () => {
    for (let count = 1; count <= 60; count += 1) {
      const sizes = stageSizes(count);
      expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(count);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(STAGE_SIZE);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    }
  });
});

describe('buildPath', () => {
  it('is empty without topics', () => {
    const path = buildPath([], false);
    expect(path.stages).toEqual([]);
    expect(path.currentIndex).toBe(-1);
    expect(path.currentStage).toBe(0);
    expect(path.allSolid).toBe(false);
  });

  it('marks the first topic that is not consolidated as current', () => {
    const path = buildPath(many(6, [4, 3, 2, 0, 3, 0]), false);
    const states = path.stages.flatMap((stage) => stage.nodes.map((node) => node.state));
    expect(states).toEqual(['done', 'done', 'current', 'todo', 'done', 'todo']);
    expect(path.currentIndex).toBe(2);
    expect(path.currentStage).toBe(1);
  });

  it('tells a begun topic from one not begun, beyond the current one', () => {
    const path = buildPath(many(4, [0, 1, 2, 0]), false);
    expect(path.stages[0].nodes.map((node) => node.state)).toEqual(['current', 'started', 'started', 'todo']);
  });

  it('finds the stage of the current node', () => {
    const path = buildPath(many(9, [3, 3, 3, 3, 3, 0, 0, 0, 0]), false);
    expect(path.currentIndex).toBe(5);
    expect(path.currentStage).toBe(2);
  });

  it('restarts the sway at the first node of every stage', () => {
    const path = buildPath(many(9), false);
    for (const stage of path.stages) {
      expect(stage.nodes[0].offset).toBe(SWAY[0]);
      expect(stage.nodes[1].offset).toBe(SWAY[1]);
    }
  });

  it('draws the ring only on the current node, as mastery over four', () => {
    const path = buildPath(many(3, [3, 2, 0]), false);
    expect(path.stages[0].nodes.map((node) => node.ring)).toEqual([0, 0.5, 0]);
  });

  it('is finished only when every real topic is consolidated', () => {
    expect(buildPath(many(3, [3, 4, 3]), false).allSolid).toBe(true);
    expect(buildPath(many(3, [3, 4, 2]), false).allSolid).toBe(false);
    expect(buildPath(many(3, [3, 4, 3]), true).allSolid).toBe(false);
  });

  it('locks every node while the topics are stand-ins', () => {
    const path = buildPath(many(4, [3, 0, 0, 0]), true);
    expect(path.currentIndex).toBe(-1);
    expect(path.solid).toBe(0);
    for (const node of path.stages[0].nodes) {
      expect(node.state).toBe('locked');
      expect(node.caption).toBe('Segnaposto');
      expect(node.ring).toBe(0);
    }
    expect(path.stages[0].title).toBe('Percorso da costruire');
    expect(path.stages[0].subtitle).toBe('Argomenti segnaposto');
  });

  it('writes the stage banner from its own topics', () => {
    const path = buildPath(many(9, [3, 3, 0]), false);
    expect(path.stages[0]).toMatchObject({
      eyebrow: 'Tappa 1 di 3',
      title: 'Argomento 0',
      subtitle: '3 argomenti · 2 consolidati',
      solid: 2,
    });
    expect(path.stages[2].eyebrow).toBe('Tappa 3 di 3');
  });

  it('uses the singular, and drops the stage count when there is only one stage', () => {
    const path = buildPath(many(1, [3]), false);
    expect(path.stages[0].eyebrow).toBe('Il tuo percorso');
    expect(path.stages[0].subtitle).toBe('1 argomento · 1 consolidato');
  });
});

describe('captions and bubble', () => {
  it('names each mastery level', () => {
    expect(nodeCaption(0, false)).toBe('Da iniziare');
    expect(nodeCaption(1, false)).toBe('Padronanza 1 su 4');
    expect(nodeCaption(2, false)).toBe('In corso');
    expect(nodeCaption(3, false)).toBe('Consolidato');
    expect(nodeCaption(4, false)).toBe('Consolidato');
    expect(nodeCaption(4, true)).toBe('Segnaposto');
  });

  it('says Inizia for an untouched topic and Riprendi once it was begun', () => {
    expect(bubbleLabel(0)).toBe('Inizia');
    expect(bubbleLabel(1)).toBe('Riprendi');
    expect(bubbleLabel(2)).toBe('Riprendi');
  });

  it('finds the current index', () => {
    expect(currentIndexOf(many(3, [3, 3, 3]))).toBe(-1);
    expect(currentIndexOf(many(3, [3, 1, 0]))).toBe(1);
  });
});
