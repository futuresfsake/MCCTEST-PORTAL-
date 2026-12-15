import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/guards/roles.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/enums/role.enum';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';
import { DataImportService } from './data-import.service';
import type { UploadedSheet } from './data-import.service';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import { MAX_FILE_BYTES } from './import-sheet';

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0]);

/** Refuses anything that is not an .xlsx workbook, before parsing. */
function checkFile(file: UploadedSheet | undefined): UploadedSheet {
  if (!file?.buffer?.length) {
    throw new BadRequestException('Choose an Excel file (.xlsx) to upload.');
  }
  const name = (file.originalname ?? '').toLowerCase();
  const head = file.buffer.subarray(0, 4);
  if (name.endsWith('.xls') || head.equals(OLE)) {
    throw new BadRequestException(
      'Old .xls files cannot be read yet. Open the file in Excel, choose Save As, pick "Excel Workbook (.xlsx)" and upload that.',
    );
  }
  if (!name.endsWith('.xlsx') || !head.equals(ZIP)) {
    throw new BadRequestException('Only Excel files (.xlsx) can be imported.');
  }
  return file;
}

const upload = FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
});

/** MP-44: legacy Excel import of trainee records. */
@Controller('admin/import-data')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class DataImportController {
  constructor(private readonly dataImportService: DataImportService) {}

  /** POST /api/admin/import-data/preview: checks the file, saves nothing. */
  @Post('preview')
  @HttpCode(200)
  @UseInterceptors(upload)
  preview(@UploadedFile() file: UploadedSheet) {
    return this.dataImportService.preview(checkFile(file));
  }

  /** POST /api/admin/import-data/confirm: inserts the importable rows. */
  @Post('confirm')
  @UseInterceptors(upload)
  confirm(
    @UploadedFile() file: UploadedSheet,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.dataImportService.confirm(checkFile(file), user.id);
  }

  /** POST /api/admin/import-data/rejected-rows: the rows not imported, as .xlsx. */
  @Post('rejected-rows')
  @HttpCode(200)
  @UseInterceptors(upload)
  async rejectedRows(@UploadedFile() file: UploadedSheet) {
    const checked = checkFile(file);
    const buffer = await this.dataImportService.rejectedRowsWorkbook(checked);
    const base = (checked.originalname || 'import')
      .replace(/\.xlsx$/i, '')
      .replace(/[^\w.-]+/g, '_');
    return new StreamableFile(buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${base}_rejected_rows.xlsx"`,
    });
  }

  /** GET /api/admin/import-data/history */
  @Get('history')
  history(@Query() query: ImportHistoryQueryDto) {
    return this.dataImportService.history(query.page ?? 1, query.limit ?? 10);
  }
}
