import { CONCEPT_MAP, CONCEPTS, getRecursivePowers, getRecursiveRoots } from '@/data/concepts';
import { evaluateSafeExpr } from '@/lib/safeExpr';
import type { UserLearningContext } from '@/lib/types';

export interface AgentToolCallResult {
  tool: string;
  summary: string;
  output: Record<string, unknown>;
}

/**
 * OpenAI / Groq compatible function-calling tool definitions.
 * Read-only tools are auto-executed by the agent loop.
 */
export const AGENT_TOOLS_SCHEMA = [
  {
    type: 'function',
    function: {
      name: 'search_curriculum',
      description: 'Search the Sem 1–7 Math-to-AI curriculum by keyword or topic.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search keyword, e.g. transformers, svd, bayes' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_concept_lineage',
      description:
        'Fetch exact upstream math prerequisites and downstream ML uses for a concept ID.',
      parameters: {
        type: 'object',
        properties: {
          conceptId: { type: 'string', description: 'Concept slug ID, e.g. backprop, grad-descent' },
        },
        required: ['conceptId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'evaluate_math',
      description:
        'Safely evaluate a numeric math expression (supports +, -, *, /, ^, exp, log, sin, cos, tanh, sigmoid, relu, sqrt, abs).',
      parameters: {
        type: 'object',
        properties: {
          expression: { type: 'string', description: 'Math expression, e.g. 0.5 * a * x^2' },
          vars: {
            type: 'object',
            description: 'Numeric variable bindings, e.g. {"a": 2, "x": 3}',
            additionalProperties: { type: 'number' },
          },
        },
        required: ['expression'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_matmul_shape',
      description: 'Verify whether two 2D matrices A(rows, cols) and B(rows, cols) can be multiplied.',
      parameters: {
        type: 'object',
        properties: {
          shapeA: {
            type: 'array',
            items: { type: 'number' },
            minItems: 2,
            maxItems: 2,
            description: '[rows, cols] of matrix A',
          },
          shapeB: {
            type: 'array',
            items: { type: 'number' },
            minItems: 2,
            maxItems: 2,
            description: '[rows, cols] of matrix B',
          },
        },
        required: ['shapeA', 'shapeB'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_student_state',
      description:
        'Inspect the student stage, goal, solid concepts, refresh concepts, weak roots, and recent mistakes.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
] as const;

export function executeAgentTool(
  name: string,
  rawArgs: Record<string, unknown>,
  userContext?: Omit<UserLearningContext, 'year'> & { year?: number }
): AgentToolCallResult {
  try {
    if (name === 'search_curriculum') {
      const q = String(rawArgs.query ?? '').trim().toLowerCase();
      const hits = CONCEPTS.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.domain.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
      )
        .slice(0, 5)
        .map((c) => ({
          id: c.id,
          title: c.title,
          sem: c.sem,
          domain: c.domain,
          mlLatex: c.mlLatex,
        }));
      return {
        tool: name,
        summary: `Searched curriculum for "${q}" (${hits.length} matches)`,
        output: { matches: hits },
      };
    }

    if (name === 'get_concept_lineage') {
      const id = String(rawArgs.conceptId ?? '').trim();
      const concept = CONCEPT_MAP[id];
      if (!concept) {
        return {
          tool: name,
          summary: `Concept "${id}" not found in core catalog`,
          output: { error: `Unknown conceptId: ${id}` },
        };
      }
      const roots = Array.from(getRecursiveRoots(id)).map((rid) => ({
        id: rid,
        title: CONCEPT_MAP[rid]?.title ?? rid,
        sem: CONCEPT_MAP[rid]?.sem ?? null,
      }));
      const powers = Array.from(getRecursivePowers(id)).map((pid) => ({
        id: pid,
        title: CONCEPT_MAP[pid]?.title ?? pid,
        sem: CONCEPT_MAP[pid]?.sem ?? null,
      }));
      return {
        tool: name,
        summary: `Traced lineage for ${concept.title} (${roots.length} roots, ${powers.length} ML uses)`,
        output: {
          concept: { id: concept.id, title: concept.title, sem: concept.sem, mlLatex: concept.mlLatex },
          upstreamRoots: roots,
          downstreamUses: powers,
        },
      };
    }

    if (name === 'evaluate_math') {
      const expr = String(rawArgs.expression ?? '').trim();
      const rawVars = (rawArgs.vars && typeof rawArgs.vars === 'object' ? rawArgs.vars : {}) as Record<
        string,
        unknown
      >;
      const vars: Record<string, number> = {};
      for (const [k, v] of Object.entries(rawVars)) {
        if (typeof v === 'number' && Number.isFinite(v)) vars[k.toLowerCase()] = v;
      }
      const value = evaluateSafeExpr(expr, vars);
      return {
        tool: name,
        summary: `Evaluated "${expr}" = ${Number.isFinite(value) ? Number(value.toFixed(4)) : 'NaN'}`,
        output: { expression: expr, vars, value },
      };
    }

    if (name === 'check_matmul_shape') {
      const a = Array.isArray(rawArgs.shapeA) ? rawArgs.shapeA : [];
      const b = Array.isArray(rawArgs.shapeB) ? rawArgs.shapeB : [];
      const [m, n] = [Number(a[0]), Number(a[1])];
      const [p, q] = [Number(b[0]), Number(b[1])];
      const valid = Number.isInteger(m) && Number.isInteger(n) && Number.isInteger(p) && Number.isInteger(q) && n === p;
      return {
        tool: name,
        summary: valid
          ? `Verified (${m}×${n}) @ (${p}×${q}) → (${m}×${q})`
          : `Shape mismatch: (${m}×${n}) @ (${p}×${q}) (${n} ≠ ${p})`,
        output: valid
          ? { valid: true, outputShape: [m, q] }
          : { valid: false, error: `Inner dimensions ${n} and ${p} do not match.` },
      };
    }

    if (name === 'get_student_state') {
      const weak = userContext?.weakRoots ?? [];
      const refresh = userContext?.refreshConcepts ?? [];
      const solid = userContext?.solidConcepts ?? [];
      return {
        tool: name,
        summary: `Checked student state (${solid.length} solid, ${refresh.length} refresh, ${weak.length} weak)`,
        output: {
          year: userContext?.year ?? 3,
          goal: userContext?.goal ?? 'intuition_first',
          solidConcepts: solid,
          refreshConcepts: refresh,
          weakRoots: weak,
          recentMistakes: userContext?.recentMistakes ?? [],
          lastConceptId: userContext?.lastConceptId ?? null,
        },
      };
    }

    return {
      tool: name,
      summary: `Unknown tool: ${name}`,
      output: { error: `Tool "${name}" is not available.` },
    };
  } catch (err) {
    return {
      tool: name,
      summary: `Tool "${name}" failed safely`,
      output: { error: err instanceof Error ? err.message : 'Tool execution error' },
    };
  }
}
