import { describe, expect, it } from 'vitest';
import { aroundVertexCW, explainQuestion, frontVertex, lookProblem, upNeighbor } from '../explain';
import { generateQuestion, type QType } from '../question';
import { getSolid } from '../solids';

const text = (lines: ReturnType<typeof explainQuestion>) =>
  lines.map((l) => l.map((p) => (typeof p === 'string' ? p : `<${p.symbol}>`)).join('')).join('\n');

describe('핵심 풀이 기하', () => {
  it('정육면체 앞 꼭짓점: 바깥에서 볼 때 위 → 오른쪽 → 앞 이 시계방향', () => {
    const cube = getSolid('cube');
    const v = frontVertex(cube);
    expect(cube.vertices[v].every((x) => x > 0)).toBe(true);
    const names = aroundVertexCW(cube, v).map((f) => cube.faces[f].name);
    const k = names.indexOf('U');
    expect([...names.slice(k), ...names.slice(0, k)]).toEqual(['U', 'R', 'F']);
  });

  it('정육면체 앞면 그림 위쪽: rot 0 → 윗면, 반시계 1칸 → 왼쪽 면', () => {
    const cube = getSolid('cube');
    const F = cube.faces.find((f) => f.name === 'F')!.id;
    const name = (i: number | null) => (i === null ? null : cube.faces[i].name);
    expect(name(upNeighbor(cube, F, 0))).toBe('U');
    expect(name(upNeighbor(cube, F, 1))).toBe('L');
    expect(name(upNeighbor(cube, F, 2))).toBe('D');
    expect(name(upNeighbor(cube, F, 3))).toBe('R');
  });
});

describe('핵심 풀이 문장', () => {
  it('전개도 → 입체: 정답은 문제없음, 오답은 모두 이유가 나옴', () => {
    for (let seed = 1; seed <= 120; seed++) {
      for (const level of [1, 3, 5]) {
        const q = generateQuestion({ type: 4, level, seed });
        const lab = q.solution.kind === 'fold' ? q.solution.labeling : null;
        expect(lab).not.toBeNull();
        q.options.forEach((o, i) => {
          if (o.figure.kind !== 'solid') return;
          const p = lookProblem(o.figure.look, lab!);
          if (i === q.answer) expect(p, `seed ${seed} 정답에 문제가 있다고 함`).toBeNull();
          else expect(p, `seed ${seed} 오답 ${i} 이유 없음`).not.toBeNull();
        });
      }
    }
  });

  it('입체 → 전개도: 오답마다 구체적인 이유 (막연한 문장 없음)', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const q = generateQuestion({ type: 5, level: 1 + (seed % 5), seed });
      const t = text(explainQuestion(q));
      expect(t).not.toContain('한 면의 그림 방향이');
      expect(t.split('\n').filter((l) => l.includes('✗')).length).toBe(q.options.length - 1);
    }
  });

  it('같은 도형 판별: O/X 판단과 설명이 맞음', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const q = generateQuestion({ type: 3, level: 1 + (seed % 5), seed });
      const t = text(explainQuestion(q));
      expect(t).toContain(q.answer === 0 ? '(O)' : '(X)');
    }
  });

  it('입체·전개도 유형은 모두 핵심 풀이가 나오고 오류가 없음', () => {
    const types: QType[] = [1, 2, 3, 4, 5, 6, 7, 10];
    for (const type of types)
      for (let level = 1; level <= 5; level++)
        for (let seed = 1; seed <= 15; seed++) {
          const q = generateQuestion({ type, level, seed: seed * 7919 + level });
          const lines = explainQuestion(q, 0);
          expect(lines.length, `type ${type} lv ${level} seed ${seed}`).toBeGreaterThan(0);
        }
  });

  it('예시 출력', () => {
    const q = generateQuestion({ type: 4, level: 1, seed: 7 });
    const t = text(explainQuestion(q, (q.answer + 1) % 5));
    expect(t).toContain('마주보는 면');
    expect(t).toContain('시계방향');
    console.log(t);
  });
});
