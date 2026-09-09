import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload, Download, Undo2, Redo2, CircleHelp, PenTool, Sparkles,
  FileCode2, FlaskConical, Settings2, Save, Loader2, Library, Type,
} from 'lucide-react';
import type { FontProject, GlyphRecord, FontMeta, PathCmd } from './lib/fontEngine';
import {
  makeDemoProject, parseFontBuffer, refreshPreviewFont, downloadTtf, downloadBlob,
  glyphToSvgFile, moveGlyphInList, translateCommands, scaleCommands, flipHCommands,
  expandCommands, roundAllCommands, getBounds, cloneCommands, uid, hex, charOf,
  commandsToFontPathData, parseSvgPathData, KURDISH_LETTERS, AMIRI_TTF_URL,
} from './lib/fontEngine';
import GlyphGrid from './components/GlyphGrid';
import GlyphEditor from './components/GlyphEditor';
import KurdifyPanel from './components/KurdifyPanel';
import SvgImportPanel from './components/SvgImportPanel';
import PreviewPanel from './components/PreviewPanel';
import SettingsPanel from './components/SettingsPanel';
import HelpModal from './components/HelpModal';

type Tab = 'edit' | 'kurdify' | 'svg' | 'preview' | 'settings';

interface Snap {
  glyphs: GlyphRecord[];
  meta: FontMeta;
  unitsPerEm: number;
  ascender: number;
  descender: number;
}

const STORE_KEY = 'kurd-font-studio-v1';

function validCommands(raw: unknown): PathCmd[] {
  if (!Array.isArray(raw)) return [];
  const out: PathCmd[] = [];
  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 100000 ? Math.round(v * 100) / 100 : null;
  for (const c of raw.slice(0, 30000)) {
    if (!c || typeof c !== 'object') continue;
    const o = c as Record<string, unknown>;
    if (o.type === 'M' || o.type === 'L') {
      const x = num(o.x), y = num(o.y);
      if (x !== null && y !== null) out.push({ type: o.type, x, y });
    } else if (o.type === 'Q') {
      const x1 = num(o.x1), y1 = num(o.y1), x = num(o.x), y = num(o.y);
      if (x1 !== null && y1 !== null && x !== null && y !== null) out.push({ type: 'Q', x1, y1, x, y });
    } else if (o.type === 'C') {
      const x1 = num(o.x1), y1 = num(o.y1), x2 = num(o.x2), y2 = num(o.y2), x = num(o.x), y = num(o.y);
      if (x1 !== null && y1 !== null && x2 !== null && y2 !== null && x !== null && y !== null)
        out.push({ type: 'C', x1, y1, x2, y2, x, y });
    } else if (o.type === 'Z') {
      out.push({ type: 'Z' });
    }
  }
  return out;
}

function normalizeProject(p: unknown): FontProject {
  const fallback = makeDemoProject();
  if (!p || typeof p !== 'object') return fallback;
  const o = p as Record<string, unknown>;
  const arr = Array.isArray(o.glyphs) ? (o.glyphs as Record<string, unknown>[]) : [];
  const glyphs: GlyphRecord[] = arr
    .filter((g) => g && typeof g === 'object')
    .map((g, i) => ({
      key: typeof g.key === 'string' ? g.key : uid(),
      name: typeof g.name === 'string' ? g.name : `glyph${i}`,
      unicodes: Array.isArray(g.unicodes) ? (g.unicodes as unknown[]).filter((u): u is number => typeof u === 'number' && u >= 0 && u <= 0x10ffff) : [],
      advanceWidth: typeof g.advanceWidth === 'number' && Number.isFinite(g.advanceWidth) ? Math.max(0, Math.round(g.advanceWidth)) : 500,
      commands: validCommands(g.commands),
      derived: g.derived === true ? true : undefined,
    }));
  const seen = new Set<string>();
  glyphs.forEach((g) => { if (seen.has(g.key)) g.key = uid(); seen.add(g.key); });
  const m = (o.meta && typeof o.meta === 'object' ? o.meta : {}) as Record<string, unknown>;
  const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    meta: {
      familyName: str(m.familyName, 'فۆنتی کوردی'),
      styleName: str(m.styleName, 'Regular'),
      fullName: str(m.fullName, 'فۆنتی کوردی Regular'),
      postScriptName: str(m.postScriptName, 'KurdishFont-Regular'),
      designer: str(m.designer, ''),
      manufacturer: str(m.manufacturer, ''),
      version: str(m.version, 'Version 1.0'),
      license: str(m.license, ''),
      description: str(m.description, ''),
    },
    unitsPerEm: num(o.unitsPerEm, 1000),
    ascender: num(o.ascender, 800),
    descender: num(o.descender, -200),
    glyphs: glyphs.length ? glyphs : fallback.glyphs,
  };
}

const snapOf = (p: FontProject): Snap => ({
  glyphs: p.glyphs, meta: p.meta,
  unitsPerEm: p.unitsPerEm, ascender: p.ascender, descender: p.descender,
});

