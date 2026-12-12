import { Book } from './data';
import { updateBook } from './dataService';
import { normalizeBookCoverUri } from '../components/BookCoverImage';

export interface BatchCoverProgress {
  scanned: number;
  total: number;
  updated: number;
  failed: number;
}

export async function findBookCoverOnline(book: Book): Promise<string | null> {
  const titleOnly = (book.title || '').trim();
  const withAuthor = `${titleOnly} ${book.author || ''}`.trim();
  if (!titleOnly) return null;

  try {
    const olRes = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(withAuthor)}&limit=5&fields=cover_i`
    );
    if (olRes.ok) {
      const olData = await olRes.json();
      const hit = (olData?.docs || []).find((d: any) => d?.cover_i);
      if (hit?.cover_i) {
        return `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg`;
      }
    }
  } catch {}

  if (book.author) {
    try {
      const olRes2 = await fetch(
        `https://openlibrary.org/search.json?q=${encodeURIComponent(titleOnly)}&limit=5&fields=cover_i`
      );
      if (olRes2.ok) {
        const olData2 = await olRes2.json();
        const hit2 = (olData2?.docs || []).find((d: any) => d?.cover_i);
        if (hit2?.cover_i) {
          return `https://covers.openlibrary.org/b/id/${hit2.cover_i}-L.jpg`;
        }
      }
    } catch {}
  }

  try {
    const gbRes = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(withAuthor)}&maxResults=3`
    );
    if (gbRes.ok) {
      const gbData = await gbRes.json();
      for (const item of gbData?.items || []) {
        const links = item?.volumeInfo?.imageLinks;
        const norm = normalizeBookCoverUri(links?.thumbnail || links?.smallThumbnail);
        if (norm) return norm;
      }
    }
  } catch {}

  return null;
}

export async function checkExternalCoverOk(uri: string): Promise<boolean> {
  if (uri.startsWith('data:image/') || uri.includes('firebasestorage.googleapis.com')) {
    return true;
  }
  try {
    const res = await fetch(uri, { method: 'GET' });
    if (!res.ok) return false;
    const lenHeader = res.headers.get('content-length');
    if (lenHeader && Number(lenHeader) > 0 && Number(lenHeader) < 150) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function runBatchCoverRepair(
  books: Book[],
  onProgress: (p: BatchCoverProgress) => void,
  shouldCancel: () => boolean
): Promise<BatchCoverProgress & { cancelled: boolean }> {
  const candidates = books.filter((b) => {
    const img = (b.image || '').trim();
    if (!img) return true;
    if (img.startsWith('data:image/') || img.includes('firebasestorage.googleapis.com')) return false;
    return true;
  });

  let scanned = 0;
  let updated = 0;
  let failed = 0;
  onProgress({ scanned: 0, total: candidates.length, updated: 0, failed: 0 });

  for (const book of candidates) {
    if (shouldCancel()) break;

    const norm = normalizeBookCoverUri(book.image);
    let needsSearch = !norm;

    if (norm) {
      const ok = await checkExternalCoverOk(norm);
      if (ok) {
        if (book.image !== norm) {
          await updateBook(book.id, { image: norm }).catch(() => {});
          updated += 1;
        }
        scanned += 1;
        onProgress({ scanned, total: candidates.length, updated, failed });
        continue;
      }
      needsSearch = true;
    }

    if (needsSearch) {
      const found = await findBookCoverOnline(book);
      if (found) {
        await updateBook(book.id, { image: found }).catch(() => {});
        updated += 1;
      } else {
        if (book.image && book.image !== 'https://placehold.co/300x450.png') {
          await updateBook(book.id, { image: 'https://placehold.co/300x450.png' }).catch(() => {});
        }
        failed += 1;
      }
    }

    scanned += 1;
    onProgress({ scanned, total: candidates.length, updated, failed });
    await new Promise((r) => setTimeout(r, 250));
  }

  return { scanned, total: candidates.length, updated, failed, cancelled: shouldCancel() };
}
