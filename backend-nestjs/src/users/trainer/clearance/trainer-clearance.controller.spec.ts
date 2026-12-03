import 'reflect-metadata';

jest.mock('../../../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../../../auth/guards/roles.guard', () => ({
  RolesGuard: class RolesGuard {},
}));

import { RequestMethod } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';
import { TrainerClearanceController } from './trainer-clearance.controller';

const ID = '55555555-5555-4555-8555-555555555555';
const user = {
  id: 'trainer-1',
  role: 'TRAINER',
} as unknown as AuthenticatedUser;

describe('TrainerClearanceController', () => {
  const service = {
    listForTrainer: jest.fn().mockResolvedValue('list'),
    getTrainerFilterOptions: jest.fn().mockResolvedValue('options'),
    getForTrainer: jest.fn().mockResolvedValue('detail'),
    decideByTrainer: jest.fn().mockResolvedValue('decided'),
  };
  const controller = new TrainerClearanceController(service as never);

  it('lives at /trainer/clearance-requests, for the TRAINER role only, behind both guards', () => {
    const type = TrainerClearanceController;
    expect(Reflect.getMetadata('path', type)).toBe(
      'trainer/clearance-requests',
    );
    expect(Reflect.getMetadata('roles', type)).toEqual(['TRAINER']);
    const guards = Reflect.getMetadata('__guards__', type) as {
      name: string;
    }[];
    expect(guards.map((g) => g.name)).toEqual(['JwtAuthGuard', 'RolesGuard']);
  });

  it('maps the four routes, with filter-options before :id', () => {
    const proto = TrainerClearanceController.prototype;
    const route = (name: keyof TrainerClearanceController) => {
      const handler = Object.getOwnPropertyDescriptor(proto, name)
        ?.value as object;
      return [
        Reflect.getMetadata('path', handler) as string,
        Reflect.getMetadata('method', handler) as RequestMethod,
      ];
    };
    expect(route('list')).toEqual(['/', RequestMethod.GET]);
    expect(route('filterOptions')).toEqual([
      'filter-options',
      RequestMethod.GET,
    ]);
    expect(route('getOne')).toEqual([':id', RequestMethod.GET]);
    expect(route('decide')).toEqual([':id/validate', RequestMethod.PATCH]);
    const names = Object.getOwnPropertyNames(proto);
    expect(names.indexOf('filterOptions')).toBeLessThan(
      names.indexOf('getOne'),
    );
  });

  it('always passes the logged-in trainer, never a value from the request', async () => {
    await expect(controller.list(user, { status: 'ALL' })).resolves.toBe(
      'list',
    );
    expect(service.listForTrainer).toHaveBeenCalledWith('trainer-1', {
      status: 'ALL',
    });
    await expect(controller.filterOptions(user)).resolves.toBe('options');
    expect(service.getTrainerFilterOptions).toHaveBeenCalledWith('trainer-1');
    await expect(controller.getOne(user, ID)).resolves.toBe('detail');
    expect(service.getForTrainer).toHaveBeenCalledWith('trainer-1', ID);
    const body = { decision: 'REJECT' as const, remarks: 'Tools not returned' };
    await expect(controller.decide(user, ID, body)).resolves.toBe('decided');
    expect(service.decideByTrainer).toHaveBeenCalledWith('trainer-1', ID, body);
  });
});
