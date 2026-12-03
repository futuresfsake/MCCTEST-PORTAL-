import 'reflect-metadata';

jest.mock('../../../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../../../auth/guards/roles.guard', () => ({
  RolesGuard: class RolesGuard {},
}));

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateCompetencyDto,
  CreateOutcomeDto,
  ReorderDto,
} from './dto/competency-setup.dto';
import { TrainerCompetenciesController } from './trainer-competencies.controller';

const ID = '11111111-1111-4111-8111-111111111111';

const failures = async (type: new () => object, body: object) =>
  (await validate(plainToInstance(type, body), { whitelist: true })).length;

describe('setup input', () => {
  const competency = { category: 'CORE', code: 'C1', title: 'Weld' };

  it('accepts a competency and trims it', async () => {
    const dto = plainToInstance(CreateCompetencyDto, {
      ...competency,
      code: '  C1 ',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.code).toBe('C1');
  });

  it.each([
    ['an unknown category', { category: 'OTHER' }],
    ['a blank code', { code: '  ' }],
    ['a code over 20', { code: 'a'.repeat(21) }],
    ['a blank title', { title: '' }],
    ['a long title', { title: 'a'.repeat(201) }],
    ['a long source note', { sourceReference: 'a'.repeat(201) }],
    ['a NUL character', { title: 'a\u0000' + 'b' }],
  ])('refuses %s', async (_label, change) => {
    await expect(
      failures(CreateCompetencyDto, { ...competency, ...change }),
    ).resolves.toBeGreaterThan(0);
  });

  it.each([0, 1000, 1.5, '1'])('refuses outcome number %s', async (number) => {
    await expect(
      failures(CreateOutcomeDto, { number, description: 'x' }),
    ).resolves.toBeGreaterThan(0);
  });

  it('refuses a competency listed twice in a new order', async () => {
    const entry = { competencyId: ID, outcomeIds: [] };
    await expect(
      failures(ReorderDto, { competencies: [entry, entry] }),
    ).resolves.toBeGreaterThan(0);
  });
});

describe.each([[TrainerCompetenciesController, 'trainer/competencies']])(
  '%p',
  (controller, path) => {
    it('is for logged-in trainers only', () => {
      expect(Reflect.getMetadata('path', controller)).toBe(path);
      expect(Reflect.getMetadata('roles', controller)).toEqual(['TRAINER']);
      const guards = Reflect.getMetadata('__guards__', controller) as {
        name: string;
      }[];
      expect(guards.map((g) => g.name)).toEqual(['JwtAuthGuard', 'RolesGuard']);
    });
  },
);
