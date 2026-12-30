/**
 * Escapes a single CSV field according to RFC 4180 (semicolon-delimited for pt-BR Excel compatibility).
 */
export function escapeCsvField(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value).replace(/\r?\n/g, ' ');
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Generates a UTF-8 BOM CSV file using Blob + ObjectURL (safe for '#', '%', '&', quotes, and newlines)
 * and triggers a browser download.
 */
export function downloadCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  delimiter: string = ';'
): void {
  const headerLine = headers.map((h) => escapeCsvField(h)).join(delimiter);
  const bodyLines = rows.map((row) => row.map((cell) => escapeCsvField(cell)).join(delimiter));
  const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Revoke object URL on next tick to avoid canceling download in some browsers
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
