'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CheckCircle2, ChevronDown, ChevronUp, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { SimLabMission, VizType } from '@/lib/types';
import {
  evaluateLabMission,
  getDefaultSimParams,
  getSimLabMission,
  SIMULATION_SPECS,
  simulateAttention,
  simulateDistributionKL,
  simulateDotProduct,
  simulateGradientDescent3D,
  simulateLinearTransform2D,
  simulatePCA,
} from '@/lib/simulations';
import { useVizTheme } from '@/lib/useVizTheme';
import { MathRichText } from '@/components/MathRichText';
import { SimParameterCard } from '@/components/SimParameterCard';

interface ThreeMathVisualizerProps {
  vizType: VizType;
  conceptTitle?: string;
  params?: Record<string, number>;
  onParamsChange?: (next: Record<string, number>) => void;
  onApplyPreset?: (presetId: string) => void;
  onReset?: () => void;
  mission?: SimLabMission;
  missionCompleted?: boolean;
  onMissionComplete?: (missionId: string) => void;
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if ('map' in m && m.map) (m.map as THREE.Texture).dispose();
        m.dispose();
      });
    } else if (mat) {
      if ('map' in mat && mat.map) (mat.map as THREE.Texture).dispose();
      mat.dispose();
    }
  });
}

function makeTextSprite(text: string, color = '#E2E8F0'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 32);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.5, 0.38, 1);
  return sprite;
}

