/**
 * Single client-side Storage module for Seliber.
 *
 * Every file upload, deletion, cover lookup, and secure 10-minute download link
 * goes through this one module. Firestore stores ONLY file paths
 * (for example "books/uid123/my-guide.pdf"), never raw URLs.
 *
 * To migrate files to Cloudflare R2 later, update only this file and
 * functions/src/storage.ts.
 */
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { functions, storage } from './firebase';
import { BUNDLED_COVER_ASSETS, MAX_BOOK_FILE_BYTES, MAX_COVER_FILE_BYTES } from './constants';

const coverUrlCache = new Map<string, string>();

function sanitizeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 64) || 'file';
}

export async function uploadCoverFile(
  file: File,
  ownerPathPrefix: string
): Promise<{ path: string }> {
  const validTypes = ['image/jpeg', 'image/png'];
  if (!validTypes.includes(file.type)) {
    throw new Error('Cover image must be a JPG or PNG file.');
  }
  if (file.size > MAX_COVER_FILE_BYTES) {
    throw new Error('Cover image must be 2 MB or smaller.');
  }

  const ext = file.type === 'image/png' ? 'png' : 'jpg';
  const filePath = `${ownerPathPrefix}/${Date.now()}-${sanitizeFileName(file.name.replace(/\.[^.]+$/, ''))}.${ext}`;
  const storageRef = ref(storage, filePath);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return { path: filePath };
}

export async function uploadEbookFile(
  file: File,
  ownerPathPrefix: string
): Promise<{ path: string; sizeBytes: number; format: 'PDF' | 'EPUB' }> {
  const lower = file.name.toLowerCase();
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
  const isEpub = file.type === 'application/epub+zip' || lower.endsWith('.epub');

  if (!isPdf && !isEpub) {
    throw new Error('Ebook file must be a PDF or EPUB.');
  }
  if (file.size > MAX_BOOK_FILE_BYTES) {
    throw new Error('Ebook file must be 50 MB or smaller.');
  }

  const format: 'PDF' | 'EPUB' = isPdf ? 'PDF' : 'EPUB';
  const ext = isPdf ? 'pdf' : 'epub';
  const contentType = isPdf ? 'application/pdf' : 'application/epub+zip';
  const filePath = `${ownerPathPrefix}/${Date.now()}-${sanitizeFileName(file.name.replace(/\.[^.]+$/, ''))}.${ext}`;

  const storageRef = ref(storage, filePath);
  await uploadBytes(storageRef, file, { contentType });

  return {
    path: filePath,
    sizeBytes: file.size,
    format,
  };
}

export async function deleteStoredFile(filePath: string): Promise<void> {
  if (!filePath || BUNDLED_COVER_ASSETS[filePath]) return;
  const storageRef = ref(storage, filePath);
  await deleteObject(storageRef);
}

/**
 * Resolves a public cover PATH into a display URL.
 * Checks bundled starter covers first, then caches Firebase Storage lookup.
 */
export async function resolveCoverUrl(coverPath: string): Promise<string | null> {
  if (!coverPath) return null;
  if (BUNDLED_COVER_ASSETS[coverPath]) {
    return BUNDLED_COVER_ASSETS[coverPath];
  }
  if (coverUrlCache.has(coverPath)) {
    return coverUrlCache.get(coverPath) || null;
  }
  try {
    const url = await getDownloadURL(ref(storage, coverPath));
    coverUrlCache.set(coverPath, url);
    return url;
  } catch {
    return null;
  }
}

export function getImmediateCoverUrl(coverPath: string): string | null {
  if (!coverPath) return null;
  if (BUNDLED_COVER_ASSETS[coverPath]) {
    return BUNDLED_COVER_ASSETS[coverPath];
  }
  return coverUrlCache.get(coverPath) || null;
}

/**
 * Requests a 10-minute signed download link from the server Cloud Function.
 * Never downloads private ebooks directly from the client.
 */
export async function requestSecureDownloadLink(bookId: string): Promise<{ url: string; expiresAt: string }> {
  const callable = httpsCallable<{ bookId: string }, { url: string; expiresAt: string }>(
    functions,
    'getDownloadUrl'
  );
  const result = await callable({ bookId });
  return result.data;
}
