import type { SimLabMission, VizType } from '@/lib/types';
import { evaluateSafeExpr } from '@/lib/safeExpr';

export interface SimParamDef {
  key: string;
  label: string;
  symbol: string;
  /** Inline KaTeX symbol rendered in the parameter badge */
  symbolLatex?: string;
  /** Plain-English meaning of what this factor stands for in the formula */
  description: string;
  /** Short cue describing what happens as you increase/decrease this parameter */
  effectHint?: string;
  /** Which formula piece this knob maps to (e.g., 'step size', 'bell spread') */
  formulaRole?: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  primary: boolean;
  unit?: string;
}

export interface SimPreset {
  id: string;
  label: string;
  summary: string;
  values: Record<string, number>;
}

export interface SimLegendItem {
  label: string;
  role: 'primary' | 'secondary' | 'accent' | 'danger' | 'neutral';
}

export interface SimSpec {
  vizType: VizType;
  title: string;
  subtitle: string;
  shortExample: string;
  formulaLatex: string;
  axes: { x: string; y: string; z?: string };
  legend: SimLegendItem[];
  params: SimParamDef[];
  presets: SimPreset[];
}

export const SIMULATION_SPECS: Record<VizType, SimSpec> = {
  gd: {
    vizType: 'gd',
    title: 'Gradient Descent & Curvature Landscape',
    subtitle: 'Observe how step size, bowl steepness, and momentum control convergence vs. divergence.',
    shortExample: 'Training a neural net: if learning rate η is too large for a steep loss valley, weights overshoot and loss explodes instead of settling at the minimum.',
    formulaLatex: 'L(w) = \\tfrac{1}{2} a w^2,\\quad w_{t+1} = w_t - \\eta (a w_t) + \\beta v_t',
    axes: { x: 'Weight w₁', y: 'Loss L(w)', z: 'Weight w₂' },
    legend: [
      { label: 'Loss Surface', role: 'neutral' },
      { label: 'Start Point', role: 'accent' },
      { label: 'Descent Path (Converging)', role: 'primary' },
      { label: 'Diverging Path (η > 2/a)', role: 'danger' },
    ],
    params: [
      {
        key: 'lr',
        label: 'Learning Rate',
        symbol: 'η',
        symbolLatex: '\\eta',
        formulaRole: 'step size',
        description: 'Multiplies the local gradient to decide how far weights move per update.',
        effectHint: 'Too small crawls; past 2/a it overshoots and diverges.',
        min: 0.05,
        max: 2.6,
        step: 0.05,
        defaultValue: 0.35,
        primary: true,
      },
      {
        key: 'curvatureA',
        label: 'Curvature Steepness',
        symbol: 'a',
        symbolLatex: 'a',
        formulaRole: 'bowl steepness',
        description: 'Second derivative (Hessian eigenvalue) shaping how narrow the loss valley is.',
        effectHint: 'Higher a steepens the walls and lowers the safe learning rate limit.',
        min: 0.25,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.0,
        primary: true,
      },
      {
        key: 'curvatureB',
        label: 'Cross Curvature (3D)',
        symbol: 'b',
        description: 'Curvature along w₂ in 3D; high b/a ratio creates a narrow ravine that zig-zags.',
        min: 0.25,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.8,
        primary: false,
      },
      {
        key: 'momentum',
        label: 'Momentum',
        symbol: 'β',
        description: 'Exponentially averages past velocity to smooth zig-zagging across ravines.',
        min: 0,
        max: 0.9,
        step: 0.05,
        defaultValue: 0,
        primary: false,
      },
      {
        key: 'startW',
        label: 'Initial Weight',
        symbol: 'w₀',
        description: 'Starting coordinate on the loss curve before step 1.',
        min: -2.8,
        max: 2.8,
        step: 0.1,
        defaultValue: -2.4,
        primary: false,
      },
      {
        key: 'steps',
        label: 'Iterations',
        symbol: 'T',
        description: 'Number of optimizer steps simulated.',
        min: 4,
        max: 24,
        step: 1,
        defaultValue: 12,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'gd-smooth',
        label: 'Smooth Convergence',
        summary: 'Balanced learning rate well below 2/a descends cleanly to zero.',
        values: { lr: 0.35, curvatureA: 1.0, curvatureB: 1.2, momentum: 0.0, startW: -2.4, steps: 12 },
      },
      {
        id: 'gd-ravine',
        label: 'Steep Ravine Zig-Zag',
        summary: 'High curvature makes η oscillate across walls unless damped by momentum.',
        values: { lr: 0.85, curvatureA: 2.0, curvatureB: 2.2, momentum: 0.0, startW: -2.2, steps: 14 },
      },
      {
        id: 'gd-diverge',
        label: 'Diverging Overshoot',
        summary: 'η exceeds exact threshold 2/a so every update bounces higher up the walls.',
        values: { lr: 1.6, curvatureA: 1.5, curvatureB: 1.8, momentum: 0.0, startW: -1.4, steps: 10 },
      },
    ],
  },
  dot: {
    vizType: 'dot',
    title: 'Vector Alignment, Magnitudes & Cosine Similarity',
    subtitle: 'Change both vector lengths and angle to separate directional alignment from magnitude scaling.',
    shortExample: 'Semantic search: two sentence embeddings pointing in the same direction (θ ≈ 0°) have high cosine similarity even if one document is much longer.',
    formulaLatex: 'a \\cdot b = \\|a\\|_2 \\|b\\|_2 \\cos(\\theta),\\quad \\cos(\\theta) = \\frac{a \\cdot b}{\\|a\\|_2 \\|b\\|_2}',
    axes: { x: 'Feature x₁', y: 'Feature x₂', z: 'Feature x₃' },
    legend: [
      { label: 'Reference Vector a', role: 'accent' },
      { label: 'Query Vector b', role: 'primary' },
      { label: 'Orthogonal Projection', role: 'secondary' },
    ],
    params: [
      {
        key: 'angle',
        label: 'Angle Between Vectors',
        symbol: 'θ',
        symbolLatex: '\\theta',
        formulaRole: 'direction cosine',
        description: 'Controls $\\cos(\\theta)$: 0° aligns fully, 90° is orthogonal, 180° opposes.',
        effectHint: 'At 90° the dot product hits zero regardless of length.',
        min: 0,
        max: 180,
        step: 5,
        defaultValue: 35,
        primary: true,
        unit: '°',
      },
      {
        key: 'magA',
        label: 'Length of Vector a',
        symbol: '‖a‖',
        symbolLatex: '\\|a\\|_2',
        formulaRole: 'magnitude scale',
        description: 'Scales the raw dot product $a \\cdot b$ linearly without changing direction.',
        effectHint: 'Cosine similarity divides this out so direction stays isolated.',
        min: 0.4,
        max: 2.2,
        step: 0.1,
        defaultValue: 1.2,
        primary: true,
      },
      {
        key: 'magB',
        label: 'Length of Vector b',
        symbol: '‖b‖',
        description: 'Shows why vector search normalizes embeddings so long vectors do not dominate.',
        min: 0.4,
        max: 2.2,
        step: 0.1,
        defaultValue: 1.0,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'dot-aligned',
        label: 'Strong Alignment (20°)',
        summary: 'Vectors point nearly together, yielding high positive cosine and dot product.',
        values: { angle: 20, magA: 1.4, magB: 1.2 },
      },
      {
        id: 'dot-ortho',
        label: 'Orthogonal (90°)',
        summary: 'Perpendicular vectors have zero projection regardless of their lengths.',
        values: { angle: 90, magA: 1.8, magB: 1.5 },
      },
      {
        id: 'dot-opposite',
        label: 'Opposing (155°)',
        summary: 'Opposite directions yield negative scores (opposing class / penalty).',
        values: { angle: 155, magA: 1.3, magB: 1.3 },
      },
    ],
  },
  linear_transform: {
    vizType: 'linear_transform',
    title: '2D Linear Transformation, Determinant & Eigen/SVD Geometry',
    subtitle: 'Watch how matrix A warps the unit grid and unit circle into an ellipse with singular values σ₁, σ₂.',
    shortExample: 'A neural layer Wx stretches space along important feature directions and squashes redundant ones; det(A) = 0 means information is collapsed.',
    formulaLatex: 'y = A x = \\begin{bmatrix} a_{11} & a_{12} \\\\ a_{21} & a_{22} \\end{bmatrix} x,\\quad \\det(A) = a_{11}a_{22} - a_{12}a_{21}',
    axes: { x: 'Transformed x₁', y: 'Transformed x₂' },
    legend: [
      { label: 'Unit Circle → SVD Ellipse', role: 'primary' },
      { label: 'Basis Column Ae₁', role: 'accent' },
      { label: 'Basis Column Ae₂', role: 'secondary' },
      { label: 'Real Eigenvector', role: 'danger' },
    ],
    params: [
      {
        key: 'a11',
        label: 'X Stretch (a₁₁)',
        symbol: 'a₁₁',
        symbolLatex: 'a_{11}',
        formulaRole: 'top-left matrix entry',
        description: 'Horizontal stretch applied to the first basis vector $e_1$.',
        effectHint: 'Pull toward 0 to compress space horizontally and shrink det(A).',
        min: -2.0,
        max: 2.4,
        step: 0.1,
        defaultValue: 1.5,
        primary: true,
      },
      {
        key: 'a12',
        label: 'X Shear (a₁₂)',
        symbol: 'a₁₂',
        symbolLatex: 'a_{12}',
        formulaRole: 'off-diagonal tilt',
        description: 'Tilts vertical grid lines sideways while keeping area constant if diagonal stays 1.',
        effectHint: 'Non-zero values mix feature x₂ into output y₁.',
        min: -2.0,
        max: 2.0,
        step: 0.1,
        defaultValue: 0.5,
        primary: true,
      },
      {
        key: 'a21',
        label: 'Y Shear (a₂₁)',
        symbol: 'a₂₁',
        description: 'Tilts horizontal lines vertically.',
        min: -2.0,
        max: 2.0,
        step: 0.1,
        defaultValue: 0.2,
        primary: false,
      },
      {
        key: 'a22',
        label: 'Y Stretch (a₂₂)',
        symbol: 'a₂₂',
        description: 'Vertical component of transformed basis vector Ae₂.',
        min: -2.0,
        max: 2.4,
        step: 0.1,
        defaultValue: 0.9,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'lt-stretch',
        label: 'Anisotropic Stretch',
        summary: 'Stretches along x while shrinking along y with distinct eigenvalues.',
        values: { a11: 1.8, a12: 0.0, a21: 0.0, a22: 0.6 },
      },
      {
        id: 'lt-shear',
        label: 'Area-Preserving Shear',
        summary: 'det(A) = 1 preserves area while slanting the coordinate grid.',
        values: { a11: 1.0, a12: 1.1, a21: 0.0, a22: 1.0 },
      },
      {
        id: 'lt-singular',
        label: 'Rank-1 Collapse (det = 0)',
        summary: 'Squashes 2D space onto a single 1D line; second singular value σ₂ = 0.',
        values: { a11: 1.2, a12: 0.6, a21: 0.8, a22: 0.4 },
      },
    ],
  },
  pca: {
    vizType: 'pca',
    title: 'PCA Maximum-Variance Projection',
    subtitle: 'Rotate the candidate principal axis and inspect true empirical captured variance of the data cloud.',
    shortExample: 'Compressing 1,000-D image pixels: PCA finds the axis u where data points spread out most so you keep maximum signal in fewer dimensions.',
    formulaLatex: '\\max_{\\|u\\|_2 = 1} \\; u^\\top \\Sigma u,\\quad \\text{Explained Ratio} = \\frac{\\operatorname{Var}(X u)}{\\operatorname{tr}(\\Sigma)}',
    axes: { x: 'Centered Feature x₁', y: 'Centered Feature x₂', z: 'Centered Feature x₃' },
    legend: [
      { label: 'Centered Data Points', role: 'neutral' },
      { label: 'Candidate Axis u(θ)', role: 'primary' },
      { label: 'True Top Eigenvector', role: 'secondary' },
    ],
    params: [
      {
        key: 'pcaAngle',
        label: 'Projection Axis Angle',
        symbol: 'θ',
        symbolLatex: '\\theta',
        formulaRole: 'unit axis u',
        description: 'Rotates the candidate 1D direction $u$ onto which all data points project.',
        effectHint: 'Match the dashed green PC1 line to maximize captured variance.',
        min: 0,
        max: 180,
        step: 2,
        defaultValue: 32,
        primary: true,
        unit: '°',
      },
      {
        key: 'noiseSpread',
        label: 'Off-Axis Noise',
        symbol: 'σ⊥',
        symbolLatex: '\\sigma_\\perp',
        formulaRole: 'residual variance',
        description: 'Spread perpendicular to the dominant cloud axis.',
        effectHint: 'Higher noise lowers the share of variance captured by PC1.',
        min: 0.1,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.35,
        primary: true,
      },
      {
        key: 'signalSpread',
        label: 'Major Axis Spread',
        symbol: 'σ∥',
        description: 'Elongation of the dataset along its true principal component.',
        min: 0.8,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.9,
        primary: false,
      },
      {
        key: 'trueAngle',
        label: 'True Cloud Orientation',
        symbol: 'θ*',
        description: 'Underlying dominant correlation angle of the synthetic dataset.',
        min: 0,
        max: 90,
        step: 4,
        defaultValue: 32,
        primary: false,
        unit: '°',
      },
    ],
    presets: [
      {
        id: 'pca-aligned',
        label: 'Aligned With PC1',
        summary: 'Projection axis matches the dominant eigenvector and maximizes variance.',
        values: { pcaAngle: 32, noiseSpread: 0.35, signalSpread: 2.0, trueAngle: 32 },
      },
      {
        id: 'pca-ortho',
        label: 'Orthogonal Collapse',
        summary: 'Projecting 90° off PC1 throws away almost all signal into noise.',
        values: { pcaAngle: 122, noiseSpread: 0.35, signalSpread: 2.0, trueAngle: 32 },
      },
      {
        id: 'pca-isotropic',
        label: 'Nearly Circular Noise',
        summary: 'When σ⊥ ≈ σ∥, every direction captures ~50% variance and PCA compresses poorly.',
        values: { pcaAngle: 32, noiseSpread: 1.1, signalSpread: 1.2, trueAngle: 32 },
      },
    ],
  },
  distribution: {
    vizType: 'distribution',
    title: 'Gaussian Distributions, Divergence & Reparameterization',
    subtitle: 'Compare reference distribution p(x) against model q(x) and watch exact KL divergence respond.',
    shortExample: 'Language model training: $p(x)$ is real human text and $q(x)$ is your model. When $q(x)$ is shifted or too narrow, $D_{\\text{KL}}$ spikes because real words surprise it.',
    formulaLatex: 'D_{\\text{KL}}(p \\| q) = \\ln\\frac{\\sigma_q}{\\sigma_p} + \\frac{\\sigma_p^2 + (\\mu_p - \\mu_q)^2}{2\\sigma_q^2} - \\tfrac{1}{2}',
    axes: { x: 'Random Variable x', y: 'Probability Density f(x)' },
    legend: [
      { label: 'Reference / Prior p(x)', role: 'primary' },
      { label: 'Model / Posterior q(x)', role: 'accent' },
      { label: 'Overlap Region', role: 'secondary' },
    ],
    params: [
      {
        key: 'meanQ',
        label: 'Model Mean',
        symbol: 'μ_q',
        symbolLatex: '\\mu_q',
        formulaRole: 'center offset',
        description: 'Center position of your approximating distribution $q(x)$.',
        effectHint: 'Shifting away from $\\mu_p$ raises KL quadratically.',
        min: -2.2,
        max: 2.2,
        step: 0.1,
        defaultValue: 0.8,
        primary: true,
      },
      {
        key: 'stdQ',
        label: 'Model Spread',
        symbol: 'σ_q',
        symbolLatex: '\\sigma_q',
        formulaRole: 'denominator width',
        description: 'Standard deviation (width) of $q(x)$ in the denominator $2\\sigma_q^2$.',
        effectHint: 'Too narrow ($\\sigma_q < \\sigma_p$) misses real tails and spikes KL.',
        min: 0.35,
        max: 2.0,
        step: 0.05,
        defaultValue: 0.9,
        primary: true,
      },
      {
        key: 'meanP',
        label: 'Reference Mean',
        symbol: 'μ_p',
        description: 'Center of the target distribution p(x).',
        min: -2.0,
        max: 2.0,
        step: 0.1,
        defaultValue: 0.0,
        primary: false,
      },
      {
        key: 'stdP',
        label: 'Reference Spread',
        symbol: 'σ_p',
        description: 'Standard deviation of p(x).',
        min: 0.35,
        max: 2.0,
        step: 0.05,
        defaultValue: 0.8,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'dist-match',
        label: 'Exact Match (KL = 0)',
        summary: 'Identical means and variances give zero divergence.',
        values: { meanP: 0.0, stdP: 0.8, meanQ: 0.0, stdQ: 0.8 },
      },
      {
        id: 'dist-shift',
        label: 'Shifted Model',
        summary: 'Mean offset increases KL quadratically in (μ_p − μ_q)².',
        values: { meanP: -0.4, stdP: 0.7, meanQ: 1.2, stdQ: 0.8 },
      },
      {
        id: 'dist-overconfident',
        label: 'Overconfident Narrow q',
        summary: 'Small σ_q assigns near-zero probability to tails of p, spiking KL.',
        values: { meanP: 0.0, stdP: 1.3, meanQ: 0.4, stdQ: 0.4 },
      },
    ],
  },
  activation: {
    vizType: 'activation',
    title: 'Activation Curves, Local Derivatives & Saturation',
    subtitle: 'Move pre-activation z to inspect Sigmoid saturation versus ReLU / Leaky ReLU gradient survival.',
    shortExample: 'Deep networks: when Sigmoid receives large |z|, its slope σ′(z) ≈ 0 and learning stalls (vanishing gradient), whereas ReLU keeps slope = 1 for z > 0.',
    formulaLatex: "\\sigma(z) = \\frac{1}{1+e^{-z}},\\quad \\sigma'(z) = \\sigma(z)(1-\\sigma(z)) \\le 0.25",
    axes: { x: 'Pre-Activation z', y: 'Activation f(z) & Slope' },
    legend: [
      { label: 'Sigmoid σ(z)', role: 'primary' },
      { label: 'Leaky/ReLU', role: 'secondary' },
      { label: "Sigmoid Slope σ'(z)", role: 'accent' },
    ],
    params: [
      {
        key: 'inputZ',
        label: 'Pre-Activation Input',
        symbol: 'z',
        symbolLatex: 'z',
        formulaRole: 'neuron logit',
        description: 'Weighted sum fed into the activation curve $f(z)$ and its slope $f\'(z)$.',
        effectHint: 'Large $|z|$ flattens Sigmoid and kills its gradient.',
        min: -5.0,
        max: 5.0,
        step: 0.2,
        defaultValue: 1.6,
        primary: true,
      },
      {
        key: 'depth',
        label: 'Stacked Layers',
        symbol: 'L',
        symbolLatex: 'L',
        formulaRole: 'chain exponent',
        description: 'Number of layers multiplying the local derivative together in backprop.',
        effectHint: 'Small slopes shrink exponentially as L grows.',
        min: 2,
        max: 20,
        step: 1,
        defaultValue: 8,
        primary: true,
      },
      {
        key: 'leak',
        label: 'Negative ReLU Leak',
        symbol: 'α',
        description: 'Slope for z < 0 (0 = standard ReLU; > 0 = Leaky ReLU preventing dead neurons).',
        min: 0.0,
        max: 0.3,
        step: 0.05,
        defaultValue: 0.05,
        primary: false,
      },
      {
        key: 'weightScale',
        label: 'Mean Weight Scale',
        symbol: '|w|',
        description: 'Average weight magnitude multiplied at every layer.',
        min: 0.4,
        max: 1.8,
        step: 0.1,
        defaultValue: 1.0,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'act-linear-zone',
        label: 'Active Center (z = 0)',
        summary: 'Sigmoid slope hits its maximum 0.25, yet still shrinks across deep layers.',
        values: { inputZ: 0.0, depth: 8, leak: 0.05, weightScale: 1.0 },
      },
      {
        id: 'act-saturated',
        label: 'Saturated Tail (z = 4.2)',
        summary: 'Sigmoid flattens near 1 so its gradient nearly vanishes while ReLU keeps slope 1.',
        values: { inputZ: 4.2, depth: 10, leak: 0.05, weightScale: 1.0 },
      },
      {
        id: 'act-dead-relu',
        label: 'Dead ReLU Zone (z = -2.4)',
        summary: 'With α = 0, negative inputs shut ReLU gradient off completely; raising α rescues it.',
        values: { inputZ: -2.4, depth: 8, leak: 0.0, weightScale: 1.0 },
      },
    ],
  },
  backprop: {
    vizType: 'backprop',
    title: 'Multi-Layer Gradient Flow & Residual / LSTM Highway',
    subtitle: 'Track how upstream gradients shrink, explode, or stabilize across L layers or time steps.',
    shortExample: '50-layer ResNet vs. plain MLP: skip connections (g > 0) give gradients a highway back to layer 1 instead of multiplying by <1 fifty times.',
    formulaLatex: '\\left\\|\\frac{\\partial L}{\\partial h_0}\\right\\| \\approx \\bigl(g + (1-g)\\,|f^{\\prime}(z)|\\,\\|W\\|\\bigr)^L',
    axes: { x: 'Layer / Time Step (Output → Input)', y: 'Relative Gradient Magnitude' },
    legend: [
      { label: 'Healthy Gradient Flow', role: 'secondary' },
      { label: 'Vanishing (< 0.15)', role: 'accent' },
      { label: 'Exploding (> 2.5)', role: 'danger' },
    ],
    params: [
      {
        key: 'depth',
        label: 'Network / Sequence Depth',
        symbol: 'L',
        symbolLatex: 'L',
        formulaRole: 'compound exponent',
        description: 'Total backward multiplication steps from output loss to layer 1.',
        effectHint: 'Deeper chains amplify both vanishing and exploding trends.',
        min: 2,
        max: 24,
        step: 1,
        defaultValue: 10,
        primary: true,
      },
      {
        key: 'slope',
        label: 'Activation Slope',
        symbol: "f'(z)",
        symbolLatex: "f'(z)",
        formulaRole: 'local Jacobian',
        description: 'Per-layer derivative (~0.25 for Sigmoid, 1.0 for active ReLU).',
        effectHint: 'Below 1.0 shrinks gradients unless skip highway g rescues them.',
        min: 0.15,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.55,
        primary: true,
      },
      {
        key: 'weightNorm',
        label: 'Weight Spectral Scale',
        symbol: '‖W‖',
        description: 'Effective per-layer matrix gain during backward multiplication.',
        min: 0.5,
        max: 1.7,
        step: 0.05,
        defaultValue: 1.0,
        primary: false,
      },
      {
        key: 'residualSkip',
        label: 'Residual / Forget Gate',
        symbol: 'g',
        description: 'Additive skip highway (ResNet / LSTM cell state) preserving gradient ≈ 1.',
        min: 0.0,
        max: 0.9,
        step: 0.1,
        defaultValue: 0.0,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'bp-vanish',
        label: 'Vanishing (Deep Sigmoid)',
        summary: 'Slope 0.25 across 12 layers crushes early-layer gradients near zero.',
        values: { depth: 12, slope: 0.25, weightNorm: 1.0, residualSkip: 0.0 },
      },
      {
        id: 'bp-explode',
        label: 'Exploding (Large Weights)',
        summary: 'Per-step factor > 1 compounds exponentially into NaN overflow.',
        values: { depth: 10, slope: 1.0, weightNorm: 1.35, residualSkip: 0.0 },
      },
      {
        id: 'bp-residual',
        label: 'Skip Highway Rescue',
        summary: 'Adding a residual/cell gate stabilizes gradients even across 18 steps.',
        values: { depth: 18, slope: 0.35, weightNorm: 1.0, residualSkip: 0.8 },
      },
    ],
  },
  softmax: {
    vizType: 'softmax',
    title: 'Temperature-Scaled Softmax & Cross-Entropy Loss',
    subtitle: 'Adjust temperature T and class logits to inspect probability concentration and loss gradient.',
    shortExample: 'LLM next-token sampling: low temperature T → 0.2 makes the model pick the top word confidently; high T → 2.0 flattens probabilities for creative variety.',
    formulaLatex: 'p_i = \\frac{e^{(z_i - z_{\\max})/T}}{\\sum_j e^{(z_j - z_{\\max})/T}},\\quad \\mathcal{L}_{\\text{CE}} = -\\ln(p_{\\text{target}})',
    axes: { x: 'Class Label', y: 'Predicted Probability p_i' },
    legend: [
      { label: 'Target Class (Class A)', role: 'primary' },
      { label: 'Competing Classes', role: 'neutral' },
    ],
    params: [
      {
        key: 'temp',
        label: 'Temperature',
        symbol: 'T',
        symbolLatex: 'T',
        formulaRole: 'exponent divisor',
        description: 'Divides logits before $\\exp$: $T < 1$ sharpens peaks, $T > 1$ flattens.',
        effectHint: 'Lower T makes sampling greedy; higher T boosts diversity.',
        min: 0.2,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.0,
        primary: true,
      },
      {
        key: 'logitPeak',
        label: 'Target Class Logit',
        symbol: 'z₁',
        symbolLatex: 'z_1',
        formulaRole: 'numerator score',
        description: 'Raw unnormalized score assigned to the true target class.',
        effectHint: 'Raising z₁ increases p₁ exponentially and reduces cross-entropy loss.',
        min: -1.5,
        max: 5.0,
        step: 0.2,
        defaultValue: 2.4,
        primary: true,
      },
      {
        key: 'logitRival',
        label: 'Runner-Up Logit',
        symbol: 'z₂',
        description: 'Raw score of the strongest competing class.',
        min: -1.5,
        max: 5.0,
        step: 0.2,
        defaultValue: 1.2,
        primary: false,
      },
      {
        key: 'logitNoise',
        label: 'Background Logits',
        symbol: 'z₃₋₄',
        description: 'Raw score of the remaining classes.',
        min: -2.0,
        max: 3.0,
        step: 0.2,
        defaultValue: 0.2,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'sm-sharp',
        label: 'Sharp Sampling (T = 0.3)',
        summary: 'Low temperature concentrates nearly all mass on the highest logit.',
        values: { temp: 0.3, logitPeak: 2.4, logitRival: 1.4, logitNoise: 0.2 },
      },
      {
        id: 'sm-calibrated',
        label: 'Standard Softmax (T = 1.0)',
        summary: 'Default classification head producing calibrated confidence and gradient p − y.',
        values: { temp: 1.0, logitPeak: 2.4, logitRival: 1.2, logitNoise: 0.2 },
      },
      {
        id: 'sm-flat',
        label: 'High-Entropy Flat (T = 2.6)',
        summary: 'High temperature spreads probability nearly evenly across all classes.',
        values: { temp: 2.6, logitPeak: 2.4, logitRival: 1.2, logitNoise: 0.2 },
      },
    ],
  },
  attention: {
    vizType: 'attention',
    title: 'Scaled Dot-Product Attention & √d_k Stabilization',
    subtitle: 'Compare unscaled vs. 1/√d_k scaled token attention weights as head dimension d_k grows.',
    shortExample: 'Transformer self-attention: without dividing by √d_k, large dot products push softmax into near-zero gradients, freezing token-to-token learning.',
    formulaLatex: '\\operatorname{Attn}(Q, K, V) = \\softmax\\!\\left(\\frac{Q K^\\top}{\\sqrt{d_k}}\\right) V',
    axes: { x: 'Key Token Position', y: 'Attention Weight α_i' },
    legend: [
      { label: 'Scaled by 1/√d_k (Healthy)', role: 'primary' },
      { label: 'Unscaled Q·K (Saturates)', role: 'danger' },
    ],
    params: [
      {
        key: 'dimK',
        label: 'Head Dimension',
        symbol: 'd_k',
        symbolLatex: 'd_k',
        formulaRole: '√d_k scale factor',
        description: 'Embedding width of Q and K; dot-product variance grows directly with $d_k$.',
        effectHint: 'Watch unscaled bars saturate at high d_k while scaled bars stay balanced.',
        min: 1,
        max: 128,
        step: 1,
        defaultValue: 64,
        primary: true,
      },
      {
        key: 'queryMatch',
        label: 'Relevant Key Alignment',
        symbol: 'q·k*',
        symbolLatex: 'q \\cdot k^*',
        formulaRole: 'attention logit',
        description: 'Average per-dimension similarity between query and the matching token.',
        effectHint: 'Stronger match focuses more attention weight onto Key 1.',
        min: 0.1,
        max: 1.5,
        step: 0.05,
        defaultValue: 0.45,
        primary: true,
      },
      {
        key: 'distractor',
        label: 'Secondary Token Alignment',
        symbol: 'q·k₂',
        description: 'Alignment with a partially related context token.',
        min: -0.4,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.25,
        primary: false,
      },
      {
        key: 'temp',
        label: 'Extra Scale Multiplier',
        symbol: 'T',
        description: 'Additional Softmax temperature applied after √d_k normalization.',
        min: 0.3,
        max: 2.0,
        step: 0.1,
        defaultValue: 1.0,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'attn-d64',
        label: 'Transformer Head (d_k = 64)',
        summary: 'Unscaled dot products collapse into a 100% spike while 1/√64 keeps smooth focus.',
        values: { dimK: 64, queryMatch: 0.45, distractor: 0.25, temp: 1.0 },
      },
      {
        id: 'attn-small',
        label: 'Tiny Head (d_k = 4)',
        summary: 'At small dimension, scaled and unscaled weights remain close.',
        values: { dimK: 4, queryMatch: 0.5, distractor: 0.2, temp: 1.0 },
      },
      {
        id: 'attn-tie',
        label: 'Multi-Token Context Split',
        summary: 'Two equally relevant tokens share ~40% attention mass each.',
        values: { dimK: 64, queryMatch: 0.4, distractor: 0.38, temp: 1.0 },
      },
    ],
  },
  shapley: {
    vizType: 'shapley',
    title: 'Shapley Attribution & Integrated Gradients Completeness',
    subtitle: 'Verify that individual feature attributions sum exactly to f(x) − f(baseline) even with feature synergy.',
    shortExample: 'Credit scoring explainability: Shapley values split a loan approval score fairly between income (x₁) and credit history (x₂), even when they interact.',
    formulaLatex: '\\phi_1 + \\phi_2 = f(x_1, x_2) - f(x_1^{\\prime}, x_2^{\\prime}),\\quad f(x) = 2x_1 + 3x_2 + w_{12} x_1 x_2',
    axes: { x: 'Attribution Component', y: 'Contribution to Prediction' },
    legend: [
      { label: 'Shapley Value φ_i', role: 'primary' },
      { label: 'Integrated Gradient IG_i', role: 'secondary' },
      { label: 'Total Prediction Shift', role: 'accent' },
    ],
    params: [
      {
        key: 'x1',
        label: 'Feature 1 Input',
        symbol: 'x₁',
        symbolLatex: 'x_1',
        formulaRole: 'first feature',
        description: 'Observed value of feature 1 compared against baseline $x\'_1$.',
        effectHint: 'At baseline, φ₁ drops to 0 (Dummy Axiom).',
        min: 0.0,
        max: 2.0,
        step: 0.1,
        defaultValue: 1.0,
        primary: true,
      },
      {
        key: 'x2',
        label: 'Feature 2 Input',
        symbol: 'x₂',
        symbolLatex: 'x_2',
        formulaRole: 'second feature',
        description: 'Observed value of feature 2 contributing linearly plus interaction $w_{12}x_1x_2$.',
        effectHint: 'Both attributions always sum exactly to Total Δf.',
        min: 0.0,
        max: 2.0,
        step: 0.1,
        defaultValue: 1.2,
        primary: true,
      },
      {
        key: 'interaction',
        label: 'Synergy Weight',
        symbol: 'w₁₂',
        description: 'Non-linear interaction term split fairly between features 1 and 2.',
        min: -1.5,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.5,
        primary: false,
      },
      {
        key: 'baseline',
        label: 'Reference Baseline',
        symbol: "x'",
        description: 'Shared baseline value x\'₁ = x\'₂ representing absent feature signal.',
        min: 0.0,
        max: 1.0,
        step: 0.1,
        defaultValue: 0.0,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'shap-synergy',
        label: 'Positive Feature Synergy',
        summary: 'Strong interaction w₁₂ splits fairly across φ₁ and φ₂ while preserving exact sum.',
        values: { x1: 1.2, x2: 1.2, interaction: 2.0, baseline: 0.0 },
      },
      {
        id: 'shap-dummy',
        label: 'Dummy / Absent Feature',
        summary: 'When x₁ equals baseline x\', φ₁ = 0 (Dummy Axiom) and feature 2 takes 100% credit.',
        values: { x1: 0.0, x2: 1.4, interaction: 1.5, baseline: 0.0 },
      },
      {
        id: 'shap-cancel',
        label: 'Opposing Interaction',
        summary: 'Negative synergy lowers marginal credit compared to linear weights alone.',
        values: { x1: 1.3, x2: 1.0, interaction: -1.4, baseline: 0.0 },
      },
    ],
  },
  rl_bellman: {
    vizType: 'rl_bellman',
    title: 'Bellman Value Propagation Along an MDP Corridor',
    subtitle: 'See how discount factor γ and step cost shape long-horizon state values V*(s) backward from the goal.',
    shortExample: 'Robot navigation: with γ near 1, the robot values distant rewards and plans a full path; with γ near 0, it only cares about immediate step penalties.',
    formulaLatex: 'V^*(s_i) = \\max\\bigl(0,\\; r_{\\text{step}} + \\gamma V^*(s_{i+1})\\bigr),\\quad V^*(s_{\\text{goal}}) = R_{\\text{goal}}',
    axes: { x: 'State Along Corridor (s₀ → Goal)', y: 'Optimal State Value V*(s)' },
    legend: [
      { label: 'Optimal Value V*(s)', role: 'primary' },
      { label: 'Goal State Reward', role: 'secondary' },
    ],
    params: [
      {
        key: 'gamma',
        label: 'Discount Factor',
        symbol: 'γ',
        symbolLatex: '\\gamma',
        formulaRole: 'horizon weight',
        description: 'Weights future reward relative to immediate step cost each hop backward.',
        effectHint: 'Near 1 plans long paths; near 0 acts short-sightedly.',
        min: 0.0,
        max: 0.98,
        step: 0.02,
        defaultValue: 0.88,
        primary: true,
      },
      {
        key: 'goalReward',
        label: 'Goal Reward',
        symbol: 'R*',
        symbolLatex: 'R^*',
        formulaRole: 'terminal anchor',
        description: 'Final reward at the goal state $s_5$ from which all values propagate backward.',
        effectHint: 'Scales every state value proportionally when γ is high.',
        min: 2,
        max: 20,
        step: 1,
        defaultValue: 10,
        primary: true,
      },
      {
        key: 'stepCost',
        label: 'Per-Step Penalty',
        symbol: 'r_s',
        description: 'Energy/time cost per move; encourages shorter trajectories.',
        min: -1.5,
        max: 0.0,
        step: 0.1,
        defaultValue: -0.2,
        primary: false,
      },
      {
        key: 'alpha',
        label: 'TD Step Size',
        symbol: 'α',
        description: 'Controls how quickly a single Q-learning sample moves toward the Bellman target.',
        min: 0.05,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.3,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'rl-farsighted',
        label: 'Far-Sighted Planner (γ = 0.94)',
        summary: 'Value propagates strongly back to start state s₀, guiding long-horizon actions.',
        values: { gamma: 0.94, goalReward: 12, stepCost: -0.1, alpha: 0.3 },
      },
      {
        id: 'rl-myopic',
        label: 'Short-Sighted Agent (γ = 0.30)',
        summary: 'Exponential decay γ^5 erases reward signal at start state s₀.',
        values: { gamma: 0.3, goalReward: 10, stepCost: 0.0, alpha: 0.3 },
      },
      {
        id: 'rl-costly',
        label: 'High Step Cost',
        summary: 'Heavy movement penalty forces distant states down to zero value.',
        values: { gamma: 0.8, goalReward: 8, stepCost: -1.2, alpha: 0.3 },
      },
    ],
  },
  drift_fairness: {
    vizType: 'drift_fairness',
    title: 'Cohort Fairness Parity & Streaming Drift (PSI)',
    subtitle: 'Adjust decision threshold τ and live stream shift Δμ to inspect Demographic Parity gap and PSI drift alerts.',
    shortExample: 'Production hiring/fraud model: when user demographics shift over time (Δμ), PSI triggers a drift alert and approval parity Δ_DP can widen.',
    formulaLatex: '\\Delta_{\\text{DP}} = |P(\\hat{Y}=1|A=0)-P(\\hat{Y}=1|A=1)|,\\quad \\text{PSI} = \\sum_i (q_i - p_i)\\ln(q_i/p_i)',
    axes: { x: 'Score / Feature Bin', y: 'Bin Share / Approval Rate' },
    legend: [
      { label: 'Training Reference p', role: 'primary' },
      { label: 'Live Stream Window q', role: 'accent' },
      { label: 'Decision Threshold τ', role: 'danger' },
    ],
    params: [
      {
        key: 'threshold',
        label: 'Decision Threshold',
        symbol: 'τ',
        symbolLatex: '\\tau',
        formulaRole: 'approval cutoff',
        description: 'Score boundary above which the model predicts $\\hat{Y} = 1$.',
        effectHint: 'Moving τ trades approval rate against precision and parity gap.',
        min: 0.15,
        max: 0.85,
        step: 0.05,
        defaultValue: 0.5,
        primary: true,
      },
      {
        key: 'driftShift',
        label: 'Live Stream Shift',
        symbol: 'Δμ',
        symbolLatex: '\\Delta\\mu',
        formulaRole: 'covariate shift',
        description: 'Mean shift between training reference $p$ and live production window $q$.',
        effectHint: 'Increases PSI drift score; above 0.25 signals retraining.',
        min: 0.0,
        max: 1.8,
        step: 0.05,
        defaultValue: 0.45,
        primary: true,
      },
      {
        key: 'groupGap',
        label: 'Cohort Score Offset',
        symbol: 'δ_A',
        description: 'Score-distribution gap between group A=0 and group A=1.',
        min: 0.0,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.35,
        primary: false,
      },
      {
        key: 'streamSpread',
        label: 'Live Stream Spread',
        symbol: 'σ_q',
        description: 'Variance inflation or contraction in live stream data.',
        min: 0.5,
        max: 1.8,
        step: 0.05,
        defaultValue: 1.0,
        primary: false,
      },
    ],
    presets: [
      {
        id: 'df-healthy',
        label: 'Stable & Balanced',
        summary: 'Low drift (PSI < 0.10) and narrow cohort parity gap.',
        values: { threshold: 0.5, driftShift: 0.1, groupGap: 0.1, streamSpread: 1.0 },
      },
      {
        id: 'df-drift',
        label: 'Major Covariate Drift',
        summary: 'Live stream shifts far right, pushing PSI past the 0.25 retrain alert.',
        values: { threshold: 0.5, driftShift: 1.35, groupGap: 0.25, streamSpread: 1.25 },
      },
      {
        id: 'df-disparity',
        label: 'High Parity Gap',
        summary: 'Large cohort score offset causes one global threshold τ to approve cohorts unevenly.',
        values: { threshold: 0.6, driftShift: 0.2, groupGap: 1.0, streamSpread: 1.0 },
      },
    ],
  },
};

