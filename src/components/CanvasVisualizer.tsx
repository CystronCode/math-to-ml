'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { SimLabMission, VizType } from '@/lib/types';
import {
  evaluateLabMission,
  getDefaultSimParams,
  getSimLabMission,
  SIMULATION_SPECS,
  simulateActivation,
  simulateAttention,
  simulateBackprop,
  simulateDistributionKL,
  simulateDotProduct,
  simulateDriftFairness,
  simulateGradientDescent1D,
  simulateLinearTransform2D,
  simulatePCA,
  simulateRLBellman,
  simulateShapley,
  simulateSoftmax,
} from '@/lib/simulations';
import { useVizTheme } from '@/lib/useVizTheme';
import { KaTeXFormula } from '@/components/KaTeXFormula';
import { MathRichText } from '@/components/MathRichText';
import { SimParameterCard } from '@/components/SimParameterCard';

interface CanvasHandle {
  id: string;
  x: number;
  y: number;
  color: string;
}

const DRAGGABLE_VIZ = new Set<VizType>(['gd', 'dot', 'pca', 'distribution']);

function getInteractiveHandles(
  vizType: VizType,
  w: number,
  h: number,
  params: Record<string, number>,
  palette: ReturnType<typeof useVizTheme>
): CanvasHandle[] {
  if (vizType === 'gd') {
    const a = params.curvatureA ?? 1.0;
    const startW = params.startW ?? -2.4;
    const cx = w / 2;
    const base = h - 30;
    const sx = (w - 64) / 6.4;
    const maxLoss = Math.max(4.5, 0.5 * a * 3.1 * 3.1);
    const sy = (h - 68) / maxLoss;
    return [
      {
        id: 'gd-start',
        x: Math.min(w - 16, Math.max(16, cx + startW * sx)),
        y: Math.max(24, base - Math.min(maxLoss, 0.5 * a * startW * startW) * sy),
        color: palette.accent,
      },
    ];
  }
  if (vizType === 'dot') {
    const res = simulateDotProduct(params);
    const ox = w * 0.44;
    const oy = h * 0.68;
    const unit = Math.min(72, w * 0.16);
    return [
      {
        id: 'dot-b',
        x: ox + Math.cos(res.rad) * res.magB * unit,
        y: oy - Math.sin(res.rad) * res.magB * unit,
        color: palette.primary,
      },
    ];
  }
  if (vizType === 'pca') {
    const res = simulatePCA(params);
    const cx = w / 2;
    const cy = h / 2 + 6;
    const sc = Math.min(w, h) * 0.16;
    return [
      {
        id: 'pca-axis',
        x: cx + res.ux * sc * 2.1,
        y: cy - res.uy * sc * 2.1,
        color: palette.primary,
      },
    ];
  }
  if (vizType === 'distribution') {
    const res = simulateDistributionKL(params);
    const base = h - 30;
    const left = 34;
    const right = w - 22;
    const xMin = -4.5;
    const xMax = 4.5;
    const maxPdf = Math.max(
      res.pdf(res.meanP, res.meanP, res.stdP),
      res.pdf(res.meanQ, res.meanQ, res.stdQ),
      0.5
    );
    const toX = (x: number) => left + ((x - xMin) / (xMax - xMin)) * (right - left);
    const toY = (y: number) => base - (y / (maxPdf * 1.15)) * (h - 68);
    return [
      {
        id: 'dist-q',
        x: toX(res.meanQ),
        y: toY(res.pdf(res.meanQ, res.meanQ, res.stdQ)),
        color: palette.accent,
      },
    ];
  }
  return [];
}

interface CanvasVisualizerProps {
  vizType: VizType;
  params?: Record<string, number>;
  onParamsChange?: (next: Record<string, number>) => void;
  onApplyPreset?: (presetId: string) => void;
  onReset?: () => void;
  mission?: SimLabMission;
  missionCompleted?: boolean;
  onMissionComplete?: (missionId: string) => void;
}

