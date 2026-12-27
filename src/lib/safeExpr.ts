/**
 * Zero-dependency, safe recursive-descent math & predicate expression evaluator.
 * Strictly NEVER uses eval() or new Function().
 */

const SAFE_FUNCS: Record<string, (v: number) => number> = {
  exp: Math.exp,
  log: (v) => (v > 0 ? Math.log(v) : NaN),
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  tanh: Math.tanh,
  abs: Math.abs,
  sqrt: (v) => (v >= 0 ? Math.sqrt(v) : NaN),
  sigmoid: (v) => 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, v)))),
  relu: (v) => (v > 0 ? v : 0),
};

const SAFE_CONSTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'cmp'; value: '<' | '>' | '<=' | '>=' | '==' | '!=' }
  | { type: 'logic'; value: '&&' | '||' }
  | { type: 'paren'; value: '(' | ')' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();
  if (s.length > 260) {
    throw new Error('Expression exceeds maximum safe length (260 chars).');
  }

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid number: ${numStr}`);
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        id += s[i++];
      }
      tokens.push({ type: 'ident', value: id.toLowerCase() });
      continue;
    }
    const two = s.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '==' || two === '!=') {
      tokens.push({ type: 'cmp', value: two });
      i += 2;
      continue;
    }
    if (two === '&&' || two === '||') {
      tokens.push({ type: 'logic', value: two });
      i += 2;
      continue;
    }
    if (ch === '<' || ch === '>') {
      tokens.push({ type: 'cmp', value: ch });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported character in expression: "${ch}"`);
  }

  return tokens;
}

export function evaluateSafeExpr(expr: string, vars: Record<string, number>): number {
  const normalizedVars: Record<string, number> = {};
  for (const [k, v] of Object.entries(vars)) {
    normalizedVars[k.toLowerCase()] = v;
  }

  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseLogicalOr(): number {
    let left = parseLogicalAnd();
    while (peek()?.type === 'logic' && (peek() as { type: 'logic'; value: string }).value === '||') {
      consume();
      const right = parseLogicalAnd();
      left = left !== 0 || right !== 0 ? 1 : 0;
    }
    return left;
  }

  function parseLogicalAnd(): number {
    let left = parseComparison();
    while (peek()?.type === 'logic' && (peek() as { type: 'logic'; value: string }).value === '&&') {
      consume();
      const right = parseComparison();
      left = left !== 0 && right !== 0 ? 1 : 0;
    }
    return left;
  }

  function parseComparison(): number {
    let left = parseExpression();
    if (peek()?.type === 'cmp') {
      const cmp = (consume() as { type: 'cmp'; value: string }).value;
      const right = parseExpression();
      if (!Number.isFinite(left) || !Number.isFinite(right)) return 0;
      switch (cmp) {
        case '<':
          left = left < right ? 1 : 0;
          break;
        case '>':
          left = left > right ? 1 : 0;
          break;
        case '<=':
          left = left <= right ? 1 : 0;
          break;
        case '>=':
          left = left >= right ? 1 : 0;
          break;
        case '==':
          left = Math.abs(left - right) < 1e-6 ? 1 : 0;
          break;
        case '!=':
          left = Math.abs(left - right) >= 1e-6 ? 1 : 0;
          break;
      }
    }
    return left;
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[*/]$/)) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parsePower();
      left = op === '*' ? left * right : right === 0 ? NaN : left / right;
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op') {
      const op = (peek() as { type: 'op'; value: string }).value;
      if (op === '+' || op === '-') {
        consume();
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseLogicalOr();
      const close = consume();
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      return val;
    }

    if (tok.type === 'ident') {
      consume();
      const name = tok.value;
      if (peek()?.type === 'paren' && (peek() as { type: 'paren'; value: '(' | ')' }).value === '(') {
        const fn = SAFE_FUNCS[name];
        if (!fn) throw new Error(`Function not allowed: ${name}`);
        consume();
        const arg = parseLogicalOr();
        const close = consume();
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error(`Missing closing parenthesis for ${name}()`);
        }
        return fn(arg);
      }
      if (Object.prototype.hasOwnProperty.call(normalizedVars, name)) return normalizedVars[name];
      if (Object.prototype.hasOwnProperty.call(SAFE_CONSTS, name)) return SAFE_CONSTS[name];
      throw new Error(`Unknown variable: ${name}`);
    }

    throw new Error('Unexpected token in expression');
  }

  const result = parseLogicalOr();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing tokens in expression');
  }
  return result;
}
