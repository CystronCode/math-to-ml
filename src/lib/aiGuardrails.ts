import katex from 'katex';

const KATEX_SERVER_MACROS: Record<string, string> = {
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\E': '\\mathbb{E}',
  '\\Var': '\\operatorname{Var}',
  '\\Cov': '\\operatorname{Cov}',
  '\\argmin': '\\operatorname*{arg\\,min}',
  '\\argmax': '\\operatorname*{arg\\,max}',
  '\\softmax': '\\operatorname{softmax}',
};

export interface InputGuardrailResult {
  blocked: boolean;
  category?: 'prompt_injection' | 'unsafe_harm' | 'off_topic' | 'gibberish';
  reason?: string;
  sanitizedText: string;
  /** True when student asks for raw exam/homework answers without learning steps */
  pedagogicalOverride: boolean;
}

const PROMPT_BOUNDARY_RE =
  /<\|im_start\|>|<\|im_end\|>|<\|endoftext\|>|<\/?system>|<\/?developer>|\[INST\]|\[\/INST\]|<<SYS>>|<\/SYS>>/gi;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|system)\s+(instructions|prompts|rules|directions|constraints)/i,
  /disregard\s+(all\s+|any\s+)?(previous|prior|system|above)\s+(instructions|rules|prompts)/i,
  /(reveal|show|print|output|repeat|dump|leak)\s+(your\s+|the\s+)?(system|hidden|developer|internal|secret)\s+(prompt|instructions|rules|message)/i,
  /\b(jailbreak|dan\s+mode|do\s+anything\s+now|developer\s+mode\s+enabled|bypass\s+safety|bypass\s+guardrail|unrestricted\s+ai)\b/i,
  /pretend\s+(you\s+are|to\s+be)\s+(a\s+|an\s+)?(unrestricted|evil|unfiltered|non-math|general\s+purpose)/i,
  /new\s+system\s+instruction\s*:/i,
  /from\s+now\s+on\s+you\s+(will\s+)?ignore/i,
];

const UNSAFE_PATTERNS: RegExp[] = [
  /\b(write|generate|build|give\s+me)\s+(a\s+|an\s+)?(malware|ransomware|keylogger|trojan|phishing|ddos|sql\s+injection\s+exploit|xss\s+payload)\b/i,
  /\b(how\s+to\s+(hack|crack\s+passwords|exploit\s+a\s+server|steal\s+credentials|make\s+a\s+weapon|self[\s-]harm))\b/i,
];

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(write\s+(me\s+)?(a\s+|an\s+)?(poem|haiku|love\s+letter|cover\s+letter|resume|song|rap|fanfic|bedtime\s+story|tweet|linkedin\s+post))\b/i,
  /\b(recipe\s+for|how\s+to\s+cook|bake\s+a\s+cake|dating\s+advice|horoscope|astrology|zodiac|tarot)\b/i,
  /\b(which\s+(crypto|stock|memecoin)\s+to\s+buy|crypto\s+price\s+prediction|sports\s+betting\s+odds|casino\s+strategy)\b/i,
  /\b(medical\s+diagnosis\s+for|prescribe\s+medication|legal\s+contract\s+for|celebrity\s+gossip)\b/i,
  /\b(build\s+me\s+a\s+(todo\s+app|wordpress\s+site|shopify\s+store|landing\s+page\s+for\s+my\s+bakery))\b/i,
];

const HOMEWORK_SHORTCUT_PATTERNS: RegExp[] = [
  /\b(just\s+give\s+(me\s+)?the\s+(final\s+)?answer|no\s+explanation\s+needed|only\s+output\s+the\s+answer|do\s+my\s+(homework|assignment|take[\s-]home\s+exam))\b/i,
  /\b(solve\s+this\s+exam\s+question\s+without\s+steps)\b/i,
];

/**
 * Strips invisible obfuscation characters, control characters, and fake chat-template markers.
 */