export function getDefaultSimParams(vizType: VizType): Record<string, number> {
  const spec = SIMULATION_SPECS[vizType];
  const out: Record<string, number> = {};
  for (const p of spec.params) {
    out[p.key] = p.defaultValue;
  }
  return out;
}

export function clampSimParams(
  vizType: VizType,
  partial: Record<string, number>,
  base?: Record<string, number>
): Record<string, number> {
  const spec = SIMULATION_SPECS[vizType];
  const merged = { ...(base ?? getDefaultSimParams(vizType)) };
  for (const p of spec.params) {
    const incoming = partial[p.key];
    if (typeof incoming === 'number' && Number.isFinite(incoming)) {
      const clamped = Math.min(p.max, Math.max(p.min, incoming));
      merged[p.key] = Number(clamped.toFixed(4));
    }
  }
  return merged;
}

export const SIM_LAB_MISSIONS: Record<VizType, SimLabMission> = {
  gd: {
    id: 'mission-gd',
    prompt:
      'Steepen curvature to a >= 1.5 and tune learning rate η into the fast stable window (1.2 <= η · a <= 1.9) without diverging.',
    hint: 'Try Curvature a = 1.6 and Learning Rate η = 0.95 so η · a ≈ 1.52 (< 2.0 stability limit).',
    successPredicate: 'curvaturea >= 1.5 && (lr * curvaturea >= 1.2) && (lr * curvaturea <= 1.9)',
    successSummary: 'Verified: fast descent achieved right below the η = 2/a stability boundary.',
  },
  dot: {
    id: 'mission-dot',
    prompt:
      'Rotate angle θ until vectors a and b are orthogonal (within 3° of 90°, so a · b ≈ 0) while keeping both lengths >= 0.8.',
    hint: 'Drag Angle θ to 90° and ensure ‖a‖ and ‖b‖ stay at or above 0.8.',
    successPredicate: 'abs(angle - 90) <= 3 && maga >= 0.8 && magb >= 0.8',
    successSummary: 'Verified: orthogonal vectors project zero shadow onto one another (a · b ≈ 0).',
  },
  linear_transform: {
    id: 'mission-lin',
    prompt:
      'Collapse the 2D grid into a near-singular low-rank bottleneck (|det(A)| <= 0.15) or flip orientation (det(A) <= -0.4).',
    hint: 'Click the Singular Collapse or Orientation Flip preset, or set a₁₁·a₂₂ ≈ a₁₂·a₂₁.',
    successPredicate:
      '(abs(a11 * a22 - a12 * a21) <= 0.15) || ((a11 * a22 - a12 * a21) <= -0.4)',
    successSummary: 'Verified: determinant governs area scaling, rank collapse, and orientation.',
  },
  pca: {
    id: 'mission-pca',
    prompt:
      'Tilt the data cloud to True Angle >= 55° (in All Parameters) and align your PCA axis within 4° to maximize captured variance.',
    hint: 'Open All Parameters, set True Angle to 60°, then drag PCA Angle to ~60°.',
    successPredicate: 'trueangle >= 55 && abs(pcaangle - trueangle) <= 4',
    successSummary: 'Verified: aligning u with the dominant eigenvector maximizes projected variance.',
  },
  distribution: {
    id: 'mission-dist',
    prompt:
      'Drive KL divergence $D_{\\text{KL}}(P \\| Q)$ near zero by matching model mean $\\mu_Q$ within $0.1$ of $\\mu_P$ and spread $\\sigma_Q$ within $0.1$ of $\\sigma_P$.',
    hint: 'Move $\\mu_Q$ close to $0.0$ and $\\sigma_Q$ close to $0.8$ (matching $P$).',
    successPredicate: 'abs(meanq - meanp) <= 0.1 && abs(stdq - stdp) <= 0.1',
    successSummary: 'Verified: $D_{\\text{KL}}(P \\| Q)$ vanishes if and only if model $Q$ matches target $P$.',
  },
  activation: {
    id: 'mission-act',
    prompt:
      'Move input z into the negative zone (z <= -1.0) across Depth >= 12 layers and rescue gradient flow with Leaky slope >= 0.15.',
    hint: 'Drag Input z <= -1.0, Depth >= 12, and open All Parameters to raise Leak >= 0.15.',
    successPredicate: 'inputz <= -1.0 && depth >= 12 && leak >= 0.15',
    successSummary: 'Verified: non-zero negative slope prevents dead-ReLU gradient zeroing.',
  },
  backprop: {
    id: 'mission-bp',
    prompt:
      'Simulate a 12+ layer network with small activation slope (<= 0.40), then enable Residual Skip >= 0.70 to preserve early-layer gradients.',
    hint: 'Set Depth >= 12 and Slope <= 0.40, then raise Residual Skip in All Parameters to 0.8.',
    successPredicate: 'depth >= 12 && slope <= 0.4 && residualskip >= 0.7',
    successSummary: 'Verified: identity skip paths (+I) create an unimpeded gradient highway.',
  },
  softmax: {
    id: 'mission-sm',
    prompt:
      'Cool temperature τ <= 0.35 while keeping top logit margin (logitPeak − logitRival >= 1.0) to concentrate probability mass.',
    hint: 'Drag Temperature τ down to 0.30 with Peak Logit >= 2.4.',
    successPredicate: 'temp <= 0.35 && (logitpeak - logitrival >= 1.0)',
    successSummary: 'Verified: low temperature sharpens Softmax toward argmax greedy selection.',
  },
  attention: {
    id: 'mission-attn',
    prompt:
      'Scale head dimension $d_k \\ge 128$ with strong Query-Key match ($\\ge 0.70$) to compare scaled $1/\\sqrt{d_k}$ weights against unscaled saturation.',
    hint: 'Drag Key Dimension $d_k$ to $128+$ and Query Match to $0.75$.',
    successPredicate: 'dimk >= 128 && querymatch >= 0.7',
    successSummary: 'Verified: dividing by $\\sqrt{d_k}$ prevents Softmax saturation in wide attention heads.',
  },
  shapley: {
    id: 'mission-shap',
    prompt:
      'Set negative feature interaction (w₁₂ <= -1.0) with active inputs x₁ >= 1.2 and x₂ >= 1.2, and confirm φ₁ + φ₂ still equals Total Δf.',
    hint: 'Open All Parameters or click Opposing Interaction and raise x₁, x₂ >= 1.2.',
    successPredicate: 'interaction <= -1.0 && x1 >= 1.2 && x2 >= 1.2',
    successSummary: 'Verified: Shapley efficiency holds exactly even under negative feature synergy.',
  },
  rl_bellman: {
    id: 'mission-rl',
    prompt:
      'Propagate farsighted reward to start state s₀ by setting discount γ >= 0.95 and Goal Reward >= 14 with step cost >= -0.30.',
    hint: 'Drag Discount γ to 0.96 and Goal Reward to 15.',
    successPredicate: 'gamma >= 0.95 && goalreward >= 14 && stepcost >= -0.3',
    successSummary: 'Verified: high γ transmits distant terminal rewards across multi-step horizons.',
  },
  drift_fairness: {
    id: 'mission-df',
    prompt:
      'Restore production stability (|driftShift| <= 0.15 and |streamSpread − 1| <= 0.15) while reducing cohort disparity groupGap <= 0.15.',
    hint: 'Reduce Drift Shift near 0.0 and Group Gap <= 0.15.',
    successPredicate:
      'abs(driftshift) <= 0.15 && abs(streamspread - 1.0) <= 0.15 && groupgap <= 0.15',
    successSummary: 'Verified: low PSI and small cohort shift keep global threshold decisions fair.',
  },
};

