import { checkRow, splitName } from './import-row';
import type { CellValue, FieldKey, SheetRow } from './import-sheet';

const TODAY = new Date('2026-12-02T00:00:00Z');

/** A row that passes every check; each test changes one or two cells. */
function row(changes: Partial<Record<FieldKey, CellValue>> = {}): SheetRow {
  const values: Partial<Record<FieldKey, CellValue>> = {
    last: 'Reyes',
    first: 'Juan',
    middle: 'Santos',
    contact: '09171234567',
    street: '12 Rizal St.',
    brgy: 'Poblacion',
    muni: 'Mandaue City',
    district: 'District 6',
    prov: 'Cebu',
    gender: 'MALE',
    pob: 'Cebu City',
    dob: new Date('2000-05-17T00:00:00Z'),
    mother: 'Maria Reyes',
    father: 'Jose Reyes',
    civil: 'SINGLE',
    educ: 'COLLEGE',
    empl: 'UNEMPLOYED',
    ...changes,
  };
  return { excelRow: 9, cells: [], values };
}

const check = (changes?: Partial<Record<FieldKey, CellValue>>) =>
  checkRow(row(changes), { programHours: 160, today: TODAY });
const messages = (changes?: Partial<Record<FieldKey, CellValue>>) =>
  check(changes).issues.map((i) => `${i.level}: ${i.message}`);

describe('checkRow', () => {
  it('accepts a complete row and fills the defaults', () => {
    const result = check();
    expect(result.issues).toEqual([]);
    expect(result.trainee).toMatchObject({
      lastName: 'Reyes',
      firstName: 'Juan',
      contactNumber: '09171234567',
      gender: 'MALE',
      dateOfBirth: '2000-05-17',
      civilStatus: 'SINGLE',
      pwd: false,
      citizenship: 'FILIPINO',
      beneficiary: null,
    });
  });

  it('fixes ALL CAPS names and puts the 0 back on a phone number', () => {
    const result = check({ last: 'DELA CRUZ', contact: 9171234567 });
    expect(result.trainee?.lastName).toBe('Dela Cruz');
    expect(result.trainee?.contactNumber).toBe('09171234567');
    expect(result.issues.every((i) => i.level === 'cleaned')).toBe(true);
  });

  it.each([
    [{ last: '' }, 'Last Name is required'],
    [{ first: '=HYPERLINK("x")' }, 'First Name'],
    [{ first: 'Juan2' }, 'First Name'],
    [{ civil: 'Live-in' }, "Civil Status 'Live-in' is not an allowed value"],
    [
      { dob: new Date('2027-01-01T00:00:00Z') },
      'Date of Birth is in the future',
    ],
    [{ contact: '0917-ABC-1234' }, 'Contact'],
    [{ dob: { error: '#VALUE!' } }, 'Excel error'],
  ])('rejects %p', (changes, text) => {
    const result = check(changes);
    expect(result.trainee).toBeNull();
    expect(
      result.issues.some(
        (i) => i.level === 'error' && i.message.includes(text),
      ),
    ).toBe(true);
  });

  it('warns but still imports a trainee under 15 or with no middle name', () => {
    const young = check({ dob: new Date('2015-01-01T00:00:00Z') });
    expect(young.trainee).not.toBeNull();
    expect(young.issues.some((i) => i.level === 'warning')).toBe(true);

    const noMiddle = check({ middle: '' });
    expect(noMiddle.trainee).not.toBeNull();
    expect(noMiddle.issues.map((i) => i.level)).toContain('warning');
  });

  it('never uses REMARKS for the status, only warns on an unknown value', () => {
    expect(check({ remarks: 'DROPPED' }).issues).toEqual([]);
    expect(messages({ remarks: 'TRANSFERRED' })[0]).toMatch(
      /^warning: REMARKS 'TRANSFERRED'/,
    );
  });

  const beneficiary = {
    ben: 'Ana B. Reyes',
    rel: 'Mother',
    ben_contact: '09181234567',
    ben_addr: 'Cebu City',
    ben_id: 'ID-1',
  };

  it('imports a complete beneficiary', () => {
    expect(check(beneficiary).trainee?.beneficiary).toEqual({
      firstName: 'Ana',
      middleName: 'B.',
      lastName: 'Reyes',
      relationship: 'Mother',
      contactNumber: '09181234567',
      address: 'Cebu City',
      idNumber: 'ID-1',
    });
  });

  it('drops a partly filled beneficiary with a warning, keeps the trainee', () => {
    const result = check({ ...beneficiary, ben_contact: '' });
    expect(result.trainee).not.toBeNull();
    expect(result.trainee?.beneficiary).toBeNull();
    expect(result.issues[0].message).toMatch(/imported without a beneficiary/);
  });

  it('fixes the casing of each part of a beneficiary name', () => {
    expect(
      check({ ...beneficiary, ben: 'Maria de luna' }).trainee?.beneficiary,
    ).toMatchObject({ firstName: 'Maria', lastName: 'De Luna' });
    expect(
      check({ ...beneficiary, ben: 'MARIA B. DE LA CRUZ' }).trainee
        ?.beneficiary,
    ).toMatchObject({
      firstName: 'Maria',
      middleName: 'B.',
      lastName: 'De La Cruz',
    });
  });

  it.each(['de la cruz', 'DE LUNA', '  de   la  cruz '])(
    'keeps the spaces of a trainee last name like %p and fixes the casing',
    (last) => {
      const result = check({ last });
      expect(result.trainee?.lastName).toMatch(/^De (La Cruz|Luna)$/);
      expect(result.issues.every((i) => i.level === 'cleaned')).toBe(true);
    },
  );

  it('imports an unsure beneficiary split with a warning naming it', () => {
    const result = check({ ...beneficiary, ben: 'Juan Bautista Reyes' });
    expect(result.trainee?.beneficiary).toMatchObject({
      firstName: 'Juan Bautista',
      lastName: 'Reyes',
    });
    expect(result.issues).toEqual([
      expect.objectContaining({
        level: 'warning',
        message:
          "Beneficiary read as first 'Juan Bautista', last 'Reyes'; check the name",
      }),
    ]);
  });
});

