import type { BugChallenge, Concept, VizType } from '@/lib/types';

const VIZ_BUG_CHALLENGES: Record<VizType, BugChallenge> = {
  gd: {
    id: 'bug-gd',
    title: 'Gradient Descent Update Sign',
    prompt: 'This optimizer loop makes training loss explode upward on every step. Click the buggy line.',
    codeLines: [
      'def step_gd(w, grad, lr=0.1, momentum=0.9, v=0.0):',
      '    # Update velocity with exponential moving average',
      '    v = momentum * v + grad',
      '    # Move weights downhill along negative gradient',
      '    w_next = w + lr * v',
      '    return w_next, v',
    ],
    bugLine: 5,
    hint: 'Check whether the parameter update moves *against* the gradient slope or *with* it.',
    fixLine: '    w_next = w - lr * v',
    fixExplanation:
      'The gradient $\\nabla L(w)$ points **uphill** (steepest increase). Subtracting $\\eta v$ steps downhill to minimize loss; adding climbs toward higher loss.',
    rootId: 'gradient',
    probableAssumption: 'Confused gradient ascent (+lr * grad) with gradient descent (-lr * grad).',
  },
  dot: {
    id: 'bug-dot',
    title: 'Cosine Similarity Normalization',
    prompt: 'Long documents always beat short, exact-match documents in this search scorer. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def cosine_sim(a, b, eps=1e-8):',
      '    dot = np.dot(a, b)',
      '    denom = np.linalg.norm(a) + np.linalg.norm(b) + eps',
      '    return dot / denom',
      'score = cosine_sim(query_vec, doc_vec)',
    ],
    bugLine: 4,
    hint: 'Look closely at how the two vector norms are combined in the denominator.',
    fixLine: '    denom = np.linalg.norm(a) * np.linalg.norm(b) + eps',
    fixExplanation:
      'Cosine similarity requires dividing by the **product** $\\|a\\|_2 \\|b\\|_2$, not the sum. Adding norms keeps units wrong and fails to bound the score inside $[-1, 1]$.',
    rootId: 'dot-product',
    probableAssumption: 'Added vector magnitudes instead of multiplying them in the cosine denominator.',
  },
  linear_transform: {
    id: 'bug-lt',
    title: 'Matrix Layer Projection Order',
    prompt: 'This linear layer throws a shape mismatch when passing a mini-batch `X` of shape `(B, d_in)`. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def linear_forward(X, W, b):',
      '    # X: (B, d_in), W: (d_out, d_in), b: (d_out,)',
      '    out = X @ W + b',
      '    return out',
    ],
    bugLine: 4,
    hint: 'Inner matrix dimensions must match: `(B, d_in) @ (?, d_out)`.',
    fixLine: '    out = X @ W.T + b',
    fixExplanation:
      'With `X` shaped $(B, d_{\\text{in}})$ and `W` shaped $(d_{\\text{out}}, d_{\\text{in}})$, multiplying `X @ W` fails because $d_{\\text{in}} \\neq d_{\\text{out}}$. Transposing gives $XW^\\top + b$ with output shape $(B, d_{\\text{out}})$.',
    rootId: 'matrices',
    probableAssumption: 'Skipped transposing weight matrix W when applying a batched linear projection.',
  },
  pca: {
    id: 'bug-pca',
    title: 'Un-Centered Covariance Matrix',
    prompt: 'The first principal component points straight toward the dataset offset instead of the spread. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def top_pc(X):',
      '    # X has shape (n_samples, d_features)',
      '    cov = (X.T @ X) / (len(X) - 1)',
      '    eigvals, eigvecs = np.linalg.eigh(cov)',
      '    return eigvecs[:, -1]',
    ],
    bugLine: 4,
    hint: 'Covariance measures spread around the **mean**, not around the origin `(0, 0)`.',
    fixLine: '    Xc = X - X.mean(axis=0); cov = (Xc.T @ Xc) / (len(X) - 1)',
    fixExplanation:
      'PCA must first mean-center $X_c = X - \\mu$. Without subtracting the feature mean, $X^\\top X$ captures raw distance from zero rather than true variance $\\Sigma$.',
    rootId: 'eigenvalues',
    probableAssumption: 'Computed covariance directly on un-centered raw features instead of subtracting the mean.',
  },
  distribution: {
    id: 'bug-dist',
    title: 'KL Divergence Direction & Sign',
    prompt: 'When `p == q`, this function works, but otherwise it returns the **negative** reverse divergence. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def kl_divergence(p, q, eps=1e-12):',
      '    p = np.clip(p, eps, 1.0)',
      '    q = np.clip(q, eps, 1.0)',
      '    return np.sum(p * np.log(q / p))',
      'loss = kl_divergence(target_dist, model_dist)',
    ],
    bugLine: 5,
    hint: 'KL divergence is always $\\ge 0$. Check the ratio inside `np.log(...)`.',
    fixLine: '    return np.sum(p * np.log(p / q))',
    fixExplanation:
      'Forward KL is $D_{\\text{KL}}(p \\| q) = \\sum p \\log(p/q) \\ge 0$. Swapping to $\\log(q/p)$ flips the sign to $-D_{\\text{KL}}(p \\| q) \\le 0$, turning minimization into maximizing mismatch.',
    rootId: 'info-theory',
    probableAssumption: 'Inverted the log-likelihood ratio inside KL divergence, producing a negative penalty.',
  },
  activation: {
    id: 'bug-act',
    title: 'Sigmoid Derivative Formula',
    prompt: 'This backward pass passes the wrong slope through a Sigmoid layer during training. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def sigmoid_backward(z, grad_out):',
      '    s = 1.0 / (1.0 + np.exp(-z))',
      '    local_slope = 1.0 - s',
      '    return grad_out * local_slope',
    ],
    bugLine: 4,
    hint: 'When $z \\to -\\infty$, `s` approaches `0`. Should the Sigmoid slope there be `1` or `0`?',
    fixLine: '    local_slope = s * (1.0 - s)',
    fixExplanation:
      'The true derivative is $\\sigma\'(z) = \\sigma(z)(1 - \\sigma(z)) \\le 0.25$. Dropping the $s$ factor makes the slope explode to $1$ in the saturated negative tail where the curve is actually flat.',
    rootId: 'chain-rule',
    probableAssumption: 'Dropped the leading σ(z) factor in the Sigmoid derivative.',
  },
  backprop: {
    id: 'bug-bp',
    title: 'Broken Residual Skip Connection',
    prompt: 'Gradients vanish cleanly across 30 blocks even though this was meant to be a ResNet block. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def residual_block(x, W1, W2):',
      '    h = np.maximum(0.0, x @ W1)',
      '    delta = h @ W2',
      '    return delta',
    ],
    bugLine: 5,
    hint: 'A residual block adds its input directly back to the transformed branch.',
    fixLine: '    return x + delta',
    fixExplanation:
      'Without the identity shortcut $x + F(x)$, gradients multiply by $W_1, W_2$ at every layer and vanish or explode. Adding $+ x$ guarantees a $+I$ gradient highway straight to layer 1.',
    rootId: 'chain-rule',
    probableAssumption: 'Omitted the identity skip addition (+ x) from a residual block forward pass.',
  },
  softmax: {
    id: 'bug-sm',
    title: 'Numerically Stable Softmax Axis & Shift',
    prompt: 'With large logits (`z = [1000, 1001, 999]`), this softmax produces `NaN` overflow. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def stable_softmax(logits):',
      '    shifted = logits + np.max(logits, axis=-1, keepdims=True)',
      '    exps = np.exp(shifted)',
      '    return exps / np.sum(exps, axis=-1, keepdims=True)',
    ],
    bugLine: 3,
    hint: 'To keep `np.exp(shifted)` bounded at `<= 1.0`, should you add or subtract the max logit?',
    fixLine: '    shifted = logits - np.max(logits, axis=-1, keepdims=True)',
    fixExplanation:
      'Softmax is shift-invariant: $\\text{softmax}(z - c) = \\text{softmax}(z)$. Subtracting $z_{\\max}$ keeps every exponent $\\le 0$, preventing `exp(2000) = inf` and `inf/inf = NaN`.',
    rootId: 'softmax',
    probableAssumption: 'Added max logit instead of subtracting it during the log-sum-exp stabilization shift.',
  },
  attention: {
    id: 'bug-attn',
    title: 'Unscaled Transformer Attention',
    prompt: 'As head dimension `d_k` reaches 64–128, attention collapses into a one-hot spike with near-zero gradients. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def scaled_dot_attention(Q, K, V):',
      '    d_k = Q.shape[-1]',
      '    scores = (Q @ K.T) / d_k',
      '    weights = softmax(scores, axis=-1)',
      '    return weights @ V',
    ],
    bugLine: 4,
    hint: 'Dot-product *variance* grows as $d_k$, so what does its *standard deviation* grow as?',
    fixLine: '    scores = (Q @ K.T) / np.sqrt(d_k)',
    fixExplanation:
      'If $q_i, k_i$ have unit variance, $\\operatorname{Var}(q \\cdot k) = d_k$, so its standard deviation is $\\sqrt{d_k}$. Dividing by $d_k$ shrinks scores too aggressively; dividing by $\\sqrt{d_k}$ keeps unit variance for crisp Softmax gradients.',
    rootId: 'dot-product',
    probableAssumption: 'Divided attention logits by d_k instead of sqrt(d_k), over-flattening the variance.',
  },
  shapley: {
    id: 'bug-shap',
    title: 'Shapley Marginal Contribution',
    prompt: 'These attributions fail the Efficiency Axiom and do not sum to `f(x) - f(baseline)`. Click the buggy line.',
    codeLines: [
      'def shapley_2feat(f, x1, x2, b1=0.0, b2=0.0):',
      '    # Average marginal gain of x1 joining empty and {x2}',
      '    m1_empty = f(x1, b2) - f(b1, b2)',
      '    m1_full = f(x1, x2) - f(b1, x2)',
      '    phi1 = m1_empty + m1_full',
      '    return phi1',
    ],
    bugLine: 5,
    hint: 'We summed the marginal contributions over both orderings — what should we do to get their *average*?',
    fixLine: '    phi1 = 0.5 * (m1_empty + m1_full)',
    fixExplanation:
      'With 2 features there are $2! = 2$ coalition orderings. Shapley averages marginal gains across all permutations: $\\phi_1 = \\tfrac{1}{2}(m_{\\emptyset} + m_{\\{2\\}})$. Forgetting $\\tfrac{1}{2}$ doubles every attribution.',
    rootId: 'bayes',
    probableAssumption: 'Summed coalition marginals without dividing by the number of permutations.',
  },
  rl_bellman: {
    id: 'bug-rl',
    title: 'Bellman Backup Discount Placement',
    prompt: 'In this value-iteration backup, the immediate step reward is accidentally discounted alongside future value. Click the buggy line.',
    codeLines: [
      'def bellman_backup(r_step, next_values, gamma=0.95):',
      '    # Compute optimal one-step lookahead state value',
      '    best_future = max(next_values)',
      '    target = gamma * (r_step + best_future)',
      '    return target',
    ],
    bugLine: 4,
    hint: 'Should the reward you receive *right now* (`r_step`) be multiplied by `gamma`?',
    fixLine: '    target = r_step + gamma * best_future',
    fixExplanation:
      'The Bellman optimality equation is $V^*(s) = r + \\gamma \\max_{a} V^*(s\')$. Only **future** value is discounted by $\\gamma$; discounting `r_step` shrinks immediate feedback and misaligns optimal trajectories.',
    rootId: 'random-vars',
    probableAssumption: 'Wrapped the immediate reward r_step inside the discount factor gamma.',
  },
  drift_fairness: {
    id: 'bug-drift',
    title: 'Population Stability Index (PSI) Formula',
    prompt: 'This drift monitor can output negative PSI scores and miss huge covariate shifts. Click the buggy line.',
    codeLines: [
      'import numpy as np',
      'def compute_psi(p_ref, q_live, eps=1e-8):',
      '    p = np.clip(p_ref, eps, 1.0)',
      '    q = np.clip(q_live, eps, 1.0)',
      '    return np.sum((q - p) * np.log(p / q))',
    ],
    bugLine: 5,
    hint: 'Check the sign alignment between `(q - p)` and the fraction inside `np.log(...)`.',
    fixLine: '    return np.sum((q - p) * np.log(q / p))',
    fixExplanation:
      'PSI is symmetric KL: $\\sum (q_i - p_i)\\ln(q_i / p_i) \\ge 0$. When $q_i > p_i$, both factors must be positive. Inverting the log to `p / q` makes every bin negative.',
    rootId: 'info-theory',
    probableAssumption: 'Inverted the log ratio in PSI so it opposes the sign of (q - p).',
  },
};

const CONCEPT_BUG_OVERRIDES: Record<string, BugChallenge> = {
  'self-attention': {
    ...VIZ_BUG_CHALLENGES.attention,
    id: 'bug-self-attention',
  },
  'grad-descent': {
    ...VIZ_BUG_CHALLENGES.gd,
    id: 'bug-grad-descent',
  },
  'info-theory': {
    ...VIZ_BUG_CHALLENGES.distribution,
    id: 'bug-info-theory',
  },
};

export function getBugChallengeForConcept(concept: Concept): BugChallenge | null {
  if (concept.bugChallenge) return concept.bugChallenge;
  if (CONCEPT_BUG_OVERRIDES[concept.id]) return CONCEPT_BUG_OVERRIDES[concept.id];
  return VIZ_BUG_CHALLENGES[concept.vizType] ?? null;
}