export function getSimLabMission(vizType: VizType): SimLabMission {
  return SIM_LAB_MISSIONS[vizType];
}

export function evaluateLabMission(
  predicate: string,
  params: Record<string, number>
): boolean {
  try {
    const out = evaluateSafeExpr(predicate, params);
    return Number.isFinite(out) && out !== 0;
  } catch {
    return false;
  }
}

// =========================================================================
// PURE, UNIT-TESTABLE MATHEMATICAL COMPUTATION ENGINES
// =========================================================================

export function simulateGradientDescent1D(params: Record<string, number>) {
  const lr = params.lr ?? 0.35;
  const a = params.curvatureA ?? 1.0;
  const beta = params.momentum ?? 0.0;
  const startW = params.startW ?? -2.4;
  const steps = Math.round(params.steps ?? 12);

  // Exact stability bound for 1D L(w) = 0.5 * a * w^2 with Heavy-Ball momentum β: η < 2(1 + β) / a
  const criticalLr = (2 * (1 + beta)) / Math.max(0.05, a);
  const points: Array<{ step: number; w: number; loss: number }> = [];

  let w = startW;
  let v = 0;
  let diverged = lr > criticalLr;

  for (let i = 0; i <= steps; i++) {
    const loss = 0.5 * a * w * w;
    points.push({ step: i, w, loss });
    const grad = a * w;
    v = beta * v - lr * grad;
    w = w + v;
    if (!Number.isFinite(w) || Math.abs(w) > 8) {
      diverged = true;
      break;
    }
  }

  return {
    points,
    criticalLr,
    diverged,
    finalLoss: points[points.length - 1]?.loss ?? 0,
    statusLabel: diverged
      ? `Diverging (η = ${lr.toFixed(2)} > critical ${criticalLr.toFixed(2)})`
      : lr > 1 / a
        ? `Oscillating & Converging (η = ${lr.toFixed(2)} < ${criticalLr.toFixed(2)})`
        : `Smoothly Converging (η = ${lr.toFixed(2)}, critical ${criticalLr.toFixed(2)})`,
  };
}

