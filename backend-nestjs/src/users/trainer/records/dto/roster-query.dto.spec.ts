import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ROSTER_MAX_PAGE,
  ROSTER_PAGE_SIZE,
  RosterQueryDto,
} from './roster-query.dto';
import { RosterExportQueryDto } from './roster-export-query.dto';
import { enrollment_status_enum } from '../../../../generated/prisma/enums';

describe('trainer records DTOs', () => {
  it('uses the expected roster pagination defaults', () => {
    const query = plainToInstance(RosterQueryDto, {});

    expect(query.page).toBe(1);
    expect(ROSTER_PAGE_SIZE).toBe(20);
    expect(ROSTER_MAX_PAGE).toBe(10000);
  });

  it('accepts a valid page and search query', async () => {
    const query = plainToInstance(RosterQueryDto, {
      page: '2',
      search: 'Juan Cruz',
      status: enrollment_status_enum.ENROLLED,
    });

    const errors = await validate(query);

    expect(errors).toHaveLength(0);
    expect(query.page).toBe(2);
  });

  it('rejects invalid pagination values', async () => {
    for (const page of ['0', '-1', '1.5', '10001', 'abc']) {
      const query = plainToInstance(RosterQueryDto, { page });
      const errors = await validate(query);

      expect(errors.some((error) => error.property === 'page')).toBe(true);
    }
  });

  it('rejects search strings longer than 100 characters', async () => {
    const query = plainToInstance(RosterQueryDto, {
      search: 'a'.repeat(101),
    });

    const errors = await validate(query);

    expect(errors.some((error) => error.property === 'search')).toBe(true);
  });

  it('rejects search strings containing null characters', async () => {
    const query = plainToInstance(RosterQueryDto, {
      search: 'Juan\u0000Cruz',
    });

    const errors = await validate(query);

    expect(errors.some((error) => error.property === 'search')).toBe(true);
  });

  it('rejects invalid enrollment statuses', async () => {
    const query = plainToInstance(RosterQueryDto, {
      status: 'UNKNOWN',
    });

    const errors = await validate(query);

    expect(errors.some((error) => error.property === 'status')).toBe(true);
  });

  it('defaults includeInactive to false', async () => {
    const query = plainToInstance(RosterExportQueryDto, {});

    expect(query.includeInactive).toBe(false);
    expect(await validate(query)).toHaveLength(0);
  });

  it.each([
    ['true', true],
    ['false', false],
  ])(
    'transforms includeInactive=%s into a boolean',
    async (value, expected) => {
      const query = plainToInstance(RosterExportQueryDto, {
        includeInactive: value,
      });

      expect(query.includeInactive).toBe(expected);
      expect(await validate(query)).toHaveLength(0);
    },
  );

  it('rejects invalid includeInactive values', async () => {
    const query = plainToInstance(RosterExportQueryDto, {
      includeInactive: 'yes',
    });

    const errors = await validate(query);

    expect(errors.some((error) => error.property === 'includeInactive')).toBe(
      true,
    );
  });
});
