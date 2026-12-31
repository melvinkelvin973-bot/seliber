/**
 * Single server-side Storage adapter for Seliber ebooks & covers.
 *
 * Only file PATHS are stored in Firestore (for example: "books/uid/file.pdf").
 * To migrate from Firebase Storage to Cloudflare R2 later, replace the
 * implementation inside this file only.
 */
import * as admin from 'firebase-admin';

const TEN_MINUTES_MS = 10 * 60 * 1000;

export async function createSignedDownloadUrl(filePath: string): Promise<{ url: string; expiresAt: string }> {
  const bucket = admin.storage().bucket();
  const file = bucket.file(filePath);
  const expiresMs = Date.now() + TEN_MINUTES_MS;

  const [url] = await file.getSignedUrl({
    version: 'v4',
    action: 'read',
    expires: expiresMs,
    responseDisposition: `attachment; filename="${filePath.split('/').pop() || 'seliber-ebook'}"`,
  });

  return {
    url,
    expiresAt: new Date(expiresMs).toISOString(),
  };
}

export async function deleteStoredFile(filePath: string): Promise<void> {
  const bucket = admin.storage().bucket();
  await bucket.file(filePath).delete({ ignoreNotFound: true });
}
