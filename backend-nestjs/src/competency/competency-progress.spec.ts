import { competencyResult, traineeProgress } from './competency-progress';

describe('competencyResult', () => {
  it.each([
    ['no outcomes', [], 'NO_OUTCOMES'],
    ['nothing assessed', [null, undefined], 'NOT_ASSESSED'],
    ['only not yet assessed rows', ['NOT_YET_ASSESSED'], 'NOT_ASSESSED'],
    ['one of three competent', ['PASSED', null, null], 'IN_PROGRESS'],
    ['one started', ['PENDING', null], 'IN_PROGRESS'],
    ['one not yet competent', ['PASSED', 'FAILED'], 'NOT_YET_COMPETENT'],
    ['all competent', ['PASSED', 'PASSED', 'PASSED'], 'COMPETENT'],
  ] as const)('%s', (_label, statuses, expected) => {
    expect(competencyResult([...statuses])).toBe(expected);
  });
});

describe('traineeProgress', () => {
  const competencies = [
    { competencyId: 'a', category: 'BASIC' as const, outcomeIds: ['1', '2'] },
    { competencyId: 'b', category: 'CORE' as const, outcomeIds: ['3'] },
    { competencyId: 'c', category: 'CORE' as const, outcomeIds: [] },
  ];

  it('counts competencies and outcomes by category and overall', () => {
    const progress = traineeProgress(
      competencies,
      new Map([
        ['1', 'PASSED'],
        ['2', 'FAILED'],
        ['3', 'PASSED'],
      ]),
    );

    expect(progress.overall).toEqual({
      competenciesDone: 1,
      competenciesTotal: 3,
      outcomesDone: 2,
      outcomesTotal: 3,
    });
    expect(progress.byCategory.map((c) => c.category)).toEqual([
      'BASIC',
      'COMMON',
      'CORE',
    ]);
    expect(progress.competencies.map((c) => c.result)).toEqual([
      'NOT_YET_COMPETENT',
      'COMPETENT',
      'NO_OUTCOMES',
    ]);
  });

  it('ignores results of outcomes that are not listed, such as retired ones', () => {
    const progress = traineeProgress(
      [competencies[1]],
      new Map([
        ['3', 'PASSED'],
        ['retired', 'FAILED'],
      ]),
    );

    expect(progress.competencies[0].result).toBe('COMPETENT');
    expect(progress.overall.outcomesTotal).toBe(1);
  });
});
