import { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Trash2, Copy, ClipboardPaste, ArrowRight, ArrowLeft, FileDown, Eraser } from 'lucide-react';
import type { GlyphRecord } from '../lib/fontEngine';
import { charOf, hex } from '../lib/fontEngine';

interface Props {
  glyphs: GlyphRecord[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onAdd: () => void;
  onDeleteSelected: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onPaste: () => void;
  canPaste: boolean;
  onMove: (dir: -1 | 1) => void;
  onClearOutline: () => void;
  onExportGlyphSvg: () => void;
  multiCount: number;
  onToggleMulti: (key: string) => void;
  multi: Set<string>;
}

type Filter = 'all' | 'kurdish' | 'empty' | 'derived' | 'nounicode';

const KURDISH_RANGES: Array<[number, number]> = [[0x0600, 0x06ff], [0x0750, 0x077f], [0xfb50, 0xfdff], [0xfe70, 0xfeff]];
const isKurdishRelated = (g: GlyphRecord) =>
  g.unicodes.some((u) => KURDISH_RANGES.some(([a, b]) => u >= a && u <= b));

export default function GlyphGrid(props: Props) {
  const { glyphs, selectedKey } = props;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(240);

  useEffect(() => { setLimit(240); }, [q, filter]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return glyphs.filter((g) => {
      if (filter === 'kurdish' && !isKurdishRelated(g)) return false;
      if (filter === 'empty' && g.commands.length > 0) return false;
      if (filter === 'derived' && !g.derived) return false;
      if (filter === 'nounicode' && g.unicodes.length > 0) return false;
      if (!needle) return true;
      const ch = charOf(g);
      return (
        g.name.toLowerCase().includes(needle) ||
        ch === needle ||
        g.unicodes.some((u) => u.toString(16).toLowerCase() === needle.replace(/^u\+/, '') || String(u) === needle)
      );
    });
  }, [glyphs, q, filter]);

  const shown = filtered.slice(0, limit);
  const selIdx = glyphs.findIndex((g) => g.key === selectedKey);

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: 'ھەموو' },
    { id: 'kurdish', label: 'کوردی / عەرەبی' },
    { id: 'empty', label: 'بەتاڵ' },
    { id: 'derived', label: 'دروستکراو' },
    { id: 'nounicode', label: 'بێ یونیکۆد' },
  ];

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="گەڕان: پیت، ناو، U+06AF…"
          className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 py-2.5 pl-3 pr-9 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500/70"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${filter === f.id
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>{filtered.length} خانە • {glyphs.length} گلیف</span>
        {selIdx >= 0 && <span className="text-slate-500">ھەڵبژێردراو: #{selIdx}</span>}
      </div>

      <div className="glyph-grid-scroll min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 p-2">
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5" dir="rtl">
          {shown.map((g) => {
            const ch = charOf(g);
            const active = g.key === selectedKey;
            const isMulti = props.multi.has(g.key);
            return (
              <button
                key={g.key}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey) props.onToggleMulti(g.key);
                  else props.onSelect(g.key);
                }}
                title={`${g.name} ${g.unicodes.map(hex).join(' ')}`}
                className={`group relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-lg border transition ${active
                  ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_0_1px_#f59e0b]'
                  : isMulti
                    ? 'border-teal-400/70 bg-teal-500/10'
                    : 'border-slate-800 bg-slate-900 hover:border-slate-600 hover:bg-slate-800'}`}
              >
                {g.derived && <span className="absolute left-1 top-1 h-1.5 w-1.5 rounded-full bg-teal-400" />}
                {g.commands.length === 0 && <span className="absolute bottom-1 text-[9px] text-slate-600">بەتاڵ</span>}
                <span
                  className={`leading-none text-slate-100 ${ch ? 'preview-font' : 'text-slate-600'}`}
                  style={{ fontSize: ch ? 30 : 11 }}
                  dir="auto"
                >
                  {ch || g.name.slice(0, 6)}
                </span>
                <span className="mt-1 font-mono text-[9px] text-slate-500" dir="ltr">
                  {g.unicodes.length ? g.unicodes[0].toString(16).toUpperCase() : '—'}
                </span>
              </button>
            );
          })}
        </div>
        {filtered.length > limit && (
          <button
            onClick={() => setLimit((l) => l + 300)}
            className="mt-2 w-full rounded-lg bg-slate-800 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            زیاتر پیشان بدە ({filtered.length - limit} ماوە)
          </button>
        )}
        {filtered.length === 0 && (
          <div className="py-10 text-center text-xs text-slate-500">ھیچ خانەیەک نەدۆزرایەوە</div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <button onClick={props.onAdd} title="زیادکردنی خانە" className="flex items-center justify-center gap-1 rounded-lg bg-teal-500/15 py-2 text-[11px] font-bold text-teal-300 hover:bg-teal-500/25">
          <Plus className="h-3.5 w-3.5" /> خانە
        </button>
        <button onClick={props.onDuplicate} title="دووبارەکردنەوە" className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-2 text-[11px] font-bold text-slate-200 hover:bg-slate-700">
          <Copy className="h-3.5 w-3.5" /> دووبارە
        </button>
        <button onClick={props.onDeleteSelected} title="سڕینەوەی خانە" className="flex items-center justify-center gap-1 rounded-lg bg-rose-500/15 py-2 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25">
          <Trash2 className="h-3.5 w-3.5" /> سڕینەوە
        </button>
        <button onClick={props.onPaste} disabled={!props.canPaste} title="پەیست" className="flex items-center justify-center gap-1 rounded-lg bg-amber-500/15 py-2 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40">
          <ClipboardPaste className="h-3.5 w-3.5" /> پەیست
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        <button onClick={props.onCopy} title="کۆپی" className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700">
          <Copy className="h-3 w-3" /> کۆپی
        </button>
        <button onClick={() => props.onMove(-1)} title="بگوازە بۆ پێش" className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700">
          <ArrowRight className="h-3 w-3" /> پێش
        </button>
        <button onClick={() => props.onMove(1)} title="بگوازە بۆ دوا" className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700">
          <ArrowLeft className="h-3 w-3" /> دوا
        </button>
        <button onClick={props.onClearOutline} title="سڕینەوەی ھێڵکاری" className="flex items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700">
          <Eraser className="h-3 w-3" /> خاوێن
        </button>
      </div>
      <button onClick={props.onExportGlyphSvg} className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800">
        <FileDown className="h-3 w-3" /> ھەناردنی ئەم گلیفە وەک SVG
      </button>
      {props.multiCount > 0 && (
        <div className="rounded-lg bg-teal-500/10 px-2 py-1 text-center text-[11px] text-teal-300">
          {props.multiCount} خانە بە Ctrl+کلیک ھەڵبژێردراون — سڕینەوە بەکۆمەڵ لە دوگمەی سڕینەوە
        </div>
      )}
    </div>
  );
}