/* ---------------- Glyph properties panel ---------------- */

function UniEditor({ glyph, glyphs, onPatch, notify }: {
  glyph: GlyphRecord; glyphs: GlyphRecord[];
  onPatch: (patch: Partial<GlyphRecord>) => void; notify: (m: string) => void;
}) {
  const [val, setVal] = useState(() => glyph.unicodes.map((u) => 'U+' + u.toString(16).toUpperCase()).join(' '));
  const apply = () => {
    const toks = val.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
    if (!toks.length) { onPatch({ unicodes: [] }); notify('یونیکۆدەکان سڕانەوە'); return; }
    const out: number[] = [];
    for (const t of toks) {
      let n: number | null = null;
      if ([...t].length === 1) n = t.codePointAt(0)!;
      else {
        const h = t.replace(/^U\+/i, '');
        if (/^[0-9A-Fa-f]{2,6}$/.test(h)) n = parseInt(h, 16);
        else if (/^\d+$/.test(t)) n = parseInt(t, 10);
      }
      if (n === null || !Number.isFinite(n) || n < 0 || n > 0x10ffff) { notify(`نرخێکی ھەڵە: ${t}`); return; }
      if (!out.includes(n)) out.push(n);
    }
    const others = new Set(glyphs.filter((g) => g.key !== glyph.key).flatMap((g) => g.unicodes));
    const conflict = out.filter((u) => others.has(u));
    if (conflict.length) { notify(`ئەم یونیکۆدانە پێشتر ھەن: ${conflict.map((u) => 'U+' + u.toString(16).toUpperCase()).join(' ')}`); return; }
    onPatch({ unicodes: out });
    notify('یونیکۆد نوێ کرایەوە ✓');
  };
  return (
    <div className="flex gap-1.5">
      <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') apply(); }}
        placeholder="U+06AF یان گ" dir="ltr"
        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-amber-500/70" />
      <button onClick={apply} className="shrink-0 rounded-lg bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-slate-100 hover:bg-slate-600">جێبەجێبکە</button>
    </div>
  );
}

