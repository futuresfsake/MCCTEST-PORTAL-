import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegistrarClearanceDecisionDto } from './registrar-clearance-decision.dto';

describe('RegistrarClearanceDecisionDto', () => {
  const base = {
    surrenderedId: false,
    financesCleared: false,
    documentsSubmitted: false,
  };

  it('requires a reason to reject', async () => {
    const dto = plainToInstance(RegistrarClearanceDecisionDto, {
      ...base,
      action: 'REJECT',
      remarks: '  ',
    });

    expect(await validate(dto)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'remarks' }),
      ]),
    );
  });

  it('requires all decision checks to be booleans', async () => {
    const dto = plainToInstance(RegistrarClearanceDecisionDto, {
      action: 'VALIDATE',
      surrenderedId: true,
      financesCleared: true,
    });

    expect(await validate(dto)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'documentsSubmitted' }),
      ]),
    );
  });

  it('allows optional validation remarks and caps their length', async () => {
    const valid = plainToInstance(RegistrarClearanceDecisionDto, {
      ...base,
      action: 'VALIDATE',
    });
    const tooLong = plainToInstance(RegistrarClearanceDecisionDto, {
      ...base,
      action: 'VALIDATE',
      remarks: 'x'.repeat(1001),
    });

    expect(await validate(valid)).toHaveLength(0);
    expect(await validate(tooLong)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'remarks' }),
      ]),
    );
  });
  it.each(['REJECT', 'VALIDATE'])(
    'refuses a NUL character in the remark on %s (F-2)',
    async (action) => {
      const dto = plainToInstance(RegistrarClearanceDecisionDto, {
        ...base,
        action,
        remarks: 'Library slip\u0000 missing',
      });

      const errors = await validate(dto);
      expect(errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            property: 'remarks',
            constraints: expect.objectContaining({
              notContains: 'Remove the unsupported character',
            }),
          }),
        ]),
      );
    },
  );
});
