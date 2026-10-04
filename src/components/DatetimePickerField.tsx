'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Props = {
    value: string;
    onChange: (value: string) => void;
    min?: string;
    required?: boolean;
    className?: string;
    id?: string;
};

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const POPOVER_W = 352;
const POPOVER_H = 340;

function pad2(n: number) {
    return String(n).padStart(2, '0');
}

/** Parse `YYYY-MM-DDTHH:mm` (or with seconds) into parts. */
function parseLocal(value: string): { y: number; m: number; d: number; hh: number; mm: number } | null {
    const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    return {
        y: Number(m[1]),
        m: Number(m[2]),
        d: Number(m[3]),
        hh: Number(m[4]),
        mm: Number(m[5]),
    };
}

function toLocalValue(y: number, m: number, d: number, hh: number, mm: number): string {
    return `${y}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}`;
}

function formatDisplay(value: string): string {
    const p = parseLocal(value);
    if (!p) return 'Pick date & time';
    const dt = new Date(p.y, p.m - 1, p.d, p.hh, p.mm);
    if (Number.isNaN(dt.getTime())) return 'Pick date & time';
    return dt.toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function daysInMonth(y: number, m: number) {
    return new Date(y, m, 0).getDate();
}

function clampToMin(value: string, min?: string): string {
    if (!min) return value;
    const a = parseLocal(value);
    const b = parseLocal(min);
    if (!a || !b) return value;
    const av = Date.UTC(a.y, a.m - 1, a.d, a.hh, a.mm);
    const bv = Date.UTC(b.y, b.m - 1, b.d, b.hh, b.mm);
    return av < bv ? min.slice(0, 16) : value;
}

function placePopover(anchor: DOMRect): { top: number; left: number } {
    const gap = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let top = anchor.bottom + gap;
    let left = anchor.left;

    if (top + POPOVER_H > vh - 8) {
        top = Math.max(8, anchor.top - POPOVER_H - gap);
    }
    if (left + POPOVER_W > vw - 8) {
        left = Math.max(8, vw - POPOVER_W - 8);
    }
    if (left < 8) left = 8;
    return { top, left };
}

/**
 * Custom datetime picker (replaces native datetime-local) with Clear / Today / Okay.
 * Value format matches `<input type="datetime-local" />`: YYYY-MM-DDTHH:mm
 */
export function DatetimePickerField({ value, onChange, min, required, className = '', id }: Props) {
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);
    const hourListRef = useRef<HTMLDivElement | null>(null);
    const minuteListRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
    const [mounted, setMounted] = useState(false);

    const initial = parseLocal(value) || parseLocal(min || '') || (() => {
        const n = new Date();
        return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), hh: n.getHours(), mm: n.getMinutes() };
    })();

    const [viewY, setViewY] = useState(initial.y);
    const [viewM, setViewM] = useState(initial.m);
    const [draftY, setDraftY] = useState(initial.y);
    const [draftM, setDraftM] = useState(initial.m);
    const [draftD, setDraftD] = useState(initial.d);
    const [draftHh, setDraftHh] = useState(initial.hh);
    const [draftMm, setDraftMm] = useState(initial.mm);

    useEffect(() => {
        setMounted(true);
    }, []);

    const syncPosition = () => {
        const el = triggerRef.current;
        if (!el) return;
        setPos(placePopover(el.getBoundingClientRect()));
    };

    useLayoutEffect(() => {
        if (!open) return;
        syncPosition();
        const p = parseLocal(value) || parseLocal(min || '') || initial;
        setViewY(p.y);
        setViewM(p.m);
        setDraftY(p.y);
        setDraftM(p.m);
        setDraftD(p.d);
        setDraftHh(p.hh);
        setDraftMm(p.mm);
        requestAnimationFrame(() => {
            const hourBtn = hourListRef.current?.querySelector<HTMLElement>(`[data-h="${p.hh}"]`);
            const minBtn = minuteListRef.current?.querySelector<HTMLElement>(`[data-m="${p.mm}"]`);
            hourBtn?.scrollIntoView({ block: 'center' });
            minBtn?.scrollIntoView({ block: 'center' });
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onDoc = (e: MouseEvent) => {
            const t = e.target as Node;
            if (triggerRef.current?.contains(t)) return;
            if (popoverRef.current?.contains(t)) return;
            setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        const onReposition = () => syncPosition();
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', onReposition);
        window.addEventListener('scroll', onReposition, true);
        return () => {
            document.removeEventListener('mousedown', onDoc);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('resize', onReposition);
            window.removeEventListener('scroll', onReposition, true);
        };
    }, [open]);

    const cells = useMemo(() => {
        const firstDow = new Date(viewY, viewM - 1, 1).getDay();
        const dim = daysInMonth(viewY, viewM);
        const prevDim = daysInMonth(viewY, viewM === 1 ? 12 : viewM - 1);
        const out: { day: number; inMonth: boolean; y: number; m: number }[] = [];
        for (let i = 0; i < firstDow; i++) {
            const day = prevDim - firstDow + 1 + i;
            const m = viewM === 1 ? 12 : viewM - 1;
            const y = viewM === 1 ? viewY - 1 : viewY;
            out.push({ day, inMonth: false, y, m });
        }
        for (let d = 1; d <= dim; d++) out.push({ day: d, inMonth: true, y: viewY, m: viewM });
        while (out.length % 7 !== 0 || out.length < 42) {
            const i = out.length - (firstDow + dim);
            const day = i + 1;
            const m = viewM === 12 ? 1 : viewM + 1;
            const y = viewM === 12 ? viewY + 1 : viewY;
            out.push({ day, inMonth: false, y, m });
        }
        return out;
    }, [viewY, viewM]);

    const monthLabel = useMemo(() => {
        return new Date(viewY, viewM - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' });
    }, [viewY, viewM]);

    const shiftMonth = (delta: number) => {
        let m = viewM + delta;
        let y = viewY;
        if (m < 1) {
            m = 12;
            y -= 1;
        } else if (m > 12) {
            m = 1;
            y += 1;
        }
        setViewY(y);
        setViewM(m);
    };

    const applyOkay = () => {
        const next = clampToMin(toLocalValue(draftY, draftM, draftD, draftHh, draftMm), min);
        onChange(next);
        setOpen(false);
    };

    const applyToday = () => {
        const n = new Date();
        const next = clampToMin(
            toLocalValue(n.getFullYear(), n.getMonth() + 1, n.getDate(), n.getHours(), n.getMinutes()),
            min
        );
        const p = parseLocal(next)!;
        setDraftY(p.y);
        setDraftM(p.m);
        setDraftD(p.d);
        setDraftHh(p.hh);
        setDraftMm(p.mm);
        setViewY(p.y);
        setViewM(p.m);
    };

    const applyClear = () => {
        if (required) return;
        onChange('');
        setOpen(false);
    };

    const hours = Array.from({ length: 24 }, (_, i) => i);
    const minutes = Array.from({ length: 60 }, (_, i) => i);

    const popover =
        open && mounted
            ? createPortal(
                  <div
                      ref={popoverRef}
                      role="dialog"
                      aria-modal="true"
                      className="fixed z-[9999] w-[22rem] max-w-[calc(100vw-1rem)] border border-white/15 bg-neutral-950 shadow-2xl"
                      style={{ top: pos.top, left: pos.left }}
                  >
                      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
                          <p className="text-[11px] font-semibold text-white/80 capitalize">{monthLabel}</p>
                          <div className="flex items-center gap-1">
                              <button
                                  type="button"
                                  onClick={() => shiftMonth(-1)}
                                  className="w-7 h-7 text-white/50 hover:text-white hover:bg-white/5"
                                  aria-label="Previous month"
                              >
                                  ▲
                              </button>
                              <button
                                  type="button"
                                  onClick={() => shiftMonth(1)}
                                  className="w-7 h-7 text-white/50 hover:text-white hover:bg-white/5"
                                  aria-label="Next month"
                              >
                                  ▼
                              </button>
                              <div className="ml-1 flex gap-1">
                                  <span className="min-w-[2rem] px-1.5 py-1 bg-white text-black text-[11px] font-mono text-center tabular-nums">
                                      {pad2(draftHh)}
                                  </span>
                                  <span className="min-w-[2rem] px-1.5 py-1 bg-white text-black text-[11px] font-mono text-center tabular-nums">
                                      {pad2(draftMm)}
                                  </span>
                              </div>
                          </div>
                      </div>

                      <div className="grid grid-cols-[1fr_4.5rem] gap-0">
                          <div className="p-2 border-r border-white/10">
                              <div className="grid grid-cols-7 gap-0.5 mb-1">
                                  {WEEKDAYS.map((d) => (
                                      <span
                                          key={d}
                                          className="text-center text-[9px] uppercase tracking-wider text-white/30 font-bold py-1"
                                      >
                                          {d}
                                      </span>
                                  ))}
                              </div>
                              <div className="grid grid-cols-7 gap-0.5">
                                  {cells.map((c, i) => {
                                      const selected =
                                          c.y === draftY && c.m === draftM && c.day === draftD;
                                      return (
                                          <button
                                              key={`${c.y}-${c.m}-${c.day}-${i}`}
                                              type="button"
                                              onClick={() => {
                                                  setDraftY(c.y);
                                                  setDraftM(c.m);
                                                  setDraftD(c.day);
                                                  setViewY(c.y);
                                                  setViewM(c.m);
                                              }}
                                              className={`h-8 text-[11px] tabular-nums ${
                                                  selected
                                                      ? 'bg-white text-black font-bold'
                                                      : c.inMonth
                                                        ? 'text-white/80 hover:bg-white/10'
                                                        : 'text-white/25 hover:bg-white/5'
                                              }`}
                                          >
                                              {c.day}
                                          </button>
                                      );
                                  })}
                              </div>
                          </div>

                          <div className="grid grid-cols-2 max-h-[14rem] overflow-hidden border-l border-white/5">
                              <div
                                  ref={hourListRef}
                                  className="overflow-y-auto overscroll-contain py-1 border-r border-white/10"
                              >
                                  {hours.map((h) => (
                                      <button
                                          key={h}
                                          type="button"
                                          data-h={h}
                                          onClick={() => setDraftHh(h)}
                                          className={`w-full py-1 text-[11px] font-mono tabular-nums ${
                                              h === draftHh
                                                  ? 'bg-white/15 text-white font-bold'
                                                  : 'text-white/45 hover:bg-white/5'
                                          }`}
                                      >
                                          {pad2(h)}
                                      </button>
                                  ))}
                              </div>
                              <div ref={minuteListRef} className="overflow-y-auto overscroll-contain py-1">
                                  {minutes.map((m) => (
                                      <button
                                          key={m}
                                          type="button"
                                          data-m={m}
                                          onClick={() => setDraftMm(m)}
                                          className={`w-full py-1 text-[11px] font-mono tabular-nums ${
                                              m === draftMm
                                                  ? 'bg-white/15 text-white font-bold'
                                                  : 'text-white/45 hover:bg-white/5'
                                          }`}
                                      >
                                          {pad2(m)}
                                      </button>
                                  ))}
                              </div>
                          </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-white/10">
                          <button
                              type="button"
                              onClick={applyClear}
                              disabled={required}
                              className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                              Clear
                          </button>
                          <div className="flex items-center gap-4">
                              <button
                                  type="button"
                                  onClick={applyToday}
                                  className="text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                              >
                                  Today
                              </button>
                              <button
                                  type="button"
                                  onClick={applyOkay}
                                  className="px-3 py-1 bg-white text-black text-[11px] font-black uppercase tracking-wider hover:bg-neutral-200"
                              >
                                  Okay
                              </button>
                          </div>
                      </div>
                  </div>,
                  document.body
              )
            : null;

    return (
        <div className={className}>
            <button
                ref={triggerRef}
                id={id}
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="w-full text-left bg-white/[0.04] border border-white/10 px-3 py-2.5 text-white text-sm font-mono hover:border-white/25 focus:outline-none focus:border-white/30"
            >
                <span className={value ? 'text-white/90' : 'text-white/35'}>{formatDisplay(value)}</span>
            </button>
            {popover}
        </div>
    );
}
