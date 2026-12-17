// Coordinates use the 1536 × 1024 village illustration; each entrance is on the ground.
const landmarks = {
  shop: {
    x: 529, y: 657, label: [482, 498], symbol: '<i data-icon="hanger"></i>',
    base: 619, height: 114, radius: 49,
    description: '試穿服裝、配件，挑選自己的森林風景。'
  },
  wish: {
    x: 1017, y: 670, label: [1056, 522], symbol: '✦',
    base: 637, height: 108, radius: 37,
    description: '免費揭曉一件星願收藏，喜歡再兌換。'
  },
  board: {
    x: 1174, y: 690, label: [1206, 531], symbol: '▤',
    base: 656, height: 118, radius: 54,
    description: '閱讀校方公告與臺師大校園活動廣場的消息。'
  },
  stars: {
    x: 776,
    y: 495,
    label: [783, 315],
    symbol: '✦',
    description: '在望遠鏡旁，讀一顆心情星。'
  },
  meals: {
    x: 381,
    y: 475,
    label: [355, 301],
    symbol: '♨',
    description: '走到餐酒館門口，找人一起吃飯。'
  },
  diary: {
    x: 1254,
    y: 524,
    label: [1256, 366],
    symbol: '▤',
    description: '走進書香小屋，寫下今天的心情。'
  },
  booking: {
    x: 1092,
    y: 194,
    label: [1110, 183],
    symbol: '☽',
    description: '沿木梯上樹屋，看看師長的可約時段。'
  },
  ideas: {
    x: 416,
    y: 710,
    label: [351, 590],
    symbol: '✉',
    description: '在紅色信箱旁，投遞校園改善提議。'
  }
};
const plaza = [
  [107, 610],
  [212, 546],
  [350, 527],
  [523, 546],
  [615, 563],
  [704, 541],
  [857, 542],
  [955, 563],
  [1075, 531],
  [1265, 523],
  [1402, 570],
  [1430, 683],
  [1359, 794],
  [1170, 877],
  [1020, 948],
  [922, 1020],
  [601, 1020],
  [533, 931],
  [326, 871],
  [200, 774],
  [139, 727]
];
const terrace = [
  [603, 453],
  [654, 429],
  [724, 413],
  [743, 443],
  [821, 442],
  [843, 416],
  [920, 433],
  [949, 463],
  [889, 499],
  [867, 518],
  [692, 518],
  [653, 500]
];
// Each corridor follows a painted path, the observatory steps, or the treehouse staircase.
const trails = [
  {
    width: 28,
    points: [
      [380, 463],
      [413, 490],
      [493, 530],
      [583, 567]
    ]
  },
  {
    width: 27,
    points: [
      [776, 495],
      [781, 562]
    ]
  },
  {
    width: 25,
    points: [
      [1260, 507],
      [1192, 539],
      [1074, 565]
    ]
  },
  {
    width: 22,
    points: [
      [990, 575],
      [1053, 538],
      [1084, 494],
      [1051, 454],
      [1024, 427],
      [978, 405],
      [912, 391]
    ]
  },
  {
    width: 17,
    points: [
      [912, 391],
      [937, 325],
      [949, 296],
      [996, 273],
      [1014, 249],
      [1045, 232],
      [1069, 202],
      [1092, 189]
    ]
  }
];
function inside(x, y, polygon) {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i],
      [bx, by] = polygon[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      within = !within;
  }
  return within;
}
function nearSegment(x, y, a, b, radius) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))
  );
  return (x - a[0] - t * dx) ** 2 + (y - a[1] - t * dy) ** 2 <= radius ** 2;
}
const stalls = [landmarks.shop, landmarks.wish, landmarks.board];
function walkable(x, y) {
  // The painted bases are shallow ovals. Leave the path behind each stall open.
  for (const { label, base, radius } of stalls) {
    if (((x - label[0]) / radius) ** 2 + ((y - base + 14) / 24) ** 2 <= 1) return false;
  }
  if (x > 295 && x < 406 && y > 650 && y < 707) return false;
  return (
    inside(x, y, plaza) ||
    inside(x, y, terrace) ||
    trails.some((trail) =>
      trail.points
        .slice(1)
        .some((b, i) => nearSegment(x, y, trail.points[i], b, trail.width))
    )
  );
}
// Route clicks on an eight-neighbour grid; keyboard movement uses the same walk mask.
const cellSize = 14;
const cells = new Map();
const cellKey = (col, row) => row * 128 + col;
for (let row = 12; row < 73; row++)
  for (let col = 5; col < 106; col++) {
    const x = col * cellSize,
      y = row * cellSize;
    if (walkable(x, y)) cells.set(cellKey(col, row), { x, y, col, row });
  }
function closestCell(point) {
  let best,
    distance = Infinity;
  for (const cell of cells.values()) {
    const d = (cell.x - point.x) ** 2 + (cell.y - point.y) ** 2;
    if (d < distance) {
      best = cell;
      distance = d;
    }
  }
  return best;
}
function clearSegment(start, end) {
  const steps = Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / 4);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (
      !walkable(
        start.x + (end.x - start.x) * t,
        start.y + (end.y - start.y) * t
      )
    )
      return false;
  }
  return true;
}
function findPath(start, target) {
  if (walkable(target.x, target.y) && clearSegment(start, target))
    return [target];
  const from = closestCell(start),
    to = closestCell(target);
  const queue = [from],
    previous = new Map([[from, null]]);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell === to) break;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const next = cells.get(cellKey(cell.col + dx, cell.row + dy));
        if (!next || previous.has(next) || !clearSegment(cell, next)) continue;
        if (
          dx &&
          dy &&
          (!cells.has(cellKey(cell.col + dx, cell.row)) ||
            !cells.has(cellKey(cell.col, cell.row + dy)))
        )
          continue;
        previous.set(next, cell);
        queue.push(next);
      }
  }
  if (!previous.has(to)) return [];
  const result = [];
  for (let p = to; p !== from; p = previous.get(p)) result.push(p);
  result.push(from);
  result.reverse();
  if (walkable(target.x, target.y)) result.push(target);
  else if (!result.length) result.push(to);
  // Keep bends at buildings and stairs, but cross open ground in a straight line.
  const path = [];
  let anchor = start;
  for (let i = 0; i < result.length;) {
    let end = result.length - 1;
    while (end > i && !clearSegment(anchor, result[end])) end--;
    if (!clearSegment(anchor, result[end])) return [];
    anchor = result[end];
    path.push(anchor);
    i = end + 1;
  }
  return path;
}
