import type { LibraryShortcut, VizType } from '@/lib/types';

export interface ConceptBridgeEnrichment {
  track: string;
  vizType: VizType;
  supports3D?: boolean;
  whereUsed: string;
  whyUsed: string;
  libraryShortcut: LibraryShortcut;
  blockCodeLines?: number[][];
}

export const CONCEPT_ENRICHMENT: Record<string, ConceptBridgeEnrichment> = {
  matrices: {
    track: 'Sem 1 · Linear Algebra Foundations',
    vizType: 'linear_transform',
    supports3D: false,
    whereUsed: 'Every neural network dense layer (`nn.Linear`), embedding lookup, and batched forward/backward tensor pass.',
    whyUsed: 'Loops over individual neurons are orders of magnitude too slow; matrix multiplication packs an entire mini-batch into one vectorized linear transformation.',
    libraryShortcut: {
      call: 'nn.Linear(in_features, out_features)(X)',
      hides: 'Executes batched matrix multiplication X @ W.T + b using optimized BLAS GEMM kernels.',
      underTheHood: 'Each row of W acts as a neuron weight vector dotted with every row of X simultaneously.',
    },
  },
  'chain-rule': {
    track: 'Sem 1 · Calculus Foundations',
    vizType: 'backprop',
    supports3D: false,
    whereUsed: 'Automatic differentiation engines (`loss.backward()`, `jax.grad`, `tf.GradientTape`) across every deep learning architecture.',
    whyUsed: 'Loss depends on early weights through dozens of nested layers; without multiplying local slopes along paths, you could not assign blame to early parameters.',
    libraryShortcut: {
      call: 'loss.backward()',
      hides: 'Walks the computation graph in reverse, multiplying upstream gradients by local derivatives at every node.',
      underTheHood: 'Caches forward activations so each layer computes only its local slope times the incoming gradient.',
    },
  },
  jacobians: {
    track: 'Sem 1 · Multivariable Calculus',
    vizType: 'linear_transform',
    supports3D: false,
    whereUsed: 'Vector-Jacobian Products (VJPs) inside autograd, normalizing flows, and Softmax / LayerNorm backward passes.',
    whyUsed: 'Layers map vectors to vectors; the Jacobian matrix generalizes slope so autograd propagates sensitivities cleanly without materializing huge matrices.',
    libraryShortcut: {
      call: 'torch.autograd.functional.vjp(f, x, v)',
      hides: 'Computes v^T J directly in O(n) memory instead of explicitly building the full m × n Jacobian matrix.',
      underTheHood: 'Each entry J_ij measures how output i reacts to a tiny nudge in input j.',
    },
  },
  eigenvalues: {
    track: 'Sem 1 · Linear Algebra Foundations',
    vizType: 'linear_transform',
    supports3D: true,
    whereUsed: 'PCA covariance decomposition, spectral clustering, Graph Neural Networks, and analyzing exploding/vanishing gradients in RNNs.',
    whyUsed: 'Repeated matrix multiplications amplify directions with |λ| > 1 and crush directions with |λ| < 1; eigenvalues reveal stability and dominant variance directions.',
    libraryShortcut: {
      call: 'np.linalg.eigh(cov_matrix)',
      hides: 'Diagonalizes symmetric covariance matrices into orthogonal principal axes (eigenvectors) and variance magnitudes (eigenvalues).',
      underTheHood: 'Eigenvectors are directions that only stretch or flip under a linear map without rotating off their span.',
    },
  },
  gradient: {
    track: 'Sem 2 · Multivariable Calculus',
    vizType: 'gd',
    supports3D: true,
    whereUsed: 'Every first-order ML optimizer (SGD, Momentum, AdamW) and saliency/attribution maps.',
    whyUsed: 'Random search fails in million-dimensional weight spaces; the negative gradient gives the exact local steepest-descent direction to shrink loss.',
    libraryShortcut: {
      call: 'loss.backward() -> param.grad',
      hides: 'Assembles the vector of partial derivatives ∂L/∂w_i pointing uphill on the loss surface.',
      underTheHood: 'Directional derivative peaks along the unit gradient, so stepping along -∇L reduces loss fastest locally.',
    },
  },
  lagrange: {
    track: 'Sem 2 · Constrained Optimization',
    vizType: 'gd',
    supports3D: true,
    whereUsed: 'Hard/soft-margin SVM dual derivation, L2 weight decay equivalence, and constrained policy updates (TRPO/PPO).',
    whyUsed: 'Real ML objectives must satisfy constraints (margins, norm budgets, simplex probabilities); Lagrange multipliers turn constrained optimization into unconstrained saddle-point math.',
    libraryShortcut: {
      call: 'sklearn.svm.SVC(C=1.0)',
      hides: 'Solves the Lagrangian dual over multipliers α_i where only margin support vectors have α_i > 0.',
      underTheHood: 'At an optimum, the objective gradient aligns parallel to the constraint boundary normal.',
    },
  },
  'matrix-calc': {
    track: 'Sem 2 · Multivariable Calculus',
    vizType: 'backprop',
    supports3D: false,
    whereUsed: 'Deriving vectorized backward passes for linear layers, attention projections, and custom CUDA/Triton kernels.',
    whyUsed: 'Scalar index notation breaks down on 3D/4D tensors; matrix calculus guarantees gradient shapes match parameter shapes automatically.',
    libraryShortcut: {
      call: 'dW = dZ.T @ X; dX = dZ @ W',
      hides: 'Routes transposes and broadcasted bias sums so every gradient matches its parameter tensor shape.',
      underTheHood: 'Checking inner/outer dimensions acts as an immediate sanity proof for backward equations.',
    },
  },
  'dot-product': {
    track: 'Sem 3 · Linear Algebra & Geometry',
    vizType: 'dot',
    supports3D: true,
    whereUsed: 'Linear classifiers, Transformer Q·K attention scores, cosine embedding search, and recommendation matching.',
    whyUsed: 'Measures geometric alignment between feature and weight vectors in one fast scalar multiply-accumulate operation.',
    libraryShortcut: {
      call: 'F.cosine_similarity(a, b) / scores = Q @ K.T',
      hides: 'Sums element-wise products a_i b_i and divides by ||a|| ||b|| to isolate pure angle alignment.',
      underTheHood: 'Positive dot product means aligned (<90°), zero means orthogonal (90°), negative means opposite (>90°).',
    },
  },
  bayes: {
    track: 'Sem 3 · Probability & Statistics',
    vizType: 'distribution',
    supports3D: false,
    whereUsed: 'Naive Bayes classifiers, MAP regularization (L2/L1 priors), Gaussian Processes, and Bayesian uncertainty estimation.',
    whyUsed: 'Updates beliefs coherently as data arrives and explains regularization mathematically as imposing a prior distribution over weights.',
    libraryShortcut: {
      call: 'sklearn.naive_bayes.GaussianNB().predict_proba(X)',
      hides: 'Multiplies prior P(y) by feature likelihood P(x|y) (in log space) and normalizes across classes.',
      underTheHood: 'Gaussian weight prior + MSE likelihood mathematically equals Ridge (L2) regularization.',
    },
  },
  'random-vars': {
    track: 'Sem 3 · Probability & Statistics',
    vizType: 'distribution',
    supports3D: false,
    whereUsed: 'Weight initialization (Xavier/He), BatchNorm/LayerNorm standardization, data noise modeling, and mini-batch gradient variance.',
    whyUsed: 'Real datasets and SGD updates are stochastic; expectation and variance control whether activations stay well-scaled or explode.',
    libraryShortcut: {
      call: 'nn.BatchNorm1d(d) / nn.init.kaiming_normal_(W)',
      hides: 'Centers activations by mean μ and divides by √(σ² + ε) to stabilize variance across layers.',
      underTheHood: 'Scaling weight variance as 1/n_in keeps forward activation variance constant with depth.',
    },
  },
  svd: {
    track: 'Sem 3 · Linear Algebra & Geometry',
    vizType: 'linear_transform',
    supports3D: true,
    whereUsed: 'Low-Rank Adaptation (LoRA) for LLM fine-tuning, collaborative filtering, pseudo-inverses, and latent semantic analysis.',
    whyUsed: 'Unlike eigendecomposition, SVD works on any rectangular matrix and gives the provably best rank-k compression (Eckart-Young theorem).',
    libraryShortcut: {
      call: 'torch.linalg.svd(W, full_matrices=False)',
      hides: 'Factors any m × n matrix into rotate (V^T), stretch (Σ), and rotate (U) so small singular values can be truncated.',
      underTheHood: 'Keeping top-r singular values captures most matrix energy with O(r(m+n)) parameters instead of O(mn).',
    },
  },
  hessians: {
    track: 'Sem 3 · Optimization & Curvature',
    vizType: 'gd',
    supports3D: true,
    whereUsed: 'Second-order optimizers (L-BFGS, Newton, K-FAC), learning-rate stability bounds (η < 2/λ_max), and saddle-point analysis.',
    whyUsed: 'First-order gradients ignore ravine curvature; Hessian eigenvalues determine why steep directions oscillate while flat directions crawl.',
    libraryShortcut: {
      call: 'torch.optim.LBFGS(params)',
      hides: 'Approximates inverse curvature H^{-1} to rescale steps per direction instead of using one global learning rate.',
      underTheHood: 'Mixed positive and negative Hessian eigenvalues signal a saddle point rather than a local minimum.',
    },
  },
  'info-theory': {
    track: 'Sem 3 · Probability & Info Theory',
    vizType: 'distribution',
    supports3D: false,
    whereUsed: 'Cross-entropy classification loss, decision-tree information gain, VAE ELBO penalties, and RLHF KL constraints.',
    whyUsed: 'Provides a principled measure of surprise and distribution mismatch that avoids flat MSE gradients on probabilities.',
    libraryShortcut: {
      call: 'F.kl_div(log_q, p, reduction="batchmean")',
      hides: 'Computes Σ p_i log(p_i / q_i), measuring extra bits lost when model distribution q approximates true p.',
      underTheHood: 'Cross-entropy H(p, q) = H(p) + D_KL(p || q), so minimizing cross-entropy minimizes KL divergence.',
    },
  },
  'grad-descent': {
    track: 'Sem 4 · Optimization & ML Core',
    vizType: 'gd',
    supports3D: true,
    whereUsed: 'Core parameter-update loop behind Linear/Logistic Regression, Neural Networks, and modern LLM pre-training.',
    whyUsed: 'Most ML losses lack closed-form solutions; iterative downhill steps with momentum and adaptive scaling find strong minima at scale.',
    libraryShortcut: {
      call: 'optimizer.step() # SGD / AdamW',
      hides: 'Applies w ← w − η∇L(w) with optional momentum velocity buffers and per-parameter variance normalization.',
      underTheHood: 'On curvature a, steps diverge whenever η > 2/a, making learning rate and conditioning tightly linked.',
    },
  },
  perceptron: {
    track: 'Sem 5 · Neural Networks & Deep Learning',
    vizType: 'dot',
    supports3D: true,
    whereUsed: 'Foundational single-neuron linear decision boundary generalized inside every hidden layer of MLPs.',
    whyUsed: 'Demonstrates how a hyperplane w·x + b = 0 separates classes geometrically—and why single linear layers fail on XOR.',
    libraryShortcut: {
      call: 'sklearn.linear_model.Perceptron().fit(X, y)',
      hides: 'Rotates weight vector w toward misclassified positives and away from misclassified negatives until separated.',
      underTheHood: 'Weight vector w always points perpendicular to the decision boundary hyperplane.',
    },
  },
  backprop: {
    track: 'Sem 5 · Neural Networks & Deep Learning',
    vizType: 'backprop',
    supports3D: false,
    whereUsed: 'Training every multi-layer perceptron, CNN, RNN, and Transformer via reverse-mode automatic differentiation.',
    whyUsed: 'Finite-difference gradients need one forward pass per weight (billions of passes); backprop computes every gradient in one backward sweep.',
    libraryShortcut: {
      call: 'loss.backward()',
      hides: 'Propagates layer error δ^[l] = ((W^[l+1])^T δ^[l+1]) ⊙ f\'(z^[l]) using activations cached during forward pass.',
      underTheHood: 'Reusing upstream δ turns O(P²) derivative work into O(P) — the same cost as one forward pass.',
    },
  },
  activations: {
    track: 'Sem 5 · Neural Networks & Deep Learning',
    vizType: 'activation',
    supports3D: false,
    whereUsed: 'Hidden layers across all deep networks (ReLU, GELU, SiLU, Sigmoid, Tanh).',
    whyUsed: 'Stacking purely linear matrices collapses into one linear layer; non-linearities unlock universal approximation, while their slope controls gradient flow.',
    libraryShortcut: {
      call: 'nn.GELU() / nn.ReLU() / nn.Sigmoid()',
      hides: 'Applies element-wise non-linear warping forward and multiplies by f\'(z) during backprop.',
      underTheHood: 'Sigmoid slope peaks at 0.25, shrinking gradients exponentially across depth; ReLU keeps slope 1 for z > 0.',
    },
  },
  softmax: {
    track: 'Sem 5 · Neural Networks & Deep Learning',
    vizType: 'softmax',
    supports3D: false,
    whereUsed: 'Multi-class classification heads, LLM next-token sampling, and Transformer attention weight normalization.',
    whyUsed: 'Maps arbitrary raw logits into a valid probability simplex while pairing with Cross-Entropy for a clean (p - y) gradient.',
    libraryShortcut: {
      call: 'nn.CrossEntropyLoss()(logits, targets)',
      hides: 'Subtracts max(logits) for numerical stability, computes log-softmax, and cancels exponentials into gradient p − y.',
      underTheHood: 'Dividing logits by temperature T sharpens (T < 1) or flattens (T > 1) predicted probabilities.',
    },
  },
  cnn: {
    track: 'Sem 5 · Neural Networks & Deep Learning',
    vizType: 'attention',
    supports3D: false,
    whereUsed: 'Computer vision backbones, medical imaging segmentation, audio spectrograms, and autonomous driving perception.',
    whyUsed: 'Dense layers ignore 2D spatial locality and explode in parameter count; shared sliding kernels detect edges and textures anywhere in an image.',
    libraryShortcut: {
      call: 'nn.Conv2d(in_ch, out_ch, kernel_size=3)',
      hides: 'Slides shared k × k weight filters across spatial patches, computing local dot products with translation equivariance.',
      underTheHood: 'A 3×3 filter uses 9 shared weights across the entire image instead of millions of dense connections.',
    },
  },
  rnn: {
    track: 'Sem 5 · Neural Networks & Deep Learning',
    vizType: 'backprop',
    supports3D: false,
    whereUsed: 'Time-series forecasting, speech modeling, and historical sequence architectures leading to LSTMs and state-space models.',
    whyUsed: 'Feeds prior hidden state h_{t-1} forward across time, exposing how repeated W_hh multiplication causes vanishing/exploding BPTT gradients.',
    libraryShortcut: {
      call: 'nn.LSTM(input_size, hidden_size)',
      hides: 'Unrolls shared recurrent weights across time steps and uses additive forget/input gates to protect cell-state gradients.',
      underTheHood: 'Additive cell highway c_t = f_t ⊙ c_{t-1} + i_t ⊙ g_t prevents repeated multiplicative shrinkage.',
    },
  },
  pca: {
    track: 'Sem 5 · Unsupervised ML & Compression',
    vizType: 'pca',
    supports3D: true,
    whereUsed: 'Dimensionality reduction, denoising, visualization of high-dimensional embeddings, and feature whitening.',
    whyUsed: 'Correlated features waste compute and overfit; projecting onto top covariance eigenvectors retains maximum variance in fewer dimensions.',
    libraryShortcut: {
      call: 'sklearn.decomposition.PCA(n_components=k).fit_transform(X)',
      hides: 'Mean-centers X, computes covariance eigenvectors (or SVD of centered X), and projects onto top-k axes.',
      underTheHood: 'The fraction of variance kept equals the sum of top-k eigenvalues divided by total variance trace.',
    },
  },
  svm: {
    track: 'Sem 5 · Classical ML & Optimization',
    vizType: 'dot',
    supports3D: true,
    whereUsed: 'High-dimensional tabular/bioinformatics classification and margin-maximization theory.',
    whyUsed: 'Maximizing the geometric margin 2/||w|| generalizes far better than arbitrary separating hyperplanes, and kernels handle non-linear boundaries implicitly.',
    libraryShortcut: {
      call: 'sklearn.svm.SVC(kernel="rbf", C=1.0)',
      hides: 'Maximizes 2/||w|| subject to class margins via dual support vectors and kernel inner products K(x_i, x_j).',
      underTheHood: 'Only boundary support vectors determine w; moving interior points leaves the hyperplane unchanged.',
    },
  },
  'self-attention': {
    track: 'Sem 6 · NLP & Transformers',
    vizType: 'attention',
    supports3D: false,
    whereUsed: 'Every Transformer encoder/decoder, modern LLM (GPT, Gemini, Llama), and Vision Transformer (ViT).',
    whyUsed: 'Connects every token directly to every other token in O(1) path length, replacing slow sequential recurrence with parallel matrix products.',
    libraryShortcut: {
      call: 'F.scaled_dot_product_attention(Q, K, V)',
      hides: 'Computes Softmax((Q K^T) / √d_k) V so each token pulls a context-weighted blend of Value vectors.',
      underTheHood: 'Dividing by √d_k prevents large dot-product variance from saturating Softmax into zero-gradient spikes.',
    },
  },
  'vae-diffusion': {
    track: 'Sem 6 · Generative AI',
    vizType: 'distribution',
    supports3D: false,
    whereUsed: 'Image/audio/video generation (Stable Diffusion, Flux), latent generative modeling, and anomaly detection.',
    whyUsed: 'Stochastic sampling blocks backprop; the reparameterization trick (z = μ + σ ⊙ ε) and denoising score matching let gradients train smooth generative distributions.',
    libraryShortcut: {
      call: 'z = mu + torch.exp(0.5 * logvar) * torch.randn_like(mu)',
      hides: 'Moves randomness into ε ~ N(0, I) so gradients flow cleanly through μ and σ while KL regularizes the latent space.',
      underTheHood: 'ELBO balances reconstruction fidelity against KL(q(z|x) || N(0, I)) so latent interpolations stay valid.',
    },
  },
};