export function simulateGradientDescent3D(params: Record<string, number>) {
  const lr = params.lr ?? 0.35;
  const a = params.curvatureA ?? 1.0;
  const b = params.curvatureB ?? 1.8;
  const beta = params.momentum ?? 0.0;
  const startW1 = params.startW ?? -2.2;
  const startW2 = Math.min(2.2, Math.max(-2.2, -startW1 * 0.8));
  const steps = Math.round(params.steps ?? 14);

  // L(w1, w2) = 0.5 * (a * w1^2 + b * w2^2) -> Hessian eigenvalues are exactly a and b
  const lambdaMax = Math.max(a, b, 0.05);
  const criticalLr = (2 * (1 + beta)) / lambdaMax;
  const points: Array<{ w1: number; w2: number; loss: number }> = [];

  let w1 = startW1;
  let w2 = startW2;
  let v1 = 0;
  let v2 = 0;
  let diverged = lr > criticalLr;

  for (let i = 0; i <= steps; i++) {
    const loss = 0.5 * (a * w1 * w1 + b * w2 * w2);
    points.push({ w1, w2, loss });
    v1 = beta * v1 - lr * (a * w1);
    v2 = beta * v2 - lr * (b * w2);
    w1 += v1;
    w2 += v2;
    if (!Number.isFinite(w1) || !Number.isFinite(w2) || Math.hypot(w1, w2) > 6.5) {
      diverged = true;
      break;
    }
  }

  return {
    points,
    criticalLr,
    diverged,
    conditionNumber: Number((Math.max(a, b) / Math.min(a, b)).toFixed(2)),
    statusLabel: diverged
      ? `Diverging (η = ${lr.toFixed(2)} > 2(1+β)/λ_max = ${criticalLr.toFixed(2)})`
      : `Converging (κ = ${(Math.max(a, b) / Math.min(a, b)).toFixed(1)}, critical η = ${criticalLr.toFixed(2)})`,
  };
}

