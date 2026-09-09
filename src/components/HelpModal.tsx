import { useState } from 'react';
import { CircleHelp, Keyboard, Type, MousePointer2, FileCode2, Sparkles, FlaskConical } from 'lucide-react';

export default function HelpModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState(0);
  const tabs = [
    { icon: MousePointer2, label: 'دەستکاری' },
    { icon: FileCode2, label: 'SVG' },
    { icon: Sparkles, label: 'بەکوردیکردن' },
    { icon: FlaskConical, label: 'تاقیبکەوە' },
  ];
  const bodies = [
    'لە تۆڕی لای ڕاست گلیفێک ھەڵبژێرە، پاشان لە دەستکاریکەر خاڵەکان ڕابکێشە یان دۆخی «شوێنگۆڕین» ھەڵبژێرە و تەواوی پیتەکە بجووڵێنە. بە تیرەکانی کیبۆرد (±10 یەکە) وردبینی بکە. ھێڵی سەوز advance width ـە — دەستگیرەکەی ڕابکێشە بۆ گۆڕینی پانی پیت. گۆڕانکارییەکان بە ئۆتۆماتیکی لە پریڤیو نوێ دەبنەوە.',
    'لە بەشی SVG فایلی SVG یان path data پەیست بکە، بەرزی و بۆشایی دیاری بکە، پاشان بیخە ناو گلیفی ھەڵبژێردراو یان خانەیەکی نوێی بۆ بکەرەوە. ھەموو جۆرەکانی M L H V C S Q T A Z پشتگیری دەکرێن و کێڵگە (arc) بە ئۆتۆماتیکی دەگۆڕدرێت بۆ ھێڵ.',
    'بەشی بەکوردیکردن داپۆشینی ئەلفبێی کوردی پیشان دەدات. ئەگەر پیتێک ون بێت و پیتە بنەڕەتییەکەی ھەبێت (بۆ نموونە گ لە ک)، بە یەک کلیک دروستی بکە — نیشانە (سێ خاڵ، V، ھێڵی لار) بە ئۆتۆماتیکی زیاد دەکرێت. دواتر لە دەستکاریکەر جوانی بکە.',
    'لە بەشی پریڤیو ڕستەی کوردی بنووسە و بە زیندوویی لە فۆنتی دەستکاریکراودا بیبینە: قەبارە، مەودای ھێڵ، پلەبەندی waterfall و بەراورد لەگەڵ فۆنتی سیستەم. دوای دڵنیابوون، لە سەرەوە «ھەناردنی TTF» دابگرە و فۆنتەکە لە ویندۆز/مۆبایل دامەزرێنە.',
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-slate-800 p-4">
          <CircleHelp className="h-5 w-5 text-amber-400" />
          <div className="text-sm font-extrabold text-slate-100">ڕێنمایی خێرا — چۆن فۆنتەکە دەستکاری بکەم؟</div>
        </div>
        <div className="flex gap-1.5 p-3">
          {tabs.map((t, i) => (
            <button key={i} onClick={() => setTab(i)} className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-bold ${tab === i ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
              <t.icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          ))}
        </div>
        <p className="animate-fadeUp px-5 pb-2 text-[13px] leading-7 text-slate-200" key={tab}>{bodies[tab]}</p>
        <div className="flex items-center gap-2 px-5 pb-2 text-[11px] text-slate-400">
          <Keyboard className="h-3.5 w-3.5" /> تیرەکان: جووڵە • Ctrl+کلیک لە تۆڕ: ھەڵبژاردنی فرە • Alt+ڕاکێشان: جووڵاندنی بینین
        </div>
        <div className="flex items-center gap-2 border-t border-slate-800 p-3">
          <Type className="h-4 w-4 text-teal-300" />
          <span className="text-[11px] text-slate-400">فۆرماتەکان: کردنەوە TTF / OTF / WOFF • ھەناردن TTF + SVG + JSON</span>
          <button onClick={onClose} className="mr-auto rounded-xl bg-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400">دەستپێبکە</button>
        </div>
      </div>
    </div>
  );
}
