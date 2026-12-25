import type { Concept } from '@/lib/types';

export const SEM7_CONCEPTS: Concept[] = [
  {
    id: 'shapley-xai',
    sem: 7,
    col: 5,
    track: 'Sem 7 · Explainable AI',
    domain: 'ML & Deep Learning',
    category: 'AI & ML',
    title: 'Shapley Values & Integrated Gradients',
    summary:
      'Fairly assign credit to each input feature by averaging marginal contributions across coalitions or integrating gradients from a baseline.',
    whereUsed:
      'Used in tabular credit/medical risk audits (SHAP), tree explainers, and neural attribution pipelines (Integrated Gradients, Grad-CAM, LIME).',
    whyUsed:
      'Raw model weights fail on correlated features and non-linear deep networks; Shapley axioms guarantee local accuracy, missingness, and consistency.',
    prereqs: ['chain-rule', 'gradient', 'bayes'],
    vizType: 'shapley',
    supports3D: false,
    requiresNumPyXRay: true,
    libraryShortcut: {
      call: 'shap.Explainer(model)(X) / captum.IntegratedGradients(model).attribute(x)',
      hides:
        'Perturbs feature subsets or interpolates paths from a baseline, computes marginal prediction deltas, and enforces that all feature attributions sum exactly to f(x) - f(baseline).',
      underTheHood:
        'SHAP averages marginal changes across feature permutations; Integrated Gradients approximates the path integral with a Riemann sum of gradients.',
    },
    coreConcepts: [
      {
        title: 'Marginal Coalition Contribution',
        desc: 'Measure how much adding feature $i$ changes the model output $f(S \\cup \\{i\\}) - f(S)$ across subsets $S$.',
        codeLines: [4, 5, 6],
      },
      {
        title: 'Efficiency Axiom (Additivity)',
        desc: 'All feature attributions sum exactly to the prediction gap: $\\sum_i \\phi_i = f(x) - \\mathbb{E}[f(X)]$.',
        codeLines: [7, 8],
      },
      {
        title: 'Integrated Gradients Path',
        desc: 'Accumulate $\\frac{\\partial f}{\\partial x_i}$ along a straight line from baseline $x^{\\prime}$ to input $x$ to avoid saturated zero-gradient traps.',
        codeLines: [10, 11, 12, 13],
      },
    ],
    mathLatex:
      '\\phi_i(f) = \\sum_{S \\subseteq N \\setminus \\{i\\}} \\frac{|S|!(|N|-|S|-1)!}{|N|!} \\bigl[f(S \\cup \\{i\\}) - f(S)\\bigr]',
    mlLatex:
      '\\operatorname{IG}_i(x) = (x_i - x_i^{\\prime}) \\int_{0}^{1} \\frac{\\partial F\\bigl(x^{\\prime} + \\alpha(x - x^{\\prime})\\bigr)}{\\partial x_i}\\, d\\alpha',
    symbols: [
      {
        symbol: '\\phi_i',
        name: 'Shapley Attribution',
        layman: 'Fair credit assigned to feature i for pushing the prediction away from the baseline.',
      },
      {
        symbol: 'S',
        name: 'Feature Coalition',
        layman: 'A subset of other features already present before feature i is added.',
      },
      {
        symbol: 'x^{\\prime}',
        name: 'Reference Baseline',
        layman: 'Neutral starting point (e.g., all zeros or dataset mean) representing missing signal.',
      },
      {
        symbol: '\\alpha',
        name: 'Interpolation Scalar',
        layman: 'Moves smoothly from 0 (baseline) to 1 (actual input) along the path integral.',
      },
    ],
    explanations: {
      intuition:
        'Imagine three features teaming up to approve or deny a loan. Shapley values test every possible order in which features arrive and average each feature’s marginal impact, while Integrated Gradients walks smoothly from a neutral baseline to your input and sums the slope along the path.',
      balanced:
        'Shapley values uniquely satisfy efficiency ($\\sum \\phi_i = f(x) - f(\\emptyset)$), symmetry, dummy, and additivity. Because exact coalitions scale as $O(2^d)$, practical ML uses TreeSHAP, KernelSHAP, or path-based Integrated Gradients ($m$-step Riemann sums) for differentiable neural networks.',
      exam:
        'Exact Shapley weighting is $\\frac{|S|!(d - |S| - 1)!}{d!}$. Integrated Gradients satisfies Completeness ($\\sum_i \\operatorname{IG}_i(x) = F(x) - F(x^{\\prime})$) and Implementation Invariance, fixing raw gradient saturation where $\\partial F/\\partial x_i \\approx 0$ at $x$.',
    },
    code: `import numpy as np

# 1. Exact marginal credit for 2-feature linear/interaction model
def model(x1, x2): return 2.0 * x1 + 3.0 * x2 + 1.5 * x1 * x2
base = model(0.0, 0.0)
phi_1 = 0.5 * ((model(1, 0) - base) + (model(1, 1) - model(0, 1)))
phi_2 = 0.5 * ((model(0, 1) - base) + (model(1, 1) - model(1, 0)))
assert np.isclose(phi_1 + phi_2, model(1, 1) - base)

# 2. Integrated Gradients via Riemann sum (m=50 steps)
x, x0 = np.array([1.0, 1.0]), np.array([0.0, 0.0])
alphas = np.linspace(0.0, 1.0, 50)
grads = np.array([[2.0 + 1.5 * (a * x[1]), 3.0 + 1.5 * (a * x[0])] for a in alphas])
ig = (x - x0) * grads.mean(axis=0)`,
    codeNotes:
      'Both exact Shapley values and Integrated Gradients satisfy completeness: the attributions sum directly to f(x) - f(baseline).',
    practice: {
      prompt:
        'Suppose a neural network output saturates at input $x$ so $\\nabla_x F(x) \\approx 0$, yet $F(x) - F(x^{\\prime}) = 0.9$. Why does plain Gradient $\\times$ Input fail while Integrated Gradients still assigns credit?',
      hints: [
        'Hint 1 (Nudge): Look at where plain Gradient × Input evaluates the derivative — only at the single endpoint $x$.',
        'Hint 2 (Setup): Compare $\\frac{\\partial F}{\\partial x}(x)$ at one saturated point versus averaging $\\frac{\\partial F}{\\partial x}(x^{\\prime} + \\alpha(x - x^{\\prime}))$ for $\\alpha \\in [0, 1]$.',
        'Hint 3 (Walkthrough): Even if the curve is flat at $x$, it had non-zero slope along the path from $x^{\\prime}$ to $x$. Integrating captures that entire climb so $\\sum \\operatorname{IG}_i(x) = 0.9$.',
      ],
      answer:
        'Plain Gradient × Input only inspects the derivative at the saturated endpoint $x$ where slope is near zero, falsely attributing zero importance. Integrated Gradients averages derivatives across the whole path from baseline $x^{\\prime}$ to $x$, capturing the non-zero slope region and preserving completeness ($\\sum \\operatorname{IG}_i = 0.9$).',
    },
    resources: [
      {
        type: 'Book',
        source: 'Interpretable Machine Learning (Christoph Molnar)',
        ref: 'Ch. 9.5–9.6 — Shapley Values & SHAP',
        focus: 'Coalition intuition, efficiency axiom, and practical SHAP pitfalls.',
        url: 'https://christophm.github.io/interpretable-ml-book/shapley.html',
      },
      {
        type: 'Book',
        source: 'Axiomatic Attribution for Deep Networks (Sundararajan et al.)',
        ref: 'Integrated Gradients Paper (ICML)',
        focus: 'Completeness, sensitivity, and Riemann-sum path approximation.',
        url: 'https://arxiv.org/abs/1703.01365',
      },
    ],
    quiz: [
      {
        q: 'What must the sum of all Shapley values $\\sum_{i=1}^d \\phi_i$ equal for a prediction $f(x)$?',
        opts: [
          'The prediction difference $f(x) - \\mathbb{E}[f(X)]$',
          'Always $1.0$ like a Softmax distribution',
          'The $L_2$ norm of the model weights $\\|w\\|_2$',
          'The training cross-entropy loss of sample $x$',
        ],
        ans: 0,
        rootId: 'bayes',
        explain:
          'By the efficiency axiom, feature attributions partition the exact gap between the baseline expectation $\\mathbb{E}[f(X)]$ and $f(x)$.',
        probableAssumption:
          'Confusing additive feature attributions with normalized probabilities.',
      },
      {
        q: 'Why does Integrated Gradients sample points along $x^{\\prime} + \\alpha(x - x^{\\prime})$ instead of only differentiating at $x$?',
        opts: [
          'To capture non-zero slopes before an activation or model output saturates at $x$',
          'Because neural networks cannot compute gradients at $\\alpha = 1$',
          'To eliminate the need for a reference baseline $x^{\\prime}$',
          'To make gradients independent of feature scaling',
        ],
        ans: 0,
        rootId: 'chain-rule',
        explain:
          'Local gradients vanish in saturated regions; path integration accumulates sensitivity across the full transition from baseline to input.',
        probableAssumption:
          'Assuming local derivative at the final point reflects cumulative contribution.',
      },
      {
        q: 'Why is exact Shapley computation expensive for high-dimensional models with $d$ features?',
        opts: [
          'Evaluating every subset coalition requires $O(2^d)$ model evaluations',
          'It requires inverting a $d \\times d$ Hessian matrix at every layer',
          'It only works when all features are strictly Gaussian',
          'It requires retraining the neural network once per sample',
        ],
        ans: 0,
        rootId: 'gradient',
        explain:
          'There are $2^d$ subsets of $d$ features, which is why sampling (KernelSHAP) or tree-structure exploits (TreeSHAP) are used in practice.',
        probableAssumption:
          'Underestimating the combinatorial growth of feature subsets.',
      },
    ],
  },
  {
    id: 'rl-bellman',
    sem: 7,
    col: 5,
    track: 'Sem 7 · Planning & Control',
    domain: 'Optimization',
    category: 'AI & ML',
    title: 'Reinforcement Learning & Bellman Optimization',
    summary:
      'Optimize sequential decisions under uncertainty by decomposing long-term discounted return into immediate reward plus future value.',
    whereUsed:
      'Powers autonomous vehicle trajectory planning, robotics control, game-playing policies, and RLHF / policy alignment for LLMs.',
    whyUsed:
      'Greedy immediate-reward maximization fails when actions shift future states; Bellman fixed-point equations turn multi-step horizons into tractable recursive updates.',
    prereqs: ['random-vars', 'grad-descent', 'bayes'],
    vizType: 'rl_bellman',
    supports3D: false,
    requiresNumPyXRay: true,
    libraryShortcut: {
      call: 'stable_baselines3.PPO(...).learn() / Q-learning Bellman update',
      hides:
        'Bootstraps future value estimates via the Bellman operator, discounts delayed rewards by γ^t, and minimizes Temporal-Difference (TD) error.',
      underTheHood:
        'Each step moves Q(s, a) toward the bootstrapped target r + γ max_{a\'} Q(s\', a\') using learning rate α.',
    },
    coreConcepts: [
      {
        title: 'Discounted Return $G_t$',
        desc: 'Weight future rewards geometrically by $\\gamma^k$ with $0 \\le \\gamma < 1$ so infinite horizons converge.',
        codeLines: [3, 4],
      },
      {
        title: 'Bellman Optimality Backup',
        desc: 'Decompose optimal value into immediate reward plus best discounted next-state value: $Q^*(s,a) = r + \\gamma \\max_{a^{\\prime}} Q^*(s^{\\prime}, a^{\\prime})$.',
        codeLines: [7, 8, 9],
      },
      {
        title: 'Temporal-Difference (TD) Error',
        desc: 'Update estimates online without waiting for an episode to end using $\\delta = r + \\gamma \\max Q(s^{\\prime}, a^{\\prime}) - Q(s, a)$.',
        codeLines: [11, 12],
      },
    ],
    mathLatex: 'G_t = \\sum_{k=0}^{\\infty} \\gamma^k R_{t+k+1}, \\quad 0 \\le \\gamma < 1',
    mlLatex:
      'Q(s,a) \\leftarrow Q(s,a) + \\alpha \\Bigl[r + \\gamma \\max_{a^{\\prime}} Q(s^{\\prime}, a^{\\prime}) - Q(s,a)\\Bigr]',
    symbols: [
      {
        symbol: '\\gamma',
        name: 'Discount Factor',
        layman: 'Controls patience: 0 cares only about immediate reward; near 1 values far-future outcomes.',
      },
      {
        symbol: 'Q(s,a)',
        name: 'Action-Value Function',
        layman: 'Expected total discounted reward if you take action a in state s and act optimally afterward.',
      },
      {
        symbol: '\\alpha',
        name: 'TD Step Size',
        layman: 'How strongly each new reward sample overwrites the old Q estimate.',
      },
      {
        symbol: '\\delta',
        name: 'TD Error',
        layman: 'Surprise between what you got (reward + next estimate) and what you previously predicted.',
      },
    ],
    explanations: {
      intuition:
        'Instead of searching every possible future move to the end of time, Bellman’s principle says the value of being here equals what you earn right now plus the discounted value of the best next state you land in.',
      balanced:
        'In a Markov Decision Process $(S, A, P, R, \\gamma)$, the Bellman optimality operator $\\mathcal{T}^*$ is a $\\gamma$-contraction in $L_\\infty$ norm, guaranteeing a unique fixed point $Q^*$. Q-learning approximates this fixed point online using stochastic TD updates.',
      exam:
        'Because $\\|\\mathcal{T}^* Q_1 - \\mathcal{T}^* Q_2\\|_\\infty \\le \\gamma \\|Q_1 - Q_2\\|_\\infty$ for $\\gamma \\in [0, 1)$, Banach’s fixed-point theorem guarantees value iteration converges geometrically at rate $O(\\gamma^k)$.',
    },
    code: `import numpy as np

# 1. Discounted return on a 4-step trajectory
rewards = np.array([0.0, 0.0, 1.0, 10.0])
gamma, alpha = 0.9, 0.25

# 2. Value iteration on a 4-state chain (states 0..3, goal at 3)
V = np.zeros(4)
for _ in range(25):
    V[:3] = np.maximum(0.0, rewards[:3] + gamma * V[1:])

# 3. Single Q-learning TD update step
Q_sa, r, max_Q_next = 1.2, 0.0, 8.5
td_error = (r + gamma * max_Q_next) - Q_sa
Q_sa = Q_sa + alpha * td_error`,
    codeNotes:
      'Setting γ too close to 1 slows contraction and amplifies bootstrapping variance; setting γ near 0 makes the agent short-sighted.',
    practice: {
      prompt:
        'In a 5-step corridor where a $+10$ reward sits at the end and every intermediate step has reward $0$, what happens to the value of the starting state $V(s_0)$ as $\\gamma$ drops from $0.95$ to $0.30$?',
      hints: [
        'Hint 1 (Nudge): Compute the discounted return at step 0: $G_0 = \\gamma^4 \\cdot 10$.',
        'Hint 2 (Setup): Plug in $0.95^4 \\approx 0.815$ versus $0.30^4 = 0.0081$.',
        'Hint 3 (Walkthrough): At $\\gamma = 0.95$, $V(s_0) \\approx 8.15$ (strong long-horizon signal). At $\\gamma = 0.30$, $V(s_0) \\approx 0.081$, so distant goals nearly vanish compared to tiny immediate rewards.',
      ],
      answer:
        'The discounted value shrinks exponentially with horizon length: $V(s_0) = \\gamma^4 \\cdot 10$ falls from $\\approx 8.15$ at $\\gamma=0.95$ down to $0.081$ at $\\gamma=0.30$, making the agent myopic.',
    },
    resources: [
      {
        type: 'Book',
        source: 'Reinforcement Learning: An Introduction (Sutton & Barto)',
        ref: 'Ch. 3–4 — Finite MDPs & Dynamic Programming',
        focus: 'Bellman expectation/optimality equations and contraction intuition.',
        url: 'http://incompleteideas.net/book/the-book-2nd.html',
      },
      {
        type: 'Book',
        source: 'Spinning Up in Deep RL (OpenAI)',
        ref: 'Key Concepts in RL',
        focus: 'Policies, value functions, returns, and Bellman backups with code.',
        url: 'https://spinningup.openai.com/en/latest/spinningup/rl_intro.html',
      },
    ],
    quiz: [
      {
        q: 'Why must the discount factor $\\gamma$ satisfy $0 \\le \\gamma < 1$ for infinite-horizon MDPs?',
        opts: [
          'It guarantees the discounted return series converges and the Bellman operator is a contraction',
          'It forces all immediate rewards to be negative',
          'It prevents exploration during Q-learning',
          'It turns non-Markov environments into deterministic linear regressions',
        ],
        ans: 0,
        rootId: 'random-vars',
        explain:
          'For bounded rewards $|R_t| \\le R_{\\max}$, $\\sum \\gamma^k R_{\\max} = R_{\\max}/(1-\\gamma)$ is finite and Bellman backups converge to a unique fixed point.',
        probableAssumption:
          'Treating γ as a learning rate instead of a horizon-weighting factor.',
      },
      {
        q: 'In Q-learning, what does the Temporal-Difference error $\\delta = r + \\gamma \\max_{a^{\\prime}} Q(s^{\\prime}, a^{\\prime}) - Q(s,a)$ measure?',
        opts: [
          'The gap between the new bootstrapped target estimate and the current Q-value prediction',
          'The Euclidean distance between two state vectors',
          'The number of episodes left until convergence',
          'The entropy of the environment transition matrix',
        ],
        ans: 0,
        rootId: 'grad-descent',
        explain:
          'TD error acts like a gradient-like residual pulling $Q(s,a)$ toward the Bellman target.',
        probableAssumption:
          'Confusing TD bootstrapping error with supervised label cross-entropy.',
      },
      {
        q: 'What happens if an agent uses $\\gamma = 0$?',
        opts: [
          'It only maximizes immediate single-step reward and ignores all future consequences',
          'It weights every future step equally forever',
          'It memorizes the full transition matrix in one step',
          'Its TD target diverges to infinity',
        ],
        ans: 0,
        rootId: 'bayes',
        explain:
          'When $\\gamma = 0$, the term $\\gamma \\max Q(s^{\\prime}, a^{\\prime})$ disappears, reducing optimization to greedy myopic selection.',
        probableAssumption:
          'Mixing up γ = 0 (myopic) with γ → 1 (far-sighted).',
      },
    ],
  },
  {
    id: 'fairness-drift',
    sem: 7,
    col: 5,
    track: 'Sem 7 · Ethical AI & Stream Analytics',
    domain: 'Probability & Info Theory',
    category: 'AI & ML',
    title: 'Fairness, Calibration & Stream Drift Metrics',
    summary:
      'Audit deployed models quantitatively using conditional probability parity gaps and windowed distribution divergence on live data streams.',
    whereUsed:
      'Used in responsible AI bias audits (Fairlearn, AIF360) and production streaming monitors detecting covariate shift and calibration decay.',
    whyUsed:
      'High overall accuracy masks disparate error rates across demographic groups and fails silently when live streaming inputs drift away from training distributions.',
    prereqs: ['bayes', 'info-theory', 'random-vars'],
    vizType: 'drift_fairness',
    supports3D: false,
    requiresNumPyXRay: true,
    libraryShortcut: {
      call: 'fairlearn.metrics.demographic_parity_difference / scipy.stats.entropy(p, q)',
      hides:
        'Slices confusion matrices by protected group A to compare conditional rates and computes binned KL/PSI divergence between training and live stream histograms.',
      underTheHood:
        'Fairness audits test conditional probability equalities; drift monitors track symmetric divergence (PSI / JS) across sliding time windows.',
    },
    coreConcepts: [
      {
        title: 'Demographic Parity Gap',
        desc: 'Compare positive prediction rates across groups: $\\Delta_{\\text{DP}} = |P(\\hat{Y}=1 \\mid A=0) - P(\\hat{Y}=1 \\mid A=1)|$.',
        codeLines: [4, 5],
      },
      {
        title: 'Equalized Odds (TPR / FPR Parity)',
        desc: 'Condition on true label $Y$ so true-positive and false-positive rates match across groups: $P(\\hat{Y}=1 \\mid Y=y, A=0) = P(\\hat{Y}=1 \\mid Y=y, A=1)$.',
        codeLines: [7, 8],
      },
      {
        title: 'Population Stability Index (Stream Drift)',
        desc: 'Track symmetric log-ratio shift between reference bin probabilities $p_i$ and live window $q_i$: $\\text{PSI} = \\sum_i (q_i - p_i) \\ln(q_i / p_i)$.',
        codeLines: [10, 11, 12],
      },
    ],
    mathLatex:
      '\\Delta_{\\text{DP}} = \\bigl|P(\\hat{Y}=1 \\mid A=0) - P(\\hat{Y}=1 \\mid A=1)\\bigr|',
    mlLatex:
      '\\text{PSI}(p, q) = \\sum_{i=1}^{B} (q_i - p_i) \\ln\\!\\left(\\frac{q_i}{p_i}\\right) = D_{\\text{KL}}(q \\| p) + D_{\\text{KL}}(p \\| q)',
    symbols: [
      {
        symbol: 'A',
        name: 'Sensitive Attribute',
        layman: 'Group indicator (e.g., demographic cohort) across which parity is audited.',
      },
      {
        symbol: '\\hat{Y}',
        name: 'Model Decision',
        layman: 'Binary prediction (such as approved vs. rejected) after applying threshold τ.',
      },
      {
        symbol: '\\text{PSI}',
        name: 'Population Stability Index',
        layman: 'Symmetric drift score: < 0.10 stable, 0.10–0.25 moderate shift, > 0.25 major drift.',
      },
      {
        symbol: 'p_i, q_i',
        name: 'Reference vs. Live Window Bins',
        layman: 'Histogram share of samples falling in bin i during training (p) vs. live stream (q).',
      },
    ],
    explanations: {
      intuition:
        'A model can score 92% accuracy overall while failing one group twice as often, or quietly degrade when live user traffic shifts. Conditional probabilities expose group error gaps, and comparing reference vs. live histograms catches drift before accuracy collapses.',
      balanced:
        'Demographic Parity ignores true labels $Y$, whereas Equalized Odds matches both TPR and FPR across groups—an important impossibility theorem shows Calibration and Equalized Odds cannot both hold simultaneously when base rates differ. For streaming data, $\\text{PSI} = D_{\\text{KL}}(q\\|p) + D_{\\text{KL}}(p\\|q)$ measures bidirectional distribution shift.',
      exam:
        'Notice that $\\text{PSI}(p, q) \\ge 0$ with equality iff $p = q$ (by Gibbs’ inequality applied to both KL terms). Under unequal group base rates $P(Y=1\\mid A=0) \\neq P(Y=1\\mid A=1)$, Bayes’ rule proves perfect calibration and equalized odds are mathematically incompatible except for a perfect classifier.',
    },
    code: `import numpy as np

# 1. Group fairness audit (positive rates & TPRs)
p_hat_a0, p_hat_a1 = 0.68, 0.44
dp_gap = abs(p_hat_a0 - p_hat_a1)

tpr_a0, tpr_a1 = 0.85, 0.71
eo_tpr_gap = abs(tpr_a0 - tpr_a1)

# 2. Streaming covariate drift via Population Stability Index (PSI)
p_ref = np.array([0.20, 0.35, 0.30, 0.15])
q_live = np.array([0.08, 0.22, 0.40, 0.30])
psi = np.sum((q_live - p_ref) * np.log((q_live + 1e-9) / (p_ref + 1e-9)))`,
    codeNotes:
      'Always add a small ε guard (1e-9) inside log ratios so empty streaming bins never produce NaN or infinity alerts.',
    practice: {
      prompt:
        'Why can a single global decision threshold $\\tau$ produce a large Equalized Odds gap even if the sensitive attribute $A$ was deleted from the input features?',
      hints: [
        'Hint 1 (Nudge): Think about correlated proxy features (like ZIP code or device tier) and differing score distributions across groups.',
        'Hint 2 (Setup): Compare $P(S \\ge \\tau \\mid Y=1, A=0)$ and $P(S \\ge \\tau \\mid Y=1, A=1)$ when score distributions are shifted.',
        'Hint 3 (Walkthrough): Proxy variables reconstruct group signal, and if group score distributions or base rates differ, one threshold cuts different fractions of true positives in each cohort.',
      ],
      answer:
        'Removing column A ("fairness through unawareness") fails because correlated proxy features preserve group structure, and shifted conditional score distributions cause a single global threshold τ to yield different TPR and FPR across cohorts.',
    },
    resources: [
      {
        type: 'Book',
        source: 'Fairness and Machine Learning (Barocas, Hardt & Narayanan)',
        ref: 'Ch. 3 — Classification Criteria & Impossibility',
        focus: 'Independence, separation (equalized odds), sufficiency (calibration), and trade-offs.',
        url: 'https://fairmlbook.org/classification.html',
      },
      {
        type: 'Book',
        source: 'Fairlearn User Guide',
        ref: 'Metrics & Assessment',
        focus: 'Practical computation of demographic parity and equalized odds gaps.',
        url: 'https://fairlearn.org/main/user_guide/assessment/common_fairness_metrics.html',
      },
    ],
    quiz: [
      {
        q: 'What mathematical property distinguishes Equalized Odds from Demographic Parity?',
        opts: [
          'Equalized Odds conditions on the true label $Y$ to match TPR and FPR across groups',
          'Equalized Odds ignores ground-truth labels entirely',
          'Demographic Parity requires identical feature variances across groups',
          'Equalized Odds forces every group to have $50\\%$ positive predictions',
        ],
        ans: 0,
        rootId: 'bayes',
        explain:
          'Demographic Parity compares $P(\\hat{Y}=1 \\mid A)$, while Equalized Odds checks $P(\\hat{Y}=1 \\mid Y=y, A)$ for both $y=0$ and $y=1$.',
        probableAssumption:
          'Equating raw selection rates with equal error rates across cohorts.',
      },
      {
        q: 'How is the Population Stability Index $\\text{PSI}(p, q)$ related to KL Divergence?',
        opts: [
          'It equals the symmetric sum $D_{\\text{KL}}(q \\| p) + D_{\\text{KL}}(p \\| q)$',
          'It is the squared Euclidean norm $\\|p - q\\|_2^2$',
          'It equals the negative Shannon entropy $-H(p)$',
          'It can take negative values whenever variance decreases',
        ],
        ans: 0,
        rootId: 'info-theory',
        explain:
          'Expanding $(q_i - p_i)\\ln(q_i/p_i) = q_i\\ln(q_i/p_i) + p_i\\ln(p_i/q_i)$ directly yields $D_{\\text{KL}}(q\\|p) + D_{\\text{KL}}(p\\|q) \\ge 0$.',
        probableAssumption:
          'Treating PSI as an asymmetric divergence or signed difference.',
      },
      {
        q: 'Why does simply dropping a protected attribute column fail to guarantee fairness?',
        opts: [
          'Other features act as correlated proxies that encode group membership',
          'Gradient descent cannot converge without all columns',
          'Bayes’ theorem requires every feature to be binary',
          'Removing a column always increases calibration error to 100%',
        ],
        ans: 0,
        rootId: 'random-vars',
        explain:
          'Correlated variables carry mutual information with $A$, so models recover group differences implicitly.',
        probableAssumption:
          'Assuming statistical independence simply because one column is omitted.',
      },
    ],
  },
  {
    id: 'agentic-retrieval',
    sem: 7,
    col: 5,
    track: 'Sem 7 · Agentic AI',
    domain: 'ML & Deep Learning',
    category: 'AI & ML',
    title: 'Agentic Memory & Vector Retrieval',
    summary:
      'Retrieve relevant episodic/semantic memories via normalized cosine similarity and score tool-selection policies with temperature-scaled softmax.',
    whereUsed:
      'Core math inside Retrieval-Augmented Generation (RAG), episodic agent memory banks, semantic tool routers, and multi-agent context managers.',
    whyUsed:
      'Context windows are finite and raw dot products bias toward high-norm vectors; unit-normalized inner products + calibrated softmax rank memories and tools reliably.',
    prereqs: ['dot-product', 'softmax', 'self-attention'],
    vizType: 'dot',
    supports3D: true,
    requiresNumPyXRay: true,
    libraryShortcut: {
      call: 'faiss.IndexFlatIP(d).search(q_norm, k) / tool_probs = softmax(scores / T)',
      hides:
        'L2-normalizes query and memory embeddings onto the unit hypersphere, computes batched dot products for cosine similarity, and ranks top-k memories or tool logits.',
      underTheHood:
        'Unit normalization turns inner-product search into exact cosine similarity, while temperature T controls deterministic vs. exploratory tool selection.',
    },
    coreConcepts: [
      {
        title: 'L2-Normalized Cosine Retrieval',
        desc: 'Divide embeddings by their Euclidean norm so inner products compare pure semantic direction: $\\cos(\\theta) = \\hat{q}^\\top \\hat{m}_i$.',
        codeLines: [4, 5, 6],
      },
      {
        title: 'Recency-Weighted Memory Score',
        desc: 'Combine semantic relevance with exponential time decay $\\text{score}_i = \\hat{q}^\\top \\hat{m}_i + \\beta e^{-\\lambda \\Delta t_i}$.',
        codeLines: [8, 9],
      },
      {
        title: 'Temperature-Scaled Tool Routing',
        desc: 'Convert similarity scores into tool-selection probabilities $p_i = \\softmax(s_i / T)$ where low $T$ sharpens argmax routing.',
        codeLines: [11, 12],
      },
    ],
    mathLatex:
      '\\operatorname{sim}(q, m_i) = \\frac{q^\\top m_i}{\\|q\\|_2 \\|m_i\\|_2}, \\quad \\hat{u} = \\frac{u}{\\|u\\|_2}',
    mlLatex:
      'P(\\text{tool}_i \\mid q) = \\frac{\\exp\\!\\bigl((\\hat{q}^\\top \\hat{m}_i + \\beta e^{-\\lambda \\Delta t_i}) / T\\bigr)}{\\sum_j \\exp\\!\\bigl((\\hat{q}^\\top \\hat{m}_j + \\beta e^{-\\lambda \\Delta t_j}) / T\\bigr)}',
    symbols: [
      {
        symbol: '\\hat{q}, \\hat{m}_i',
        name: 'Unit-Normalized Embeddings',
        layman: 'Query and memory vectors scaled to length 1 so magnitude cannot skew similarity.',
      },
      {
        symbol: '\\lambda',
        name: 'Recency Decay Rate',
        layman: 'Controls how quickly older episodic memories fade relative to recent turns.',
      },
      {
        symbol: 'T',
        name: 'Routing Temperature',
        layman: 'Low T picks the single highest-scoring tool sharply; high T spreads probability across alternatives.',
      },
    ],
    explanations: {
      intuition:
        'An AI agent stores memories and tool descriptions as arrows in high-dimensional space. Normalizing their lengths lets a single dot product find the closest direction, and adding a recency boost keeps recent conversation turns near the top.',
      balanced:
        'Vector stores like FAISS or pgvector retrieve top-$k$ memories via exact or approximate inner product on $L_2$-normalized embeddings ($\\|\\hat{q}-\\hat{m}\\|_2^2 = 2 - 2\\hat{q}^\\top\\hat{m}$). Combining semantic cosine similarity with exponential recency decay and temperature-scaled Softmax creates controllable retrieval and tool routing.',
      exam:
        'For unit vectors $\\|\\hat{q}\\|_2 = \\|\\hat{m}\\|_2 = 1$, minimizing Euclidean distance $\\|\\hat{q} - \\hat{m}\\|_2^2 = 2(1 - \\hat{q}^\\top \\hat{m})$ is strictly order-equivalent to maximizing cosine similarity $\\hat{q}^\\top \\hat{m}$.',
    },
    code: `import numpy as np

# 1. Unit-normalize query and memory bank for cosine search
q = np.array([0.8, 0.6, 0.2])
M = np.array([[0.9, 0.5, 0.1], [-0.4, 0.8, 0.3], [0.7, 0.7, 0.1]])
q_hat = q / np.linalg.norm(q)
M_hat = M / np.linalg.norm(M, axis=1, keepdims=True)
cos_sim = M_hat @ q_hat

# 2. Blend semantic match with exponential recency decay
age_hours = np.array([12.0, 0.5, 2.0])
scores = cos_sim + 0.25 * np.exp(-0.2 * age_hours)

# 3. Temperature-scaled tool/memory routing probabilities
T = 0.2
probs = np.exp((scores - scores.max()) / T); probs /= probs.sum()`,
    codeNotes:
      'Normalizing once at index time reduces cosine retrieval to a single BLAS matrix-vector product M_hat @ q_hat.',
    practice: {
      prompt:
        'Why do production vector indexes normalize embeddings to $\\|\\hat{u}\\|_2 = 1$ before computing inner products, and how does lowering temperature $T$ from $1.0$ to $0.1$ change tool routing?',
      hints: [
        'Hint 1 (Nudge): Recall $q^\\top m = \\|q\\|_2 \\|m\\|_2 \\cos\\theta$. What happens if one irrelevant memory has 5x larger norm?',
        'Hint 2 (Setup): With unit norms, $q^\\top m = \\cos\\theta$ cleanly. In $\\softmax(s/T)$, dividing by $T=0.1$ multiplies score gaps by 10.',
        'Hint 3 (Walkthrough): Normalization stops long-magnitude vectors from dominating similarity search, and lowering $T$ amplifies the gap between the top score and runners-up, making tool selection nearly deterministic.',
      ],
      answer:
        'Unit normalization removes vector magnitude bias so retrieval depends strictly on semantic angle ($\\cos\\theta$). Lowering temperature $T$ scales logit differences by $1/T$, concentrating probability mass onto the top-scoring tool.',
    },
    resources: [
      {
        type: 'Book',
        source: 'Speech and Language Processing (Jurafsky & Martin)',
        ref: 'Ch. 6 — Vector Semantics and Embeddings',
        focus: 'Cosine similarity, dot products, and geometric meaning in embedding spaces.',
        url: 'https://web.stanford.edu/~jurafsky/slp3/6.pdf',
      },
      {
        type: 'Book',
        source: 'Generative Agents (Park et al., Stanford)',
        ref: 'Memory Stream: Recency, Importance & Relevance',
        focus: 'Mathematical scoring function blending cosine relevance and exponential decay.',
        url: 'https://arxiv.org/abs/2304.03442',
      },
    ],
    quiz: [
      {
        q: 'For unit-length embeddings $\\|\\hat{q}\\|_2 = \\|\\hat{m}\\|_2 = 1$, how does squared Euclidean distance $\\|\\hat{q} - \\hat{m}\\|_2^2$ relate to cosine similarity?',
        opts: [
          '$\\|\\hat{q} - \\hat{m}\\|_2^2 = 2 - 2(\\hat{q}^\\top \\hat{m})$, so maximizing cosine equals minimizing Euclidean distance',
          'They are unrelated unless vectors are strictly non-negative',
          'Euclidean distance is always zero for unit vectors',
          'Cosine similarity equals the square of the Euclidean norm',
        ],
        ans: 0,
        rootId: 'dot-product',
        explain:
          'Expanding $\\|\\hat{q}-\\hat{m}\\|_2^2 = \\|\\hat{q}\\|_2^2 + \\|\\hat{m}\\|_2^2 - 2\\hat{q}^\\top\\hat{m} = 2 - 2\\cos\\theta$.',
        probableAssumption:
          'Treating Euclidean and cosine ranking as different even after L2 normalization.',
      },
      {
        q: 'Why does an agentic memory retriever multiply semantic similarity with an exponential decay term $e^{-\\lambda \\Delta t}$?',
        opts: [
          'To prioritize recent relevant turns over stale memories when context budget is tight',
          'To force all cosine similarities to become negative',
          'To convert dot products into orthogonal matrices',
          'To increase the dimension of the embedding space',
        ],
        ans: 0,
        rootId: 'self-attention',
        explain:
          'Exponential recency decay smoothly down-weights older memories while allowing highly relevant long-term facts to still surface.',
        probableAssumption:
          'Assuming semantic similarity alone resolves temporal contradictions in multi-turn memory.',
      },
      {
        q: 'What happens to tool routing probabilities $P(\\text{tool}_i) = \\softmax(s_i / T)$ as $T \\to 0^+$?',
        opts: [
          'Probability concentrates sharply onto the single highest-scoring tool (approaching argmax)',
          'All tools become equally likely (uniform distribution)',
          'All probabilities collapse to zero',
          'The scores reverse order',
        ],
        ans: 0,
        rootId: 'softmax',
        explain:
          'Dividing by a tiny $T$ magnifies logit gaps inside $\\exp(s_i / T)$, making selection near-deterministic.',
        probableAssumption:
          'Reversing the roles of low temperature (sharp) and high temperature (flat).',
      },
    ],
  },
];