function GlyphProps({ glyph, glyphs, onPatch, notify }: {
  glyph: GlyphRecord; glyphs: GlyphRecord[];
  onPatch: (patch: Partial<GlyphRecord>) => void; notify: (m: string) => void;
}) {
  const pathRef = useRef<HTMLTextAreaElement>(null);
  const b = getBounds(glyph.commands);
  const counts = useMemo(() => {
    const c: Record<string, number> = { M: 0, L: 0, C: 0, Q: 0, Z: 0 };
    for (const cmd of glyph.commands) c[cmd.type] = (c[cmd.type] || 0) + 1;
    return c;
  }, [glyph.commands]);
  const ch = charOf(glyph);

  const applyPath = () => {
    const v = pathRef.current?.value ?? '';
    let cmds: GlyphRecord['commands'] = [];
    try { cmds = parseSvgPathData(v); } catch { cmds = []; }
    if (!cmds.length) { notify('path بەتاڵە یان ھەڵەیە'); return; }
    onPatch({ commands: cmds });
    notify(`${cmds.length} فەرمان جێبەجێ کرا ✓`);
  };
  const copyPath = async () => {
    try { await navigator.clipboard.writeText(commandsToFontPathData(glyph.commands)); notify('path کۆپی کرا ✓'); }
    catch { notify('کۆپی سەرکەوتوو نەبوو'); }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
      <div className="mb-2 text-xs font-extrabold text-slate-100">تایبەتمەندییەکانی گلیف</div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="preview-font flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-2xl text-amber-300" dir="auto">{ch || '∅'}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-slate-300">ناو</div>
              <input value={glyph.name} onChange={(e) => onPatch({ name: e.target.value })} dir="ltr"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-amber-500/70" />
            </div>
            {glyph.derived && <span className="shrink-0 rounded-full bg-teal-500/20 px-2 py-0.5 text-[10px] font-bold text-teal-300">دروستکراو</span>}
          </div>
          <div>
            <div className="mb-1 text-[11px] font-bold text-slate-300">یونیکۆد</div>
            <UniEditor key={glyph.key + '-uni'} glyph={glyph} glyphs={glyphs} onPatch={onPatch} notify={notify} />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
              <span>پانی پیت (Advance)</span><span className="font-mono" dir="ltr">{Math.round(glyph.advanceWidth)}</span>
            </div>
            <div className="flex items-center gap-2">
              <input type="range" min={0} max={2000} value={Math.round(glyph.advanceWidth)} onChange={(e) => onPatch({ advanceWidth: +e.target.value })} className="flex-1" />
              <input type="number" value={Math.round(glyph.advanceWidth)} onChange={(e) => onPatch({ advanceWidth: Math.max(0, +e.target.value || 0) })} dir="ltr"
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100 outline-none focus:border-amber-500/70" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] text-slate-400" dir="ltr">
            <div className="rounded-md bg-slate-950 px-1 py-1">M{counts.M} L{counts.L}</div>
            <div className="rounded-md bg-slate-950 px-1 py-1">C{counts.C} Q{counts.Q}</div>
            <div className="rounded-md bg-slate-950 px-1 py-1">{b ? `${Math.round(b.x2 - b.x1)}×${Math.round(b.y2 - b.y1)}` : 'empty'}</div>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-bold text-slate-300">ھێڵکاری (path data — M L C Q Z)</div>
          <textarea ref={pathRef} key={glyph.key + '-path'} defaultValue={commandsToFontPathData(glyph.commands)}
            dir="ltr" spellCheck={false} rows={4}
            className="min-h-20 flex-1 rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[10px] leading-4 text-slate-200 outline-none focus:border-amber-500/70" />
          <div className="flex gap-1.5">
            <button onClick={applyPath} className="flex-1 rounded-lg bg-amber-500 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400">جێبەجێکردنی ھێڵکاری</button>
            <button onClick={copyPath} className="rounded-lg bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-slate-100 hover:bg-slate-600">کۆپی path</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- App ---------------- */

export default function App() {
  const [project, setProject] = useState<FontProject>(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { project?: unknown };
        if (parsed?.project) return normalizeProject(parsed.project);
      }
    } catch { /* fresh start */ }
    return makeDemoProject();
  });
  const [tab, setTab] = useState<Tab>('edit');
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { project?: { glyphs?: { key?: string }[] } };
        const k = parsed?.project?.glyphs?.[0]?.key;
        if (typeof k === 'string') return k;
      }
    } catch { /* noop */ }
    return null;
  });
  const [multi, setMulti] = useState<Set<string>>(new Set());
  const [clipboard, setClipboard] = useState<{ commands: GlyphRecord['commands']; advanceWidth: number } | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [autosave, setAutosave] = useState(true);
  const [loading, setLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);
  const [showHelp, setShowHelp] = useState(() => { try { return !localStorage.getItem('kurdfont-help-seen'); } catch { return true; } });

  const projectRef = useRef(project);
  const pastRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const lastPush = useRef(0);
  const toastTimer = useRef(0);
  const fontFileRef = useRef<HTMLInputElement>(null);
  const [, setHistTick] = useState(0);

  useEffect(() => { projectRef.current = project; }, [project]);

  const notify = useCallback((msg: string) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), msg });
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const applyProject = useCallback((p: FontProject) => {
    projectRef.current = p;
    setProject(p);
  }, []);

  const pushHist = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastPush.current < 900) return;
    lastPush.current = now;
    pastRef.current.push(JSON.stringify(snapOf(projectRef.current)));
    if (pastRef.current.length > 40) pastRef.current.shift();
    futureRef.current = [];
    setHistTick((t) => t + 1);
  }, []);

  const mutate = useCallback((fn: (p: FontProject) => FontProject, hist = true, forceHist = false) => {
    if (hist) pushHist(forceHist);
    const next = fn(projectRef.current);
    projectRef.current = next;
    setProject(next);
  }, [pushHist]);

  /* selection helpers */
  const glyphs = project.glyphs;
  const selIdx = glyphs.findIndex((g) => g.key === selectedKey);
  const selected: GlyphRecord | null = selIdx >= 0 ? glyphs[selIdx] : null;
  const ghost: GlyphRecord | null = useMemo(() => {
    if (selIdx <= 0) return selIdx === 0 && glyphs.length > 1 ? glyphs[1] : null;
    return glyphs[selIdx - 1];
  }, [glyphs, selIdx]);

  const ensureSelection = useCallback((list: GlyphRecord[]) => {
    setSelectedKey((k) => (k && list.some((g) => g.key === k) ? k : list[0]?.key ?? null));
  }, []);

  /* preview auto-refresh */
  useEffect(() => {
    const t = window.setTimeout(async () => {
      try {
        const ok = await refreshPreviewFont(project);
        setPreviewReady(ok);
      } catch { setPreviewReady(false); }
    }, 900);
    return () => window.clearTimeout(t);
  }, [project]);

  useEffect(() => {
    refreshPreviewFont(projectRef.current).then((ok) => setPreviewReady(ok)).catch(() => setPreviewReady(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* autosave */
  useEffect(() => {
    if (!autosave) return;
    const t = window.setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify({ project, savedAt: Date.now() })); } catch { /* quota */ }
    }, 800);
    return () => window.clearTimeout(t);
  }, [project, autosave]);

  useEffect(() => {
    if (!selectedKey && glyphs.length) setSelectedKey(glyphs[0].key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* keyboard: undo/redo */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
      else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doUndo = useCallback(() => {
    const s = pastRef.current.pop();
    if (!s) { notify('ھیچ گەڕانەوەیەک نییە'); return; }
    futureRef.current.push(JSON.stringify(snapOf(projectRef.current)));
    try {
      const snap = JSON.parse(s) as Snap;
      const next: FontProject = { ...projectRef.current, ...snap };
      projectRef.current = next;
      setProject(next);
      ensureSelection(next.glyphs);
      notify('گەڕایەوە ↩');
    } catch { /* noop */ }
    setHistTick((t) => t + 1);
  }, [ensureSelection, notify]);

  const doRedo = useCallback(() => {
    const s = futureRef.current.pop();
    if (!s) { notify('ھیچ دووبارەکردنەوەیەک نییە'); return; }
    pastRef.current.push(JSON.stringify(snapOf(projectRef.current)));
    try {
      const snap = JSON.parse(s) as Snap;
      const next: FontProject = { ...projectRef.current, ...snap };
      projectRef.current = next;
      setProject(next);
      ensureSelection(next.glyphs);
      notify('دووبارە کرایەوە ↪');
    } catch { /* noop */ }
    setHistTick((t) => t + 1);
  }, [ensureSelection, notify]);

  /* ---------- font loading ---------- */
  const ingestBuffer = useCallback((buf: ArrayBuffer, label: string) => {
    const proj = normalizeProject(parseFontBuffer(buf.slice(0)));
    pushHist(true);
    applyProject(proj);
    setMulti(new Set());
    setSelectedKey(proj.glyphs[0]?.key ?? null);
    notify(`${label}: ${proj.glyphs.length} گلیف کرایەوە ✓`);
    setTab('edit');
  }, [applyProject, notify, pushHist]);

  const openFontFile = useCallback(async (f: File) => {
    setLoading(`خەریکی کردنەوەی ${f.name}…`);
    try {
      const buf = await f.arrayBuffer();
      ingestBuffer(buf, f.name);
    } catch {
      notify('نەتوانرا فایلەکە بکرێتەوە — تەنھا TTF / OTF / WOFF پشتگیری دەکرێت (WOFF2 نا)');
    } finally { setLoading(null); }
  }, [ingestBuffer, notify]);

  const loadAmiri = useCallback(async () => {
    setLoading('خەریکی داگرتنی فۆنتی عەرەبی (Amiri)…');
    try {
      const res = await fetch(AMIRI_TTF_URL);
      if (!res.ok) throw new Error('net');
      ingestBuffer(await res.arrayBuffer(), 'Amiri');
    } catch {
      notify('نەتوانرا فۆنتی Amiri دابگیرێت — ھێڵی ئینتەرنێت بپشکنە');
    } finally { setLoading(null); }
  }, [ingestBuffer, notify]);

  /* ---------- glyph ops ---------- */
  const patchSelected = useCallback((patch: Partial<GlyphRecord>) => {
    if (!selected) return;
    const key = selected.key;
    mutate((p) => ({ ...p, glyphs: p.glyphs.map((g) => (g.key === key ? { ...g, ...patch } : g)) }));
  }, [mutate, selected]);

  const nudgeSelected = useCallback((dx: number, dy: number) => {
    if (!selected || (dx === 0 && dy === 0)) return;
    const key = selected.key;
    mutate((p) => ({
      ...p,
      glyphs: p.glyphs.map((g) => (g.key === key ? { ...g, commands: translateCommands(g.commands, dx, dy) } : g)),
    }));
  }, [mutate, selected]);

  const transformSelected = useCallback((kind: 'flipH' | 'flipV' | 'bold' | 'thin' | 'round' | 'center' | 'lsb0') => {
    if (!selected) return;
    const key = selected.key;
    mutate((p) => {
      const g = p.glyphs.find((x) => x.key === key);
      if (!g) return p;
      const b = getBounds(g.commands);
      let cmds = g.commands;
      if (kind === 'round') cmds = roundAllCommands(cmds);
      else if (!b) return p;
      else if (kind === 'flipH') cmds = flipHCommands(cmds, (b.x1 + b.x2) / 2);
      else if (kind === 'flipV') cmds = scaleCommands(cmds, 1, -1, 0, (b.y1 + b.y2) / 2);
      else if (kind === 'bold') cmds = expandCommands(cmds, 18);
      else if (kind === 'thin') cmds = expandCommands(cmds, -18);
      else if (kind === 'center') {
        const bb = getBounds(cmds)!;
        cmds = translateCommands(cmds, g.advanceWidth / 2 - (bb.x1 + bb.x2) / 2, 0);
      } else if (kind === 'lsb0') {
        const bb = getBounds(cmds)!;
        cmds = translateCommands(cmds, 60 - bb.x1, 0);
      }
      return { ...p, glyphs: p.glyphs.map((x) => (x.key === key ? { ...x, commands: cmds } : x)) };
    }, true, true);
    notify('گۆڕانکاری جێبەجێ کرا ✓');
  }, [mutate, notify, selected]);

  const scaleSelected = useCallback((f: number) => {
    if (!selected) return;
    const s = f === -1 ? 1.1 : f;
    const key = selected.key;
    mutate((p) => ({
      ...p,
      glyphs: p.glyphs.map((g) => (g.key === key
        ? { ...g, commands: scaleCommands(g.commands, s, s, 0, 0), advanceWidth: Math.round(g.advanceWidth * s) }
        : g)),
    }), true, true);
    notify(`قەبارە ×${s} ✓`);
  }, [mutate, notify, selected]);

  const addGlyph = useCallback(() => {
    const g: GlyphRecord = { key: uid(), name: `glyph${projectRef.current.glyphs.length}`, unicodes: [], advanceWidth: 500, commands: [] };
    mutate((p) => ({ ...p, glyphs: [...p.glyphs, g] }), true, true);
    setSelectedKey(g.key);
    notify('خانەی نوێ زیاد کرا ✓');
  }, [mutate, notify]);

  const duplicateSelected = useCallback(() => {
    if (!selected) { notify('سەرەتا گلیفێک ھەڵبژێرە'); return; }
    const copy: GlyphRecord = {
      key: uid(), name: `${selected.name}-copy`, unicodes: [],
      advanceWidth: selected.advanceWidth, commands: cloneCommands(selected.commands),
    };
    mutate((p) => {
      const i = p.glyphs.findIndex((g) => g.key === selected.key);
      const next = [...p.glyphs];
      next.splice(i + 1, 0, copy);
      return { ...p, glyphs: next };
    }, true, true);
    setSelectedKey(copy.key);
    notify('گلیفەکە دووبارە کرایەوە ✓');
  }, [mutate, notify, selected]);

  const deleteSelected = useCallback(() => {
    const cur = projectRef.current;
    const targets = new Set(multi);
    if (selected) targets.add(selected.key);
    if (!targets.size) { notify('ھیچ گلیفێک ھەڵنەبژێردراوە'); return; }
    if (cur.glyphs.length - targets.size < 1) { notify('نابێت ھەموو گلیفەکان بسڕیتەوە'); return; }
    pushHist(true);
    const idx = selected ? cur.glyphs.findIndex((g) => g.key === selected.key) : 0;
    const next = cur.glyphs.filter((g) => !targets.has(g.key));
    applyProject({ ...cur, glyphs: next });
    setMulti(new Set());
    const fallback = next[Math.min(idx, next.length - 1)]?.key ?? next[0]?.key ?? null;
    setSelectedKey(fallback);
    notify(`${targets.size} خانە سڕایەوە`);
  }, [applyProject, multi, notify, pushHist, selected]);

  const copySelected = useCallback(async () => {
    if (!selected) { notify('سەرەتا گلیفێک ھەڵبژێرە'); return; }
    setClipboard({ commands: cloneCommands(selected.commands), advanceWidth: selected.advanceWidth });
    try { await navigator.clipboard.writeText(commandsToFontPathData(selected.commands)); } catch { /* optional */ }
    notify('گلیفەکە کۆپی کرا ✓');
  }, [notify, selected]);

  const pasteClipboard = useCallback(() => {
    if (!clipboard) { notify('ھیچ شتێک کۆپی نەکراوە'); return; }
    if (!selected) {
      const g: GlyphRecord = { key: uid(), name: `pasted${projectRef.current.glyphs.length}`, unicodes: [], advanceWidth: clipboard.advanceWidth, commands: cloneCommands(clipboard.commands) };
      mutate((p) => ({ ...p, glyphs: [...p.glyphs, g] }), true, true);
      setSelectedKey(g.key);
    } else {
      patchSelected({ commands: cloneCommands(clipboard.commands), advanceWidth: clipboard.advanceWidth });
    }
    notify('پەیست کرا ✓');
  }, [clipboard, mutate, notify, patchSelected, selected]);

  const moveSelected = useCallback((dir: -1 | 1) => {
    if (!selected) return;
    mutate((p) => {
      const i = p.glyphs.findIndex((g) => g.key === selected.key);
      return { ...p, glyphs: moveGlyphInList(p.glyphs, i, i + dir) };
    }, true, true);
  }, [mutate, selected]);

  const clearOutline = useCallback(() => {
    if (!selected) return;
    patchSelected({ commands: [] });
    notify('ھێڵکاری سڕایەوە');
  }, [notify, patchSelected, selected]);

  const exportGlyphSvg = useCallback(() => {
    if (!selected) { notify('سەرەتا گلیفێک ھەڵبژێرە'); return; }
    const svg = glyphToSvgFile(selected, projectRef.current.unitsPerEm);
    const ch = charOf(selected);
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `glyph-${ch || selected.name}.svg`);
    notify('گلیفەکە وەک SVG ھەنارد کرا ✓');
  }, [notify, selected]);

  const toggleMulti = useCallback((key: string) => {
    setMulti((m) => {
      const n = new Set(m);
      if (n.has(key)) n.delete(key); else n.add(key);
      return n;
    });
  }, []);

  /* svg import */
  const svgApplyToSelected = useCallback((commands: GlyphRecord['commands'], advanceWidth: number) => {
    patchSelected({ commands, advanceWidth });
    notify('SVG خرایە ناو گلیفەکە ✓');
    setTab('edit');
  }, [notify, patchSelected]);

  const svgCreateNew = useCallback((commands: GlyphRecord['commands'], advanceWidth: number, uni: number | null) => {
    if (uni !== null) {
      const clash = projectRef.current.glyphs.some((g) => g.unicodes.includes(uni));
      if (clash) { notify(`یونیکۆدی U+${uni.toString(16).toUpperCase()} پێشتر ھەیە`); return; }
    }
    const g: GlyphRecord = {
      key: uid(),
      name: uni !== null ? `uni${uni.toString(16).toUpperCase()}` : `svg${projectRef.current.glyphs.length}`,
      unicodes: uni !== null ? [uni] : [],
      advanceWidth, commands,
    };
    mutate((p) => ({ ...p, glyphs: [...p.glyphs, g] }), true, true);
    setSelectedKey(g.key);
    notify('خانەی نوێ لە SVG دروست کرا ✓');
    setTab('edit');
  }, [mutate, notify]);

  /* kurdify */
  const addDerived = useCallback((items: GlyphRecord[]) => {
    const uniSet = new Set(projectRef.current.glyphs.flatMap((g) => g.unicodes));
    const fresh = items.filter((it) => !it.unicodes.some((u) => uniSet.has(u)));
    if (!fresh.length) { notify('ھەموو ئەو پیتانە پێشتر ھەن'); return; }
    mutate((p) => ({ ...p, glyphs: [...p.glyphs, ...fresh] }), true, true);
    setSelectedKey(fresh[0].key);
    notify(`${fresh.length} پیت دروست کرا ✓`);
  }, [mutate, notify]);

  const gotoGlyph = useCallback((key: string) => {
    setSelectedKey(key);
    setTab('edit');
  }, []);

  /* settings */
  const onMeta = useCallback((m: FontMeta) => {
    mutate((p) => ({ ...p, meta: m }));
  }, [mutate]);

  const onMetrics = useCallback((asc: number, desc: number, upm: number, scaleWith: boolean) => {
    mutate((p) => {
      let glyphs = p.glyphs;
      if (scaleWith && upm !== p.unitsPerEm && p.unitsPerEm > 0) {
        const f = upm / p.unitsPerEm;
        glyphs = p.glyphs.map((g) => ({
          ...g,
          commands: scaleCommands(g.commands, f, f, 0, 0),
          advanceWidth: Math.round(g.advanceWidth * f),
        }));
      }
      return { ...p, ascender: asc, descender: desc, unitsPerEm: upm, glyphs };
    }, true, true);
    notify('پێوەرەکان نوێ کرانەوە ✓');
  }, [mutate, notify]);

  const onExportTtf = useCallback(() => {
    try {
      downloadTtf(projectRef.current);
      notify('فۆنتەکە وەک TTF ھەنارد کرا ✓');
    } catch { notify('کێشە لە ھەناردنکردن — دڵنیابە گلیف ھەیە'); }
  }, [notify]);

  const onSaveJson = useCallback(() => {
    const p = projectRef.current;
    downloadBlob(
      new Blob([JSON.stringify({ app: 'kurd-font-studio', version: 1, savedAt: Date.now(), project: p }, null, 1)], { type: 'application/json' }),
      `${(p.meta.postScriptName || 'font-project').replace(/\s+/g, '')}.kurdfont.json`
    );
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ project: p, savedAt: Date.now() })); } catch { /* noop */ }
    notify('پڕۆژەکە پاشەکەوت کرا ✓');
  }, [notify]);

  const onLoadJson = useCallback(async (f: File) => {
    setLoading(`خەریکی کردنەوەی ${f.name}…`);
    try {
      const t = await f.text();
      const parsed = JSON.parse(t) as { project?: unknown };
      if (!parsed?.project) throw new Error('bad');
      const proj = normalizeProject(parsed.project);
      pushHist(true);
      applyProject(proj);
      setMulti(new Set());
      setSelectedKey(proj.glyphs[0]?.key ?? null);
      notify(`پڕۆژەکە کرایەوە: ${proj.glyphs.length} گلیف ✓`);
      setTab('edit');
    } catch { notify('فایلی JSON ھەڵەیە یان ناتەواوە'); }
    finally { setLoading(null); }
  }, [applyProject, notify, pushHist]);

  const onNew = useCallback(() => {
    if (!window.confirm('پڕۆژەیەکی نوێی بەتاڵ دەستپێبکەین؟ گۆڕانکارییە پاشەکەوتنەکراوەکان لەبیر دەچن.')) return;
    pushHist(true);
    const p = projectRef.current;
    const fresh: FontProject = {
      meta: { familyName: 'فۆنتی نوێ', styleName: 'Regular', fullName: 'فۆنتی نوێ Regular', postScriptName: 'NewKurdishFont-Regular', designer: '', manufacturer: '', version: 'Version 1.0', license: '', description: '' },
      unitsPerEm: p.unitsPerEm, ascender: p.ascender, descender: p.descender,
      glyphs: [
        { key: uid(), name: '.notdef', unicodes: [], advanceWidth: 550, commands: [] },
        { key: uid(), name: 'space', unicodes: [32], advanceWidth: 480, commands: [] },
      ],
    };
    applyProject(fresh);
    setMulti(new Set());
    setSelectedKey(fresh.glyphs[0].key);
    notify('پڕۆژەی نوێ دروست کرا ✓');
  }, [applyProject, notify, pushHist]);

  const onResetDemo = useCallback(() => {
    if (!window.confirm('بگەڕێینەوە بۆ فۆنتی نموونە؟')) return;
    pushHist(true);
    const d = makeDemoProject();
    applyProject(d);
    setMulti(new Set());
    const g = d.glyphs.find((x) => x.unicodes[0] === 0x06af) ?? d.glyphs[0];
    setSelectedKey(g?.key ?? null);
  }, [applyProject, pushHist]);

  const refreshPreview = useCallback(async () => {
    const ok = await refreshPreviewFont(projectRef.current);
    setPreviewReady(ok);
    notify(ok ? 'پریڤیو نوێ کرایەوە ✓' : 'کێشە لە دروستکردنی پریڤیو');
  }, [notify]);

  /* stats */
  const coverage = useMemo(() => {
    const set = new Set(glyphs.flatMap((g) => g.unicodes));
    const have = KURDISH_LETTERS.filter((l) => set.has(l.uni)).length;
    return { have, total: KURDISH_LETTERS.length, pct: Math.round((have / KURDISH_LETTERS.length) * 100) };
  }, [glyphs]);

  const tabs: Array<{ id: Tab; label: string; icon: typeof PenTool }> = [
    { id: 'edit', label: 'دەستکاری', icon: PenTool },
    { id: 'kurdify', label: 'بەکوردیکردن', icon: Sparkles },
    { id: 'svg', label: 'ھێنانی SVG', icon: FileCode2 },
    { id: 'preview', label: 'پریڤیو و تاقیبکەوە', icon: FlaskConical },
    { id: 'settings', label: 'ڕێکخستن', icon: Settings2 },
  ];

  return (
    <div className="flex h-dvh flex-col bg-[#0b1120] text-slate-200" dir="rtl">
      {/* header */}
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/80 px-3 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 shadow-lg shadow-amber-500/20">
            <Type className="h-5 w-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-sm font-black leading-5 text-slate-100">فۆنت ستودیۆی کوردی</h1>
            <p className="max-w-56 truncate text-[11px] text-slate-400" dir="ltr">{project.meta.familyName} • {glyphs.length} glyphs</p>
          </div>
        </div>
        <div className="mr-auto flex flex-wrap items-center gap-1.5">
          <input ref={fontFileRef} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) openFontFile(f); e.target.value = ''; }} />
          <button onClick={() => fontFileRef.current?.click()} className="flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 px-3 py-2 text-xs font-bold text-teal-200 hover:bg-teal-500/20">
            <Upload className="h-4 w-4" /> کردنەوەی فۆنت
          </button>
          <button onClick={loadAmiri} title="داگرتنی فۆنتی Amiri بۆ تاقیکردنەوە" className="hidden items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 sm:flex">
            <Library className="h-4 w-4" /> Amiri
          </button>
          <div className="flex overflow-hidden rounded-xl border border-slate-700" dir="ltr">
            <button onClick={doUndo} disabled={!pastRef.current.length && true} title="گەڕانەوە (Ctrl+Z)" className="p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
            <button onClick={doRedo} title="دووبارە (Ctrl+Y)" className="border-l border-slate-700 p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
          </div>
          <button onClick={onSaveJson} title="پاشەکەوت وەک JSON" className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"><Save className="h-4 w-4" /></button>
          <button onClick={() => setShowHelp(true)} title="یارمەتی" className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"><CircleHelp className="h-4 w-4" /></button>
          <button onClick={onExportTtf} className="animate-glow flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-400">
            <Download className="h-4 w-4" /> ھەناردنی TTF
          </button>
        </div>
      </header>

      {/* tabs */}
      <nav className="flex gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-950/60 px-3 py-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tab === t.id ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'}`}>
            <t.icon className="h-4 w-4" /> {t.label}
            {t.id === 'kurdify' && <span className="rounded-full bg-teal-500/25 px-1.5 py-0.5 font-mono text-[10px]" dir="ltr">{coverage.pct}%</span>}
          </button>
        ))}
        <div className="mr-auto hidden items-center gap-2 pl-1 text-[11px] text-slate-500 md:flex">
          <span className={`flex items-center gap-1 ${previewReady ? 'text-teal-300' : 'text-amber-300'}`}>
            <span className={`h-2 w-2 rounded-full ${previewReady ? 'bg-teal-400' : 'bg-amber-400'}`} />
            {previewReady ? 'پریڤیو ئامادەیە' : 'پریڤیو…'}
          </span>
        </div>
      </nav>

      {/* main */}
      <main className="min-h-0 flex-1 overflow-y-auto p-3 lg:overflow-hidden">
        {tab === 'edit' && (
          <div className="grid gap-3 lg:h-full lg:min-h-0 lg:grid-cols-[330px_minmax(0,1fr)]">
            <div className="h-130 rounded-2xl border border-slate-800 bg-slate-950/50 p-3 lg:h-full lg:min-h-0 lg:overflow-hidden">
              <GlyphGrid
                glyphs={glyphs} selectedKey={selectedKey}
                onSelect={setSelectedKey} onAdd={addGlyph}
                onDeleteSelected={deleteSelected} onDuplicate={duplicateSelected}
                onCopy={copySelected} onPaste={pasteClipboard} canPaste={!!clipboard}
                onMove={moveSelected} onClearOutline={clearOutline}
                onExportGlyphSvg={exportGlyphSvg}
                multiCount={multi.size} multi={multi} onToggleMulti={toggleMulti}
              />
            </div>
            <div className="flex min-h-125 flex-col gap-3 lg:h-full lg:min-h-0">
              <div className="min-h-110 flex-1 lg:min-h-0">
                {selected ? (
                  <GlyphEditor
                    glyph={selected} ghost={ghost}
                    ascender={project.ascender} descender={project.descender}
                    onChange={patchSelected} onNudge={nudgeSelected}
                    onTransform={transformSelected} onScale={scaleSelected}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl border border-slate-800 text-sm text-slate-500">
                    ھیچ گلیفێک نییە — خانەیەکی نوێ زیاد بکە
                  </div>
                )}
              </div>
              {selected && (
                <div className="shrink-0 lg:max-h-60 lg:overflow-y-auto">
                  <GlyphProps glyph={selected} glyphs={glyphs} onPatch={patchSelected} notify={notify} />
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'kurdify' && (
          <div className="lg:h-full lg:min-h-0">
            <KurdifyPanel glyphs={glyphs} onAddDerived={addDerived} onSelect={gotoGlyph} />
          </div>
        )}

        {tab === 'svg' && (
          <div className="lg:h-full lg:min-h-0">
            <SvgImportPanel
              glyph={selected} glyphCount={glyphs.length}
              onApplyToSelected={svgApplyToSelected} onCreateNew={svgCreateNew}
            />
          </div>
        )}

        {tab === 'preview' && (
          <div className="lg:h-full lg:min-h-0">
            <PreviewPanel glyphs={glyphs} previewReady={previewReady} onRefreshPreview={refreshPreview} />
          </div>
        )}

        {tab === 'settings' && (
          <div className="lg:h-full lg:min-h-0">
            <SettingsPanel
              project={project} onMeta={onMeta} onMetrics={onMetrics}
              onExportTtf={onExportTtf} onSaveJson={onSaveJson} onLoadJson={onLoadJson}
              onNew={onNew} onResetDemo={onResetDemo}
              autosave={autosave} onAutosave={setAutosave}
            />
          </div>
        )}
      </main>

      {/* status bar */}
      <footer className="flex items-center gap-4 overflow-x-auto border-t border-slate-800 bg-slate-950/80 px-3 py-1.5 text-[10px] text-slate-500">
        <span className="shrink-0 font-mono" dir="ltr">{glyphs.length} glyphs</span>
        <span className="shrink-0">کوردی: {coverage.have}/{coverage.total}</span>
        <span className="shrink-0 font-mono" dir="ltr">UPM {project.unitsPerEm} • ASC {project.ascender} • DESC {project.descender}</span>
        <span className="mr-auto flex shrink-0 items-center gap-1">
          {autosave ? 'خەزنی ئۆتۆماتیکی چالاکە' : 'خەزنی ئۆتۆماتیکی کوژاوەتەوە'}
        </span>
      </footer>

      {/* loading */}
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-5 py-4 text-sm font-bold text-slate-100">
            <Loader2 className="h-5 w-5 animate-spin text-amber-400" /> {loading}
          </div>
        </div>
      )}

      {/* toast */}
      {toast && (
        <div key={toast.id} className="animate-fadeUp fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-500/40 bg-slate-900 px-4 py-2.5 text-xs font-bold text-amber-200 shadow-2xl">
          {toast.msg}
        </div>
      )}

      {showHelp && <HelpModal onClose={() => { setShowHelp(false); try { localStorage.setItem('kurdfont-help-seen', '1'); } catch { /* noop */ } }} />}
    </div>
  );
}
