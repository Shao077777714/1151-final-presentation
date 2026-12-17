// All positions are feet in the original 1440 × 960 dining room artwork.
const MealPaths = (() => {
  const centers = [
    { x: 397, y: 416 }, { x: 1043, y: 416 },
    { x: 397, y: 731 }, { x: 1043, y: 731 }
  ];
  const radius = 35, halfX = 209, halfY = 95;
  const coreX = halfX - radius, coreY = halfY - radius;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const floor = ({ x, y }) => ({ x: clamp(x, 110, 1330), y: clamp(y, 276, 900) });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // A table is a rectangle expanded by a disk, including the space for chairs.
  function clearance(p, c) {
    const x = Math.max(0, Math.abs(p.x - c.x) - coreX);
    const y = Math.max(0, Math.abs(p.y - c.y) - coreY);
    return Math.hypot(x, y) - radius;
  }

  function walkable(p) {
    return p.x >= 110 && p.x <= 1330 && p.y >= 276 && p.y <= 900 &&
      centers.every(c => clearance(p, c) > 0);
  }

  function nearest(p) {
    let index = -1, best = Infinity;
    centers.forEach((c, i) => {
      const gap = clearance(p, c);
      if (gap <= 72 && gap < best) {
        index = i;
        best = gap;
      }
    });
    return index;
  }

  function destination(goal) {
    const p = floor(goal);
    const c = centers.find(center => clearance(p, center) <= 0);
    if (!c) return p;
    const x = p.x - c.x, y = p.y - c.y;
    const dx = x - clamp(x, -coreX, coreX), dy = y - clamp(y, -coreY, coreY);
    const d = Math.hypot(dx, dy);
    // Leave a fraction of a pixel between the foot and the solid boundary.
    if (d > 0) {
      const scale = (radius + 0.01) / d - 1;
      return { x: p.x + dx * scale, y: p.y + dy * scale };
    }
    if (halfX - Math.abs(x) < halfY - Math.abs(y))
      return { x: c.x + Math.sign(x) * (halfX + 0.01), y: p.y };
    return { x: p.x, y: c.y + (Math.sign(y) || 1) * (halfY + 0.01) };
  }

  // Sweep the entire segment against straight edges and rounded corners.
  // Sampling a few points can miss a corner even on a short diagonal.
  function collision(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
    if (!length2) return null;
    let hit = null;
    for (const c of centers) {
      const x = a.x - c.x, y = a.y - c.y;
      const tx = (-Math.sign(dx) * halfX - x) / dx;
      const ty = (-Math.sign(dy) * halfY - y) / dy;
      if (dx && tx >= 0 && tx <= 1 && (!hit || tx < hit.t) && Math.abs(y + tx * dy) <= coreY)
        hit = { t: tx, nx: -Math.sign(dx), ny: 0 };
      if (dy && ty >= 0 && ty <= 1 && (!hit || ty < hit.t) && Math.abs(x + ty * dx) <= coreX)
        hit = { t: ty, nx: 0, ny: -Math.sign(dy) };
      for (const cx of [-coreX, coreX]) {
        for (const cy of [-coreY, coreY]) {
          const u = cx - x, v = cy - y;
          const disc = radius ** 2 * length2 - (u * dy - v * dx) ** 2;
          if (disc < 0) continue;
          const t = (u * dx + v * dy - Math.sqrt(disc)) / length2;
          if (t < 0 || t > 1 || (hit && t >= hit.t)) continue;
          hit = { t, nx: (t * dx - u) / radius, ny: (t * dy - v) / radius };
        }
      }
    }
    return hit;
  }

  function step(start, dx, dy) {
    const goal = floor({ x: start.x + dx, y: start.y + dy });
    const hit = collision(start, goal);
    if (!hit) return walkable(goal) ? goal : start;
    // Keep the component parallel to the surface, including at curved corners.
    const { t, nx, ny } = hit;
    const x = goal.x - start.x, y = goal.y - start.y;
    const inward = (1 - t) * (x * nx + y * ny) - 0.01;
    const slide = floor({ x: goal.x - nx * inward, y: goal.y - ny * inward });
    if (walkable(slide) && !collision(start, slide)) return slide;
    return start;
  }

  // Static visibility graph. Two points at each corner keep diagonals outside
  // the arc, leaving even the narrow aisles alongside the walls accessible.
  const corners = [];
  for (const c of centers) {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        corners.push(
          { x: c.x + sx * (halfX + 1), y: c.y + sy * (coreY + 16) },
          { x: c.x + sx * (coreX + 16), y: c.y + sy * (halfY + 1) }
        );
      }
    }
  }
  const cost = (a, b) => collision(a, b) ? Infinity : distance(a, b);
  const graph = corners.map(a => corners.map(b => cost(a, b)));

  function route(start, target) {
    if (!walkable(start)) return [];
    const goal = destination(target);
    if (!walkable(goal) || !distance(start, goal)) return [];
    if (!collision(start, goal)) return [goal];

    // Dijkstra with the player's current position and clicked point attached.
    const nodes = [...corners, goal];
    const dist = nodes.map(p => cost(start, p));
    const prev = nodes.map(() => -1);
    const visited = new Set();
    while (visited.size < nodes.length) {
      let next = -1;
      for (let i = 0; i < nodes.length; i++)
        if (!visited.has(i) && (next < 0 || dist[i] < dist[next])) next = i;
      if (dist[next] === Infinity) return [];
      if (next === corners.length) {
        const path = [];
        for (let i = next; i >= 0; i = prev[i]) path.unshift({ ...nodes[i] });
        return path;
      }
      visited.add(next);
      for (let i = 0; i < nodes.length; i++) {
        const via = dist[next] + (graph[next][i] ?? cost(nodes[next], goal));
        if (via < dist[i]) {
          dist[i] = via;
          prev[i] = next;
        }
      }
    }
    return [];
  }

  return { centers, walkable, nearest, step, route };
})();
