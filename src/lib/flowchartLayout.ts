import type { Concept } from '@/lib/types';

export interface PositionedFlowNode {
  id: string;
  x: number;
  y: number;
  depth: number;
  role: 'root' | 'selected' | 'power';
}

/**
 * Computes a clean, symmetrically centered left-to-right layered DAG layout
 * strictly for an isolated concept lineage (roots -> selected -> downstream ML).
 * Zero dead semester columns and balanced vertical fanning around the focus node.
 */
export function buildIsolatedFlowchartLayout(
  selectedId: string,
  roots: Set<string>,
  powers: Set<string>,
  conceptMap: Record<string, Concept>
): PositionedFlowNode[] {
  const included = new Set<string>([selectedId, ...roots, ...powers]);
  const rootIds = Array.from(roots).filter((id) => conceptMap[id] && id !== selectedId);
  const powerIds = Array.from(powers).filter((id) => conceptMap[id] && id !== selectedId);

  // Depth assignment: selected = 0; roots get negative depths (-1, -2, ...); powers get positive (+1, +2, ...)
  const depthMap = new Map<string, number>();
  depthMap.set(selectedId, 0);

  // Upstream longest-path distance from selectedId (negative integers)
  const computeUpDepth = (targetId: string, dist: number, seen = new Set<string>()) => {
    if (seen.has(targetId)) return;
    seen.add(targetId);
    const concept = conceptMap[targetId];
    if (!concept) return;
    for (const pid of concept.prereqs) {
      if (!rootIds.includes(pid)) continue;
      const cur = depthMap.get(pid);
      if (cur === undefined || dist < cur) {
        depthMap.set(pid, dist);
      }
      computeUpDepth(pid, dist - 1, seen);
    }
  };
  computeUpDepth(selectedId, -1);

  for (const rid of rootIds) {
    if (!depthMap.has(rid)) depthMap.set(rid, -1);
  }

  // Downstream longest-path distance from selectedId (positive integers)
  const childrenMap = new Map<string, string[]>();
  for (const id of included) {
    const c = conceptMap[id];
    if (!c) continue;
    for (const pid of c.prereqs) {
      if (!included.has(pid)) continue;
      const arr = childrenMap.get(pid) ?? [];
      arr.push(id);
      childrenMap.set(pid, arr);
    }
  }

  const computeDownDepth = (sourceId: string, dist: number, seen = new Set<string>()) => {
    if (seen.has(sourceId)) return;
    seen.add(sourceId);
    for (const cid of childrenMap.get(sourceId) ?? []) {
      if (!powerIds.includes(cid)) continue;
      const cur = depthMap.get(cid);
      if (cur === undefined || dist > cur) {
        depthMap.set(cid, dist);
      }
      computeDownDepth(cid, dist + 1, seen);
    }
  };
  computeDownDepth(selectedId, 1);

  for (const pid of powerIds) {
    if (!depthMap.has(pid)) depthMap.set(pid, 1);
  }

  // Bucket by depth & normalize column indices to 0..K-1
  const buckets = new Map<number, string[]>();
  for (const [id, d] of depthMap.entries()) {
    const list = buckets.get(d) ?? [];
    list.push(id);
    buckets.set(d, list);
  }

  const sortedDepths = Array.from(buckets.keys()).sort((a, b) => a - b);
  const maxColHeight = Math.max(...sortedDepths.map((d) => buckets.get(d)!.length), 1);

  const COL_GAP_X = 320;
  const ROW_GAP_Y = 148;
  const TOTAL_HEIGHT = (maxColHeight - 1) * ROW_GAP_Y;

  const output: PositionedFlowNode[] = [];

  sortedDepths.forEach((depth, colIdx) => {
    const ids = buckets.get(depth)!;
    // Order nodes stably by semester then title for clean vertical alignment
    ids.sort((a, b) => {
      const ca = conceptMap[a];
      const cb = conceptMap[b];
      if (!ca || !cb) return 0;
      if (ca.sem !== cb.sem) return ca.sem - cb.sem;
      return ca.title.localeCompare(cb.title);
    });

    const colHeight = (ids.length - 1) * ROW_GAP_Y;
    const startY = Math.round((TOTAL_HEIGHT - colHeight) / 2);

    ids.forEach((id, rowIdx) => {
      const role: PositionedFlowNode['role'] =
        id === selectedId ? 'selected' : roots.has(id) ? 'root' : 'power';
      output.push({
        id,
        x: colIdx * COL_GAP_X,
        y: startY + rowIdx * ROW_GAP_Y,
        depth,
        role,
      });
    });
  });

  return output;
}
