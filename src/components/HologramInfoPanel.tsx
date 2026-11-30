import { Compass, X } from 'lucide-react';
import type { HologramHotspot } from '../data/oceaniaLesson';

interface HologramInfoPanelProps {
  hotspot: HologramHotspot | null;
  onClose: () => void;
}

export function HologramInfoPanel({ hotspot, onClose }: HologramInfoPanelProps) {
  if (!hotspot) return null;

  return (
    <aside
      aria-label="تفاصيل الهولوغرام الجغرافي"
      className="fixed z-20 top-20 left-5 w-[min(360px,calc(100vw-2.5rem))] bg-[#0a1322]/95 border border-cyan-400/35 rounded-xl shadow-2xl overflow-hidden pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-[#0d192d]">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="text-xs font-semibold text-cyan-300 truncate">
            {hotspot.category}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الهولوغرام"
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3">
        <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden border border-white/10 bg-slate-900">
          <img
            src={hotspot.imageUrl}
            alt={hotspot.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2">
            <p className="text-[11px] font-mono-tabular text-cyan-300 tracking-wide" dir="ltr">
              {hotspot.coordinates}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-base font-bold text-white leading-snug">
            {hotspot.title}
          </h2>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed">
            {hotspot.caption}
          </p>
        </div>

        <ul className="space-y-1.5 pt-2 border-t border-white/10">
          {hotspot.facts.map((fact, idx) => (
            <li
              key={idx}
              className="text-xs text-slate-200 leading-relaxed flex items-start gap-2"
            >
              <span className="text-cyan-400 font-bold select-none">•</span>
              <span>{fact}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