describe('splitName (beneficiary in one cell, audit F-9)', () => {
  it.each([
    ['John Paul D. Catubig', 'John Paul', 'D.', 'Catubig'],
    ['Juan Reyes', 'Juan', '', 'Reyes'],
    ['Ana Dela Cruz', 'Ana', '', 'Dela Cruz'],
    ['Ana Maria Dela Cruz', 'Ana Maria', '', 'Dela Cruz'],
    ['Ana B. Dela Cruz', 'Ana', 'B.', 'Dela Cruz'],
    ['Jose Delos Santos', 'Jose', '', 'Delos Santos'],
    ['Juan De la Cruz', 'Juan', '', 'De la Cruz'],
    ['Carlo De los Reyes', 'Carlo', '', 'De los Reyes'],
    ['Mark Del Rosario', 'Mark', '', 'Del Rosario'],
    ['Lito San Juan', 'Lito', '', 'San Juan'],
    ['Rosa Sta. Maria', 'Rosa', '', 'Sta. Maria'],
    ['Ben Sto. Domingo', 'Ben', '', 'Sto. Domingo'],
    ['Pedro Santos Jr.', 'Pedro', '', 'Santos Jr.'],
    ['Pedro C. Santos III', 'Pedro', 'C.', 'Santos III'],
    ['Cruz, Ana B.', 'Ana', 'B.', 'Cruz'],
    ['Dela Cruz, Ana', 'Ana', '', 'Dela Cruz'],
    ['Santos Jr., Pedro', 'Pedro', '', 'Santos Jr.'],
    ['Ma. Luisa Reyes', 'Ma. Luisa', '', 'Reyes'],
    ['Maria De Luna', 'Maria', '', 'De Luna'],
    ['Maria B. de Luna', 'Maria', 'B.', 'de Luna'],
    ['De Luna, Maria', 'Maria', '', 'De Luna'],
  ])('%s', (full, firstName, middleName, lastName) => {
    expect(splitName(full)).toEqual({
      firstName,
      middleName,
      lastName,
      unsure: false,
    });
  });

  it('marks a full middle name or a single word as unsure', () => {
    expect(splitName('Juan Bautista Reyes')).toMatchObject({
      firstName: 'Juan Bautista',
      lastName: 'Reyes',
      unsure: true,
    });
    expect(splitName('Rosa de Luna Reyes')).toMatchObject({
      lastName: 'de Luna Reyes',
      unsure: true,
    });
    expect(splitName('Juan De la Cruz Reyes').unsure).toBe(true);
    expect(splitName('Maria')).toEqual({
      firstName: 'Maria',
      middleName: '',
      lastName: '',
      unsure: true,
    });
  });
});