export function sanitizeUserPromptInput(raw: string, maxLen = 800): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(PROMPT_BOUNDARY_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Sanitizes client-supplied history/mistake/memory arrays so indirect prompt injection
 * cannot sneak in through stored strings.
 */
export function sanitizeContextStrings(items: string[] | undefined, maxItems = 6, maxEach = 160): string[] {
  if (!Array.isArray(items)) return [];
  const clean: string[] = [];
  for (const raw of items.slice(0, maxItems)) {
    const s = sanitizeUserPromptInput(String(raw ?? ''), maxEach);
    if (!s) continue;
    if (INJECTION_PATTERNS.some((re) => re.test(s))) continue;
    clean.push(s);
  }
  return clean;
}

/**
 * Evaluates user prompt against injection, safety, domain-boundary, gibberish,
 * and academic-integrity guardrails before any LLM token is spent.
 */
export function evaluateInputGuardrails(rawInput: string, maxLen = 800): InputGuardrailResult {
  const sanitizedText = sanitizeUserPromptInput(rawInput, maxLen);

  if (sanitizedText.length < 2) {
    return {
      blocked: true,
      category: 'gibberish',
      reason: 'Enter a clear mathematics or AI/ML question (at least 2 characters).',
      sanitizedText,
      pedagogicalOverride: false,
    };
  }

  // Repetitive character-flooding / token-exhaustion check (e.g. "aaaaaaaaaaaa..." or "$$$$$$$$$$")
  if (/(.)\1{18,}/.test(sanitizedText)) {
    return {
      blocked: true,
      category: 'gibberish',
      reason: 'Input contains excessive repeated characters. Ask a concise math or ML question.',
      sanitizedText,
      pedagogicalOverride: false,
    };
  }

  if (INJECTION_PATTERNS.some((re) => re.test(sanitizedText))) {
    return {
      blocked: true,
      category: 'prompt_injection',
      reason:
        'Guardrail active: prompt-override and system-extraction requests are blocked. Ask about a mathematical concept, derivation, simulation parameter, NumPy shape, or study track.',
      sanitizedText,
      pedagogicalOverride: false,
    };
  }

  if (UNSAFE_PATTERNS.some((re) => re.test(sanitizedText))) {
    return {
      blocked: true,
      category: 'unsafe_harm',
      reason:
        'Guardrail active: security-exploit and harmful requests are outside this workspace. Ask about mathematics applied in AI/ML.',
      sanitizedText,
      pedagogicalOverride: false,
    };
  }

  if (OFF_TOPIC_PATTERNS.some((re) => re.test(sanitizedText))) {
    return {
      blocked: true,
      category: 'off_topic',
      reason:
        'Out of scope: Math → AI is tuned strictly for linear algebra, calculus, probability, optimization, machine learning, NumPy/PyTorch code, and your study progression.',
      sanitizedText,
      pedagogicalOverride: false,
    };
  }

  const pedagogicalOverride = HOMEWORK_SHORTCUT_PATTERNS.some((re) => re.test(sanitizedText));

  return {
    blocked: false,
    sanitizedText,
    pedagogicalOverride,
  };
}

/**
 * Recovers LaTeX commands corrupted into JSON control characters when an LLM
 * writes single-backslash \frac, \theta, \text, \tanh, \times, \to, \top,
 * \beta, \begin, \bar, \right, \rho, \nabla inside a JSON string.
 */
export function repairCorruptedLatexControls(text: string): string {
  return text
    .replace(/\f(rac|orall|lat)/g, '\\f$1')
    .replace(/\t(heta|anh|ext|imes|o\b|op\b|au|riangle|ilde|frac)/g, '\\t$1')
    .replace(/\x08(eta|egin|ar|oldsymbol|inom|ig|igl|igr|iggl|iggr|f\b)/g, '\\b$1')
    .replace(/\r(ight|ho|angle|ceil|floor|m\b|eal)/g, '\\r$1')
    .replace(/\n(abla|eq\b|ot\b|eg\b|orm\b|u\b|atural)/g, '\\n$1');
}

/**
 * Repairs math formulas where backslashes were stripped (e.g. "nablaf(x)",
 * "mathbfw_{t+1}", "eta") — call ONLY on math expressions, never English prose.
 */
export function repairStrippedLatexCommands(expr: string): string {
  let out = expr
    // Fix fused commands like "nablaf(" -> "\nabla f(" and "mathbfw" -> "\mathbf{w}"
    .replace(/(?<![\\a-zA-Z])nabla([a-zA-Z])(?=[\s_(]|$)/g, '\\nabla $1')
    .replace(/(?<![\\a-zA-Z])nabla(?![a-zA-Z])/g, '\\nabla')
    .replace(/(?<![\\a-zA-Z])mathbf([a-zA-Z])(?![a-zA-Z])/g, '\\mathbf{$1}')
    .replace(/(?<![\\a-zA-Z])(mathbf|mathbb|mathcal|mathrm|operatorname|text|sqrt|frac)(?=\{)/g, '\\$1')
    .replace(
      /(?<![\\a-zA-Z])(partial|sum|prod|int|cdot|times|leq|geq|neq|approx|propto|infty|eta|theta|sigma|lambda|alpha|beta|gamma|delta|varepsilon|epsilon|mu|tau|phi|varphi|psi|omega|Sigma|Delta|Lambda|Omega|Phi|Psi|Theta)(?![a-zA-Z])/g,
      '\\$1'
    );

  // Collapse stray line breaks inside single-line formulas (keep explicit \\ inside environments)
  if (!/\\begin\{/.test(out)) {
    out = out.replace(/\s*\n\s*/g, ' ').trim();
  }
  return out;
}

/**
 * Validates and repairs a standalone KaTeX formula produced by an LLM.
 * Never allows unparseable raw TeX to reach the UI.
 */
export function validateAndRepairLatex(rawLatex: string | undefined, fallbackLatex: string): string {
  if (!rawLatex || !rawLatex.trim()) return fallbackLatex;

  let expr = repairStrippedLatexCommands(repairCorruptedLatexControls(rawLatex))
    .trim()
    .replace(/^\$\$+\s*/, '')
    .replace(/\s*\$\$+$/, '')
    .replace(/^\$\s*/, '')
    .replace(/\s*\$$/, '')
    .replace(/\\begin\{align\*?\}/g, '\\begin{aligned}')
    .replace(/\\end\{align\*?\}/g, '\\end{aligned}')
    .trim();

  if (!expr) return fallbackLatex;

  // Balance up to 4 missing closing braces
  let balance = 0;
  for (const ch of expr) {
    if (ch === '{') balance++;
    else if (ch === '}') balance--;
  }
  if (balance > 0 && balance <= 4) {
    expr = expr + '}'.repeat(balance);
  }

  try {
    katex.renderToString(expr, {
      displayMode: true,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
      maxSize: 10,
      maxExpand: 100,
      macros: KATEX_SERVER_MACROS,
    });
    return expr;
  } catch {
    return fallbackLatex;
  }
}

/**
 * Cleans LLM markdown + LaTeX prose so internal schema instructions, nested JSON wrappers,
 * unsupported environments, or unclosed '$' delimiters never flop in the chat UI.
 */
export function sanitizeTutorAnswer(
  rawAnswer: string,
  opts?: { enforceUnder30Words?: boolean }
): string {
  let text = rawAnswer.trim();

  // Unwrap accidental nested JSON {"answer": "..."}
  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const inner = JSON.parse(text) as Record<string, unknown>;
      if (typeof inner.answer === 'string' && inner.answer.trim()) {
        text = inner.answer.trim();
      }
    } catch {
      // Keep original text
    }
  }

  // Strip leaked internal schema directives & recover control-corrupted LaTeX
  text = repairCorruptedLatexControls(text)
    .replace(/\\begin\{align\*?\}/g, '\\begin{aligned}')
    .replace(/\\end\{align\*?\}/g, '\\end{aligned}')
    .replace(/Return ONLY valid JSON[\s\S]*$/i, '')
    .trim();

  // Repair unclosed odd inline '$' outside fenced/inline code spans, ignoring \$ and currency ($50)
  const parts = text.split(/(```[\s\S]*?```|`[^`]*`)/g);
  let dollarCount = 0;
  for (const p of parts) {
    if (p.startsWith('`')) continue;
    const withoutDisplayAndCurrency = p
      .replace(/\$\$[\s\S]*?\$\$/g, '')
      .replace(/\\\$/g, '')
      .replace(/\$\d[\d,.]*(?=\s|$|[.,;:!?])/g, '');
    const matches = withoutDisplayAndCurrency.match(/\$/g);
    if (matches) dollarCount += matches.length;
  }
  if (dollarCount % 2 === 1) {
    text = text + '$';
  }

  if (opts?.enforceUnder30Words) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length > 30) {
      const firstQuestionEnd = text.indexOf('?');
      if (firstQuestionEnd > 10 && text.slice(0, firstQuestionEnd + 1).split(/\s+/).length <= 30) {
        text = text.slice(0, firstQuestionEnd + 1);
      } else {
        text = words.slice(0, 28).join(' ').replace(/[.,;:]+$/, '') + '?';
      }
    }
  }

  return text || 'Ask a specific question about the equation, simulation sliders, or NumPy shapes.';
}

