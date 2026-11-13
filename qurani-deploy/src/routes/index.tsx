import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAll, save, type VerseRecord } from "@/lib/db";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "قراني Qurani · my Quran memorization space" },
      { name: "description", content: "Read, listen and memorize the Quran with hidden-word practice, bookmarks, notes and progress." },
      { property: "og:title", content: "قراني Qurani · Quran memorization" },
      { property: "og:description", content: "Read, listen and memorize the Quran with hidden-word practice and progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

const API = "https://api.alquran.cloud/v1";
type Surah = { number: number; name: string; englishName: string; numberOfAyahs: number };
type Ayah = { n: number; arabic: string; english: string; audio: string };

const btn = "rounded-full border-2 border-border bg-card px-3 py-1.5 text-sm font-semibold transition hover:bg-purple-light";
const btnOn = "rounded-full border-2 border-primary bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground";

function App() {
  const [tab, setTab] = useState<"read" | "space">("read");
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [listErr, setListErr] = useState("");
  const [records, setRecords] = useState<Record<string, VerseRecord>>({});

  useEffect(() => {
    fetch(`${API}/surah`).then((r) => r.json()).then((j) => setSurahs(j.data))
      .catch(() => setListErr("Could not reach the Quran API. Please check your connection."));
    getAll().then((all) => setRecords(Object.fromEntries(all.map((r) => [r.key, r]))));
  }, []);

  const update = useCallback(async (rec: VerseRecord) => {
    await save(rec);
    setRecords((prev) => {
      const next = { ...prev };
      if (!rec.bookmarked && !rec.memorized && !rec.note.trim()) delete next[rec.key];
      else next[rec.key] = rec;
      return next;
    });
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-yellow px-4 py-8 text-center">
        <h1 className="font-title text-6xl text-primary" dir="rtl">قراني</h1>
        <p className="mt-2 text-muted-foreground">Qurani · my Quran memorization space</p>
        <nav className="mt-5 flex justify-center gap-2">
          <button className={tab === "read" ? btnOn : btn} onClick={() => setTab("read")}>Read & Memorize</button>
          <button className={tab === "space" ? btnOn : btn} onClick={() => setTab("space")}>My Space</button>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {listErr && <Msg text={listErr} />}
        {tab === "read" ? <Reader surahs={surahs} records={records} update={update} /> : <Space surahs={surahs} records={records} />}
      </main>
      <footer className="border-t-2 border-dotted border-pink py-5 text-center text-sm text-muted-foreground">
        Made with love by Ladhem Wissal · Data from AlQuran Cloud API
      </footer>
    </div>
  );
}

function Msg({ text }: { text: string }) {
  return <p className="my-4 rounded-[20px] border-2 border-pink bg-pink-light p-4 text-center">{text}</p>;
}

function Reader({ surahs, records, update }: { surahs: Surah[]; records: Record<string, VerseRecord>; update: (r: VerseRecord) => void }) {
  const [num, setNum] = useState(1);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [showTr, setShowTr] = useState(true);
  const [hidePct, setHidePct] = useState(0);
  const [seed, setSeed] = useState(0);
  const [revealAll, setRevealAll] = useState(0);
  const [playing, setPlaying] = useState<number | null>(null);
  const [playAll, setPlayAll] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const surah = surahs.find((s) => s.number === num);

  useEffect(() => {
    setLoading(true); setErr(""); stop();
    fetch(`${API}/surah/${num}/editions/quran-uthmani,en.sahih,ar.alafasy`).then((r) => r.json()).then((j) => {
      const [ar, en, au] = j.data;
      setAyahs(ar.ayahs.map((a: any, i: number) => ({ n: a.numberInSurah, arabic: a.text, english: en.ayahs[i].text, audio: au.ayahs[i].audio })));
    }).catch(() => setErr("Could not load this surah. Please try again.")).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [num]);

  function stop() { audio.current?.pause(); audio.current = null; setPlaying(null); setPlayAll(false); }
  function play(i: number, chain: boolean) {
    audio.current?.pause();
    const a = new Audio(ayahs[i]?.audio);
    audio.current = a; setPlaying(i);
    a.onended = () => { if (chain && i + 1 < ayahs.length) play(i + 1, true); else stop(); };
    a.play().catch(() => stop());
  }
  useEffect(() => () => { audio.current?.pause(); }, []);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-[20px] border-2 border-border bg-card p-4">
        <select className="flex-1 rounded-full border-2 border-border bg-card px-3 py-1.5" value={num} onChange={(e) => setNum(+e.target.value)}>
          {surahs.length === 0 && <option value={1}>Al-Fatiha</option>}
          {surahs.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.englishName} · {s.name}</option>)}
        </select>
        <label className="flex items-center gap-1 text-sm">Hide words
          <select className="rounded-full border-2 border-border bg-card px-2 py-1" value={hidePct} onChange={(e) => { setHidePct(+e.target.value); setSeed((s) => s + 1); }}>
            {[0, 25, 50, 75, 100].map((p) => <option key={p} value={p}>{p}%</option>)}
          </select>
        </label>
        <button className={showTr ? btnOn : btn} onClick={() => setShowTr(!showTr)}>Translation</button>
        {hidePct > 0 && <>
          <button className={btn} onClick={() => setSeed((s) => s + 1)}>Shuffle hiding</button>
          <button className={btn} onClick={() => setRevealAll((r) => r + 1)}>Reveal all</button>
        </>}
        {playAll ? <button className={btnOn} onClick={stop}>■ Stop</button>
          : <button className={btn} disabled={!ayahs.length} onClick={() => { setPlayAll(true); play(0, true); }}>▶ Play surah</button>}
      </div>
      {loading && <Msg text="Loading verses…" />}
      {err && <Msg text={err} />}
      {!loading && !err && ayahs.map((a, i) => {
        const key = `${num}:${a.n}`;
        const rec = records[key] ?? { key, surahNumber: num, surahName: surah?.englishName ?? `Surah ${num}`, verseNumber: a.n, arabic: a.arabic, bookmarked: false, memorized: false, note: "" };
        return <VerseCard key={key + seed + "-" + revealAll} a={a} rec={rec} update={update} showTr={showTr} hidePct={hidePct}
          playing={playing === i} onListen={() => (playing === i ? stop() : play(i, false))} />;
      })}
    </div>
  );
}

