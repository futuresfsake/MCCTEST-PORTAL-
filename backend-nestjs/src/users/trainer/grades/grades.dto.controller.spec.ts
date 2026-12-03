import 'reflect-metadata';

jest.mock('../../../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../../../auth/guards/roles.guard', () => ({
  RolesGuard: class RolesGuard {},
}));

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SaveResultsDto } from './dto/grades.dto';
import { TrainerGradesController } from './trainer-grades.controller';

const ID = '11111111-1111-4111-8111-111111111111';
const result = {
  enrollmentId: ID,
  outcomeId: ID,
  status: 'PASSED',
  method: 'ORAL',
  dateChecked: '2026-11-01',
  expectedUpdatedAt: null,
};

const failures = async (type: new () => object, body: object) =>
  (await validate(plainToInstance(type, body), { whitelist: true })).length;

describe('grading input', () => {
  const check = (change: object) =>
    failures(SaveResultsDto, { results: [{ ...result, ...change }] });

  it('accepts a complete result', async () => {
    await expect(check({})).resolves.toBe(0);
  });

  it('accepts a started assessment without a method', async () => {
    await expect(check({ status: 'PENDING', method: undefined })).resolves.toBe(
      0,
    );
  });

  it.each([
    ['no method', { method: undefined }],
    ['an unknown method', { method: 'ONLINE' }],
    ['not yet assessed as a result', { status: 'NOT_YET_ASSESSED' }],
    ['a score', { status: 85 }],
    ['a bad date', { dateChecked: '01/11/2026' }],
    ['a bad id', { enrollmentId: 'abc' }],
    ['a long remark', { remarks: 'a'.repeat(501) }],
    ['a long reason', { reason: 'a'.repeat(501) }],
    ['a NUL character', { remarks: 'a\u0000' + 'b' }],
    ['no expected version', { expectedUpdatedAt: undefined }],
  ])('refuses %s', async (_label, change) => {
    await expect(check(change)).resolves.toBeGreaterThan(0);
  });

  it.each([
    ['an empty list', []],
    ['more than 200 results', Array(201).fill(result)],
  ])('refuses %s', async (_label, results) => {
    await expect(
      failures(SaveResultsDto, { results }),
    ).resolves.toBeGreaterThan(0);
  });

  it('drops a grader sent by the client', async () => {
    const dto = plainToInstance(SaveResultsDto, {
      results: [{ ...result, assessed_by: ID }],
    });
    await validate(dto, { whitelist: true });
    expect(dto.results[0]).not.toHaveProperty('assessed_by');
  });
});

describe.each([[TrainerGradesController, 'trainer/grades']])(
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

describe('TrainerGradesController', () => {
  it('passes the logged-in user, not anything from the request', async () => {
    const service = { save: jest.fn() };
    const controller = new TrainerGradesController(service as never);
    await controller.save({ id: 'me' } as never, ID, { results: [] });
    expect(service.save).toHaveBeenCalledWith('me', ID, { results: [] });
  });

  it('sends the export as a CSV download for the logged-in user', async () => {
    const service = {
      exportCsv: jest.fn().mockResolvedValue({
        fileName: 'Batch_grades_2026-12-01.csv',
        content: 'csv',
      }),
    };
    const headers: Record<string, string> = {};
    const res = {
      setHeader: (name: string, value: string) => (headers[name] = value),
    };
    const controller = new TrainerGradesController(service as never);

    await expect(
      controller.export({ id: 'me' } as never, ID, res as never),
    ).resolves.toBe('csv');
    expect(service.exportCsv).toHaveBeenCalledWith('me', ID);
    expect(headers).toEqual({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition':
        'attachment; filename="Batch_grades_2026-12-01.csv"',
      'Cache-Control': 'no-store',
    });
  });
});