export function simulateDotProduct(params: Record<string, number>) {
  const angle = params.angle ?? 35;
  const magA = params.magA ?? 1.2;
  const magB = params.magB ?? 1.0;
  const rad = (angle * Math.PI) / 180;
  const cosTheta = Math.cos(rad);
  const dot = magA * magB * cosTheta;
  const projOnA = magB * cosTheta;
  return {
    angle,
    rad,
    magA,
    magB,
    cosTheta,
    dot,
    projOnA,
    statusLabel: `a · b = ${dot.toFixed(3)} | cos(${angle}°) = ${cosTheta.toFixed(3)} | proj_a(b) = ${projOnA.toFixed(2)}`,
  };
}

export function simulateLinearTransform2D(params: Record<string, number>) {
  const a11 = params.a11 ?? 1.5;
  const a12 = params.a12 ?? 0.5;
  const a21 = params.a21 ?? 0.2;
  const a22 = params.a22 ?? 0.9;

  const det = a11 * a22 - a12 * a21;
  const trace = a11 + a22;
  const disc = trace * trace - 4 * det;
  const realEigenvalues: number[] =
    disc >= 0
      ? [(trace + Math.sqrt(disc)) / 2, (trace - Math.sqrt(disc)) / 2]
      : [];

  // Exact singular values from eigenvalues of A^T A
  const m11 = a11 * a11 + a21 * a21;
  const m12 = a11 * a12 + a21 * a22;
  const m22 = a12 * a12 + a22 * a22;
  const trM = m11 + m22;
  const detM = Math.max(0, m11 * m22 - m12 * m12);
  const discM = Math.max(0, trM * trM - 4 * detM);
  const sigma1 = Math.sqrt(Math.max(0, (trM + Math.sqrt(discM)) / 2));
  const sigma2 = Math.sqrt(Math.max(0, (trM - Math.sqrt(discM)) / 2));

  const eigenVectors: Array<{ x: number; y: number; lambda: number }> = [];
  for (const lam of realEigenvalues) {
    const r1x = a11 - lam;
    const r1y = a12;
    let vx = -r1y;
    let vy = r1x;
    if (Math.hypot(vx, vy) < 1e-4) {
      vx = a22 - lam;
      vy = -a21;
    }
    const len = Math.hypot(vx, vy);
    if (len > 1e-4) {
      eigenVectors.push({ x: vx / len, y: vy / len, lambda: lam });
    }
  }

  return {
    a11,
    a12,
    a21,
    a22,
    det,
    trace,
    sigma1,
    sigma2,
    realEigenvalues,
    eigenVectors,
    statusLabel: `det(A) = ${det.toFixed(2)} | σ₁ = ${sigma1.toFixed(2)}, σ₂ = ${sigma2.toFixed(2)}${
      Math.abs(det) < 0.05 ? ' (Rank-Deficient!)' : ''
    }`,
  };
}

