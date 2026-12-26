'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { evaluateSafeExpr } from '@/lib/safeExpr';
import type { DynamicSimSpec } from '@/lib/simSchemas';
import { useVizTheme } from '@/lib/useVizTheme';
import { KaTeXFormula } from '@/components/KaTeXFormula';

export function DynamicSimulationRenderer({ spec }: { spec: DynamicSimSpec }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = useVizTheme();

  const initialParams = useMemo(() => {
    const out: Record<string, number> = {};
    for (const s of spec.sliders) out[s.key] = s.defaultValue;
    return out;
  }, [spec]);

  const [params, setParams] = useState<Record<string, number>>(initialParams);
  const [exprError, setExprError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = rect.width;
    const h = rect.height;
    ctx.fillStyle = palette.canvasBg;
    ctx.fillRect(0, 0, w, h);

    try {
      setExprError(null);

      if (spec.kind === 'function_plot_1d') {
        const samples = 160;
        const xs: number[] = [];
        const ys: number[] = [];
        const dys: number[] = [];
        const eps = (spec.xMax - spec.xMin) / 400;

        for (let i = 0; i <= samples; i++) {
          const x = spec.xMin + (i / samples) * (spec.xMax - spec.xMin);
          const y = evaluateSafeExpr(spec.expression, { ...params, x });
          xs.push(x);
          ys.push(y);
          if (spec.showDerivative) {
            const y1 = evaluateSafeExpr(spec.expression, { ...params, x: x + eps });
            const y0 = evaluateSafeExpr(spec.expression, { ...params, x: x - eps });
            dys.push((y1 - y0) / (2 * eps));
          }
        }

        const finiteVals = [...ys, ...(spec.showDerivative ? dys : [])].filter((v) =>
          Number.isFinite(v)
        );
        const yMin = finiteVals.length ? Math.min(-0.5, ...finiteVals) : -2;
        const yMax = finiteVals.length ? Math.max(0.5, ...finiteVals) : 2;
        const padX = 28;
        const padY = 24;
        const mapX = (x: number) => padX + ((x - spec.xMin) / (spec.xMax - spec.xMin)) * (w - padX * 2);
        const mapY = (y: number) => h - padY - ((y - yMin) / (yMax - yMin || 1)) * (h - padY * 2);

        // Axes
        ctx.strokeStyle = palette.gridMajor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (yMin <= 0 && yMax >= 0) {
          ctx.moveTo(padX, mapY(0));
          ctx.lineTo(w - padX, mapY(0));
        }
        if (spec.xMin <= 0 && spec.xMax >= 0) {
          ctx.moveTo(mapX(0), padY);
          ctx.lineTo(mapX(0), h - padY);
        }
        ctx.stroke();

        // Primary curve
        ctx.strokeStyle = palette.primary;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        xs.forEach((x, idx) => {
          if (!Number.isFinite(ys[idx])) return;
          const px = mapX(x);
          const py = mapY(ys[idx]);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // Derivative overlay
        if (spec.showDerivative) {
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          xs.forEach((x, idx) => {
            if (!Number.isFinite(dys[idx])) return;
            const px = mapX(x);
            const py = mapY(dys[idx]);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.setLineDash([]);
        }
        return;
      }

      if (spec.kind === 'bar_comparison') {
        const vals = spec.expressions.map((expr) => evaluateSafeExpr(expr, params));
        const maxAbs = Math.max(1, ...vals.map((v) => (Number.isFinite(v) ? Math.abs(v) : 0)));
        const padX = 28;
        const base = h - 32;
        const slot = (w - padX * 2) / vals.length;
        const bw = Math.min(48, slot - 12);

        ctx.strokeStyle = palette.gridMajor;
        ctx.beginPath();
        ctx.moveTo(padX, base);
        ctx.lineTo(w - padX, base);
        ctx.stroke();

        vals.forEach((v, idx) => {
          const val = Number.isFinite(v) ? v : 0;
          const bh = (Math.abs(val) / maxAbs) * (h - 72);
          const x = padX + idx * slot + (slot - bw) / 2;
          ctx.fillStyle = idx % 2 === 0 ? palette.primary : palette.secondary;
          ctx.fillRect(x, base - bh, bw, Math.max(3, bh));
          ctx.fillStyle = palette.text;
          ctx.font = '500 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(val.toFixed(2), x + bw / 2, base - bh - 6);
          ctx.fillStyle = palette.textMuted;
          ctx.fillText(spec.labels[idx] ?? `Item ${idx + 1}`, x + bw / 2, h - 12);
        });
        return;
      }

      // vector_transform_2d
      const a = params.a ?? 1;
      const b = params.b ?? 0.3;
      const c = params.c ?? 0;
      const d = params.d ?? 1;
      const cx = w / 2;
      const cy = h / 2;
      const unit = Math.min(w, h) / 6;

      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(cx + k * unit, 16);
        ctx.lineTo(cx + k * unit, h - 16);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(16, cy + k * unit);
        ctx.lineTo(w - 16, cy + k * unit);
        ctx.stroke();
      }

      const drawVec = (x: number, y: number, color: string, label: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + x * unit, cy - y * unit);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = '500 11px ui-monospace, monospace';
        ctx.fillText(label, cx + x * unit + 6, cy - y * unit - 4);
      };

      drawVec(a, c, palette.primary, `Te₁(${a.toFixed(1)}, ${c.toFixed(1)})`);
      drawVec(b, d, palette.secondary, `Te₂(${b.toFixed(1)}, ${d.toFixed(1)})`);
    } catch (err) {
      setExprError(err instanceof Error ? err.message : 'Invalid simulation expression.');
    }
  }, [spec, params, palette]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-[var(--text-primary)]">{spec.title}</div>
          {spec.subtitle && (
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{spec.subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setParams(initialParams)}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Reset</span>
        </button>
      </div>

      <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--surface)]">
        <canvas ref={canvasRef} className="w-full h-[240px] block" />
        {exprError && (
          <div className="px-3 py-2 text-xs text-[var(--crimson)] bg-[var(--crimson-soft)] border-t border-[var(--crimson-border)]">
            {exprError}
          </div>
        )}
      </div>

      {spec.formulaLatex && (
        <div className="px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs">
          <KaTeXFormula latex={spec.formulaLatex} displayMode={false} />
        </div>
      )}

      {spec.sliders.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
          {spec.sliders.map((s) => (
            <label key={s.key} className="block space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-primary)]">{s.label}</span>
                <span className="font-mono text-[var(--accent)] tabular-nums">
                  {(params[s.key] ?? s.defaultValue).toFixed(s.step < 1 ? 2 : 0)}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={params[s.key] ?? s.defaultValue}
                onChange={(e) => setParams((prev) => ({ ...prev, [s.key]: parseFloat(e.target.value) }))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
