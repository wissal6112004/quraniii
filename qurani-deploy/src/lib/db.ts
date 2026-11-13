// Simple IndexedDB store for verse records (persists in the browser).
export type VerseRecord = {
  key: string; // `${surah}:${ayah}`
  surahNumber: number;
  surahName: string;
  verseNumber: number;
  arabic: string;
  bookmarked: boolean;
  memorized: boolean;
  note: string;
};

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("qurani", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("verses", { keyPath: "key" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function getAll(): Promise<VerseRecord[]> {
  const db = await open();
  return new Promise((res, rej) => {
    const q = db.transaction("verses").objectStore("verses").getAll();
    q.onsuccess = () => res(q.result as VerseRecord[]);
    q.onerror = () => rej(q.error);
  });
}

// Saves the record, or deletes it if it is no longer bookmarked, memorized or noted.
export async function save(rec: VerseRecord): Promise<void> {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction("verses", "readwrite");
    const s = tx.objectStore("verses");
    if (!rec.bookmarked && !rec.memorized && !rec.note.trim()) s.delete(rec.key);
    else s.put(rec);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