export function simulatePCA(params: Record<string, number>) {
  const pcaAngle = params.pcaAngle ?? 32;
  const noiseSpread = params.noiseSpread ?? 0.35;
  const signalSpread = params.signalSpread ?? 1.9;
  const trueAngle = params.trueAngle ?? 32;

  const trueRad = (trueAngle * Math.PI) / 180;
  const rawPoints = Array.from({ length: 48 }, (_, i) => {
    const t = (((i + 0.5) / 48) * 2 - 1) * signalSpread;
    const n = Math.sin(i * 11.3 + 0.4) * noiseSpread;
    const z = Math.cos(i * 7.1) * noiseSpread * 0.7;
    return {
      x: t * Math.cos(trueRad) - n * Math.sin(trueRad),
      y: t * Math.sin(trueRad) + n * Math.cos(trueRad),
      z,
    };
  });

  // Mean-center exactly
  const mx = rawPoints.reduce((s, p) => s + p.x, 0) / rawPoints.length;
  const my = rawPoints.reduce((s, p) => s + p.y, 0) / rawPoints.length;
  const mz = rawPoints.reduce((s, p) => s + p.z, 0) / rawPoints.length;
  const points = rawPoints.map((p) => ({ x: p.x - mx, y: p.y - my, z: p.z - mz }));

  const rad = (pcaAngle * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);

  let projVar2D = 0;
  let totalVar2D = 0;
  for (const p of points) {
    const proj = p.x * ux + p.y * uy;
    projVar2D += proj * proj;
    totalVar2D += p.x * p.x + p.y * p.y;
  }
  const capturedRatio2D = totalVar2D > 0 ? (projVar2D / totalVar2D) * 100 : 0;

  return {
    points,
    ux,
    uy,
    trueRad,
    capturedRatio2D,
    statusLabel: `True Captured Variance: ${capturedRatio2D.toFixed(1)}% along θ = ${pcaAngle}° (True PC1 ≈ ${trueAngle}°)`,
  };
}