export function CanvasVisualizer({
  vizType,
  params: controlledParams,
  onParamsChange,
  onApplyPreset,
  onReset,
  mission,
  missionCompleted = false,
  onMissionComplete,
}: CanvasVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = useVizTheme();
  const spec = SIMULATION_SPECS[vizType];

  const [internalParams, setInternalParams] = useState<Record<string, number>>(() =>
    getDefaultSimParams(vizType)
  );
  const [showAllParams, setShowAllParams] = useState(false);
  const [showMissionHint, setShowMissionHint] = useState(false);
  const [isDraggingHandle, setIsDraggingHandle] = useState(false);
  const [hoveredHandle, setHoveredHandle] = useState<string | null>(null);
  const dragRef = useRef<{ id: string } | null>(null);

  const params = controlledParams ?? internalParams;
  const activeMission = mission ?? getSimLabMission(vizType);
  const missionSatisfied = useMemo(
    () => evaluateLabMission(activeMission.successPredicate, params),
    [activeMission.successPredicate, params]
  );

  useEffect(() => {
    if (missionSatisfied && !missionCompleted && onMissionComplete) {
      onMissionComplete(activeMission.id);
    }
  }, [missionSatisfied, missionCompleted, onMissionComplete, activeMission.id]);

  const updateParam = (key: string, val: number) => {
    const next = { ...params, [key]: val };
    if (onParamsChange) onParamsChange(next);
    else setInternalParams(next);
  };

  const handlePreset = (presetId: string, values: Record<string, number>) => {
    if (onApplyPreset) {
      onApplyPreset(presetId);
    } else if (onParamsChange) {
      onParamsChange({ ...params, ...values });
    } else {
      setInternalParams((prev) => ({ ...prev, ...values }));
    }
  };

  const handleReset = () => {
    if (onReset) onReset();
    else {
      const defaults = getDefaultSimParams(vizType);
      if (onParamsChange) onParamsChange(defaults);
      else setInternalParams(defaults);
    }
  };

  const readout = useMemo(() => {
    switch (vizType) {
      case 'gd':
        return simulateGradientDescent1D(params).statusLabel;
      case 'dot':
        return simulateDotProduct(params).statusLabel;
      case 'linear_transform':
        return simulateLinearTransform2D(params).statusLabel;
      case 'pca':
        return simulatePCA(params).statusLabel;
      case 'distribution':
        return simulateDistributionKL(params).statusLabel;
      case 'activation':
        return simulateActivation(params).statusLabel;
      case 'backprop':
        return simulateBackprop(params).statusLabel;
      case 'softmax':
        return simulateSoftmax(params).statusLabel;
      case 'attention':
        return simulateAttention(params).statusLabel;
      case 'shapley':
        return simulateShapley(params).statusLabel;
      case 'rl_bellman':
        return simulateRLBellman(params).statusLabel;
      case 'drift_fairness':
        return simulateDriftFairness(params).statusLabel;
    }
  }, [vizType, params]);

  const draw = useCallback(() => {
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

    const drawAxisLabels = (xLabel: string, yLabel: string) => {
      ctx.fillStyle = palette.textMuted;
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(xLabel, w - 12, h - 8);
      ctx.textAlign = 'left';
      ctx.fillText(yLabel, 12, 18);
    };

    if (vizType === 'gd') {
      const res = simulateGradientDescent1D(params);
      const a = params.curvatureA ?? 1.0;
      const cx = w / 2;
      const base = h - 30;
      const sx = (w - 64) / 6.4;
      const maxLoss = Math.max(4.5, 0.5 * a * 3.1 * 3.1);
      const sy = (h - 68) / maxLoss;

      // Grid & axes
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(28, base);
      ctx.lineTo(w - 20, base);
      ctx.moveTo(cx, 26);
      ctx.lineTo(cx, base);
      ctx.stroke();

      // Loss curve
      ctx.strokeStyle = palette.gridMajor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = -3.0; x <= 3.0; x += 0.08) {
        const px = cx + x * sx;
        const py = Math.max(24, base - 0.5 * a * x * x * sy);
        if (x === -3.0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Descent trajectory
      const pathColor = res.diverged ? palette.danger : palette.primary;
      ctx.strokeStyle = pathColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      res.points.forEach((pt, i) => {
        const px = Math.min(w - 16, Math.max(16, cx + pt.w * sx));
        const py = Math.max(24, base - Math.min(maxLoss, pt.loss) * sy);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      res.points.forEach((pt, i) => {
        const px = Math.min(w - 16, Math.max(16, cx + pt.w * sx));
        const py = Math.max(24, base - Math.min(maxLoss, pt.loss) * sy);
        ctx.fillStyle = i === 0 ? palette.accent : pathColor;
        ctx.beginPath();
        ctx.arc(px, py, i === 0 ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'dot') {
      const res = simulateDotProduct(params);
      const ox = w * 0.44;
      const oy = h * 0.68;
      const unit = Math.min(72, w * 0.16);

      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(24, oy);
      ctx.lineTo(w - 24, oy);
      ctx.moveTo(ox, 28);
      ctx.lineTo(ox, h - 22);
      ctx.stroke();

      // Vector a
      const ax = ox + res.magA * unit;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ax, oy);
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(`a (‖a‖=${res.magA.toFixed(1)})`, Math.min(w - 86, ax + 6), oy + 14);

      // Vector b
      const bx = ox + Math.cos(res.rad) * res.magB * unit;
      const by = oy - Math.sin(res.rad) * res.magB * unit;
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.fillStyle = palette.primary;
      ctx.fillText(`b (‖b‖=${res.magB.toFixed(1)})`, Math.min(w - 88, Math.max(12, bx + 6)), Math.max(26, by - 6));

      // Orthogonal projection
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, oy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Angle arc
      ctx.strokeStyle = palette.textMuted;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ox, oy, 26, -res.rad, 0, false);
      ctx.stroke();

      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'linear_transform') {
      const res = simulateLinearTransform2D(params);
      const cx = w / 2;
      const cy = h / 2 + 4;
      const scale = Math.min(w, h) * 0.16;

      // Original faint grid
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      for (let g = -2; g <= 2; g++) {
        ctx.beginPath();
        ctx.moveTo(cx + g * scale, cy - 2 * scale);
        ctx.lineTo(cx + g * scale, cy + 2 * scale);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 2 * scale, cy + g * scale);
        ctx.lineTo(cx + 2 * scale, cy + g * scale);
        ctx.stroke();
      }

      // Transformed unit circle -> SVD ellipse
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const ang = (i / 72) * Math.PI * 2;
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const tx = res.a11 * ux + res.a12 * uy;
        const ty = res.a21 * ux + res.a22 * uy;
        const px = cx + tx * scale;
        const py = cy - ty * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Basis columns Ae1, Ae2
      const drawVec = (vx: number, vy: number, color: string, label: string) => {
        const px = cx + vx * scale;
        const py = cy - vy * scale;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(label, px + 6, py - 4);
      };

      drawVec(res.a11, res.a21, palette.accent, 'Ae₁');
      drawVec(res.a12, res.a22, palette.secondary, 'Ae₂');

      // Real eigenvectors if present
      res.eigenVectors.slice(0, 2).forEach((ev, idx) => {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = palette.danger;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - ev.x * scale * 1.4, cy + ev.y * scale * 1.4);
        ctx.lineTo(cx + ev.x * scale * 1.4, cy - ev.y * scale * 1.4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = palette.danger;
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.fillText(`λ${idx + 1}=${ev.lambda.toFixed(2)}`, cx + ev.x * scale * 1.2 + 4, cy - ev.y * scale * 1.2);
      });

      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'pca') {
      const res = simulatePCA(params);
      const cx = w / 2;
      const cy = h / 2 + 6;
      const sc = Math.min(w, h) * 0.16;

      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(24, cy);
      ctx.lineTo(w - 24, cy);
      ctx.moveTo(cx, 26);
      ctx.lineTo(cx, h - 22);
      ctx.stroke();

      // True PC1 axis dashed
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(res.trueRad) * sc * 2.5, cy + Math.sin(res.trueRad) * sc * 2.5);
      ctx.lineTo(cx + Math.cos(res.trueRad) * sc * 2.5, cy - Math.sin(res.trueRad) * sc * 2.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // Candidate axis
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - res.ux * sc * 2.5, cy + res.uy * sc * 2.5);
      ctx.lineTo(cx + res.ux * sc * 2.5, cy - res.uy * sc * 2.5);
      ctx.stroke();

      for (const p of res.points) {
        const px = cx + p.x * sc;
        const py = cy - p.y * sc;
        const proj = p.x * res.ux + p.y * res.uy;
        const rx = cx + proj * res.ux * sc;
        const ry = cy - proj * res.uy * sc;
        ctx.strokeStyle = palette.gridMajor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(rx, ry);
        ctx.stroke();

        ctx.fillStyle = palette.neutralFill;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.primary;
        ctx.beginPath();
        ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'distribution') {
      const res = simulateDistributionKL(params);
      const base = h - 30;
      const left = 34;
      const right = w - 22;
      const xMin = -4.5;
      const xMax = 4.5;
      const maxPdf = Math.max(res.pdf(res.meanP, res.meanP, res.stdP), res.pdf(res.meanQ, res.meanQ, res.stdQ), 0.5);
      const toX = (x: number) => left + ((x - xMin) / (xMax - xMin)) * (right - left);
      const toY = (y: number) => base - (y / (maxPdf * 1.15)) * (h - 68);

      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, base);
      ctx.lineTo(right, base);
      ctx.stroke();

      // Shaded overlap region
      ctx.fillStyle = palette.isDark ? 'rgba(52, 211, 153, 0.22)' : 'rgba(5, 150, 105, 0.16)';
      ctx.beginPath();
      ctx.moveTo(toX(xMin), base);
      for (let x = xMin; x <= xMax; x += 0.1) {
        const y = Math.min(res.pdf(x, res.meanP, res.stdP), res.pdf(x, res.meanQ, res.stdQ));
        ctx.lineTo(toX(x), toY(y));
      }
      ctx.lineTo(toX(xMax), base);
      ctx.closePath();
      ctx.fill();

      const strokeCurve = (mu: number, sd: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let x = xMin; x <= xMax; x += 0.08) {
          const px = toX(x);
          const py = toY(res.pdf(x, mu, sd));
          if (x === xMin) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };

      strokeCurve(res.meanP, res.stdP, palette.primary);
      strokeCurve(res.meanQ, res.stdQ, palette.accent);

      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'activation') {
      const res = simulateActivation(params);
      const left = 36;
      const right = w - 24;
      const midY = h * 0.58;
      const toX = (z: number) => left + ((z + 5) / 10) * (right - left);
      const toY = (val: number) => midY - val * (h * 0.24);

      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, midY);
      ctx.lineTo(right, midY);
      ctx.moveTo(toX(0), 26);
      ctx.lineTo(toX(0), h - 24);
      ctx.stroke();

      // Sigmoid curve
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let z = -5; z <= 5; z += 0.1) {
        const s = 1 / (1 + Math.exp(-z));
        if (z === -5) ctx.moveTo(toX(z), toY(s));
        else ctx.lineTo(toX(z), toY(s));
      }
      ctx.stroke();

      // Sigmoid slope curve (scaled x2 for readability)
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let z = -5; z <= 5; z += 0.1) {
        const s = 1 / (1 + Math.exp(-z));
        const ds = s * (1 - s);
        if (z === -5) ctx.moveTo(toX(z), toY(ds * 2));
        else ctx.lineTo(toX(z), toY(ds * 2));
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Leaky ReLU (normalized / 3)
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let z = -5; z <= 5; z += 0.2) {
        const r = (z >= 0 ? z : res.leak * z) / 3;
        if (z === -5) ctx.moveTo(toX(z), toY(r));
        else ctx.lineTo(toX(z), toY(r));
      }
      ctx.stroke();

      // Vertical marker at current z
      const zx = toX(res.z);
      ctx.strokeStyle = palette.textMuted;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(zx, 28);
      ctx.lineTo(zx, h - 24);
      ctx.stroke();

      ctx.fillStyle = palette.primary;
      ctx.beginPath();
      ctx.arc(zx, toY(res.sig), 4.5, 0, Math.PI * 2);
      ctx.fill();

      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'backprop') {
      const res = simulateBackprop(params);
      const padX = 32;
      const base = h - 30;
      const gap = (w - padX * 2) / res.depth;
      const bw = Math.max(8, gap - 6);
      const capMax = Math.max(1.2, Math.min(4.0, ...res.magnitudes.map((m) => Math.min(4, m))));

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(padX, base);
      ctx.lineTo(w - padX, base);
      ctx.stroke();

      res.magnitudes.forEach((mag, idx) => {
        const clamped = Math.min(capMax, mag);
        const bh = Math.max(3, (clamped / capMax) * (h - 72));
        const x = padX + idx * gap + (gap - bw) / 2;
        ctx.fillStyle =
          mag > 2.5 ? palette.danger : mag < 0.15 ? palette.accent : palette.secondary;
        ctx.fillRect(x, base - bh, bw, bh);
        if (res.depth <= 14 || idx % 2 === 0) {
          ctx.fillStyle = palette.textMuted;
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`L${res.depth - idx}`, x + bw / 2, base + 14);
        }
      });
      ctx.textAlign = 'left';
      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'softmax') {
      const res = simulateSoftmax(params);
      const padX = 36;
      const base = h - 34;
      const slot = (w - padX * 2) / res.probs.length;
      const bw = Math.min(62, slot - 16);

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(padX, base);
      ctx.lineTo(w - padX, base);
      ctx.stroke();

      res.probs.forEach((p, idx) => {
        const bh = Math.max(4, p * (h - 82));
        const x = padX + idx * slot + (slot - bw) / 2;
        ctx.fillStyle = idx === 0 ? palette.primary : palette.neutralFill;
        ctx.fillRect(x, base - bh, bw, bh);
        ctx.fillStyle = palette.text;
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${(p * 100).toFixed(1)}%`, x + bw / 2, base - bh - 6);
        ctx.fillStyle = palette.textMuted;
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.fillText(res.labels[idx], x + bw / 2, base + 14);
      });
      ctx.textAlign = 'left';
      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'attention') {
      const res = simulateAttention(params);
      const padX = 34;
      const base = h - 34;
      const slot = (w - padX * 2) / res.tokens.length;
      const bw = Math.min(26, (slot - 18) / 2);

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(padX, base);
      ctx.lineTo(w - padX, base);
      ctx.stroke();

      res.tokens.forEach((tok, idx) => {
        const cx = padX + idx * slot + slot / 2;
        const hScaled = Math.max(3, res.scaledWeights[idx] * (h - 82));
        const hRaw = Math.max(3, res.unscaledWeights[idx] * (h - 82));

        ctx.fillStyle = palette.primary;
        ctx.fillRect(cx - bw - 2, base - hScaled, bw, hScaled);
        ctx.fillStyle = palette.danger;
        ctx.fillRect(cx + 2, base - hRaw, bw, hRaw);

        ctx.fillStyle = palette.text;
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${(res.scaledWeights[idx] * 100).toFixed(0)}%`, cx - bw / 2 - 2, base - hScaled - 5);
        ctx.fillStyle = palette.textMuted;
        ctx.fillText(tok.split(' ')[0] + ' ' + tok.split(' ')[1], cx, base + 14);
      });
      ctx.textAlign = 'left';
      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'shapley') {
      const res = simulateShapley(params);
      const items = [
        { label: 'φ₁ (Shapley)', val: res.phi1, color: palette.primary },
        { label: 'IG₁ (Path)', val: res.ig1, color: palette.secondary },
        { label: 'φ₂ (Shapley)', val: res.phi2, color: palette.primary },
        { label: 'IG₂ (Path)', val: res.ig2, color: palette.secondary },
        { label: 'Total Δf', val: res.delta, color: palette.accent },
      ];
      const maxAbs = Math.max(1.5, ...items.map((it) => Math.abs(it.val)));
      const zeroY = h * 0.62;
      const padX = 28;
      const slot = (w - padX * 2) / items.length;
      const bw = Math.min(46, slot - 12);

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(padX, zeroY);
      ctx.lineTo(w - padX, zeroY);
      ctx.stroke();

      items.forEach((it, idx) => {
        const bh = (Math.abs(it.val) / maxAbs) * (h * 0.40);
        const x = padX + idx * slot + (slot - bw) / 2;
        const y = it.val >= 0 ? zeroY - bh : zeroY;
        ctx.fillStyle = it.color;
        ctx.fillRect(x, y, bw, Math.max(3, bh));
        ctx.fillStyle = palette.text;
        ctx.font = '500 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(it.val.toFixed(2), x + bw / 2, it.val >= 0 ? y - 6 : y + bh + 12);
        ctx.fillStyle = palette.textMuted;
        ctx.fillText(it.label, x + bw / 2, h - 22);
      });
      ctx.textAlign = 'left';
      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'rl_bellman') {
      const res = simulateRLBellman(params);
      const maxV = Math.max(1, ...res.values);
      const padX = 34;
      const base = h - 34;
      const slot = (w - padX * 2) / res.values.length;
      const bw = Math.min(48, slot - 12);

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(padX, base);
      ctx.lineTo(w - padX, base);
      ctx.stroke();

      res.values.forEach((v, idx) => {
        const bh = Math.max(3, (v / maxV) * (h - 82));
        const x = padX + idx * slot + (slot - bw) / 2;
        ctx.fillStyle = idx === res.values.length - 1 ? palette.secondary : palette.primary;
        ctx.fillRect(x, base - bh, bw, bh);
        ctx.fillStyle = palette.text;
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(v.toFixed(1), x + bw / 2, base - bh - 5);
        ctx.fillStyle = palette.textMuted;
        ctx.fillText(idx === res.values.length - 1 ? 'Goal' : `s${idx}`, x + bw / 2, base + 14);
      });
      ctx.textAlign = 'left';
      drawAxisLabels(spec.axes.x, spec.axes.y);
      return;
    }

    if (vizType === 'drift_fairness') {
      const res = simulateDriftFairness(params);
      const padX = 34;
      const base = h - 34;
      const slot = (w - padX * 2) / res.pBins.length;
      const bw = Math.min(22, (slot - 10) / 2);
      const maxBin = Math.max(0.35, ...res.pBins, ...res.qBins);

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(padX, base);
      ctx.lineTo(w - padX, base);
      ctx.stroke();

      res.pBins.forEach((pVal, idx) => {
        const cx = padX + idx * slot + slot / 2;
        const hp = Math.max(3, (pVal / maxBin) * (h - 80));
        const hq = Math.max(3, (res.qBins[idx] / maxBin) * (h - 80));
        ctx.fillStyle = palette.primary;
        ctx.fillRect(cx - bw - 1, base - hp, bw, hp);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(cx + 1, base - hq, bw, hq);
        ctx.fillStyle = palette.textMuted;
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`B${idx + 1}`, cx, base + 14);
      });

      // Threshold line
      const tauX = padX + (params.threshold ?? 0.5) * (w - padX * 2);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tauX, 26);
      ctx.lineTo(tauX, base);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'left';
      drawAxisLabels(spec.axes.x, spec.axes.y);
    }
  }, [vizType, params, palette, spec]);

  const handlePointerToParams = useCallback(
    (handleId: string, px: number, py: number, w: number, h: number) => {
      if (handleId === 'gd-start') {
        const cx = w / 2;
        const sx = (w - 64) / 6.4;
        const nextW = Math.max(-2.8, Math.min(2.8, (px - cx) / sx));
        updateParam('startW', Number(nextW.toFixed(1)));
      } else if (handleId === 'dot-b') {
        const ox = w * 0.44;
        const oy = h * 0.68;
        const unit = Math.min(72, w * 0.16);
        const dx = px - ox;
        const dy = oy - py;
        const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
        const angle = Math.max(0, Math.min(180, rawAngle < 0 ? (dx < 0 ? 180 : 0) : rawAngle));
        const magB = Math.max(0.4, Math.min(2.2, Math.hypot(dx, dy) / unit));
        const next = { ...params, angle: Math.round(angle / 5) * 5, magB: Number(magB.toFixed(1)) };
        if (onParamsChange) onParamsChange(next);
        else setInternalParams(next);
      } else if (handleId === 'pca-axis') {
        const cx = w / 2;
        const cy = h / 2 + 6;
        const dx = px - cx;
        const dy = cy - py;
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (deg < 0) deg += 180;
        const pcaAngle = Math.max(0, Math.min(180, Math.round(deg / 2) * 2));
        updateParam('pcaAngle', pcaAngle);
      } else if (handleId === 'dist-q') {
        const base = h - 30;
        const left = 34;
        const right = w - 22;
        const xMin = -4.5;
        const xMax = 4.5;
        const meanQ = Math.max(-2.2, Math.min(2.2, xMin + ((px - left) / (right - left)) * (xMax - xMin)));
        const normH = Math.max(0.18, Math.min(0.95, (base - py) / (h - 68)));
        const stdQ = Math.max(0.35, Math.min(2.0, 0.42 / normH));
        const next = {
          ...params,
          meanQ: Number(meanQ.toFixed(1)),
          stdQ: Number(stdQ.toFixed(2)),
        };
        if (onParamsChange) onParamsChange(next);
        else setInternalParams(next);
      }
    },
    [params, onParamsChange, updateParam]
  );

  useEffect(() => {
    draw();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const handles = getInteractiveHandles(vizType, rect.width, rect.height, params, palette);
    for (const hdl of handles) {
      const active = isDraggingHandle || hoveredHandle === hdl.id;
      ctx.save();
      ctx.beginPath();
      ctx.arc(hdl.x, hdl.y, active ? 11 : 8, 0, Math.PI * 2);
      ctx.fillStyle = active ? `${hdl.color}33` : `${hdl.color}1C`;
      ctx.fill();
      ctx.strokeStyle = hdl.color;
      ctx.lineWidth = active ? 2 : 1.4;
      ctx.stroke();
      ctx.restore();
    }

    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw, vizType, params, palette, hoveredHandle, isDraggingHandle]);

  const primaryParams = spec.params.filter((p) => p.primary);
  const secondaryParams = spec.params.filter((p) => !p.primary);

  const legendDotColor = (role: string) => {
    if (role === 'primary') return 'bg-[var(--accent)]';
    if (role === 'secondary') return 'bg-[var(--sage)]';
    if (role === 'accent') return 'bg-[var(--terra)]';
    if (role === 'danger') return 'bg-[var(--crimson)]';
    return 'bg-[var(--text-faint)]';
  };

  return (
    <div className="space-y-4">
      {/* Header & Reset (No redundant subtitle bloat) */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[var(--text-primary)]">{spec.title}</div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-150"
        >
          <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
          <span>Reset</span>
        </button>
      </div>

      {/* Horizontal Scroll Strip for Scenario Presets */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        role="group"
        aria-label="Simulation presets"
      >
        {spec.presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            title={preset.summary}
            onClick={() => handlePreset(preset.id, preset.values)}
            className="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0 transition-colors duration-150"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Interactive Hands-On Lab Mission */}
      <div
        className={`p-3 rounded-lg border text-xs space-y-1.5 transition-colors duration-150 ${
          missionCompleted || missionSatisfied
            ? 'bg-[var(--sage-soft)] border-[var(--sage-border)]'
            : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)] border-l-2 border-l-[var(--amber)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono text-[11px] font-medium ${
              missionCompleted || missionSatisfied
                ? 'text-[var(--sage)]'
                : 'text-[var(--amber)]'
            }`}
          >
            {missionCompleted || missionSatisfied
              ? 'Hands-on Lab Mission · Verified'
              : 'Hands-on Lab Mission · Manipulate parameters to verify'}
          </span>
          {!(missionCompleted || missionSatisfied) && (
            <button
              type="button"
              onClick={() => setShowMissionHint((v) => !v)}
              className="text-[11px] font-medium text-[var(--accent)] hover:underline"
            >
              {showMissionHint ? 'Hide hint' : 'Hint'}
            </button>
          )}
        </div>
        <p className="text-[var(--text-primary)] leading-relaxed">
          <MathRichText text={activeMission.prompt} />
        </p>
        {showMissionHint && !(missionCompleted || missionSatisfied) && (
          <p className="text-[var(--text-secondary)]">
            <MathRichText text={activeMission.hint} />
          </p>
        )}
        {(missionCompleted || missionSatisfied) && (
          <div className="inline-flex items-center gap-1.5 font-medium text-[var(--sage)] pt-0.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <MathRichText text={activeMission.successSummary} />
          </div>
        )}
      </div>

      {/* Canvas Surface */}
      <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-[var(--surface)]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${spec.title}. ${readout}`}
          onPointerDown={(e) => {
            const canvas = canvasRef.current;
            if (!canvas || !DRAGGABLE_VIZ.has(vizType)) return;
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const hitRadius = e.pointerType === 'touch' ? 24 : 18;
            const handles = getInteractiveHandles(vizType, rect.width, rect.height, params, palette);
            const hit = handles.find((hd) => Math.hypot(hd.x - px, hd.y - py) <= hitRadius);
            if (!hit) return;
            dragRef.current = { id: hit.id };
            setIsDraggingHandle(true);
            setHoveredHandle(hit.id);
            canvas.setPointerCapture(e.pointerId);
            handlePointerToParams(hit.id, px, py, rect.width, rect.height);
          }}
          onPointerMove={(e) => {
            const canvas = canvasRef.current;
            if (!canvas || !DRAGGABLE_VIZ.has(vizType)) return;
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            if (dragRef.current) {
              handlePointerToParams(dragRef.current.id, px, py, rect.width, rect.height);
              return;
            }
            const handles = getInteractiveHandles(vizType, rect.width, rect.height, params, palette);
            const hit = handles.find((hd) => Math.hypot(hd.x - px, hd.y - py) <= 18);
            setHoveredHandle(hit ? hit.id : null);
          }}
          onPointerUp={(e) => {
            const canvas = canvasRef.current;
            if (dragRef.current && canvas && canvas.hasPointerCapture(e.pointerId)) {
              canvas.releasePointerCapture(e.pointerId);
            }
            dragRef.current = null;
            setIsDraggingHandle(false);
          }}
          onPointerCancel={() => {
            dragRef.current = null;
            setIsDraggingHandle(false);
          }}
          style={{ touchAction: isDraggingHandle ? 'none' : 'pan-y' }}
          className={`w-full h-[240px] block ${
            isDraggingHandle ? 'cursor-grabbing' : hoveredHandle ? 'cursor-grab' : ''
          }`}
        />
        <div className="px-3 py-2 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
            {spec.legend.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-[2px] ${legendDotColor(item.role)}`} />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
          <div
            aria-live="polite"
            className="font-mono text-xs font-medium text-[var(--accent)]"
          >
            {readout}
          </div>
        </div>
        <div className="px-3 py-2 border-t border-[var(--border-hairline)] bg-[var(--surface)] text-xs text-[var(--text-secondary)] leading-relaxed flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] mr-1.5">
              Example:
            </span>
            <MathRichText text={spec.shortExample} />
          </div>
          {DRAGGABLE_VIZ.has(vizType) && (
            <span className="font-mono text-[10px] text-[var(--accent)] shrink-0">
              Tip: Drag the highlighted point directly
            </span>
          )}
        </div>
      </div>

      {/* Compact Live Equation */}
      <div className="px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]">
        <KaTeXFormula latex={spec.formulaLatex} displayMode={false} />
      </div>

      {/* Primary Parameters with Visible Formula-Factor Meanings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
        {primaryParams.map((p) => (
          <SimParameterCard
            key={p.key}
            label={p.label}
            symbol={p.symbol}
            symbolLatex={p.symbolLatex}
            formulaRole={p.formulaRole}
            description={p.description}
            effectHint={p.effectHint}
            value={params[p.key] ?? p.defaultValue}
            min={p.min}
            max={p.max}
            step={p.step}
            unit={p.unit}
            onChange={(val) => updateParam(p.key, val)}
          />
        ))}
      </div>

      {/* Expandable All Parameters Drawer */}
      {secondaryParams.length > 0 && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <button
            type="button"
            aria-expanded={showAllParams}
            onClick={() => setShowAllParams((prev) => !prev)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            <span>
              All Parameters ({secondaryParams.length})
            </span>
            {showAllParams ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            )}
          </button>
          {showAllParams && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
              {secondaryParams.map((p) => (
                <SimParameterCard
                  key={p.key}
                  label={p.label}
                  symbol={p.symbol}
                  symbolLatex={p.symbolLatex}
                  formulaRole={p.formulaRole}
                  description={p.description}
                  effectHint={p.effectHint}
                  value={params[p.key] ?? p.defaultValue}
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  unit={p.unit}
                  onChange={(val) => updateParam(p.key, val)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
