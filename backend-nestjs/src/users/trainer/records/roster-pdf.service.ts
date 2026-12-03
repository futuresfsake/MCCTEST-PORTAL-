import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import type { Response } from 'express';

const ROSTER_PDF_LAYOUT = {
  size: 'A4' as const,
  layout: 'landscape' as const,
  margin: 36,
};

export interface RosterPdfTrainee {
  rowNumber: number;
  name: string;
  systemId: string;
  enrollmentStatus: string;
  contactNumber: string;
  hoursCompleted: number | null;
}

export interface RosterPdfBatch {
  batchId: string;
  batchName: string;
  startDate: Date;
  endDate: Date | null;
  batchStatus: string;
  trainerName: string;
  traineeCount: number;
  trainees: RosterPdfTrainee[];
}

@Injectable()
export class RosterPdfService {
  streamBatch(
    response: Response,
    batch: RosterPdfBatch & {
      program: {
        name: string;
        program_code: string;
      };
    },
    filename: string,
  ): void {
    const doc = new PDFDocument(ROSTER_PDF_LAYOUT);

    this.setResponseHeaders(response, filename);
    doc.pipe(response);

    this.writeBatchSection(doc, batch, batch.program.name);
    doc.end();
  }

  streamProgram(
    response: Response,
    program: {
      name: string;
      program_code: string;
    },
    batches: RosterPdfBatch[],
    filename: string,
  ): void {
    const doc = new PDFDocument(ROSTER_PDF_LAYOUT);

    this.setResponseHeaders(response, filename);
    doc.pipe(response);

    batches.forEach((batch, index) => {
      if (index > 0) {
        doc.addPage();
      }

      this.writeBatchSection(doc, batch, program.name);
    });

    doc.end();
  }

  private setResponseHeaders(
    response: Response,
    filename: string,
  ): void {
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
  }

  private writeBatchSection(
    doc: InstanceType<typeof PDFDocument>,
    batch: RosterPdfBatch,
    programName: string,
  ): void {
    const margin = ROSTER_PDF_LAYOUT.margin;
    const pageWidth = doc.page.width;

    const generatedAt = new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());

    const formatDate = (date: Date | null) =>
      date
        ? new Intl.DateTimeFormat('en-PH', {
            timeZone: 'Asia/Manila',
            dateStyle: 'medium',
          }).format(date)
        : 'Not set';

    const drawHeader = () => {
      let y = margin;

      // Placeholder for the official MCCTEST logo.
      doc
        .rect(margin, y, 90, 38)
        .stroke();

      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .text('MCCTEST', margin + 8, y + 12, {
          width: 74,
          align: 'center',
        });

      doc
        .font('Helvetica-Bold')
        .fontSize(16)
        .text('TRAINEE RECORDS', margin + 105, y + 2);

      doc
        .font('Helvetica')
        .fontSize(9)
        .text(`Generated: ${generatedAt}`, margin + 105, y + 23);

      y += 52;

      doc.font('Helvetica-Bold').fontSize(10);
      doc.text(`Program: ${programName}`, margin, y);
      y += 16;

      doc.text(`Batch: ${batch.batchName}`, margin, y);
      y += 16;

      doc.font('Helvetica').fontSize(9);
      doc.text(
        `Start Date: ${formatDate(batch.startDate)}    End Date: ${formatDate(batch.endDate)}`,
        margin,
        y,
      );
      y += 14;

      doc.text(
        `Batch Status: ${batch.batchStatus}    Trainer: ${batch.trainerName || 'Not available'}`,
        margin,
        y,
      );
      y += 14;

      doc.text(`Trainee Count: ${batch.traineeCount}`, margin, y);

      return y + 22;
    };

    const columns = [
      { label: '#', width: 28 },
      { label: 'Trainee Name', width: 220 },
      { label: 'System ID', width: 110 },
      { label: 'Enrollment Status', width: 125 },
      { label: 'Contact Number', width: 130 },
      { label: 'Hours Completed', width: 156 },
    ];

    const tableWidth = columns.reduce(
      (total, column) => total + column.width,
      0,
    );

    const drawTableHeader = (y: number) => {
      let x = margin;

      doc.rect(x, y, tableWidth, 24).fill('#E8EEF5');

      doc.fillColor('#000000').font('Helvetica-Bold').fontSize(8);

      columns.forEach((column) => {
        doc.text(column.label, x + 4, y + 8, {
          width: column.width - 8,
          align: 'left',
        });
        x += column.width;
      });

      return y + 24;
    };

    let y = drawHeader();
    y = drawTableHeader(y);

    doc.font('Helvetica').fontSize(8).fillColor('#000000');

    if (batch.trainees.length === 0) {
      doc.text('No trainees found for this batch.', margin, y + 10);
      return;
    }

    batch.trainees.forEach((trainee) => {
      const values = [
        String(trainee.rowNumber),
        trainee.name || 'Not available',
        trainee.systemId || 'Not available',
        trainee.enrollmentStatus,
        trainee.contactNumber || 'Not available',
        trainee.hoursCompleted === null
          ? '-'
          : `${trainee.hoursCompleted}`,
      ];

      const rowHeight = 30;

      if (y + rowHeight > doc.page.height - margin) {
        doc.addPage();
        y = drawHeader();
        y = drawTableHeader(y);
        doc.font('Helvetica').fontSize(8).fillColor('#000000');
      }

      let x = margin;

      columns.forEach((column, index) => {
        doc
          .rect(x, y, column.width, rowHeight)
          .strokeColor('#CCCCCC')
          .stroke();

        doc.fillColor('#000000').text(
          values[index],
          x + 4,
          y + 8,
          {
            width: column.width - 8,
            height: rowHeight - 10,
            ellipsis: true,
          },
        );

        x += column.width;
      });

      y += rowHeight;
    });
  }
}
