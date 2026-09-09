import { useState } from 'react';
import { FlaskConical, Type, AlignRight, AlignCenter, Sun, Moon, RefreshCw } from 'lucide-react';
import type { GlyphRecord } from '../lib/fontEngine';
import { KURDISH_LETTERS, KURDISH_TEST_TEXTS } from '../lib/fontEngine';

interface Props {
  glyphs: GlyphRecord[];
  previewReady: boolean;
  onRefreshPreview: () => void;
}

export default function PreviewPanel({ glyphs, previewReady, onRefreshPreview }: Props) {
  const [text, setText] = useState(KURDISH_TEST_TEXTS[0].text);
  const [size, setSize] = useState(40);
  const [lineH, setLineH] = useState(1.9);
  const [spacing, setSpacing] = useState(0);
  const [align, setAlign] = useState<'right' | 'center'>('right');
  const [dark, setDark] = useState(true);
  const uniSet = new Set(glyphs.flatMap((g) => g.unicodes));

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto">
      <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-l from-amber-500/12 to-transparent p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-amber-200">
            <FlaskConical className="h-5 w-5" /> پریڤیو و تاقیکردنەوە
          </h2>
          <button onClick={onRefreshPreview} className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400">
            <RefreshCw className="h-3.5 w-3.5" /> نوێکردنەوەی پریڤیو
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-300">
          {previewReady
            ? 'فۆنتی دەستکاریکراو ئامادەیە و لە خوارەوە بە زیندوویی پیشان دەدرێت.'
            : 'دوگمەی نوێکردنەوە دابگرە بۆ بینینی فۆنتی دەستکاریکراو.'}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {KURDISH_TEST_TEXTS.map((t) => (
            <button key={t.title} onClick={() => setText(t.text)} className="rounded-full bg-slate-800 px-3 py-1 text-[11px] text-slate-200 hover:bg-slate-700">{t.title}</button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-2 text-[11px] font-bold text-slate-300">داپۆشینی پیتەکان لەم فۆنتەدا:</div>
        <div className="flex flex-wrap gap-1" dir="rtl">
          {KURDISH_LETTERS.map((l) => (
            <span key={l.uni} title={`${l.name} U+${l.uni.toString(16).toUpperCase()}`}
              className={`preview-font flex h-10 w-9 items-center justify-center rounded-lg border text-xl ${uniSet.has(l.uni) ? 'border-teal-500/30 bg-teal-500/10 text-slate-100' : 'border-rose-500/30 bg-rose-500/10 text-rose-300 line-through'}`}
              dir="auto">{l.ch}</span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-[11px] text-slate-300">
        <label className="flex items-center gap-2">قەبارە <span className="font-mono" dir="ltr">{size}px</span>
          <input type="range" min={12} max={120} value={size} onChange={(e) => setSize(+e.target.value)} className="w-28" /></label>
        <label className="flex items-center gap-2">ھێڵ <span className="font-mono" dir="ltr">{lineH.toFixed(1)}</span>
          <input type="range" min={1} max={3} step={0.1} value={lineH} onChange={(e) => setLineH(+e.target.value)} className="w-24" /></label>
        <label className="flex items-center gap-2">مەودا <span className="font-mono" dir="ltr">{spacing}px</span>
          <input type="range" min={-2} max={12} value={spacing} onChange={(e) => setSpacing(+e.target.value)} className="w-24" /></label>
        <div className="flex overflow-hidden rounded-lg border border-slate-700">
          <button onClick={() => setAlign('right')} className={`p-1.5 ${align === 'right' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}><AlignRight className="h-4 w-4" /></button>
          <button onClick={() => setAlign('center')} className={`p-1.5 ${align === 'center' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}><AlignCenter className="h-4 w-4" /></button>
        </div>
        <button onClick={() => setDark((v) => !v)} className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700">
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm leading-8 text-slate-100 outline-none focus:border-amber-500/70"
        dir="rtl"
      />

      <div className={`rounded-xl border p-5 transition ${dark ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-white'}`}>
        <div className={`mb-1 flex items-center gap-1.5 text-[11px] ${dark ? 'text-slate-500' : 'text-slate-400'}`}>
          <Type className="h-3.5 w-3.5" /> فۆنتی دەستکاریکراو (زیندوو)
        </div>
        <div
          dir="rtl"
          className="preview-font whitespace-pre-wrap break-words"
          style={{ fontSize: size, lineHeight: lineH, letterSpacing: spacing, textAlign: align, color: dark ? '#f1f5f9' : '#0f172a' }}
        >
          {text || '…'}
        </div>
      </div>

      <div className={`rounded-xl border p-5 ${dark ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-white'}`}>
        <div className={`mb-2 text-[11px] ${dark ? 'text-slate-500' : 'text-slate-400'}`}>پلەبەندی قەبارە (waterfall)</div>
        <div dir="rtl" className="flex flex-col gap-2">
          {[64, 48, 36, 28, 22, 17, 13].map((s) => (
            <div key={s} className="flex items-baseline gap-3 overflow-hidden whitespace-nowrap">
              <span className={`w-10 shrink-0 font-mono text-[10px] ${dark ? 'text-slate-500' : 'text-slate-400'}`} dir="ltr">{s}px</span>
              <span dir="rtl" className="preview-font truncate" style={{ fontSize: s, color: dark ? '#e2e8f0' : '#0f172a' }}>کوردستان زمان و فۆنت ١٢٣</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-700 bg-slate-950 p-4">
          <div className="mb-1 text-[11px] text-slate-500">فۆنتی دەستکاریکراو</div>
          <div dir="rtl" className="preview-font text-2xl leading-10 text-slate-100">{text.slice(0, 220) || '…'}</div>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
          <div className="mb-1 text-[11px] text-slate-500">فۆنتی سیستەم (بەراورد)</div>
          <div dir="rtl" className="font-naskh text-2xl leading-10 text-slate-300">{text.slice(0, 220) || '…'}</div>
        </div>
      </div>
    </div>
  );
}