export function ThreeMathVisualizer({
  vizType,
  conceptTitle,
  params: controlledParams,
  onParamsChange,
  onApplyPreset,
  onReset,
  mission,
  missionCompleted = false,
  onMissionComplete,
}: ThreeMathVisualizerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const palette = useVizTheme();
  const spec = SIMULATION_SPECS[vizType];

  const [internalParams, setInternalParams] = useState<Record<string, number>>(() =>
    getDefaultSimParams(vizType)
  );
  const [showAllParams, setShowAllParams] = useState(false);
  const [showMissionHint, setShowMissionHint] = useState(false);
  const [webglError, setWebglError] = useState(false);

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

  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    dynamicGroup: THREE.Group;
    renderNow: () => void;
  } | null>(null);

  const orbitRef = useRef({
    theta: 0.78,
    phi: 0.92,
    radius: 6.6,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const updateParam = (key: string, val: number) => {
    const next = { ...params, [key]: val };
    if (onParamsChange) onParamsChange(next);
    else setInternalParams(next);
  };

  const handlePreset = (presetId: string, values: Record<string, number>) => {
    if (onApplyPreset) onApplyPreset(presetId);
    else if (onParamsChange) onParamsChange({ ...params, ...values });
    else setInternalParams((prev) => ({ ...prev, ...values }));
  };

  const handleReset = () => {
    orbitRef.current.theta = 0.78;
    orbitRef.current.phi = 0.92;
    orbitRef.current.radius = 6.6;
    if (onReset) onReset();
    else {
      const defaults = getDefaultSimParams(vizType);
      if (onParamsChange) onParamsChange(defaults);
      else setInternalParams(defaults);
    }
    engineRef.current?.renderNow();
  };

  const liveMetric = useMemo(() => {
    if (vizType === 'gd') return simulateGradientDescent3D(params).statusLabel;
    if (vizType === 'pca') return simulatePCA(params).statusLabel;
    if (vizType === 'attention') return simulateAttention(params).statusLabel;
    if (vizType === 'linear_transform') return simulateLinearTransform2D(params).statusLabel;
    if (vizType === 'distribution') return simulateDistributionKL(params).statusLabel;
    return simulateDotProduct(params).statusLabel;
  }, [vizType, params]);

  // 1. Initialize WebGLRenderer, Scene, Lights, and Static Axes ONCE per mount (zero slider teardown!)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      const t = setTimeout(() => setWebglError(true), 0);
      return () => clearTimeout(t);
    }

    const width = container.clientWidth || 480;
    const height = 285;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#13161D');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    const updateCameraAndRender = () => {
      const { theta, phi, radius } = orbitRef.current;
      camera.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(0, 0.5, 0);
      renderer.render(scene, camera);
    };

    scene.add(new THREE.AmbientLight('#ffffff', 0.85));
    const dirLight = new THREE.DirectionalLight('#93C5FD', 1.15);
    dirLight.position.set(4, 7, 5);
    scene.add(dirLight);

    const grid = new THREE.GridHelper(6, 12, '#334155', '#1E293B');
    grid.position.y = -0.05;
    scene.add(grid);

    const origin = new THREE.Vector3(0, 0, 0);
    scene.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), origin, 2.8, 0x64748b, 0.16, 0.08));
    scene.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), origin, 2.3, 0x64748b, 0.16, 0.08));
    scene.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), origin, 2.8, 0x64748b, 0.16, 0.08));

    const labelX = makeTextSprite(spec.axes.x, '#CBD5E1');
    labelX.position.set(3.0, 0.15, 0);
    scene.add(labelX);

    const labelY = makeTextSprite(spec.axes.y, '#CBD5E1');
    labelY.position.set(0, 2.55, 0);
    scene.add(labelY);

    const labelZ = makeTextSprite(spec.axes.z ?? 'Axis z', '#CBD5E1');
    labelZ.position.set(0, 0.15, 3.0);
    scene.add(labelZ);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    engineRef.current = {
      renderer,
      scene,
      camera,
      dynamicGroup,
      renderNow: updateCameraAndRender,
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.theta -= dx * 0.01;
      orbitRef.current.phi = Math.max(0.25, Math.min(1.45, orbitRef.current.phi - dy * 0.01));
      updateCameraAndRender();
    };
    const onPointerUp = (e: PointerEvent) => {
      orbitRef.current.dragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onResize = () => {
      const nextW = container.clientWidth || 480;
      camera.aspect = nextW / height;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, height);
      updateCameraAndRender();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    updateCameraAndRender();

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      disposeObject3D(scene);
      renderer.dispose();
      engineRef.current = null;
      container.innerHTML = '';
    };
  }, [vizType, spec.axes.x, spec.axes.y, spec.axes.z]);

  // 2. Rebuild ONLY the dynamic data geometry in-place on parameter/theme updates (with full GPU disposal)
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const { scene, dynamicGroup, renderNow } = engine;

    scene.background = new THREE.Color(palette.threeBg);
    while (dynamicGroup.children.length > 0) {
      const child = dynamicGroup.children[0];
      dynamicGroup.remove(child);
      disposeObject3D(child);
    }

    if (vizType === 'gd') {
      const a = params.curvatureA ?? 1.0;
      const b = params.curvatureB ?? 1.8;
      const res = simulateGradientDescent3D(params);

      const segs = 26;
      const geo = new THREE.PlaneGeometry(4.4, 4.4, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const lossY = Math.min(2.6, 0.25 * (a * x * x + b * z * z));
        pos.setY(i, lossY);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: '#3B82F6',
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      });
      dynamicGroup.add(new THREE.Mesh(geo, mat));

      const pts = res.points.map(
        (pt) =>
          new THREE.Vector3(
            Math.max(-2.4, Math.min(2.4, pt.w1)),
            Math.min(2.65, pt.loss * 0.5 + 0.06),
            Math.max(-2.4, Math.min(2.4, pt.w2))
          )
      );
      if (pts.length > 1) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: res.diverged ? '#EF4444' : '#34D399',
        });
        dynamicGroup.add(new THREE.Line(lineGeo, lineMat));
      }
      pts.forEach((p, idx) => {
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(idx === 0 ? 0.1 : 0.065, 14, 14),
          new THREE.MeshStandardMaterial({
            color: idx === 0 ? '#F59E0B' : res.diverged ? '#EF4444' : '#34D399',
          })
        );
        sphere.position.copy(p);
        dynamicGroup.add(sphere);
      });
    } else if (vizType === 'pca') {
      const res = simulatePCA(params);
      const sphereGeo = new THREE.SphereGeometry(0.06, 10, 10);
      const sphereMat = new THREE.MeshStandardMaterial({ color: '#94A3B8' });
      for (const p of res.points) {
        const dot = new THREE.Mesh(sphereGeo, sphereMat);
        dot.position.set(p.x, 0.8 + p.z, p.y);
        dynamicGroup.add(dot);
      }
      const dir = new THREE.Vector3(res.ux, 0, res.uy).normalize();
      const axisGeo = new THREE.BufferGeometry().setFromPoints([
        dir.clone().multiplyScalar(-2.4).add(new THREE.Vector3(0, 0.8, 0)),
        dir.clone().multiplyScalar(2.4).add(new THREE.Vector3(0, 0.8, 0)),
      ]);
      dynamicGroup.add(new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: '#38BDF8' })));

      const trueDir = new THREE.Vector3(Math.cos(res.trueRad), 0, Math.sin(res.trueRad));
      const trueGeo = new THREE.BufferGeometry().setFromPoints([
        trueDir.clone().multiplyScalar(-2.2).add(new THREE.Vector3(0, 0.8, 0)),
        trueDir.clone().multiplyScalar(2.2).add(new THREE.Vector3(0, 0.8, 0)),
      ]);
      dynamicGroup.add(new THREE.Line(trueGeo, new THREE.LineBasicMaterial({ color: '#34D399' })));
    } else if (vizType === 'attention') {
      const res = simulateAttention(params);
      const barWidth = 0.42;
      const maxH = 2.6;
      const shortLabels = ['K1', 'K2', 'K3', 'K4'];
      res.scaledWeights.forEach((wScaled, idx) => {
        const wUnscaled = res.unscaledWeights[idx] ?? 0;
        const xCenter = (idx - 1.5) * 1.15;

        const hScaled = Math.max(0.06, wScaled * maxH);
        const scaledMesh = new THREE.Mesh(
          new THREE.BoxGeometry(barWidth, hScaled, barWidth),
          new THREE.MeshStandardMaterial({ color: '#2DD4BF', roughness: 0.35 })
        );
        scaledMesh.position.set(xCenter - 0.24, hScaled / 2, 0.35);
        dynamicGroup.add(scaledMesh);

        const hUnscaled = Math.max(0.06, wUnscaled * maxH);
        const unscaledMesh = new THREE.Mesh(
          new THREE.BoxGeometry(barWidth, hUnscaled, barWidth),
          new THREE.MeshStandardMaterial({ color: '#FB7185', roughness: 0.35 })
        );
        unscaledMesh.position.set(xCenter + 0.24, hUnscaled / 2, -0.35);
        dynamicGroup.add(unscaledMesh);

        const lbl = makeTextSprite(shortLabels[idx], '#CBD5E1');
        lbl.scale.set(0.9, 0.24, 1);
        lbl.position.set(xCenter, 0.25, 1.05);
        dynamicGroup.add(lbl);
      });

      const legendS = makeTextSprite('Scaled (1/√d_k)', '#5EEAD4');
      legendS.scale.set(1.6, 0.36, 1);
      legendS.position.set(-1.3, 2.75, 0.55);
      dynamicGroup.add(legendS);

      const legendU = makeTextSprite('Unscaled', '#FDA4AF');
      legendU.scale.set(1.2, 0.32, 1);
      legendU.position.set(1.4, 2.75, -0.55);
      dynamicGroup.add(legendU);
    } else if (vizType === 'linear_transform') {
      const res = simulateLinearTransform2D(params);
      const detScale = Math.max(0.25, Math.min(1.6, Math.sqrt(Math.max(0.08, Math.abs(res.det)))));
      const mat4 = new THREE.Matrix4().set(
        res.a11, res.a12, 0, 0,
        res.a21, res.a22, 0, 0,
        0, 0, detScale, 0,
        0, 0, 0, 1
      );

      const boxGeo = new THREE.BoxGeometry(1.8, 1.8, 1.8);
      boxGeo.applyMatrix4(mat4);
      const edgeGeo = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const wire = new THREE.LineSegments(
        edgeGeo,
        new THREE.LineBasicMaterial({ color: '#818CF8' })
      );
      wire.position.set(0, 0.9, 0);
      dynamicGroup.add(wire);

      const sphereGeo = new THREE.SphereGeometry(0.9, 20, 14);
      sphereGeo.applyMatrix4(mat4);
      const sphereMesh = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.22,
          roughness: 0.4,
        })
      );
      sphereMesh.position.set(0, 0.9, 0);
      dynamicGroup.add(sphereMesh);

      const origin = new THREE.Vector3(0, 0.9, 0);
      const ae1 = new THREE.Vector3(res.a11, res.a21, 0);
      const ae2 = new THREE.Vector3(res.a12, res.a22, 0);
      const ae3 = new THREE.Vector3(0, 0, detScale);
      if (ae1.length() > 0.05) {
        dynamicGroup.add(new THREE.ArrowHelper(ae1.clone().normalize(), origin, ae1.length(), 0xc084fc, 0.2, 0.11));
      }
      if (ae2.length() > 0.05) {
        dynamicGroup.add(new THREE.ArrowHelper(ae2.clone().normalize(), origin, ae2.length(), 0x2dd4bf, 0.2, 0.11));
      }
      dynamicGroup.add(new THREE.ArrowHelper(ae3.clone().normalize(), origin, ae3.length(), 0xfbbf24, 0.18, 0.1));
    } else if (vizType === 'distribution') {
      const res = simulateDistributionKL(params);
      const buildSurface = (mu: number, sd: number, color: string, wireframe: boolean, opacity: number) => {
        const geo = new THREE.PlaneGeometry(5.6, 5.6, 28, 28);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        const maxScale = 2.6;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const dx = x - mu;
          const gauss = Math.exp(-(dx * dx + z * z) / (2 * sd * sd)) / (sd * sd * 0.9 + 0.35);
          pos.setY(i, Math.min(2.5, gauss * maxScale * 0.55));
        }
        geo.computeVertexNormals();
        return new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color,
            wireframe,
            transparent: true,
            opacity,
            side: THREE.DoubleSide,
          })
        );
      };

      dynamicGroup.add(buildSurface(res.meanP, res.stdP, '#6366F1', true, 0.65));
      dynamicGroup.add(buildSurface(res.meanQ, res.stdQ, '#C084FC', false, 0.55));

      const lblP = makeTextSprite('p(x,z) ref', '#A5B4FC');
      lblP.scale.set(1.25, 0.32, 1);
      lblP.position.set(res.meanP, 2.35, -1.2);
      dynamicGroup.add(lblP);

      const lblQ = makeTextSprite('q(x,z) model', '#E9D5FF');
      lblQ.scale.set(1.35, 0.32, 1);
      lblQ.position.set(res.meanQ, 2.05, 1.2);
      dynamicGroup.add(lblQ);
    } else {
      const res = simulateDotProduct(params);
      const origin = new THREE.Vector3(0, 0.2, 0);
      const dirA = new THREE.Vector3(1, 0, 0);
      const dirB = new THREE.Vector3(Math.cos(res.rad), Math.sin(res.rad) * 0.55, Math.sin(res.rad) * 0.83).normalize();
      dynamicGroup.add(new THREE.ArrowHelper(dirA, origin, res.magA * 1.4, 0xf59e0b, 0.22, 0.12));
      dynamicGroup.add(new THREE.ArrowHelper(dirB, origin, res.magB * 1.4, 0x3b82f6, 0.22, 0.12));

      const lblA = makeTextSprite(`a (‖a‖=${res.magA.toFixed(1)})`, '#FCD34D');
      lblA.position.set(res.magA * 1.5, 0.5, 0);
      dynamicGroup.add(lblA);

      const lblB = makeTextSprite(`b (‖b‖=${res.magB.toFixed(1)})`, '#93C5FD');
      lblB.position.copy(origin).add(dirB.clone().multiplyScalar(res.magB * 1.55));
      dynamicGroup.add(lblB);
    }

    renderNow();
  }, [vizType, params, palette.threeBg]);

  const nudgeOrbit = useCallback((dTheta: number, dPhi: number, dRadius = 0) => {
    orbitRef.current.theta += dTheta;
    orbitRef.current.phi = Math.max(0.25, Math.min(1.45, orbitRef.current.phi + dPhi));
    orbitRef.current.radius = Math.max(3.6, Math.min(10.5, orbitRef.current.radius + dRadius));
    engineRef.current?.renderNow();
  }, []);

  if (webglError) {
    return (
      <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-100">
        WebGL is unavailable in this browser. Switch to the 2D Interactive view to explore all
        parameters.
      </div>
    );
  }

  const primaryParams = spec.params.filter((p) => p.primary);
  const secondaryParams = spec.params.filter((p) => !p.primary);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[var(--text-primary)]">
          3D Interactive Scene{conceptTitle ? ` · ${conceptTitle}` : ''}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => nudgeOrbit(0, 0, -0.7)}
            aria-label="Zoom in 3D view"
            className="p-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => nudgeOrbit(0, 0, 0.7)}
            aria-label="Zoom out 3D view"
            className="p-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        role="group"
        aria-label="3D presets"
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

      {/* Unified Lab Mission Verification Card (matches 2D & Dynamic visualizers) */}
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

      <div className="rounded-lg overflow-hidden border border-[var(--border-hairline)] bg-[#13161D]">
        <div
          ref={mountRef}
          tabIndex={0}
          role="img"
          aria-label={`Interactive 3D visualization for ${spec.title}. Use arrow keys to rotate, plus and minus to zoom. ${liveMetric}`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              nudgeOrbit(-0.22, 0);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              nudgeOrbit(0.22, 0);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              nudgeOrbit(0, -0.15);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              nudgeOrbit(0, 0.15);
            } else if (e.key === '+' || e.key === '=') {
              e.preventDefault();
              nudgeOrbit(0, 0, -0.6);
            } else if (e.key === '-') {
              e.preventDefault();
              nudgeOrbit(0, 0, 0.6);
            }
          }}
          className="w-full h-[285px]"
        />
        <div className="px-3 py-2 bg-[#0F1218] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#9EA5B5]">Drag or focus + Arrow keys to orbit</span>
          <span aria-live="polite" className="font-mono font-medium text-[#67B89B]">
            {liveMetric}
          </span>
        </div>
      </div>

      {/* Primary Controls with Visible Formula-Factor Explanations */}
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

      {secondaryParams.length > 0 && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <button
            type="button"
            aria-expanded={showAllParams}
            onClick={() => setShowAllParams((prev) => !prev)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors duration-150"
          >
            <span>All Parameters ({secondaryParams.length})</span>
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