function VerseCard({ a, rec, update, showTr, hidePct, playing, onListen }: {
  a: Ayah; rec: VerseRecord; update: (r: VerseRecord) => void; showTr: boolean; hidePct: number; playing: boolean; onListen: () => void;
}) {
  const words = a.arabic.split(" ");
  const initialHidden = useMemo(() => {
    const idx = words.map((_, i) => i).sort(() => Math.random() - 0.5);
    return new Set(idx.slice(0, Math.round((words.length * hidePct) / 100)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [hidden, setHidden] = useState(initialHidden);
  const [noteOpen, setNoteOpen] = useState(!!rec.note);
  const [note, setNote] = useState(rec.note);

  return (
    <article className="mb-4 rounded-[20px] border-2 border-pink bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-yellow font-bold">{a.n}</span>
        {rec.memorized && <span className="rounded-full bg-green px-3 py-1 text-xs font-semibold">Memorized ✓</span>}
      </div>
      <p dir="rtl" className="font-quran text-3xl leading-[2.4]">
        {words.map((w, i) => hidden.has(i) ? (
          <button key={i} onClick={() => setHidden((h) => { const n = new Set(h); n.delete(i); return n; })}
            className="mx-1 inline-block rounded-lg border-2 border-dashed border-green-accent bg-green-light align-middle text-transparent" style={{ minWidth: "3rem" }}>{w}</button>
        ) : <span key={i}>{w} </span>)}
      </p>
      {showTr && <p className="mt-3 text-muted-foreground">{a.english}</p>}
      <div className="mt-4 flex flex-wrap gap-2 border-t-2 border-dotted border-pink pt-3">
        <button className={playing ? btnOn : btn} onClick={onListen}>{playing ? "■ Stop" : "▶ Listen"}</button>
        <button className={rec.bookmarked ? btnOn : btn} onClick={() => update({ ...rec, bookmarked: !rec.bookmarked })}>{rec.bookmarked ? "♥ Saved" : "♡ Save"}</button>
        <button className={rec.memorized ? btnOn : btn} onClick={() => update({ ...rec, memorized: !rec.memorized })}>{rec.memorized ? "Memorized ✓" : "Mark memorized"}</button>
        <button className={btn} onClick={() => setNoteOpen(!noteOpen)}>Add note</button>
      </div>
      {noteOpen && <textarea className="mt-3 w-full rounded-2xl border-2 border-border bg-purple-light p-3 text-sm outline-none focus:border-primary"
        rows={2} placeholder="Write a note… (saved when you leave the field)" value={note}
        onChange={(e) => setNote(e.target.value)} onBlur={() => note !== rec.note && update({ ...rec, note })} />}
    </article>
  );
}

function Space({ surahs, records }: { surahs: Surah[]; records: Record<string, VerseRecord> }) {
  const list = Object.values(records).sort((x, y) => x.surahNumber - y.surahNumber || x.verseNumber - y.verseNumber);
  const memorized = list.filter((r) => r.memorized);
  const saved = list.filter((r) => r.bookmarked);
  const notes = list.filter((r) => r.note.trim());
  const bySurah = new Map<number, number>();
  memorized.forEach((r) => bySurah.set(r.surahNumber, (bySurah.get(r.surahNumber) ?? 0) + 1));
  const card = "rounded-[20px] border-2 border-border bg-card p-5 mb-5";

  return (
    <div>
      <div className="mb-5 grid grid-cols-3 gap-3">
        {[["Memorized", memorized.length, "bg-green"], ["Saved", saved.length, "bg-pink"], ["Notes", notes.length, "bg-yellow"]].map(([l, n, c]) => (
          <div key={l as string} className={`${c} rounded-[20px] p-4 text-center`}>
            <div className="text-3xl font-bold">{n}</div><div className="text-sm">{l}</div>
          </div>
        ))}
      </div>
      <section className={card}>
        <h2 className="mb-3 text-lg font-bold text-primary">Progress by surah</h2>
        {bySurah.size === 0 && <p className="text-muted-foreground">Mark verses as memorized to see progress.</p>}
        {[...bySurah].map(([n, c]) => {
          const s = surahs.find((x) => x.number === n); const total = s?.numberOfAyahs ?? c;
          return <div key={n} className="mb-3">
            <div className="flex justify-between text-sm"><span>{n}. {s?.englishName ?? `Surah ${n}`}</span><span>{c}/{total}</span></div>
            <div className="mt-1 h-3 rounded-full bg-green-light"><div className="h-3 rounded-full bg-green-accent" style={{ width: `${(c / total) * 100}%` }} /></div>
          </div>;
        })}
      </section>
      <section className={card}>
        <h2 className="mb-3 text-lg font-bold text-primary">Saved verses</h2>
        {saved.length === 0 && <p className="text-muted-foreground">No saved verses yet.</p>}
        {saved.map((r) => <div key={r.key} className="border-b-2 border-dotted border-pink py-3 last:border-0">
          <p dir="rtl" className="font-quran text-2xl leading-loose">{r.arabic}</p>
          <p className="text-sm text-muted-foreground">{r.surahName} · verse {r.verseNumber}</p>
        </div>)}
      </section>
      <section className={card}>
        <h2 className="mb-3 text-lg font-bold text-primary">My notes</h2>
        {notes.length === 0 && <p className="text-muted-foreground">No notes yet.</p>}
        {notes.map((r) => <div key={r.key} className="border-b-2 border-dotted border-pink py-3 last:border-0">
          <p dir="rtl" className="font-quran text-xl leading-loose">{r.arabic}</p>
          <p className="text-sm text-muted-foreground">{r.surahName} · verse {r.verseNumber}</p>
          <p className="mt-1 rounded-xl bg-purple-light p-2">{r.note}</p>
        </div>)}
      </section>
    </div>
  );
}
