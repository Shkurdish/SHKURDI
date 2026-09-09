import { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import {
  Move, MousePointer2, ZoomIn, ZoomOut, Maximize, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  FlipHorizontal2, Plus, Minus, Magnet, Grid3x3, CircleDot, Ghost, Scan,
} from 'lucide-react';
import type { GlyphRecord, PathCmd } from '../lib/fontEngine';
import { getBounds, projectCommandsToPathData, charOf, hex } from '../lib/fontEngine';

interface Props {
  glyph: GlyphRecord;
  ghost: GlyphRecord | null;
  ascender: number;
  descender: number;
  onChange: (patch: Partial<GlyphRecord>) => void;
  onNudge: (dx: number, dy: number) => void;
  onTransform: (kind: 'flipH' | 'flipV' | 'bold' | 'thin' | 'round' | 'center' | 'lsb0') => void;
  onScale: (f: number) => void;
}

type Mode = 'points' | 'move';
interface SelPoint { cmd: number; field: string }

const STEP = 10;

export default function GlyphEditor(props: Props) {
  const { glyph, ascender, descender } = props;
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 600, h: 520 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [mode, setMode] = useState<Mode>('points');
  const [sel, setSel] = useState<SelPoint | null>(null);
  const [showPoints, setShowPoints] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showGhost, setShowGhost] = useState(true);
  const dragRef = useRef<null | { kind: 'point' | 'glyph' | 'adv' | 'lsb' | 'pan'; cmd?: number; field?: string; startX?: number; startY?: number }>(null);
  const glyphRef = useRef(glyph);
  glyphRef.current = glyph;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth || 600, h: el.clientHeight || 520 });
    return () => ro.disconnect();
  }, []);

  useEffect(() => { setSel(null); }, [glyph.key]);

  const b = useMemo(() => getBounds(glyph.commands), [glyph.commands]);

  const view = useMemo(() => {
    const aw = Math.max(200, glyph.advanceWidth);
    return { x0: -220, x1: aw + 220, yTop: ascender + 320, yBot: descender - 220 };
  }, [glyph.advanceWidth, ascender, descender]);

  const k = useMemo(() => {
    const kx = size.w / Math.max(1, view.x1 - view.x0);
    const ky = size.h / Math.max(1, view.yTop - view.yBot);
    return Math.min(kx, ky) * zoom;
  }, [size, view, zoom]);

  const ox = useMemo(() => (size.w - (view.x1 - view.x0) * k) / 2 + pan.x, [size.w, view, k, pan.x]);
  const oy = useMemo(() => (size.h - (view.yTop - view.yBot) * k) / 2 + pan.y, [size.h, view, k, pan.y]);

  const px = useCallback((x: number, y: number) => ({
    X: ox + (x - view.x0) * k,
    Y: oy + (view.yTop - y) * k,
  }), [ox, oy, view, k]);

  const unpx = useCallback((X: number, Y: number) => ({
    x: view.x0 + (X - ox) / k,
    y: view.yTop - (Y - oy) / k,
  }), [view, ox, oy, k]);

  const toLocal = (e: React.PointerEvent<Element>) => {
    const rect = (e.currentTarget as Element).getBoundingClientRect();
    return { X: e.clientX - rect.left, Y: e.clientY - rect.top };
  };

  const setCmdField = (idx: number, field: string, x: number, y: number) => {
    const next = glyphRef.current.commands.map((c, j) => {
      if (j !== idx) return c;
      const cc = { ...c } as Record<string, number | string>;
      if (field === 'p') { cc.x = Math.round(x); cc.y = Math.round(y); }
      else if (field === 'c1') { cc.x1 = Math.round(x); cc.y1 = Math.round(y); }
      else if (field === 'c2') { cc.x2 = Math.round(x); cc.y2 = Math.round(y); }
      return cc as unknown as PathCmd;
    });
    props.onChange({ commands: next });
  };

  const onPointDown = (e: React.PointerEvent, idx: number, field: string) => {
    e.stopPropagation();
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* noop */ }
    setSel({ cmd: idx, field });
    dragRef.current = { kind: 'point', cmd: idx, field };
  };

  const onPointMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const { X, Y } = toLocal(e);
    const u = unpx(X, Y);
    if (d.kind === 'point' && d.cmd !== undefined && d.field) setCmdField(d.cmd, d.field, u.x, u.y);
    else if (d.kind === 'glyph' && d.startX !== undefined && d.startY !== undefined) {
      const dx = Math.round(u.x - d.startX), dy = Math.round(u.y - d.startY);
      if (dx !== 0 || dy !== 0) {
        props.onNudge(dx, dy);
        d.startX = u.x; d.startY = u.y;
      }
    } else if (d.kind === 'adv') {
      props.onChange({ advanceWidth: Math.max(0, Math.round(u.x)) });
    } else if (d.kind === 'lsb' && b) {
      const shift = Math.round(u.x - b.x1);
      if (shift !== 0) props.onNudge(shift, 0);
    } else if (d.kind === 'pan' && d.startX !== undefined && d.startY !== undefined) {
      setPan((p) => ({ x: p.x + (e.clientX - d.startX!), y: p.y + (e.clientY - d.startY!) }));
      d.startX = e.clientX; d.startY = e.clientY;
    }
  };
  const endDrag = () => { dragRef.current = null; };

  const dMain = useMemo(() => projectCommandsToPathData(glyph.commands, px), [glyph.commands, px]);
  const dGhost = useMemo(() => (props.ghost ? projectCommandsToPathData(props.ghost.commands, px) : ''), [props.ghost, px]);

  const prevAnchor = (idx: number) => {
    for (let j = idx - 1; j >= 0; j--) {
      const c = glyph.commands[j];
      if (c.type === 'M' || c.type === 'L' || c.type === 'Q' || c.type === 'C') return px(c.x, c.y);
    }
    return null;
  };

  const gridLines = useMemo(() => {
    if (!showGrid) return null;
    const els: React.ReactNode[] = [];
    const step = 100;
    for (let gx = Math.ceil(view.x0 / step) * step; gx <= view.x1; gx += step) {
      const a = px(gx, view.yBot), c = px(gx, view.yTop);
      const major = gx % 500 === 0;
      els.push(<line key={`v${gx}`} x1={a.X} y1={a.Y} x2={c.X} y2={c.Y} stroke={major ? '#334155' : '#1e293b'} strokeWidth={1} />);
    }
    for (let gy = Math.ceil(view.yBot / step) * step; gy <= view.yTop; gy += step) {
      const a = px(view.x0, gy), c = px(view.x1, gy);
      const major = gy % 500 === 0;
      els.push(<line key={`h${gy}`} x1={a.X} y1={a.Y} x2={c.X} y2={c.Y} stroke={major ? '#334155' : '#1e293b'} strokeWidth={1} />);
    }
    return els;
  }, [showGrid, view, px]);

  const guide = (y: number, color: string, label: string) => {
    const a = px(view.x0, y), c = px(view.x1, y);
    return (
      <g key={label}>
        <line x1={a.X} y1={a.Y} x2={c.X} y2={c.Y} stroke={color} strokeWidth={1.2} strokeDasharray="6 4" />
        <text x={c.X - 4} y={c.Y - 5} fill={color} fontSize={10} textAnchor="end">{label}</text>
      </g>
    );
  };

  const advA = px(glyph.advanceWidth, view.yBot), advB = px(glyph.advanceWidth, view.yTop);
  const lsbA = px(0, view.yBot), lsbB = px(0, view.yTop);
  const ch = charOf(glyph);

  const points: React.ReactNode[] = [];
  if (showPoints && mode === 'points') {
    glyph.commands.forEach((c, idx) => {
      const isSel = (f: string) => sel?.cmd === idx && sel?.field === f;
      if (c.type === 'M' || c.type === 'L') {
        const p = px(c.x, c.y);
        points.push(
          <g key={`${idx}-p`}>
            <circle cx={p.X} cy={p.Y} r={11} fill="transparent"
              onPointerDown={(e) => onPointDown(e, idx, 'p')} style={{ cursor: 'move' }} />
            <rect x={p.X - 5} y={p.Y - 5} width={10} height={10} rx={2}
              fill={isSel('p') ? '#f59e0b' : c.type === 'M' ? '#22d3ee' : '#e2e8f0'}
              stroke="#0f172a" strokeWidth={1.5}
              onPointerDown={(e) => onPointDown(e, idx, 'p')} style={{ cursor: 'move' }} />
          </g>
        );
      } else if (c.type === 'Q' || c.type === 'C') {
        const p = px(c.x, c.y), h1 = px(c.x1, c.y1);
        const h2 = c.type === 'C' ? px(c.x2, c.y2) : null;
        const prev = prevAnchor(idx);
        points.push(
          <g key={`${idx}-h`}>
            {prev && <line x1={prev.X} y1={prev.Y} x2={h1.X} y2={h1.Y} stroke="#64748b" strokeWidth={1} strokeDasharray="3 3" />}
            {h2 && <line x1={p.X} y1={p.Y} x2={h2.X} y2={h2.Y} stroke="#64748b" strokeWidth={1} strokeDasharray="3 3" />}
            <circle cx={h1.X} cy={h1.Y} r={10} fill="transparent" onPointerDown={(e) => onPointDown(e, idx, 'c1')} style={{ cursor: 'move' }} />
            <circle cx={h1.X} cy={h1.Y} r={5} fill={isSel('c1') ? '#f59e0b' : '#a78bfa'} stroke="#0f172a" strokeWidth={1.5}
              onPointerDown={(e) => onPointDown(e, idx, 'c1')} style={{ cursor: 'move' }} />
            {h2 && <circle cx={h2.X} cy={h2.Y} r={10} fill="transparent" onPointerDown={(e) => onPointDown(e, idx, 'c2')} style={{ cursor: 'move' }} />}
            {h2 && <circle cx={h2.X} cy={h2.Y} r={5} fill={isSel('c2') ? '#f59e0b' : '#a78bfa'} stroke="#0f172a" strokeWidth={1.5}
              onPointerDown={(e) => onPointDown(e, idx, 'c2')} style={{ cursor: 'move' }} />}
            <circle cx={p.X} cy={p.Y} r={11} fill="transparent" onPointerDown={(e) => onPointDown(e, idx, 'p')} style={{ cursor: 'move' }} />
            <circle cx={p.X} cy={p.Y} r={5.5} fill={isSel('p') ? '#f59e0b' : '#e2e8f0'} stroke="#0f172a" strokeWidth={1.5}
              onPointerDown={(e) => onPointDown(e, idx, 'p')} style={{ cursor: 'move' }} />
          </g>
        );
      }
    });
  }

  const nudgeSel = (dx: number, dy: number) => {
    if (!sel) { props.onNudge(dx, dy); return; }
    const c = glyph.commands[sel.cmd];
    if (!c) return;
    const cc = { ...c } as Record<string, number | string>;
    if (sel.field === 'p') { cc.x = Number(cc.x) + dx; cc.y = Number(cc.y) + dy; }
    else if (sel.field === 'c1') { cc.x1 = Number(cc.x1) + dx; cc.y1 = Number(cc.y1) + dy; }
    else if (sel.field === 'c2') { cc.x2 = Number(cc.x2) + dx; cc.y2 = Number(cc.y2) + dy; }
    const next = glyph.commands.slice();
    next[sel.cmd] = cc as unknown as PathCmd;
    props.onChange({ commands: next });
  };

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-2">
        <div className="flex overflow-hidden rounded-lg border border-slate-700">
          <button onClick={() => setMode('points')} className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold ${mode === 'points' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}>
            <MousePointer2 className="h-3.5 w-3.5" /> خاڵەکان
          </button>
          <button onClick={() => setMode('move')} className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold ${mode === 'move' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}>
            <Move className="h-3.5 w-3.5" /> شوێنگۆڕین
          </button>
        </div>
        <div className="flex items-center gap-0.5 rounded-lg border border-slate-700 p-0.5" dir="ltr">
          <button onClick={() => nudgeSel(0, STEP)} title="سەرەوە" className="rounded p-1.5 text-slate-300 hover:bg-slate-700"><ArrowUp className="h-3.5 w-3.5" /></button>
          <button onClick={() => nudgeSel(0, -STEP)} title="خوارەوە" className="rounded p-1.5 text-slate-300 hover:bg-slate-700"><ArrowDown className="h-3.5 w-3.5" /></button>
          <button onClick={() => nudgeSel(-STEP, 0)} title="چەپ" className="rounded p-1.5 text-slate-300 hover:bg-slate-700"><ArrowLeft className="h-3.5 w-3.5" /></button>
          <button onClick={() => nudgeSel(STEP, 0)} title="ڕاست" className="rounded p-1.5 text-slate-300 hover:bg-slate-700"><ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
        <button onClick={() => props.onTransform('flipH')} title="ھەڵگەڕانەوەی ئاسۆیی" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700"><FlipHorizontal2 className="h-3.5 w-3.5" /></button>
        <button onClick={() => props.onTransform('flipV')} title="ھەڵگەڕانەوەی ستوونی" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700"><FlipHorizontal2 className="h-3.5 w-3.5 rotate-90" /></button>
        <button onClick={() => props.onTransform('bold')} title="قەڵەوکردن" className="flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"><Plus className="h-3 w-3" />قەڵەو</button>
        <button onClick={() => props.onTransform('thin')} title="باریککردن" className="flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"><Minus className="h-3 w-3" />باریک</button>
        <button onClick={() => props.onTransform('center')} title="ناوەندکردن" className="flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"><Scan className="h-3 w-3" />ناوەند</button>
        <button onClick={() => props.onTransform('round')} title="ژمارەکان بکە بە تەواو" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700"><Magnet className="h-3.5 w-3.5" /></button>
        <div className="mx-1 h-5 w-px bg-slate-700" />
        <button onClick={() => setZoom((z) => Math.min(6, +(z + 0.25).toFixed(2)))} className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700"><ZoomIn className="h-3.5 w-3.5" /></button>
        <span className="min-w-12 text-center font-mono text-[11px] text-slate-400" dir="ltr">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.25).toFixed(2)))} className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700"><ZoomOut className="h-3.5 w-3.5" /></button>
        <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-700"><Maximize className="h-3.5 w-3.5" /></button>
        <div className="mx-1 h-5 w-px bg-slate-700" />
        <button onClick={() => setShowPoints((v) => !v)} title="پیشاندانی خاڵەکان" className={`rounded-lg border p-1.5 ${showPoints ? 'border-amber-500/60 text-amber-300' : 'border-slate-700 text-slate-500'}`}><CircleDot className="h-3.5 w-3.5" /></button>
        <button onClick={() => setShowGrid((v) => !v)} title="تۆڕ" className={`rounded-lg border p-1.5 ${showGrid ? 'border-amber-500/60 text-amber-300' : 'border-slate-700 text-slate-500'}`}><Grid3x3 className="h-3.5 w-3.5" /></button>
        <button onClick={() => setShowGhost((v) => !v)} title="سێبەر" className={`rounded-lg border p-1.5 ${showGhost ? 'border-amber-500/60 text-amber-300' : 'border-slate-700 text-slate-500'}`}><Ghost className="h-3.5 w-3.5" /></button>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span className="preview-font text-2xl text-amber-300" dir="auto">{ch || '∅'}</span>
          <span className="font-mono" dir="ltr">{glyph.name} {glyph.unicodes.map(hex).join(' ')}</span>
        </div>
        <div className="font-mono" dir="ltr">
          AW {Math.round(glyph.advanceWidth)}{b ? ` • ${Math.round(b.x1)},${Math.round(b.y1)} → ${Math.round(b.x2)},${Math.round(b.y2)}` : ' • empty'} • {glyph.commands.length} cmd
        </div>
      </div>

      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-800 bg-[#0a0f1e]">
        <svg
          width={size.w} height={size.h}
          className="block touch-none select-none"
          onPointerMove={onPointMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          onPointerDown={(e) => {
            if (e.altKey || e.button === 1) {
              try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* noop */ }
              dragRef.current = { kind: 'pan', startX: e.clientX, startY: e.clientY };
            } else if (mode === 'move') {
              const { X, Y } = toLocal(e);
              const u = unpx(X, Y);
              try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* noop */ }
              dragRef.current = { kind: 'glyph', startX: u.x, startY: u.y };
            } else setSel(null);
          }}
        >
          {gridLines}
          {guide(0, '#f59e0b', 'بنەڕەت baseline')}
          {guide(ascender, '#22d3ee', 'سەر asc')}
          {guide(descender, '#f472b6', 'بن desc')}
          {guide(500, '#64748b', 'x 500')}
          <line x1={lsbA.X} y1={lsbA.Y} x2={lsbB.X} y2={lsbB.Y} stroke="#34d399" strokeWidth={1.5} />
          <line x1={advA.X} y1={advA.Y} x2={advB.X} y2={advB.Y} stroke="#34d399" strokeWidth={1.5} strokeDasharray="8 4" />
          <rect x={advA.X - 7} y={advA.Y + 6} width={14} height={14} rx={3} fill="#34d399"
            onPointerDown={(e) => { e.stopPropagation(); try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* noop */ } dragRef.current = { kind: 'adv' }; }}
            style={{ cursor: 'ew-resize' }} />
          {b && (() => { const lp = px(b.x1, view.yTop - 30); return (
            <rect x={lp.X - 7} y={lp.Y - 7} width={14} height={14} rx={3} fill="#22d3ee"
              onPointerDown={(e) => { e.stopPropagation(); try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* noop */ } dragRef.current = { kind: 'lsb' }; }}
              style={{ cursor: 'ew-resize' }} />
          ); })()}
          {showGhost && props.ghost && dGhost && (
            <path d={dGhost} fill="#22d3ee" opacity={0.14} />
          )}
          {dMain
            ? <path d={dMain} fill="url(#glyphFill)" stroke="#fbbf24" strokeWidth={1.4}
              onPointerDown={(e) => {
                if (mode === 'move') {
                  const { X, Y } = toLocal(e);
                  const u = unpx(X, Y);
                  try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* noop */ }
                  dragRef.current = { kind: 'glyph', startX: u.x, startY: u.y };
                }
              }}
              style={{ cursor: mode === 'move' ? 'move' : 'default' }} />
            : <text x={size.w / 2} y={size.h / 2} fill="#475569" fontSize={14} textAnchor="middle">خانەکە بەتاڵە — لە SVG ھێڵکاری بھێنە یان پەیستی بکە</text>
          }
          {points}
          <defs>
            <linearGradient id="glyphFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0.85" />
            </linearGradient>
          </defs>
        </svg>
        <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-slate-900/85 px-2 py-1 text-[10px] text-slate-400">
          {mode === 'move' ? 'ڕایبکێشە بۆ شوێنگۆڕین • Alt+ڕاکێشان: جووڵاندنی بینین' : 'خاڵ ڕابکێشە بۆ دەستکاری • Alt+ڕاکێشان: جووڵاندنی بینین'}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-slate-400">قەبارە:</span>
        {[0.5, 0.8, 0.9, 1.1, 1.25, 1.5, 2].map((f) => (
          <button key={f} onClick={() => props.onScale(f)} className="rounded-md bg-slate-800 px-2 py-1 font-mono text-[11px] text-slate-200 hover:bg-slate-700" dir="ltr">×{f}</button>
        ))}
        <button onClick={() => props.onScale(-1)} title="+10%" className="rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700">+10%</button>
        <span className="mr-auto text-[10px] text-slate-500">تیرەکان: جووڵە (±10)</span>
      </div>
    </div>
  );
}