export function simulateDistributionKL(params: Record<string, number>) {
  const meanP = params.meanP ?? 0.0;
  const stdP = Math.max(0.2, params.stdP ?? 0.8);
  const meanQ = params.meanQ ?? 0.8;
  const stdQ = Math.max(0.2, params.stdQ ?? 0.9);

  const klPQ =
    Math.log(stdQ / stdP) +
    (stdP * stdP + (meanP - meanQ) * (meanP - meanQ)) / (2 * stdQ * stdQ) -
    0.5;
  const entropyP = 0.5 * Math.log(2 * Math.PI * Math.E * stdP * stdP);
  const pdf = (x: number, mu: number, sd: number) =>
    (1 / (sd * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - mu) / sd) ** 2);

  return {
    meanP,
    stdP,
    meanQ,
    stdQ,
    klPQ: Math.max(0, klPQ),
    entropyP,
    pdf,
    statusLabel: `D_KL(p ‖ q) = ${Math.max(0, klPQ).toFixed(3)} nats | H(p) = ${entropyP.toFixed(2)} nats`,
  };
}

export function simulateActivation(params: Record<string, number>) {
  const z = params.inputZ ?? 1.6;
  const depth = Math.round(params.depth ?? 8);
  const leak = params.leak ?? 0.05;
  const wScale = params.weightScale ?? 1.0;

  const sig = 1 / (1 + Math.exp(-z));
  const sigSlope = sig * (1 - sig);
  const reluVal = z >= 0 ? z : leak * z;
  const reluSlope = z >= 0 ? 1.0 : leak;

  const sigSurvival = Math.pow(sigSlope * wScale, depth);
  const reluSurvival = Math.pow(reluSlope * wScale, depth);

  return {
    z,
    depth,
    leak,
    sig,
    sigSlope,
    reluVal,
    reluSlope,
    sigSurvival,
    reluSurvival,
    statusLabel: `σ'(${z.toFixed(1)}) = ${sigSlope.toFixed(3)} → after ${depth} layers: ${sigSurvival.toExponential(1)} | ReLU slope = ${reluSlope.toFixed(2)}`,
  };
}

