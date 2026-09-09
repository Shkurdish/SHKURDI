import { useState } from 'react';
import { ArrowUpToLine, FileCode2, ClipboardPaste, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import type { GlyphRecord } from '../lib/fontEngine';
import { parseSvgPathData, extractPathDataFromSvg, normalizeImportedArtwork, charOf, hex } from '../lib/fontEngine';

interface Props {
  glyph: GlyphRecord | null;
  glyphCount: number;
  onApplyToSelected: (commands: GlyphRecord['commands'], advanceWidth: number) => void;
  onCreateNew: (commands: GlyphRecord['commands'], advanceWidth: number, uni: number | null) => void;
}

export default function SvgImportPanel({ glyph, glyphCount, onApplyToSelected, onCreateNew }: Props) {
  const [text, setText] = useState('');
  const [targetHeight, setTargetHeight] = useState(700);
  const [lsb, setLsb] = useState(60);
  const [extraAdv, setExtraAdv] = useState(120);
  const [uniText, setUniText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [found, setFound] = useState<string[]>([]);

  const analyze = (value: string) => {
    setText(value);
    try {
      setFound(extractPathDataFromSvg(value));
    } catch { setFound([]); }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const t = await f.text();
    analyze(t);
  };

  const build = () => {
    const paths = extractPathDataFromSvg(text);
    if (!paths.length) { setMsg('ھیچ path نەدۆزرایەوە — d یان فایلی SVG دابنێ'); return null; }
    let all: GlyphRecord['commands'] = [];
    for (const d of paths) {
      try { all = all.concat(parseSvgPathData(d)); } catch { /* skip */ }
    }
    if (!all.length) { setMsg('نەتوانرا path بخوێندرێتەوە'); return null; }
    return normalizeImportedArtwork(all, { targetHeight, lsb, extraAdvance: extraAdv });
  };

  const parseUni = (): number | null => {
    const t = uniText.trim();
    if (!t) return null;
    if ([...t].length === 1) return t.codePointAt(0)!;
    const m = t.replace(/^u\+/i, '');
    const n = parseInt(m, 16);
    return Number.isFinite(n) ? n : null;
  };

  const applySel = () => {
    const res = build();
    if (!res || !glyph) return;
    onApplyToSelected(res.commands, res.advanceWidth);
    setMsg(`ھێڵکارییەکە خرایە ناو گلیفی «${charOf(glyph) || glyph.name}»`);
  };

  const createNew = () => {
    const res = build();
    if (!res) return;
    onCreateNew(res.commands, res.advanceWidth, parseUni());
    setMsg('خانەیەکی نوێ لە SVG دروست کرا ✓');
  };

  const loadSample = () => {
    analyze(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M100 15 C140 15 165 45 165 95 C165 150 130 185 100 185 C70 185 35 150 35 95 C35 45 60 15 100 15 Z M100 60 C85 60 72 78 72 100 C72 128 86 148 100 148 C114 148 128 128 128 100 C128 78 115 60 100 60 Z"/></svg>`);
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto">
      <div className="rounded-2xl border border-violet-500/25 bg-gradient-to-l from-violet-500/12 to-transparent p-4">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-violet-200">
          <FileCode2 className="h-5 w-5" /> ھێنانی پیت بە SVG
        </h2>
        <p className="mt-1 text-xs leading-6 text-slate-300">
          فایلی SVG یان تەنھا <span className="font-mono" dir="ltr">d</span>ی path دابنێ — بە ئۆتۆماتیکی دەگۆڕدرێت بۆ ھێڵکاری فۆنت و دەخرێتە سەر baseline. دەتوانیت بیخەیتە ناو گلیفی ھەڵبژێردراو یان خانەی نوێی بۆ بکەیتەوە.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        <div className="flex flex-col gap-2 lg:col-span-3">
          <div className="flex gap-2">
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-600 bg-slate-900/60 py-2.5 text-xs font-bold text-slate-200 hover:border-violet-400 hover:text-violet-200">
              <ArrowUpToLine className="h-4 w-4" /> فایلی SVG ھەڵبژێرە
              <input type="file" accept=".svg,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            <button onClick={loadSample} className="rounded-xl bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700">نموونە</button>
            <button
              onClick={async () => { try { const t = await navigator.clipboard.readText(); analyze(t); } catch { setMsg('نەتوانرا لە clipboard بخوێندرێتەوە'); } }}
              className="flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <ClipboardPaste className="h-4 w-4" /> پەیست
            </button>
          </div>
          <textarea
            value={text}
            onChange={(e) => analyze(e.target.value)}
            placeholder='<svg …><path d="M10 10 L90 10 …"/></svg>  یان تەنھا path data'
            className="min-h-44 rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-[11px] leading-5 text-slate-200 outline-none focus:border-violet-500/70"
            dir="ltr"
            spellCheck={false}
          />
          {found.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-teal-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> {found.length} path دۆزرایەوە — {found.join(' ').length} پیت
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 lg:col-span-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <SlidersHorizontal className="h-4 w-4 text-violet-300" /> ڕێکخستنی ھێنان
          </div>
          <label className="text-[11px] text-slate-300">
            بەرزی ئامانج <span className="font-mono text-violet-300" dir="ltr">{targetHeight}</span>
            <input type="range" min={200} max={900} value={targetHeight} onChange={(e) => setTargetHeight(+e.target.value)} className="mt-1 w-full" />
          </label>
          <label className="text-[11px] text-slate-300">
            بۆشایی لاتەنیشت (LSB) <span className="font-mono text-violet-300" dir="ltr">{lsb}</span>
            <input type="range" min={0} max={300} value={lsb} onChange={(e) => setLsb(+e.target.value)} className="mt-1 w-full" />
          </label>
          <label className="text-[11px] text-slate-300">
            بۆشایی زیادە <span className="font-mono text-violet-300" dir="ltr">{extraAdv}</span>
            <input type="range" min={0} max={400} value={extraAdv} onChange={(e) => setExtraAdv(+e.target.value)} className="mt-1 w-full" />
          </label>
          <label className="text-[11px] text-slate-300">
            یونیکۆدی خانەی نوێ (بۆ نموونە گ یان U+06AF)
            <input value={uniText} onChange={(e) => setUniText(e.target.value)} placeholder="گ" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm outline-none focus:border-violet-500/70" />
          </label>
          <div className="flex flex-col gap-1.5">
            <button onClick={applySel} disabled={!glyph} className="rounded-xl bg-violet-500 py-2 text-xs font-extrabold text-white hover:bg-violet-400 disabled:opacity-40">
              بخە ناو گلیفی ھەڵبژێردراو {glyph ? `(${charOf(glyph) || glyph.name} ${glyph.unicodes.map(hex).join(' ')})` : '(ھیچ گلیفێک نییە)'}
            </button>
            <button onClick={createNew} className="rounded-xl bg-teal-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400">
              خانەی نوێ بکەرەوە (ئێستا {glyphCount} خانە)
            </button>
          </div>
          {msg && <div className="animate-fadeUp rounded-lg bg-violet-500/15 px-2 py-1.5 text-[11px] font-bold text-violet-200">{msg}</div>}
        </div>
      </div>
    </div>
  );
}
