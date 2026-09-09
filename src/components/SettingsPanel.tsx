import { useState } from 'react';
import { Settings2, Download, Save, FolderOpen, FileJson, RotateCcw, Plus } from 'lucide-react';
import type { FontMeta, FontProject } from '../lib/fontEngine';

interface Props {
  project: FontProject;
  onMeta: (m: FontMeta) => void;
  onMetrics: (asc: number, desc: number, upm: number, scaleWith: boolean) => void;
  onExportTtf: () => void;
  onSaveJson: () => void;
  onLoadJson: (f: File) => void;
  onNew: () => void;
  onResetDemo: () => void;
  autosave: boolean;
  onAutosave: (v: boolean) => void;
}

const field = "w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 outline-none focus:border-amber-500/70";
const label = "text-[11px] font-bold text-slate-300";

export default function SettingsPanel(props: Props) {
  const { project } = props;
  const m = project.meta;
  const [asc, setAsc] = useState(project.ascender);
  const [desc, setDesc] = useState(project.descender);
  const [upm, setUpm] = useState(project.unitsPerEm);
  const [scale, setScale] = useState(true);

  const set = (k: keyof FontMeta, v: string) => props.onMeta({ ...m, [k]: v });

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto">
      <div className="rounded-2xl border border-slate-700 bg-gradient-to-l from-amber-500/10 to-transparent p-4">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-amber-200">
          <Settings2 className="h-5 w-5" /> ڕێکخستن و زانیاری فۆنت
        </h2>
        <p className="mt-1 text-xs text-slate-300">ناو، مێتا و پێوەرە گشتییەکان لێرە بگۆڕە — لەکاتی ھەناردندا لەناو فایلەکەدا پاشەکەوت دەبن.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="mb-2 text-xs font-extrabold text-slate-100">ناونیشان و مێتا</div>
          <div className="grid gap-2">
            <div><div className={label}>ناوی خێزان (Family)</div><input value={m.familyName} onChange={(e) => set('familyName', e.target.value)} className={field} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><div className={label}>شێواز (Style)</div><input value={m.styleName} onChange={(e) => set('styleName', e.target.value)} className={field} dir="ltr" /></div>
              <div><div className={label}>وەشان</div><input value={m.version} onChange={(e) => set('version', e.target.value)} className={field} dir="ltr" /></div>
            </div>
            <div><div className={label}>ناوی تەواو</div><input value={m.fullName} onChange={(e) => set('fullName', e.target.value)} className={field} /></div>
            <div><div className={label}>PostScript Name</div><input value={m.postScriptName} onChange={(e) => set('postScriptName', e.target.value)} className={field} dir="ltr" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><div className={label}>دیزاینەر</div><input value={m.designer} onChange={(e) => set('designer', e.target.value)} className={field} /></div>
              <div><div className={label}>بەرھەمھێنەر</div><input value={m.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} className={field} /></div>
            </div>
            <div><div className={label}>مۆڵەت (License)</div><input value={m.license} onChange={(e) => set('license', e.target.value)} className={field} /></div>
            <div><div className={label}>وەسف</div><textarea value={m.description} onChange={(e) => set('description', e.target.value)} rows={2} className={field} /></div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-2 text-xs font-extrabold text-slate-100">پێوەرەکان (Metrics)</div>
            <div className="grid grid-cols-3 gap-2">
              <div><div className={label}>Ascender</div><input type="number" value={asc} onChange={(e) => setAsc(+e.target.value)} className={field} dir="ltr" /></div>
              <div><div className={label}>Descender</div><input type="number" value={desc} onChange={(e) => setDesc(+e.target.value)} className={field} dir="ltr" /></div>
              <div><div className={label}>UPM</div><input type="number" value={upm} onChange={(e) => setUpm(+e.target.value)} className={field} dir="ltr" /></div>
            </div>
            <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-300">
              <input type="checkbox" checked={scale} onChange={(e) => setScale(e.target.checked)} className="h-4 w-4 accent-amber-500" />
              لەگەڵ گۆڕینی UPM ھێڵکارییەکانیش قەبارەیان بگۆڕدرێت (scale)
            </label>
            <button onClick={() => props.onMetrics(asc, desc, upm, scale)} className="mt-2 w-full rounded-xl bg-amber-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400">
              جێبەجێکردنی پێوەرەکان
            </button>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono text-[10px] text-slate-500" dir="ltr">
              <div>UPM {project.unitsPerEm}</div><div>ASC {project.ascender}</div><div>DESC {project.descender}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-2 text-xs font-extrabold text-slate-100">پاشەکەوتکردن و خەزن</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={props.onExportTtf} className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400">
                <Download className="h-4 w-4" /> ھەناردنی TTF
              </button>
              <button onClick={props.onSaveJson} className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-teal-400">
                <Save className="h-4 w-4" /> پاشەکەوت (JSON)
              </button>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-700 py-2.5 text-xs font-bold text-slate-100 hover:bg-slate-600">
                <FolderOpen className="h-4 w-4" /> کردنەوەی JSON
                <input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onLoadJson(f); e.target.value = ''; }} />
              </label>
              <button onClick={props.onNew} className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-700 py-2.5 text-xs font-bold text-slate-100 hover:bg-slate-600">
                <Plus className="h-4 w-4" /> پڕۆژەی نوێ
              </button>
            </div>
            <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-300">
              <input type="checkbox" checked={props.autosave} onChange={(e) => props.onAutosave(e.target.checked)} className="h-4 w-4 accent-teal-500" />
              پاشەکەوتکردنی ئۆتۆماتیکی لە وێبگەڕ (خەزنی ناوخۆیی)
            </label>
            <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
              <FileJson className="h-3 w-3" /> JSON ھەموو گلیف و مێتاکان لەخۆ دەگرێت و دواتر دەتوانیت بیکەیتەوە
            </div>
          </div>

          <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3">
            <div className="mb-2 text-xs font-extrabold text-rose-200">ناوچەی مەترسیدار</div>
            <button onClick={props.onResetDemo} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/10">
              <RotateCcw className="h-4 w-4" /> گەڕانەوە بۆ فۆنتی نموونە
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