export function simulateBackprop(params: Record<string, number>) {
  const depth = Math.round(params.depth ?? 10);
  const slope = params.slope ?? 0.55;
  const weightNorm = params.weightNorm ?? 1.0;
  const skip = params.residualSkip ?? 0.0;

  const perStepGain = skip + (1 - skip) * slope * weightNorm;
  const magnitudes = Array.from({ length: depth }, (_, i) => Math.pow(perStepGain, i));
  const earliest = magnitudes[magnitudes.length - 1] ?? 1;

  const regime =
    earliest < 0.05 ? 'Vanishing' : earliest > 5.0 ? 'Exploding' : 'Stable Flow';

  return {
    depth,
    perStepGain,
    magnitudes,
    earliest,
    regime,
    statusLabel: `${regime}: per-step gain = ${perStepGain.toFixed(2)} | Layer-1 signal = ${
      earliest > 100 || earliest < 0.001 ? earliest.toExponential(1) : earliest.toFixed(3)
    }`,
  };
}

export function simulateSoftmax(params: Record<string, number>) {
  const temp = Math.max(0.1, params.temp ?? 1.0);
  const logits = [
    params.logitPeak ?? 2.4,
    params.logitRival ?? 1.2,
    params.logitNoise ?? 0.2,
    (params.logitNoise ?? 0.2) - 0.5,
  ];
  const labels = ['Target (A)', 'Rival (B)', 'Class C', 'Class D'];
  const scaled = logits.map((z) => z / temp);
  const maxS = Math.max(...scaled);
  const exps = scaled.map((s) => Math.exp(s - maxS));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sumExp);
  const ceLoss = -Math.log(Math.max(1e-12, probs[0]));
  const entropy = -probs.reduce((acc, p) => acc + (p > 1e-12 ? p * Math.log(p) : 0), 0);

  return {
    labels,
    logits,
    probs,
    ceLoss,
    entropy,
    gradTarget: probs[0] - 1,
    statusLabel: `p(Target) = ${(probs[0] * 100).toFixed(1)}% | CE Loss = ${ceLoss.toFixed(3)} | ∂L/∂z₁ = ${(probs[0] - 1).toFixed(3)}`,
  };
}

export function simulateAttention(params: Record<string, number>) {
  const dimK = Math.max(1, Math.round(params.dimK ?? 64));
  const match = params.queryMatch ?? 0.45;
  const distractor = params.distractor ?? 0.25;
  const temp = Math.max(0.2, params.temp ?? 1.0);

  const tokens = ['Key 1 (Match)', 'Key 2 (Context)', 'Key 3 (Neutral)', 'Key 4 (Noise)'];
  const rawDots = [match * dimK, distractor * dimK, 0.08 * dimK, -0.15 * dimK];

  const softmaxVec = (arr: number[]) => {
    const m = Math.max(...arr);
    const e = arr.map((v) => Math.exp(Math.max(-40, Math.min(40, v - m))));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / s);
  };

  const scaledWeights = softmaxVec(rawDots.map((d) => d / (Math.sqrt(dimK) * temp)));
  const unscaledWeights = softmaxVec(rawDots.map((d) => d / temp));
  const scaledEntropy = -scaledWeights.reduce(
    (acc, p) => acc + (p > 1e-12 ? p * Math.log(p) : 0),
    0
  );

  return {
    tokens,
    dimK,
    scaledWeights,
    unscaledWeights,
    scaledEntropy,
    statusLabel: `d_k = ${dimK} (√d_k = ${Math.sqrt(dimK).toFixed(1)}) | Top Scaled α₁ = ${(scaledWeights[0] * 100).toFixed(1)}% vs Unscaled ${(unscaledWeights[0] * 100).toFixed(1)}%`,
  };
}

export function simulateShapley(params: Record<string, number>) {
  const x1 = params.x1 ?? 1.0;
  const x2 = params.x2 ?? 1.2;
  const w12 = params.interaction ?? 1.5;
  const b = params.baseline ?? 0.0;

  const f = (u: number, v: number) => 2.0 * u + 3.0 * v + w12 * u * v;
  const baseVal = f(b, b);
  const fullVal = f(x1, x2);
  const delta = fullVal - baseVal;

  // Exact Shapley values for 2 features
  const phi1 = 0.5 * ((f(x1, b) - baseVal) + (fullVal - f(b, x2)));
  const phi2 = 0.5 * ((f(b, x2) - baseVal) + (fullVal - f(x1, b)));

  // Integrated Gradients (50-step midpoint Riemann sum)
  let sumG1 = 0;
  let sumG2 = 0;
  const steps = 50;
  for (let i = 0; i < steps; i++) {
    const alpha = (i + 0.5) / steps;
    const u = b + alpha * (x1 - b);
    const v = b + alpha * (x2 - b);
    sumG1 += 2.0 + w12 * v;
    sumG2 += 3.0 + w12 * u;
  }
  const ig1 = (x1 - b) * (sumG1 / steps);
  const ig2 = (x2 - b) * (sumG2 / steps);

  return {
    baseVal,
    fullVal,
    delta,
    phi1,
    phi2,
    ig1,
    ig2,
    completenessGap: Math.abs(phi1 + phi2 - delta),
    statusLabel: `φ₁ = ${phi1.toFixed(2)}, φ₂ = ${phi2.toFixed(2)} | Sum = ${(phi1 + phi2).toFixed(2)} === f(x) − f(x') = ${delta.toFixed(2)}`,
  };
}

export function simulateRLBellman(params: Record<string, number>) {
  const gamma = params.gamma ?? 0.88;
  const goalReward = params.goalReward ?? 10;
  const stepCost = params.stepCost ?? -0.2;
  const alpha = params.alpha ?? 0.3;

  const states = 6; // s0..s5 (s5 = goal)
  const values = new Array<number>(states).fill(0);
  values[states - 1] = goalReward;

  for (let iter = 0; iter < 40; iter++) {
    for (let s = states - 2; s >= 0; s--) {
      values[s] = Math.max(0, stepCost + gamma * values[s + 1]);
    }
  }

  const sampleTdError = stepCost + gamma * values[1] - values[0] * 0.7;
  const tdStepDelta = alpha * sampleTdError;

  return {
    values,
    gamma,
    tdStepDelta,
    statusLabel: `V*(s₀) = ${values[0].toFixed(2)} | V*(Goal) = ${goalReward.toFixed(1)} | γ = ${gamma.toFixed(2)}`,
  };
}

export function simulateDriftFairness(params: Record<string, number>) {
  const threshold = params.threshold ?? 0.5;
  const driftShift = params.driftShift ?? 0.45;
  const groupGap = params.groupGap ?? 0.35;
  const streamSpread = Math.max(0.4, params.streamSpread ?? 1.0);

  // 6 histogram bins spanning [-2.4, 2.4]
  const edges = [-2.4, -1.6, -0.8, 0.0, 0.8, 1.6, 2.4];
  const normalPdf = (x: number, mu: number, sd: number) =>
    Math.exp(-0.5 * ((x - mu) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

  const rawP: number[] = [];
  const rawQ: number[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const mid = (edges[i] + edges[i + 1]) / 2;
    rawP.push(normalPdf(mid, 0, 1.0));
    rawQ.push(normalPdf(mid, driftShift, streamSpread));
  }
  const sumP = rawP.reduce((a, b) => a + b, 0);
  const sumQ = rawQ.reduce((a, b) => a + b, 0);
  const pBins = rawP.map((v) => Math.max(1e-4, v / sumP));
  const qBins = rawQ.map((v) => Math.max(1e-4, v / sumQ));

  const psi = pBins.reduce((acc, p, i) => acc + (qBins[i] - p) * Math.log(qBins[i] / p), 0);

  // Smooth logistic approval rate across cohort A=0 (offset 0) vs A=1 (offset -groupGap)
  const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
  const rateA0 = sigmoid(3.5 * (0.55 - threshold));
  const rateA1 = sigmoid(3.5 * (0.55 - groupGap * 0.45 - threshold));
  const dpGap = Math.abs(rateA0 - rateA1);

  const driftStatus = psi < 0.1 ? 'Stable' : psi < 0.25 ? 'Watch Drift' : 'Major Drift';

  return {
    pBins,
    qBins,
    psi,
    rateA0,
    rateA1,
    dpGap,
    driftStatus,
    statusLabel: `PSI = ${psi.toFixed(3)} (${driftStatus}) | Δ_DP = ${(dpGap * 100).toFixed(1)}% (A₀: ${(rateA0 * 100).toFixed(0)}% vs A₁: ${(rateA1 * 100).toFixed(0)}%)`,
  };
}
