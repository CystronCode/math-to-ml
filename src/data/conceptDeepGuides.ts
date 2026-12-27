import type { Concept, ConceptDeepDive, VizType } from '@/lib/types';

export const VIZ_REPRESENTATION_FALLBACKS: Record<
  VizType,
  ConceptDeepDive['representation']
> = {
  gd: {
    whatItShows:
      'A cross-section (2D) or full bowl surface (3D) of the model loss landscape where height equals prediction error and horizontal axes represent learnable weights.',
    howToRead: [
      'The curved bowl is the loss surface L(w); the bottom of the valley is the optimal weight where error is minimum.',
      'Connected dots trace each optimizer step w_t → w_{t+1} jumping opposite the local slope.',
      'When the path turns red andzig-zags upward, step size η exceeded the curvature stability limit 2/a.',
    ],
    mlConnection:
      'Every call to optimizer.step() in PyTorch executes one dot-to-dot jump along this exact surface.',
  },
  dot: {
    whatItShows:
      'Two feature/weight vectors anchored at the origin in Euclidean space, plus the shadow (orthogonal projection) one vector casts onto the other.',
    howToRead: [
      'Arrow direction encodes semantic pattern or feature orientation; arrow length encodes magnitude ||v||₂.',
      'The dashed drop-line onto the reference arrow is the scalar projection ||b|| cos(θ).',
      'At 90° the shadow collapses to zero (uncorrelated); past 90° it flips negative (opposing signal).',
    ],
    mlConnection:
      'Every neuron pre-activation w·x and every Transformer Query-Key match QKᵀ is literally measuring this projected shadow.',
  },
  linear_transform: {
    whatItShows:
      'How multiplying space by a 2×2 matrix warps a square coordinate grid and stretches the unit circle into a tilted ellipse.',
    howToRead: [
      'The two bold basis arrows show where unit axes e₁=(1,0) and e₂=(0,1) land — they ARE the columns of matrix A.',
      'The warped ellipse axes reveal the singular values σ₁, σ₂ (maximum and minimum stretch factors).',
      'If the ellipse flattens into a thin line, det(A)=0 — a dimension of information was permanently crushed.',
    ],
    mlConnection:
      'Each hidden layer Wx warps input data clouds this way so entangled classes become linearly separable.',
  },
  pca: {
    whatItShows:
      'A correlated 2D/3D cloud of data points and a rotatable projection axis capturing the shadow spread (variance) of the dataset.',
    howToRead: [
      'Scattered dots are mean-centered data samples; the elongated tilt shows correlation between features.',
      'The primary axis line is your candidate principal component vector u; perpendicular ticks show projection errors.',
      'Captured variance peaks (~90%+) only when the axis aligns with the longest spine of the data cloud.',
    ],
    mlConnection:
      'Compressing 1,024 features down to k principal axes keeps maximum signal energy while discarding perpendicular noise.',
  },
  distribution: {
    whatItShows:
      'Two probability density curves overlaid on the same outcome axis: true data reality p(x) versus your model belief q(x).',
    howToRead: [
      'Horizontal position is the random outcome value x; curve height is probability density (likelihood of seeing x).',
      'Peak center is the mean μ; bell width is standard deviation σ (uncertainty).',
      'Shaded overlap mismatch drives KL divergence D_KL(p || q) — zero only when both bells lock onto each other.',
    ],
    mlConnection:
      'Training classifiers, VAEs, and RLHF policies works by reshaping q(x) until its gap against p(x) vanishes.',
  },
  activation: {
    whatItShows:
      'The non-linear activation curve f(z) alongside its local derivative slope f′(z) that gates backward gradient flow across network depth.',
    howToRead: [
      'Solid curve shows forward output f(z) for pre-activation input z along the horizontal axis.',
      'Dashed curve / readout tracks local slope f′(z) — the exact multiplier applied during backpropagation.',
      'Flat tails where slope ≈ 0 are "dead/saturated zones" where multiplying across 10+ layers erases learning signals.',
    ],
    mlConnection:
      'Replacing Sigmoid (max slope 0.25) with ReLU/GELU (slope ~1 on active inputs) is what made 100-layer deep nets trainable.',
  },
  backprop: {
    whatItShows:
      'Layer-by-layer gradient magnitude bars flowing backward from the output loss (right) toward early Layer 1 weights (left).',
    howToRead: [
      'Each vertical bar shows how much gradient signal ||∂L/∂W^[l]|| survives at layer l.',
      'When per-layer Jacobian gain < 1, bars decay exponentially leftwards (vanishing gradients).',
      'Raising residual skip strength opens an additive highway (1 + ∂F/∂x) so Layer 1 still receives strong signal.',
    ],
    mlConnection:
      'Explains immediately why plain deep stacks stall while ResNets and Transformers train hundreds of layers cleanly.',
  },
  softmax: {
    whatItShows:
      'Raw unconstrained class scores (logits z_i) transformed through temperature-scaled exponentials into probabilities summing to 100%.',
    howToRead: [
      'Input bars/values are raw logits z_i (can be negative or large); output bars are normalized probabilities p_i ∈ (0,1).',
      'Lowering temperature T < 1 magnifies gaps so the top class approaches 1.0 (confident argmax).',
      'Raising T > 1 flattens bars toward a uniform distribution (high entropy exploration).',
    ],
    mlConnection:
      'Controls LLM token sampling creativity and sharpens multi-class classification & attention weights.',
  },
  attention: {
    whatItShows:
      'Pairwise token-to-token attention weights after scaling Query-Key dot products by 1/√d_k and normalizing via Softmax.',
    howToRead: [
      'Bar heights show how much percentage focus the current Query token places on each candidate Key token.',
      'Without 1/√d_k scaling at high dimension d_k, dot products grow huge and collapse all weight onto one spike.',
      'Balanced scaling preserves smooth context blending across relevant tokens while keeping gradients alive.',
    ],
    mlConnection:
      'This exact distribution decides which earlier words an LLM copies information from when predicting the next token.',
  },
  shapley: {
    whatItShows:
      'A waterfall decomposition showing how baseline prediction f(x′) steps up or down via each feature attribution φ_i to reach final output f(x).',
    howToRead: [
      'Left anchor is the neutral baseline output; right target is the model prediction f(x) for this specific input.',
      'Each bar shows feature i’s exact signed credit φ_i (including non-linear synergy split fairly).',
      'Completeness check: stacking all attribution bars end-to-end always lands exactly on f(x) − f(baseline).',
    ],
    mlConnection:
      'Turns black-box neural or tree predictions into auditable feature-level reasons for medical, financial, and safety debugging.',
  },
  rl_bellman: {
    whatItShows:
      'State values V(s) propagating backward from a distant goal reward across a multi-step decision chain under discount factor γ.',
    howToRead: [
      'Rightmost state holds the terminal goal reward; earlier states hold bootstrapped long-term value V(s).',
      'With high γ → 0.95+, value forms a smooth ramp reaching all the way back to state s₀.',
      'With low γ → 0.3, value drops off a cliff after one step, leaving early states blind to future rewards.',
    ],
    mlConnection:
      'Shows how Q-learning, PPO, and RLHF stitch local 1-step transitions into long-horizon planning without brute-force search.',
  },
  drift_fairness: {
    whatItShows:
      'Reference vs. live streaming score histograms alongside group decision rates sliced by threshold τ.',
    howToRead: [
      'Overlaid distributions compare training baseline p against shifted live traffic q (measured by symmetric PSI).',
      'Vertical dashed line is decision cutoff τ; mass to the right is classified positive (Ŷ = 1).',
      'Shifting group separation widens Demographic Parity and TPR gaps even when global accuracy looks high.',
    ],
    mlConnection:
      'Powers production ML observability alerts and regulatory fairness audits on live deployed models.',
  },
};