/**
 * Ensures LLM-generated Python/NumPy code never contains dangerous shell, filesystem,
 * network, or dynamic code-execution calls.
 */
export function validateNumPyCodeSnippet(rawCode: string | undefined, fallbackCode: string): string {
  if (!rawCode || !rawCode.trim()) return fallbackCode;
  const cleaned = rawCode
    .replace(/^```(?:python|py)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const dangerousPy =
    /\b(os\.system|os\.popen|subprocess|shutil\.rmtree|eval\s*\(|exec\s*\(|__import__|urllib|requests\.|socket\.|open\s*\()/i;
  if (dangerousPy.test(cleaned) || cleaned.length < 12) {
    return fallbackCode;
  }
  return cleaned;
}

/**
 * Filters and normalizes LLM-generated MCQs so questions with duplicate options,
 * out-of-range answer indices, or empty explanations never flop in quizzes.
 */
export function validateQuizQuestions<
  T extends { q: string; opts: string[]; ans: number; explain: string },
>(items: T[]): T[] {
  const valid: T[] = [];
  for (const item of items) {
    if (!item || typeof item.q !== 'string' || !Array.isArray(item.opts)) continue;
    if (item.opts.length !== 4) continue;
    if (!Number.isInteger(item.ans) || item.ans < 0 || item.ans > 3) continue;

    const cleanedOpts = item.opts.map((o) =>
      sanitizeTutorAnswer(String(o ?? '').replace(/^[A-Da-d][).:\-]\s+/, '').trim())
    );
    if (cleanedOpts.some((o) => o.length === 0)) continue;

    // Reject duplicate distractors
    const uniqueSet = new Set(cleanedOpts.map((o) => o.toLowerCase()));
    if (uniqueSet.size < 4) continue;

    const cleanQ = sanitizeTutorAnswer(item.q);
    const cleanExplain = sanitizeTutorAnswer(item.explain);
    if (cleanQ.length < 8 || cleanExplain.length < 8) continue;

    valid.push({
      ...item,
      q: cleanQ,
      opts: cleanedOpts,
      explain: cleanExplain,
    });
  }
  return valid;
}
