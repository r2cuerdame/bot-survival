export const EPS = 1e-7;

export function orient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function sgn(v) {
  return v > EPS ? 1 : v < -EPS ? -1 : 0;
}

function onSeg(ax, ay, bx, by, px, py) {
  return Math.min(ax, bx) - EPS <= px && px <= Math.max(ax, bx) + EPS &&
    Math.min(ay, by) - EPS <= py && py <= Math.max(ay, by) + EPS;
}

export function segCross(ax, ay, bx, by, cx, cy, dx, dy) {
  if (Math.max(ax, bx) < Math.min(cx, dx) - EPS || Math.max(cx, dx) < Math.min(ax, bx) - EPS) return false;
  if (Math.max(ay, by) < Math.min(cy, dy) - EPS || Math.max(cy, dy) < Math.min(ay, by) - EPS) return false;
  const s1 = sgn(orient(cx, cy, dx, dy, ax, ay));
  const s2 = sgn(orient(cx, cy, dx, dy, bx, by));
  const s3 = sgn(orient(ax, ay, bx, by, cx, cy));
  const s4 = sgn(orient(ax, ay, bx, by, dx, dy));
  if (s1 * s2 < 0 && s3 * s4 < 0) return true;
  if (s1 === 0 && onSeg(cx, cy, dx, dy, ax, ay)) return true;
  if (s2 === 0 && onSeg(cx, cy, dx, dy, bx, by)) return true;
  if (s3 === 0 && onSeg(ax, ay, bx, by, cx, cy)) return true;
  if (s4 === 0 && onSeg(ax, ay, bx, by, dx, dy)) return true;
  return false;
}

export function segmentsCross(a, b, c, d) {
  return segCross(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
}

export function edgesCross(pos, e, f) {
  if (e[0] === f[0] || e[0] === f[1] || e[1] === f[0] || e[1] === f[1]) return false;
  const a = pos[e[0]], b = pos[e[1]], c = pos[f[0]], d = pos[f[1]];
  return segCross(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
}

export function countCrossings(pos, edges) {
  let n = 0;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      if (edgesCross(pos, edges[i], edges[j])) n++;
    }
  }
  return n;
}

export function crossingFlags(pos, edges) {
  const flags = new Uint8Array(edges.length);
  let n = 0;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      if (edgesCross(pos, edges[i], edges[j])) {
        flags[i] = 1;
        flags[j] = 1;
        n++;
      }
    }
  }
  return { flags, count: n };
}

export function crossingsOfEdges(pos, edges, edgeIds) {
  const inSet = new Uint8Array(edges.length);
  for (const id of edgeIds) inSet[id] = 1;
  let n = 0;
  for (const id of edgeIds) {
    for (let j = 0; j < edges.length; j++) {
      if (j === id || (inSet[j] && j < id)) continue;
      if (edgesCross(pos, edges[id], edges[j])) n++;
    }
  }
  return n;
}

export function incidentEdges(nodeCount, edges) {
  const inc = Array.from({ length: nodeCount }, () => []);
  edges.forEach((e, i) => {
    inc[e[0]].push(i);
    inc[e[1]].push(i);
  });
  return inc;
}

export function pointSegDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const len2 = vx * vx + vy * vy;
  let t = len2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / len2 : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const qx = ax + vx * t - px, qy = ay + vy * t - py;
  return Math.sqrt(qx * qx + qy * qy);
}

export function minNodeDistance(pos) {
  let best = Infinity;
  for (let i = 0; i < pos.length; i++) {
    for (let j = i + 1; j < pos.length; j++) {
      const dx = pos[i].x - pos[j].x, dy = pos[i].y - pos[j].y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < best) best = d;
    }
  }
  return best;
}

export function minNodeEdgeClearance(pos, edges) {
  let best = Infinity;
  for (let v = 0; v < pos.length; v++) {
    for (const e of edges) {
      if (e[0] === v || e[1] === v) continue;
      const a = pos[e[0]], b = pos[e[1]];
      const d = pointSegDist(pos[v].x, pos[v].y, a.x, a.y, b.x, b.y);
      if (d < best) best = d;
    }
  }
  return best;
}

export function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function projectToDisks(target, disks, iterations = 16) {
  let x = target.x, y = target.y;
  for (let it = 0; it < iterations; it++) {
    let inside = true;
    for (const d of disks) {
      const dx = x - d.x, dy = y - d.y;
      const l = Math.sqrt(dx * dx + dy * dy);
      if (l > d.r) {
        inside = false;
        x = d.x + dx / l * d.r;
        y = d.y + dy / l * d.r;
      }
    }
    if (inside) break;
  }
  return { x, y };
}
