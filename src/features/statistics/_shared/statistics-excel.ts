import * as XLSX from 'xlsx';
import type { ExcelSheetData } from './statistics.types';

/** Exports one or more sheets to an `.xlsx` file using the installed `xlsx` library. */
export function exportStatsExcel(fileName: string, sheets: ExcelSheetData[]): void {
  const wb = XLSX.utils.book_new();

  for (const sheet of sheets) {
    const aoa: (string | number)[][] = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const colWidths = sheet.headers.map((header, colIdx) => {
      const maxLen = Math.max(
        header.length,
        ...sheet.rows.map((r) => String(r[colIdx] ?? '').length),
      );
      return { wch: Math.min(Math.max(maxLen + 4, 14), 48) };
    });
    ws['!cols'] = colWidths;
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }

  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
