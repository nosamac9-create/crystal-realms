/* The check on an uploaded file, for the mock services. The backend makes
   the same check in backend/app/pdf_check.py. */

export const MAX_BYTES = 50 * 1024 * 1024;

/** What is wrong with the file, or '' when it is a PDF that can be read. */
export async function pdfProblem(file) {
  if (!file?.name) return 'Choose a PDF file.';
  if (!/\.pdf$/i.test(file.name)) return 'This is not a PDF. Save the material as a PDF and upload it again.';
  if (file.size === 0) return 'This file is empty, so it cannot be read.';
  if (file.size > MAX_BYTES) return 'This file is larger than 50 MB. Upload a smaller PDF.';
  const firstBytes = await file.slice(0, 5).text().catch(() => '');
  return firstBytes === '%PDF-' ? '' : 'This file cannot be read as a PDF. It may be damaged. Export it again and upload the new copy.';
}
