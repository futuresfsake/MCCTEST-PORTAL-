import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TrainerClearanceDecisionDto } from './trainer-clearance-decision.dto';
import { TrainerClearanceQueryDto } from './trainer-clearance-query.dto';

const allChecks = {
  hoursComplete: true,
  assessmentsComplete: true,
  portfolioSubmitted: true,
  toolsReturned: true,
};

const errorsOf = async (type: new () => object, body: object) =>
  validate(plainToInstance(type, body), { whitelist: true });
const failures = async (type: new () => object, body: object) =>
  (await errorsOf(type, body)).map((e) => e.property);

describe('trainer clearance decision', () => {
  const decide = (body: object) => failures(TrainerClearanceDecisionDto, body);

  it('accepts a validate with all four checks, with or without remarks', async () => {
    await expect(
      decide({ decision: 'VALIDATE', ...allChecks }),
    ).resolves.toEqual([]);
    await expect(
      decide({ decision: 'VALIDATE', ...allChecks, remarks: 'Complete' }),
    ).resolves.toEqual([]);
  });

  it.each(Object.keys(allChecks))(
    'refuses a validate with %s false or missing',
    async (key) => {
      await expect(
        decide({ decision: 'VALIDATE', ...allChecks, [key]: false }),
      ).resolves.toEqual([key]);
      const without: Record<string, unknown> = {
        decision: 'VALIDATE',
        ...allChecks,
      };
      delete without[key];
      await expect(decide(without)).resolves.toEqual([key]);
    },
  );

  it('treats null as not sent: a validate with remarks null, a reject with a check null (#3)', async () => {
    await expect(
      decide({ decision: 'VALIDATE', ...allChecks, remarks: null }),
    ).resolves.toEqual([]);
    await expect(
      decide({ decision: 'REJECT', remarks: 'No', hoursComplete: null }),
    ).resolves.toEqual([]);
    // Still refused where it matters: a null check on validate, a null reason on reject.
    await expect(
      decide({ decision: 'VALIDATE', ...allChecks, toolsReturned: null }),
    ).resolves.toEqual(['toolsReturned']);
    await expect(
      decide({ decision: 'REJECT', remarks: null }),
    ).resolves.toEqual(['remarks']);
  });

  it('refuses a check that is not a boolean', async () => {
    await expect(
      decide({ decision: 'VALIDATE', ...allChecks, toolsReturned: 'yes' }),
    ).resolves.toEqual(['toolsReturned']);
  });

  it('accepts a reject with a reason and no checks, or with checks false', async () => {
    await expect(
      decide({ decision: 'REJECT', remarks: 'Tools not returned' }),
    ).resolves.toEqual([]);
    await expect(
      decide({
        decision: 'REJECT',
        remarks: 'Tools not returned',
        hoursComplete: true,
        toolsReturned: false,
      }),
    ).resolves.toEqual([]);
  });

  it('refuses a reject with no reason, an empty one or only spaces', async () => {
    for (const remarks of [undefined, '', '   ']) {
      await expect(decide({ decision: 'REJECT', remarks })).resolves.toEqual([
        'remarks',
      ]);
    }
  });

  it('limits remarks to 1,000 characters (T-43) and refuses the NUL character', async () => {
    await expect(
      decide({ decision: 'REJECT', remarks: 'x'.repeat(1000) }),
    ).resolves.toEqual([]);
    await expect(
      decide({ decision: 'REJECT', remarks: 'x'.repeat(1001) }),
    ).resolves.toEqual(['remarks']);
    await expect(
      decide({ decision: 'VALIDATE', ...allChecks, remarks: 'a\u0000b' }),
    ).resolves.toEqual(['remarks']);
  });

  it('reports only the first failing remark rule, one message each (F-1)', async () => {
    const messages = async (body: object) =>
      (await errorsOf(TrainerClearanceDecisionDto, body)).flatMap((e) =>
        Object.values(e.constraints ?? {}),
      );
    for (const remarks of [undefined, '', '   ', null]) {
      await expect(messages({ decision: 'REJECT', remarks })).resolves.toEqual([
        'A reason is required to reject a request',
      ]);
    }
    await expect(
      messages({ decision: 'REJECT', remarks: 42 }),
    ).resolves.toEqual(['remarks must be a string']);
    await expect(
      messages({ decision: 'REJECT', remarks: `${'x'.repeat(1001)}\u0000` }),
    ).resolves.toEqual(['Remove the unsupported character']);
    await expect(
      messages({ decision: 'REJECT', remarks: 'x'.repeat(1001) }),
    ).resolves.toEqual([
      'remarks must be shorter than or equal to 1000 characters',
    ]);
  });

  it('trims the remarks', () => {
    const dto = plainToInstance(TrainerClearanceDecisionDto, {
      decision: 'REJECT',
      remarks: '  Tools not returned  ',
    });
    expect(dto.remarks).toBe('Tools not returned');
  });

  it('refuses an unknown decision', async () => {
    await expect(
      decide({ decision: 'APPROVE', ...allChecks }),
    ).resolves.toContain('decision');
  });

  it('drops fields the trainer does not own (status, validator, Registrar and Encoder)', () => {
    const dto = plainToInstance(TrainerClearanceDecisionDto, {
      decision: 'VALIDATE',
      ...allChecks,
      status: 'RELEASED',
      trainerValidatedBy: 'someone-else',
      registrar_validated_by: 'someone-else',
    });
    // The global pipe runs with whitelist: true, which strips the unknown fields.
    return validate(dto, { whitelist: true }).then((errors) => {
      expect(errors).toEqual([]);
      expect(dto).not.toHaveProperty('status');
      expect(dto).not.toHaveProperty('trainerValidatedBy');
      expect(dto).not.toHaveProperty('registrar_validated_by');
    });
  });
});

describe('trainer clearance list query', () => {
  const query = (body: object) => failures(TrainerClearanceQueryDto, body);

  it('accepts every view, a batch, a search and paging', async () => {
    for (const status of [
      'WAITING',
      'ALL',
      'VALIDATED_BY_ME',
      'REJECTED_BY_ME',
      'DECIDED',
    ]) {
      await expect(
        query({
          status,
          batchId: '66666666-6666-4666-8666-666666666666',
          search: 'ana',
          page: '2',
          limit: '50',
        }),
      ).resolves.toEqual([]);
    }
  });

  it('refuses an unknown view, a bad batch id, a long search and bad paging', async () => {
    await expect(query({ status: 'PENDING' })).resolves.toEqual(['status']);
    await expect(query({ batchId: 'batch-1' })).resolves.toEqual(['batchId']);
    await expect(query({ search: 'x'.repeat(101) })).resolves.toEqual([
      'search',
    ]);
    await expect(query({ page: '0' })).resolves.toEqual(['page']);
    await expect(query({ limit: '51' })).resolves.toEqual(['limit']);
  });

  it('trims the search', () => {
    expect(
      plainToInstance(TrainerClearanceQueryDto, { search: '  ana  ' }).search,
    ).toBe('ana');
  });
});