export const CONCEPT_DEEP_DIVES: Record<string, ConceptDeepDive> = {
  matrices: {
    ahaBridge:
      'A neural network layer is not millions of separate scalar equations — it is one matrix W warping an entire batch of data vectors into a new geometric representation in a single GPU clock cycle.',
    stepByStep: [
      {
        step: '1. Input vector as coordinates, matrix rows as pattern detectors',
        detail:
          'In $y = Wx + b$, each row $w_i^\\top$ of $W \\in \\mathbb{R}^{m \\times n}$ is one neuron scanning input $x \\in \\mathbb{R}^n$. Its dot product $w_i^\\top x$ fires strongly when $x$ aligns with that neuron’s learned template.',
      },
      {
        step: '2. Columns tell you where basis axes land',
        detail:
          'Geometrically, column $j$ of $W$ shows the exact destination of unit axis $e_j$. Multiplying by $W$ rotates, shears, and scales the entire feature space so tangled classes untangle.',
      },
      {
        step: '3. Batching turns loops into tensor throughput',
        detail:
          'Stacking $B$ samples into $X \\in \\mathbb{R}^{B \\times n}$ lets $Z = XW^\\top + b$ evaluate $B \\times m$ neuron activations simultaneously inside hardware tensor cores.',
      },
    ],
    pitfall:
      'Shape mismatch panic: in math textbooks $Wx$ treats $x$ as a column $(n \\times 1)$, whereas PyTorch/NumPy batch rows $(B \\times n)$, requiring $X W^\\top$ so inner dimension $n$ cancels cleanly.',
    representation: VIZ_REPRESENTATION_FALLBACKS.linear_transform,
  },

  'chain-rule': {
    ahaBridge:
      'Deep learning works only because nested layers transmit sensitivity multiplicatively: if you know each layer’s local slope, multiplying them backward tells you precisely how nudging Weight 1 shifts the final Loss.',
    stepByStep: [
      {
        step: '1. Forward composition builds a causal chain',
        detail:
          'A deep model computes $x \\to z^{[1]} \\to a^{[1]} \\to \\dots \\to L$. Early weights do not touch $L$ directly; they influence $L$ strictly through downstream intermediates.',
      },
      {
        step: '2. Local rates multiply along every path',
        detail:
          'By $\\frac{\\partial L}{\\partial w} = \\frac{\\partial L}{\\partial a}\\frac{\\partial a}{\\partial z}\\frac{\\partial z}{\\partial w}$, each node only needs its own simple derivative formula times the upstream gradient handed back to it.',
      },
      {
        step: '3. Forking paths add together (Multivariable Total Derivative)',
        detail:
          'Whenever one tensor feeds two branches (such as a ResNet skip connection or shared RNN weight), gradients returning from all branches sum at the split.',
      },
    ],
    pitfall:
      'Multiplying 30 numbers smaller than 1 (like Sigmoid slopes $\\le 0.25$) crushes the product to $\\approx 10^{-18}$, starving early layers — the exact root cause of vanishing gradients.',
    representation: VIZ_REPRESENTATION_FALLBACKS.backprop,
  },

  jacobians: {
    ahaBridge:
      'When a layer transforms a 512-dimensional vector into a 512-dimensional vector, scalar slope becomes a 512×512 sensitivity grid — the Jacobian — and autograd’s secret is multiplying by it without ever building it in RAM.',
    stepByStep: [
      {
        step: '1. Entry (i, j) = how output i reacts to input j',
        detail:
          'For $f: \\mathbb{R}^n \\to \\mathbb{R}^m$, row $i$ of $J_f(x)$ holds $\\nabla f_i(x)^\\top$. Off-diagonal entries reveal cross-talk between channels (as in Softmax or LayerNorm).',
      },
      {
        step: '2. Local linear approximation in high dimensions',
        detail:
          'Near $x$, $f(x + \\Delta x) \\approx f(x) + J_f(x)\\Delta x$. Even curved nonlinear layers behave like a flat matrix multiplication on infinitesimal nudges.',
      },
      {
        step: '3. Vector-Jacobian Product (VJP) saves gigabytes',
        detail:
          'Since loss $L$ is a scalar, backprop only needs $v^\\top J_f(x)$ where $v = \\nabla_y L$. Computing $v^\\top J$ directly costs $O(n)$ memory instead of $O(mn)$.',
      },
    ],
    pitfall:
      'Treating element-wise layers and coupled layers identically: ReLU has a diagonal Jacobian (fast element-wise multiply), whereas Softmax has a dense Jacobian coupling every class probability.',
    representation: {
      ...VIZ_REPRESENTATION_FALLBACKS.linear_transform,
      whatItShows:
        'A local linear tangent grid showing how a smooth vector mapping stretches, shears, and scales infinitesimal neighborhoods via its Jacobian matrix J.',
      mlConnection:
        'Determinant |det(J)| tracks local volume expansion in Normalizing Flows, while Jᵀv drives reverse-mode autograd.',
    },
  },

  eigenvalues: {
    ahaBridge:
      'Amidst a chaotic matrix transformation, eigenvectors are the hidden skeleton axes that refuse to rotate — and their eigenvalues λ tell you which directions explode, vanish, or hold your data’s core variance.',
    stepByStep: [
      {
        step: '1. Invariant axes under transformation',
        detail:
          '$Av = \\lambda v$ states that matrix $A$ acts on eigenvector $v$ like simple scalar multiplication by $\\lambda$ — no rotation off its span line.',
      },
      {
        step: '2. Repeated multiplication raises λ to power t',
        detail:
          'Applying $A$ $t$ times gives $A^t v = \\lambda^t v$. In recurrent networks or power iteration, components with $|\\lambda| > 1$ explode while $|\\lambda| < 1$ decay to zero.',
      },
      {
        step: '3. Symmetric matrices guarantee orthogonal axes',
        detail:
          'By the Spectral Theorem, any covariance or Hessian matrix $S = S^\\top$ decomposes into $Q \\Lambda Q^\\top$ — perpendicular axes with real stretch factors.',
      },
    ],
    pitfall:
      'Assuming every square matrix has real eigenvectors: asymmetric rotation matrices twist all real vectors, which is why general rectangular/asymmetric layers rely on SVD instead.',
    representation: {
      ...VIZ_REPRESENTATION_FALLBACKS.linear_transform,
      mlConnection:
        'Red highlighted axes mark real eigenvectors: watch them stay locked on their line while every other vector swings away.',
    },
  },

  gradient: {
    ahaBridge:
      'In a million-parameter neural network you cannot see the loss landscape, yet the gradient vector ∇L hands you a local 3D compass pointing straight up the steepest cliff — so stepping opposite (−∇L) is guaranteed to reduce error locally.',
    stepByStep: [
      {
        step: '1. Stack partial slopes into one compass vector',
        detail:
          '$\\nabla L(w) = [\\partial L/\\partial w_1, \\dots, \\partial L/\\partial w_d]^\\top$ packages each parameter’s individual sensitivity into a single direction in weight space.',
      },
      {
        step: '2. Directional derivative proves steepest ascent',
        detail:
          'Moving along unit vector $u$ changes loss at rate $\\nabla L(w) \\cdot u = \\|\\nabla L\\| \\cos\\theta$. Setting $\\theta = 180^\\circ$ ($u = -\\nabla L / \\|\\nabla L\\|$) makes $\\cos\\theta = -1$, maximizing descent speed.',
      },
      {
        step: '3. Perpendicular to contour level sets',
        detail:
          'The gradient is always orthogonal to constant-loss contour rings, pointing straight across elevation lines.',
      },
    ],
    pitfall:
      'Thinking the gradient points directly at the global minimum: on narrow elliptical ravines, contour normals point across the canyon walls rather than straight down the valley floor, causing zig-zagging.',
    representation: VIZ_REPRESENTATION_FALLBACKS.gd,
  },

  lagrange: {
    ahaBridge:
      'Whenever an ML objective has hard rules — SVM safety margins, probability budgets, or KL trust regions — Lagrange multipliers price each constraint violation so constrained geometry becomes solvable calculus.',
    stepByStep: [
      {
        step: '1. Tangency at the constrained optimum',
        detail:
          'At the best feasible point on boundary $g(w) = 0$, you cannot move along the fence and improve $f(w)$, meaning $\\nabla f(w)$ must point parallel to $\\nabla g(w)$.',
      },
      {
        step: '2. Combine objective and constraints into one Lagrangian',
        detail:
          '$\\mathcal{L}(w, \\lambda) = f(w) + \\sum_i \\lambda_i g_i(w)$ turns hard walls into stationary conditions $\\nabla_w \\mathcal{L} = 0$.',
      },
      {
        step: '3. Complementary slackness creates sparsity',
        detail:
          'For inequality constraints $g_i(w) \\le 0$, KKT rules enforce $\\lambda_i g_i(w) = 0$: interior points get $\\lambda_i = 0$, leaving only active boundary "support vectors" with $\\lambda_i > 0$.',
      },
    ],
    pitfall:
      'Treating regularization hyperparameter $\\lambda \\|w\\|_2^2$ as an arbitrary hack: via Lagrangian duality, L2 weight decay is literally solving empirical loss minimization inside a fixed radius ball $\\|w\\|_2 \\le R$.',
    representation: VIZ_REPRESENTATION_FALLBACKS.gd,
  },

  'matrix-calc': {
    ahaBridge:
      'Writing scalar loops for tensor derivatives is slow and error-prone; matrix calculus lets shapes themselves dictate the exact transposes and broadcast sums needed in custom backward kernels.',
    stepByStep: [
      {
        step: '1. Invariant #1: Gradient shape ALWAYS equals parameter shape',
        detail:
          'For scalar loss $L$ and weight $W \\in \\mathbb{R}^{d_{\\text{in}} \\times d_{\\text{out}}}$, $\\frac{\\partial L}{\\partial W}$ must also be $(d_{\\text{in}} \\times d_{\\text{out}})$ so $W - \\eta \\nabla_W L$ is valid.',
      },
      {
        step: '2. Dimension matching derives linear backward rules instantly',
        detail:
          'Given $Z = XW + b$ with $X:(B,n)$, $W:(n,m)$, $dZ:(B,m)$, the only matrix products matching shapes are $dW = X^\\top dZ :(n,m)$ and $dX = dZ W^\\top :(B,n)$.',
      },
      {
        step: '3. Forward broadcast = Backward sum along broadcasted axis',
        detail:
          'Because bias $b:(1,m)$ was copied across all $B$ batch rows during forward addition, backward differentiation sums upstream gradients across that axis: $db = \\sum_{i=1}^B dZ_{i,:}$.',
      },
    ],
    pitfall:
      'Forgetting `keepdims=True` or summing over the feature axis instead of the batch axis `axis=0` when computing bias gradients.',
    representation: VIZ_REPRESENTATION_FALLBACKS.backprop,
  },

  'dot-product': {
    ahaBridge:
      'The humble dot product is the universal similarity atom of AI: it converts geometric alignment between two high-dimensional concepts into a single number powering linear classifiers, RAG vector search, and Transformer attention.',
    stepByStep: [
      {
        step: '1. Algebraic multiply-add equals geometric projection',
        detail:
          'Computing $\\sum_{i=1}^d a_i b_i$ algebraically is identical geometrically to $\\|a\\|_2 \\|b\\|_2 \\cos\\theta$ — vector $b$’s shadow length onto $a$, scaled by $\\|a\\|_2$.',
      },
      {
        step: '2. Sign reveals directional agreement immediately',
        detail:
          '$a \\cdot b > 0$ means acute alignment ($\\theta < 90^\\circ$); $a \\cdot b = 0$ means strict orthogonality ($90^\\circ$, zero shared linear signal); $a \\cdot b < 0$ means opposition.',
      },
      {
        step: '3. L2 normalization isolates pure semantic angle',
        detail:
          'Dividing by norms gives Cosine Similarity $\\cos\\theta = \\frac{a \\cdot b}{\\|a\\|_2 \\|b\\|_2} \\in [-1, 1]$, preventing verbose high-magnitude documents from dominating embedding retrieval.',
      },
    ],
    pitfall:
      'Using unnormalized dot products for embedding similarity when vector lengths vary wildly — an average vector with 10× norm beats a perfectly aligned unit vector.',
    representation: VIZ_REPRESENTATION_FALLBACKS.dot,
  },

  bayes: {
    ahaBridge:
      'Bayes’ theorem turns machine learning from blind curve-fitting into disciplined belief updating — revealing that MSE loss, Cross-Entropy, and L1/L2 weight decay are all probabilistic priors and likelihoods in disguise.',
    stepByStep: [
      {
        step: '1. Prior × Likelihood ∝ Posterior',
        detail:
          '$P(\\theta \\mid D) = \\frac{P(D \\mid \\theta) P(\\theta)}{P(D)}$ starts with prior structural belief $P(\\theta)$ and sharpens it using how well parameters explain observed data $P(D \\mid \\theta)$.',
      },
      {
        step: '2. Logs turn fragile probability products into stable loss sums',
        detail:
          'Maximizing $\\log P(D \\mid \\theta) + \\log P(\\theta)$ avoids floating-point underflow across thousands of independent training examples.',
      },
      {
        step: '3. MAP estimation bridges statistics and regularization',
        detail:
          'Assuming Gaussian noise + a zero-mean Gaussian weight prior $\\theta \\sim \\mathcal{N}(0, \\sigma_p^2 I)$ produces negative log-posterior $\\|y - f_\\theta(x)\\|_2^2 + \\lambda \\|\\theta\\|_2^2$ — literally Ridge / L2 weight decay.',
      },
    ],
    pitfall:
      'Confusing $P(D \\mid \\theta)$ (likelihood of data given model) with $P(\\theta \\mid D)$ (probability the model is right given data) — base-rate neglect causes severe false-positive miscalibration on rare classes.',
    representation: VIZ_REPRESENTATION_FALLBACKS.distribution,
  },

  'random-vars': {
    ahaBridge:
      'Deep networks are stochastic pipelines: controlling the expectation (mean) and variance (spread) of random activations across layers is the exact math behind Xavier/He initialization and LayerNorm.',
    stepByStep: [
      {
        step: '1. Expectation centers signal; variance measures energy spread',
        detail:
          '$\\mu = \\mathbb{E}[X]$ locates the center of mass, while $\\operatorname{Var}(X) = \\mathbb{E}[(X-\\mu)^2]$ tracks squared deviation around $\\mu$.',
      },
      {
        step: '2. Variance of independent sums adds up across fan-in',
        detail:
          'For neuron pre-activation $z = \\sum_{i=1}^{n_{\\text{in}}} w_i x_i$ with zero-mean independent terms, $\\operatorname{Var}(z) = n_{\\text{in}} \\operatorname{Var}(w)\\operatorname{Var}(x)$.',
      },
      {
        step: '3. Variance preservation prevents signal death at birth',
        detail:
          'Setting $\\operatorname{Var}(w) = 1/n_{\\text{in}}$ (Xavier) or $2/n_{\\text{in}}$ (Kaiming/He for ReLU) locks $\\operatorname{Var}(z) \\approx \\operatorname{Var}(x)$ so activations neither explode nor vanish at initialization.',
      },
    ],
    pitfall:
      'Initializing weights with `np.random.randn(n, m)` without dividing by $\\sqrt{n}$: in a 1024-wide layer, pre-activations immediately blow up by $32\\times$ per layer.',
    representation: VIZ_REPRESENTATION_FALLBACKS.distribution,
  },

  svd: {
    ahaBridge:
      'SVD proves that ANY rectangular matrix — no matter how messy — is just a rotation, an axis-aligned stretch, and a second rotation, letting us slice off tiny singular values to compress giant LLM weight updates (LoRA).',
    stepByStep: [
      {
        step: '1. Rotate → Stretch → Rotate decomposition',
        detail:
          '$W = U \\Sigma V^\\top$ maps orthogonal input directions $v_i$ onto orthogonal output directions $u_i$ scaled by non-negative singular values $\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge 0$.',
      },
      {
        step: '2. Sum of rank-1 structural layers',
        detail:
          'Rewriting $W = \\sum_{i=1}^r \\sigma_i u_i v_i^\\top$ sorts matrix energy from dominant macro-structure ($\\sigma_1$) down to fine noise ($\\sigma_r$).',
      },
      {
        step: '3. Eckart–Young optimal low-rank approximation & LoRA',
        detail:
          'Keeping only top $k \\ll \\min(m,n)$ terms gives the mathematically best rank-$k$ matrix approximation — motivating LoRA’s $\\Delta W = BA$ with $k(m+n)$ parameters instead of $mn$.',
      },
    ],
    pitfall:
      'Trying to use `eig()` on non-square weight matrices: eigendecomposition only exists for square matrices, whereas SVD exists and is numerically stable for every $m \\times n$ matrix.',
    representation: VIZ_REPRESENTATION_FALLBACKS.linear_transform,
  },

  hessians: {
    ahaBridge:
      'While the gradient tells you which way is downhill right now, the Hessian matrix tells you how sharply the slope itself is bending — explaining learning-rate divergence, ill-conditioned ravines, and high-dimensional saddle points.',
    stepByStep: [
      {
        step: '1. Matrix of all second partial derivatives',
        detail:
          '$H_{ij} = \\frac{\\partial^2 L}{\\partial w_i \\partial w_j}$ builds a local quadratic bowl $L(w + \\Delta w) \\approx L(w) + \\nabla L^\\top \\Delta w + \\frac{1}{2}\\Delta w^\\top H \\Delta w$.',
      },
      {
        step: '2. Eigenvalues classify valleys, domes, and saddles',
        detail:
          'All $\\lambda_i > 0$ means convex local minimum; mixed signs mean a saddle point (where $\\nabla L = 0$ yet downhill escape paths exist along negative-curvature eigenvectors).',
      },
      {
        step: '3. Condition number κ = λ_max / λ_min sets training speed',
        detail:
          'Step size must obey $\\eta < 2/\\lambda_{\\max}$ to avoid exploding along the steepest wall, forcing progress along flat $\\lambda_{\\min}$ directions to crawl when $\\kappa \\gg 1$ (which Adam/preconditioning fixes).',
      },
    ],
    pitfall:
      'Assuming $\\nabla L(w) = 0$ means training found a minimum: in high-dimensional deep nets, almost all zero-gradient points with mixed curvature are saddle points.',
    representation: VIZ_REPRESENTATION_FALLBACKS.gd,
  },

  'info-theory': {
    ahaBridge:
      'Information theory turns probability into bits of surprise — explaining why Cross-Entropy punishes confident wrong predictions infinitely harder than MSE and why KL divergence keeps RLHF models sane.',
    stepByStep: [
      {
        step: '1. Rare events carry high surprise: −log p(x)',
        detail:
          'Self-information $I(x) = -\\log p(x)$ assigns $0$ surprise to certainty ($p=1$) and $\\infty$ surprise when a model assigns $q=0$ to an event that actually happens.',
      },
      {
        step: '2. Entropy H(p) vs. Cross-Entropy H(p, q)',
        detail:
          '$H(p) = -\\sum p_i \\log p_i$ is irreducible data uncertainty; $H(p,q) = -\\sum p_i \\log q_i$ is average surprise experienced when using model $q$ to predict reality $p$.',
      },
      {
        step: '3. KL Divergence = Cross-Entropy minus Data Entropy',
        detail:
          '$D_{\\text{KL}}(p \\| q) = H(p, q) - H(p) \\ge 0$. Because $H(p)$ is fixed with respect to model weights, minimizing cross-entropy loss directly minimizes KL divergence.',
      },
    ],
    pitfall:
      'Forgetting KL asymmetry: $D_{\\text{KL}}(p \\| q)$ (mode-covering) penalizes $q=0$ wherever $p>0$, whereas $D_{\\text{KL}}(q \\| p)$ (mode-seeking) lets $q$ lock onto a single peak of $p$.',
    representation: VIZ_REPRESENTATION_FALLBACKS.distribution,
  },

  'grad-descent': {
    ahaBridge:
      'Gradient descent is the heartbeat engine of machine learning: an iterative feedback loop that converts local calculus slopes into billions of coordinated weight updates — stabilized by momentum and adaptive curvature scaling.',
    stepByStep: [
      {
        step: '1. Step opposite the gradient scaled by η',
        detail:
          '$w_{t+1} = w_t - \\eta \\nabla L(w_t)$ nudges every parameter downhill in proportion to how strongly reducing it lowers loss.',
      },
      {
        step: '2. Exact stability ceiling η < 2 / a',
        detail:
          'On curvature $a$, update factor $(1 - \\eta a)$ shrinks error only when $|1 - \\eta a| < 1 \\iff 0 < \\eta < 2/a$. Past $2/a$, steps overshoot further uphill every iteration.',
      },
      {
        step: '3. Momentum & Adam damp cross-wall oscillations',
        detail:
          'Momentum $v_t = \\beta v_{t-1} + \\nabla L$ cancels alternating left-right ravine gradients while accelerating steady downhill components; Adam divides by running RMS gradient $\\sqrt{\\hat{v}_t} + \\epsilon$.',
      },
    ],
    pitfall:
      'Confusing noisy mini-batch loss spikes with divergence: stochastic mini-batch variance actually helps escape sharp poor-generalizing minima when paired with learning-rate decay.',
    representation: VIZ_REPRESENTATION_FALLBACKS.gd,
  },

  perceptron: {
    ahaBridge:
      'A single artificial neuron is pure high-school geometry in n dimensions: a flat hyperplane slicing feature space in two, with its weight vector w pointing straight into the positive class half-space.',
    stepByStep: [
      {
        step: '1. Hyperplane boundary w·x + b = 0',
        detail:
          'Weight vector $w$ sets the orientation normal to the boundary; bias $b$ shifts the boundary away from the origin (signed distance $-b/\\|w\\|_2$).',
      },
      {
        step: '2. Mistake-driven geometric tilt rule',
        detail:
          'When positive sample $x$ ($y=+1$) lands on the negative side, $w \\leftarrow w + \\eta x$ adds $x$ to $w$, increasing $w_{\\text{new}} \\cdot x = w \\cdot x + \\eta \\|x\\|_2^2$ toward positive classification.',
      },
      {
        step: '3. Linear separability & the XOR barrier',
        detail:
          'Perceptron Convergence guarantees finite steps iff classes are linearly separable — and fails on XOR, proving why hidden feature-remapping layers are essential.',
      },
    ],
    pitfall:
      'Thinking weights sit *on* the decision boundary line: $w$ is actually *perpendicular* ($90^\\circ$) to the separating hyperplane.',
    representation: VIZ_REPRESENTATION_FALLBACKS.dot,
  },

  backprop: {
    ahaBridge:
      'Without backpropagation, training a 1-billion-parameter model by nudging weights one at a time would take 1 billion forward passes per step; reverse-mode dynamic programming gets ALL 1 billion gradients in ONE backward sweep.',
    stepByStep: [
      {
        step: '1. Forward pass computes predictions AND caches activations',
        detail:
          'Each layer stores pre-activation $z^{[l]}$ and activation $a^{[l-1]}$ in GPU memory because local backward derivatives depend directly on them.',
      },
      {
        step: '2. Error signal δ^[l] flows backward via transposed weights',
        detail:
          'Once output error $\\delta^{[L]}$ is known, $\\delta^{[l]} = ((W^{[l+1]})^\\top \\delta^{[l+1]}) \\odot f^{\\prime}(z^{[l]})$ routes blame backward across connections and gates it by local activation slope.',
      },
      {
        step: '3. Parameter gradient = Outer product of error × input',
        detail:
          '$\\nabla_{W^{[l]}} L = \\frac{1}{B} \\delta^{[l]} (a^{[l-1]})^\\top$ pairs how strongly neuron $i$ erred with how strongly input $j$ fired.',
      },
    ],
    pitfall:
      'Calling `inference` without `torch.no_grad()`: during training, cached forward activations — not model weights — consume most GPU VRAM strictly to feed backprop.',
    representation: VIZ_REPRESENTATION_FALLBACKS.backprop,
  },

  activations: {
    ahaBridge:
      'Without non-linear activation functions, a 100-layer neural network mathematically collapses into a single flat matrix ($W_{100}\\cdots W_1 = W_{\\text{eff}}$); activations are the hinges that fold space while gating gradient survival.',
    stepByStep: [
      {
        step: '1. Break linearity to unlock universal approximation',
        detail:
          'Inserting $a = f(Wx + b)$ between linear maps lets piecewise folds (ReLU) or smooth bends (GELU/SiLU) sculpt arbitrary curved decision manifolds.',
      },
      {
        step: '2. The derivative ceiling problem of Sigmoid/Tanh',
        detail:
          'Because $\\sigma^{\\prime}(z) = \\sigma(z)(1-\\sigma(z)) \\le 0.25$, every Sigmoid layer cuts gradient amplitude by at least $4\\times$, silencing deep stacks.',
      },
      {
        step: '3. Non-saturating positive highways (ReLU / LeakyReLU / GELU)',
        detail:
          'For $z > 0$, ReLU has constant slope $f^{\\prime}(z) = 1$ (zero attenuation), while GELU/SiLU smooth the $z \\approx 0$ bend used in modern Transformers.',
      },
    ],
    pitfall:
      'Dead ReLU syndrome: an oversized learning step can push a neuron’s bias negative enough that $z < 0$ for every sample, locking slope at $0$ permanently unless LeakyReLU/GELU is used.',
    representation: VIZ_REPRESENTATION_FALLBACKS.activation,
  },

  softmax: {
    ahaBridge:
      'Softmax + Cross-Entropy is one of the cleanest pairings in mathematics: exponentials turn raw scores into valid probabilities, and logs cancel those exponentials so the backward gradient simplifies to prediction minus truth (p − y).',
    stepByStep: [
      {
        step: '1. Shift-invariant exponentiation & normalization',
        detail:
          '$p_i = \\frac{e^{(z_i - z_{\\max})/T}}{\\sum_j e^{(z_j - z_{\\max})/T}}$ guarantees $p_i > 0$ and $\\sum_i p_i = 1$, while subtracting $z_{\\max}$ prevents `exp()` overflow without changing probabilities.',
      },
      {
        step: '2. Log-loss cancels saturation',
        detail:
          'In $L = -\\sum_i y_i \\log p_i$, the $\\log$ undoes $\\exp(z_i)$, keeping steep linear corrective slopes even when the model is 99.99% confident in the wrong class.',
      },
      {
        step: '3. Exact gradient ∂L/∂z = p − y',
        detail:
          'If true class is index 0 ($y=[1,0,0]$) and $p=[0.2, 0.5, 0.3]$, logit gradient is $[-0.8, +0.5, +0.3]$ — pulling up class 0 and pushing down rivals proportionally.',
      },
    ],
    pitfall:
      'Passing already-Softmaxed probabilities into `nn.CrossEntropyLoss()` in PyTorch: the loss expects raw logits and applies fused `LogSoftmax` internally for numerical stability.',
    representation: VIZ_REPRESENTATION_FALLBACKS.softmax,
  },

  cnn: {
    ahaBridge:
      'A dense layer connecting a 1000×1000 image to 1000 neurons needs 1 billion weights and forgets pixel neighbors; convolution slides a tiny 3×3 shared mathematical stencil across space to detect patterns anywhere with 9 weights.',
    stepByStep: [
      {
        step: '1. Local receptive field dot products',
        detail:
          'At each spatial shift $(i, j)$, $(X * K)_{ij} = \\sum_{u,v} X_{i+u, j+v} K_{u,v}$ measures local patch correlation against filter template $K$ (edge, corner, texture).',
      },
      {
        step: '2. Parameter sharing induces translation equivariance',
        detail:
          'Because the exact same kernel weights $K$ scan every location, shifting an object in the input image shifts its activation map identically without re-learning.',
      },
      {
        step: '3. Hierarchical receptive-field growth & output geometry',
        detail:
          'Output size follows $O = \\lfloor \\frac{H - K + 2P}{S} \\rfloor + 1$; stacking layers composes local edges into parts and whole objects across expanding receptive fields.',
      },
    ],
    pitfall:
      'Ignoring stride/padding arithmetic when stacking conv layers, causing spatial dimensions to shrink unexpectedly or mismatch skip-connection shapes.',
    representation: {
      ...VIZ_REPRESENTATION_FALLBACKS.attention,
      whatItShows:
        'Normalized spatial/contextual response weights illustrating how local filter responses concentrate energy on matching structural patterns.',
    },
  },

  rnn: {
    ahaBridge:
      'Recurrent networks give neural nets memory by feeding hidden state h_{t-1} back through the same matrix W_hh at every step — turning time into depth and revealing why additive LSTM cell highways were invented.',
    stepByStep: [
      {
        step: '1. Shared state transition across arbitrary sequence length',
        detail:
          '$h_t = \\tanh(W_{hh} h_{t-1} + W_{xh} x_t + b)$ compresses history up to step $t$ into fixed-size state vector $h_t$.',
      },
      {
        step: '2. Backpropagation Through Time (BPTT) multiplies W_hh^T repeatedly',
        detail:
          'Tracing $\\frac{\\partial h_T}{\\partial h_1} = \\prod_{t=2}^T \\operatorname{diag}(1 - h_t^2) W_{hh}^\\top$ raises the recurrent Jacobian to power $T-1$, shrinking signals if spectral radius $<1$ or exploding if $>1$.',
      },
      {
        step: '3. LSTM additive cell highway c_t = f_t ⊙ c_{t-1} + i_t ⊙ g_t',
        detail:
          'Replacing matrix multiplication along memory with element-wise forget gate $f_t \\approx 1$ keeps $\\partial c_t / \\partial c_{t-1} \\approx f_t$, letting gradients travel hundreds of steps uncrushed.',
      },
    ],
    pitfall:
      'Training vanilla RNNs on long sequences without gradient norm clipping (`clip_grad_norm_`), allowing occasional $|\\lambda_{\\max}| > 1$ spikes to blow weights to `NaN`.',
    representation: VIZ_REPRESENTATION_FALLBACKS.backprop,
  },

  pca: {
    ahaBridge:
      'High-dimensional datasets often lie on a low-dimensional pancake inside ambient space; PCA rotates your coordinate system to align with the widest axes of that pancake so dropping minor axes loses almost zero information.',
    stepByStep: [
      {
        step: '1. Mean-center features and measure pairwise covariance',
        detail:
          'Centering $\\tilde{X} = X - \\mu$ lets $\\Sigma = \\frac{1}{n-1}\\tilde{X}^\\top \\tilde{X}$ capture feature variances on the diagonal and co-movements off the diagonal.',
      },
      {
        step: '2. Maximize projected variance via Rayleigh quotient',
        detail:
          'Maximizing $u^\\top \\Sigma u$ subject to $\\|u\\|_2 = 1$ via Lagrange multipliers yields $\\Sigma u = \\lambda u$: top principal axes ARE the top eigenvectors of $\\Sigma$.',
      },
      {
        step: '3. Explained variance ratio quantifies exact compression fidelity',
        detail:
          'Projecting $Z = \\tilde{X} V_k$ retains $\\frac{\\sum_{i=1}^k \\lambda_i}{\\sum_{j=1}^d \\lambda_j}$ of total variance while minimizing squared reconstruction error $\\|\\tilde{X} - Z V_k^\\top\\|_F^2$.',
      },
    ],
    pitfall:
      'Running PCA without standardizing differently scaled units first: a column measured in millimeters ($10^6$ variance) will hijack PC1 over a critical column measured in meters.',
    representation: VIZ_REPRESENTATION_FALLBACKS.pca,
  },

  svm: {
    ahaBridge:
      'Instead of settling for just any separating line that barely grazes training points, SVMs solve a quadratic optimization problem to center the widest possible safety street (margin 2/||w||) between classes.',
    stepByStep: [
      {
        step: '1. Canonical margin scaling fixes geometric street width',
        detail:
          'Enforcing $y_i(w^\\top x_i + b) \\ge 1$ puts closest boundary points on $w^\\top x + b = \\pm 1$, making perpendicular street width equal $\\frac{2}{\\|w\\|_2}$.',
      },
      {
        step: '2. Maximizing 2/||w|| equals minimizing ½||w||²',
        detail:
          'Minimizing convex quadratic $\\frac{1}{2}\\|w\\|_2^2 + C \\sum \\xi_i$ guarantees a single global optimum balancing wide margin against outlier slack $\\xi_i$.',
      },
      {
        step: '3. Dual representation & the Kernel Trick K(x_i, x_j)',
        detail:
          'Because dual optimization depends ONLY on pairwise dot products $x_i^\\top x_j$, replacing them with $K(x_i,x_j) = \\exp(-\\gamma \\|x_i-x_j\\|^2)$ computes infinite-dimensional nonlinear boundaries implicitly.',
      },
    ],
    pitfall:
      'Setting RBF kernel width $\\gamma$ and penalty $C$ both huge: every training point becomes its own tiny island support vector, memorizing noise (100% train accuracy, poor test generalization).',
    representation: VIZ_REPRESENTATION_FALLBACKS.dot,
  },

  'self-attention': {
    ahaBridge:
      'Self-Attention turns static word vectors into dynamic context engines: every token broadcasts a Query ("what I need"), matches Keys ("what others offer") via scaled dot products, and blends Values in O(1) parallel hops.',
    stepByStep: [
      {
        step: '1. Project tokens into Query, Key, and Value roles',
        detail:
          'From input sequence $X \\in \\mathbb{R}^{T \\times d}$, learned projections $Q=XW_Q, K=XW_K, V=XW_V$ let asymmetry emerge (word A attending to B need not equal B attending to A).',
      },
      {
        step: '2. Why dividing by √d_k saves training gradients',
        detail:
          'If $q, k$ have unit-variance components, $q \\cdot k = \\sum_{i=1}^{d_k} q_i k_i$ has variance $d_k$. Dividing by $\\sqrt{d_k}$ restores variance to $1$, preventing Softmax from collapsing into a zero-gradient one-hot spike.',
      },
      {
        step: '3. Dynamic routing matrix A = Softmax(QKᵀ / √d_k) V',
        detail:
          'Row $t$ of attention matrix $A \\in \\mathbb{R}^{T \\times T}$ forms a data-dependent convex combination pulling relevant Value features across any distance in one step.',
      },
    ],
    pitfall:
      'Quadratic sequence cost: $QK^\\top$ builds a $T \\times T$ matrix, so doubling context length quadruples attention compute/memory (which FlashAttention tiles in SRAM without materializing $T \\times T$).',
    representation: VIZ_REPRESENTATION_FALLBACKS.attention,
  },

  'vae-diffusion': {
    ahaBridge:
      'Generative AI learns to sculpt realistic data out of pure Gaussian noise — either in one regularized latent leap via the VAE reparameterization trick, or across dozens of iterative score-denoising steps in Diffusion.',
    stepByStep: [
      {
        step: '1. Reparameterization unblocks gradients through randomness',
        detail:
          'Sampling $z \\sim \\mathcal{N}(\\mu, \\sigma^2)$ directly is non-differentiable; rewriting $z = \\mu + \\sigma \\odot \\epsilon$ with $\\epsilon \\sim \\mathcal{N}(0, I)$ lets backprop differentiate smoothly through $\\mu$ and $\\sigma$.',
      },
      {
        step: '2. ELBO balances sharp reconstruction vs. smooth latent geometry',
        detail:
          'Maximizing $\\mathbb{E}_q[\\log p(x|z)] - D_{\\text{KL}}(q(z|x) \\| \\mathcal{N}(0,I))$ packs latent codes tightly without dead holes so interpolating between codes yields valid outputs.',
      },
      {
        step: '3. Diffusion turns generation into predicting injected noise ε',
        detail:
          'Forward diffusion corrupts data via $x_t = \\sqrt{\\bar{\\alpha}_t} x_0 + \\sqrt{1-\\bar{\\alpha}_t}\\epsilon$; training a U-Net/DiT on simple MSE $\\|\\epsilon - \\epsilon_\\theta(x_t, t)\\|_2^2$ learns the reverse score gradient $\\nabla_x \\log p_t(x)$.',
      },
    ],
    pitfall:
      'Posterior collapse in VAEs: if KL penalty weight $\\beta$ starts too high too early, the encoder sets $q(z|x) = \\mathcal{N}(0,I)$ everywhere and ignores input $x$ completely.',
    representation: VIZ_REPRESENTATION_FALLBACKS.distribution,
  },

  'shapley-xai': {
    ahaBridge:
      'Game theory’s Shapley axioms and calculus path integrals solve deep learning’s black-box trust problem: partitioning exact prediction shifts f(x) − f(baseline) fairly across every interacting input feature.',
    stepByStep: [
      {
        step: '1. Average marginal impact across all feature arrival orders',
        detail:
          'Because nonlinear features synergize ($x_1 x_2$), testing feature $i$ alone misses interactions; Shapley averages $f(S \\cup \\{i\\}) - f(S)$ across every coalition $S$.',
      },
      {
        step: '2. Integrated Gradients avoids flat saturated traps',
        detail:
          'At a confident prediction $F(x) \\approx 1$, local derivative $\\nabla F(x) \\approx 0$. Integrating $\\nabla F(x^{\\prime} + \\alpha(x - x^{\\prime}))$ for $\\alpha \\in [0,1]$ captures the entire active climb.',
      },
      {
        step: '3. Guaranteed Completeness (Additivity)',
        detail:
          'Both exact SHAP and Integrated Gradients satisfy $\\sum_{i=1}^d \\phi_i = F(x) - F(x^{\\prime})$, meaning attributions account for 100% of the model output shift with zero missing residual.',
      },
    ],
    pitfall:
      'Choosing an unrealistic baseline $x^{\\prime}$ (such as pure black pixels when explaining dark objects, hiding dark features with $(x_i - x_i^{\\prime}) = 0$).',
    representation: VIZ_REPRESENTATION_FALLBACKS.shapley,
  },

  'rl-bellman': {
    ahaBridge:
      'Bellman recursion compresses an exponentially branching tree of future possibilities into a single local self-consistency equation: today’s value equals immediate reward plus γ times tomorrow’s best value.',
    stepByStep: [
      {
        step: '1. Geometric discounting makes infinite futures finite',
        detail:
          'Weighting step-$k$ rewards by $\\gamma^k$ ($0 \\le \\gamma < 1$) bounds total return $|G_t| \\le R_{\\max}/(1-\\gamma)$ and sets the agent’s effective planning horizon $\\approx 1/(1-\\gamma)$ steps.',
      },
      {
        step: '2. Contraction guarantees one true optimal Q*',
        detail:
          'Applying Bellman backup $\\mathcal{T}^* Q(s,a) = r + \\gamma \\max_{a^{\\prime}} Q(s^{\\prime}, a^{\\prime})$ shrinks worst-case value error by factor $\\gamma$ every sweep.',
      },
      {
        step: '3. Temporal-Difference (TD) learning updates mid-flight',
        detail:
          'Instead of waiting until game over, TD error $\\delta = r + \\gamma \\max Q(s^{\\prime},a^{\\prime}) - Q(s,a)$ nudges value predictions immediately after each transition.',
      },
    ],
    pitfall:
      'Deadly triad instability in Deep Q-Networks: bootstrapping from the exact same rapidly changing neural weights causes runaway target feedback unless stabilized by a delayed target network.',
    representation: VIZ_REPRESENTATION_FALLBACKS.rl_bellman,
  },

  'fairness-drift': {
    ahaBridge:
      'A single 94% aggregate test accuracy number can hide both severe demographic error disparities and silent production distribution rot — conditional probability slices and symmetric KL/PSI histograms expose both instantly.',
    stepByStep: [
      {
        step: '1. Slice decisions conditionally instead of averaging globally',
        detail:
          'Demographic Parity audits raw selection rates $P(\\hat{Y}=1 \\mid A)$, while Equalized Odds conditions on truth $Y$ to compare TPR and FPR across groups.',
      },
      {
        step: '2. Understand the mathematical trade-off theorem',
        detail:
          'When group base rates $P(Y=1 \\mid A)$ differ in reality, Bayes’ rule proves no imperfect score can satisfy Calibration and Equalized Odds simultaneously — forcing explicit policy choices.',
      },
      {
        step: '3. Catch live covariate shift via Population Stability Index',
        detail:
          '$\\text{PSI}(p, q) = \\sum (q_i - p_i)\\ln(q_i/p_i) = D_{\\text{KL}}(q\\|p) + D_{\\text{KL}}(p\\|q)$ triggers early retraining alerts ($\\text{PSI} > 0.25$) even weeks before delayed ground-truth labels arrive.',
      },
    ],
    pitfall:
      'Believing "we dropped column A so the model cannot be biased": correlated proxy features reconstruct $A$ easily unless conditional output parity is explicitly audited.',
    representation: VIZ_REPRESENTATION_FALLBACKS.drift_fairness,
  },

  'agentic-retrieval': {
    ahaBridge:
      'Modern AI agents overcome finite context limits by projecting memories and tools onto a unit hypersphere — where one matrix-vector dot product retrieves relevant knowledge and temperature-scaled Softmax routes actions.',
    stepByStep: [
      {
        step: '1. Project onto the unit hypersphere ||û||₂ = 1',
        detail:
          'L2-normalizing embeddings once at index time makes inner product $\\hat{q}^\\top \\hat{m}_i = \\cos\\theta_i$ strictly order-equivalent to Euclidean nearest-neighbor search ($\\|\\hat{q}-\\hat{m}\\|_2^2 = 2 - 2\\hat{q}^\\top\\hat{m}$).',
      },
      {
        step: '2. Fuse semantic cosine match with temporal recency decay',
        detail:
          'Adding $\\beta e^{-\\lambda \\Delta t_i}$ lets fresh state updates outrank stale contradictory memories while allowing timeless high-similarity facts to surface.',
      },
      {
        step: '3. Calibrate deterministic vs. exploratory tool selection via T',
        detail:
          'Routing probabilities $P(\\text{tool}_i) = \\operatorname{softmax}(s_i / T)$ snap deterministically to argmax as $T \\to 0.1$ or sample diverse candidate plans when $T \\ge 0.8$.',
      },
    ],
    pitfall:
      'Mixing embeddings from two different encoder versions or skipping L2 normalization before `IndexFlatIP`, silently corrupting retrieval rankings.',
    representation: VIZ_REPRESENTATION_FALLBACKS.dot,
  },
};

