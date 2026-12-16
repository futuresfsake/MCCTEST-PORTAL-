jest.mock('pdfkit', () => {
  return jest.fn().mockImplementation(() => {
    const doc: Record<string, any> = {};

    const chainMethods = [
      'pipe',
      'end',
      'addPage',
      'switchToPage',
      'rect',
      'stroke',
      'fill',
      'strokeColor',
      'font',
      'fontSize',
      'fillColor',
      'text',
    ];

    chainMethods.forEach((method) => {
      doc[method] = jest.fn().mockReturnValue(doc);
    });

    doc.bufferedPageRange = jest.fn().mockReturnValue({
      start: 0,
      count: 1,
    });

    doc.heightOfString = jest.fn().mockReturnValue(12);

    doc.page = {
      width: 842,
      height: 595,
    };

    return doc;
  });
});

import PDFDocument from 'pdfkit';
import { RosterPdfService } from './roster-pdf.service';

describe('RosterPdfService', () => {
  let service: RosterPdfService;
  let response: {
    setHeader: jest.Mock;
  };

  const batch = {
    batchId: '22222222-2222-4222-8222-222222222222',
    batchName: 'Batch 1',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-06-01'),
    batchStatus: 'ONGOING',
    trainerName: 'Test Trainer',
    traineeCount: 1,
    trainees: [
      {
        rowNumber: 1,
        name: 'Cruz, Juan',
        systemId: 'MCCTP-26-001',
        enrollmentStatus: 'ENROLLED',
        contactNumber: '09123456789',
        hoursCompleted: 24,
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RosterPdfService();
    response = {
      setHeader: jest.fn(),
    };
  });

  it('streams a batch PDF with the correct response headers', () => {
    service.streamBatch(
      response as never,
      {
        ...batch,
        program: {
          name: 'Test Program',
          program_code: 'TP-01',
        },
      },
      'mcctest-test-program-batch-1-2026-12-16.pdf',
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf',
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="mcctest-test-program-batch-1-2026-12-16.pdf"',
    );

    expect(PDFDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        size: 'A4',
        layout: 'landscape',
        bufferPages: true,
      }),
    );
  });

  it('pipes the batch PDF to the response and ends the document', () => {
    service.streamBatch(
      response as never,
      {
        ...batch,
        program: {
          name: 'Test Program',
          program_code: 'TP-01',
        },
      },
      'batch.pdf',
    );

    const doc = jest.mocked(PDFDocument).mock.results[0].value;

    expect(doc.pipe).toHaveBeenCalledWith(response);
    expect(doc.end).toHaveBeenCalled();
  });

  it('adds page numbers to the batch PDF', () => {
    service.streamBatch(
      response as never,
      {
        ...batch,
        program: {
          name: 'Test Program',
          program_code: 'TP-01',
        },
      },
      'batch.pdf',
    );

    const doc = jest.mocked(PDFDocument).mock.results[0].value;

    expect(doc.bufferedPageRange).toHaveBeenCalled();
    expect(doc.switchToPage).toHaveBeenCalledWith(0);

    expect(
      doc.text.mock.calls.some((call: unknown[]) =>
        String(call[0]).includes('Page 1 of 1'),
      ),
    ).toBe(true);
  });

  it('streams a program PDF containing multiple batch sections', () => {
    const secondBatch = {
      ...batch,
      batchId: '44444444-4444-4444-8444-444444444444',
      batchName: 'Batch 2',
    };

    service.streamProgram(
      response as never,
      {
        name: 'Test Program',
        program_code: 'TP-01',
      },
      [batch, secondBatch],
      'program.pdf',
    );

    const doc = jest.mocked(PDFDocument).mock.results[0].value;

    expect(doc.addPage).toHaveBeenCalledTimes(1);
    expect(doc.end).toHaveBeenCalled();
  });

  it('handles batches with no trainees', () => {
    service.streamBatch(
      response as never,
      {
        ...batch,
        traineeCount: 0,
        trainees: [],
        program: {
          name: 'Test Program',
          program_code: 'TP-01',
        },
      },
      'empty.pdf',
    );

    const doc = jest.mocked(PDFDocument).mock.results[0].value;

    expect(
      doc.text.mock.calls.some((call: unknown[]) =>
        String(call[0]).includes('No trainees found'),
      ),
    ).toBe(true);

    expect(doc.end).toHaveBeenCalled();
  });
});
