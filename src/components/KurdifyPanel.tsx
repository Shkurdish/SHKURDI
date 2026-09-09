import { useMemo, useState } from 'react';
import { Sparkles, CheckCircle2, Circle, Wand2, Info } from 'lucide-react';
import type { GlyphRecord } from '../lib/fontEngine';
import { KURDISH_LETTERS, deriveKurdishGlyph, charOf } from '../lib/fontEngine';

interface Props {
  glyphs: GlyphRecord[];
  onAddDerived: (items: GlyphRecord[]) => void;
  onSelect: (key: string) => void;
}

export default function KurdifyPanel({ glyphs, onAddDerived, onSelect }: Props) {
  const [done, setDone] = useState<string | null>(null);
  const uniSet = useMemo(() => new Set(glyphs.flatMap((g) => g.unicodes)), [glyphs]);
  const byUni = useMemo(() => {
    const m = new Map<number, GlyphRecord>();
    for (const g of glyphs) for (const u of g.unicodes) if (!m.has(u)) m.set(u, g);
    return m;
  }, [glyphs]);

  const rows = useMemo(() => KURDISH_LETTERS.map((l) => ({
    letter: l,
    present: uniSet.has(l.uni),
    baseGlyph: l.baseUni !== undefined ? byUni.get(l.baseUni) ?? null : null,
  })), [uniSet, byUni]);

  const missing = rows.filter((r) => !r.present);
  const missingDerivable = missing.filter((r) => r.baseGlyph);
  const coverage = Math.round(((rows.length - missing.length) / rows.length) * 100);

  const addOne = (uni: number) => {
    const row = rows.find((r) => r.letter.uni === uni);
    if (!row || !row.baseGlyph) return;
    onAddDerived([deriveKurdishGlyph(row.baseGlyph, row.letter, `uni${uni.toString(16).toUpperCase()}`)]);
    setDone(`پیتەکە دروست کرا: ${row.letter.ch} — لە دەستکاریکەر پشکنینی بکە`);
    setTimeout(() => setDone(null), 3500);
  };

  const addAll = () => {
    const items = missingDerivable.map((r) =>
      deriveKurdishGlyph(r.baseGlyph!, r.letter, `uni${r.letter.uni.toString(16).toUpperCase()}`)
    );
    if (!items.length) return;
    onAddDerived(items);
    setDone(`${items.length} پیت دروست کران — پشکنین و ڕێکخستنیان بکە`);
    setTimeout(() => setDone(null), 4000);
  };

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto">
      <div className="rounded-2xl border border-teal-500/25 bg-gradient-to-l from-teal-500/12 to-transparent p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-teal-200">
              <Sparkles className="h-5 w-5" /> بەکوردیکردنی فۆنت
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-6 text-slate-300">
              پیتە تایبەتەکانی کوردی (گ چ پ ژ ڕ ڵ ە ۆ ێ ڤ) لە پیتە بنەڕەتییە عەرەبییەکانەوە بە ئۆتۆماتیکی دروست دەکرێن و نیشانەی تایبەت (خاڵ، V، ھێڵ)یان بۆ زیاد دەکرێت. دوای دروستکردن لە بەشی دەستکاری جوانیان بکە.
            </p>
          </div>
          <div className="text-center">
            <div className="text-3xl font-black text-teal-300" dir="ltr">{coverage}%</div>
            <div className="text-[11px] text-slate-400">داپۆشینی ئەلفبێ ({rows.length - missing.length}/{rows.length})</div>
          </div>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-800" dir="ltr">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-300 transition-all" style={{ width: `${coverage}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={addAll}
            disabled={!missingDerivable.length}
            className="flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-teal-400 disabled:opacity-40"
          >
            <Wand2 className="h-4 w-4" /> ھەموو پیتە ونبووەکان دروست بکە ({missingDerivable.length})
          </button>
        </div>
        {done && <div className="animate-fadeUp mt-3 rounded-xl bg-teal-500/15 px-3 py-2 text-xs font-bold text-teal-200">{done}</div>}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" dir="rtl">
        {rows.map(({ letter: l, present, baseGlyph }) => {
          const g = byUni.get(l.uni);
          return (
            <div
              key={l.uni}
              className={`rounded-xl border p-2 text-center transition ${present ? 'border-teal-500/30 bg-teal-500/10' : 'border-rose-500/25 bg-rose-500/5'}`}
            >
              <div className="preview-font text-4xl leading-[1.6] text-slate-100" dir="auto">{l.ch}</div>
              <div className="text-[11px] font-bold text-slate-200">{l.name}</div>
              <div className="font-mono text-[10px] text-slate-500" dir="ltr">U+{l.uni.toString(16).toUpperCase()}</div>
              <div className="mt-1 flex items-center justify-center gap-1 text-[10px]">
                {present
                  ? <span className="flex items-center gap-1 text-teal-300"><CheckCircle2 className="h-3 w-3" /> ھەیە</span>
                  : <span className="flex items-center gap-1 text-rose-300"><Circle className="h-3 w-3" /> نییە</span>}
              </div>
              {present && g && (
                <button onClick={() => onSelect(g.key)} className="mt-1 w-full rounded-md bg-slate-800 py-1 text-[10px] text-slate-300 hover:bg-slate-700">کردنەوە</button>
              )}
              {!present && baseGlyph && (
                <button onClick={() => addOne(l.uni)} className="mt-1 w-full rounded-md bg-teal-500/20 py-1 text-[10px] font-bold text-teal-200 hover:bg-teal-500/30">
                  دروستبکە لە {charOf(baseGlyph) || baseGlyph.name}
                </button>
              )}
              {!present && !baseGlyph && l.base && (
                <div className="mt-1 text-[10px] text-amber-300/90">پێویستە سەرەتا «{l.base}» ھەبێت</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-[11px] leading-6 text-slate-400">
        <div className="flex items-start gap-2">
          <Info className="mt-1 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            تێبینی: پیتە دروستکراوەکان بە نیشانەی <span className="text-teal-300">•</span> لە تۆڕی گلیفەکان دیار دەبن. لەبەر ئەوەی شێوازی ھەر فۆنتێک جیاوازە، دوای دروستکردن حەتمەن قەبارە و شوێنی نیشانەکان لە دەستکاریکەر ڕێکبخە، پاشان لە بەشی پریڤیو بە ڕستەی کوردی تاقیان بکەوە.
          </p>
        </div>
      </div>
    </div>
  );
}