export function getDeepDiveForConcept(concept: Concept): ConceptDeepDive {
  if (concept.deepDive) return concept.deepDive;
  if (CONCEPT_DEEP_DIVES[concept.id]) return CONCEPT_DEEP_DIVES[concept.id];

  const fallbackRep =
    VIZ_REPRESENTATION_FALLBACKS[concept.vizType] ?? VIZ_REPRESENTATION_FALLBACKS.gd;

  return {
    ahaBridge: `${concept.title} turns abstract mathematical structure (${concept.domain}) directly into an executable mechanism inside modern ML pipelines.`,
    stepByStep: [
      {
        step: `1. Core structure: ${concept.coreConcepts[0]?.title ?? 'Mathematical Rule'}`,
        detail: concept.coreConcepts[0]?.desc ?? concept.explanations.intuition,
      },
      {
        step: `2. Scaling behavior: ${concept.coreConcepts[1]?.title ?? 'Invariants & Bounds'}`,
        detail: concept.coreConcepts[1]?.desc ?? concept.explanations.balanced,
      },
      {
        step: `3. Production execution: ${concept.coreConcepts[2]?.title ?? 'ML Integration'}`,
        detail: concept.coreConcepts[2]?.desc ?? concept.explanations.exam,
      },
    ],
    pitfall:
      concept.codeNotes ||
      'Verify tensor shapes, normalization assumptions, and stability bounds before scaling to batched data.',
    representation: fallbackRep,
  };
}
