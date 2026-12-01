import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import { HttpError } from './http.js';

const MAX_CHARS = 50_000;

/** Extract plain text from an uploaded CV (multer memory file). */
export async function extractCvText(file) {
  const name = file.originalname.toLowerCase();
  let text = '';
  try {
    if (name.endsWith('.pdf')) {
      const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
      const out = await extractText(pdf, { mergePages: true });
      text = Array.isArray(out.text) ? out.text.join('\n') : out.text;
    } else if (name.endsWith('.docx')) {
      text = (await mammoth.extractRawText({ buffer: file.buffer })).value;
    } else if (name.endsWith('.txt')) {
      text = file.buffer.toString('utf8');
    } else if (name.endsWith('.doc')) {
      // Legacy binary Word files can't be parsed reliably; keep the upload but without text.
      return '';
    } else {
      throw new HttpError(400, 'Please upload a PDF, DOCX or TXT file.');
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(422, 'We could not read that file. Is it a valid, non-password-protected document?');
  }
  return text.replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_CHARS);
}
