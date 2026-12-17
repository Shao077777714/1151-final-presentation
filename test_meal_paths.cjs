const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const source = readFileSync(join(__dirname, "site", "meal-paths.js"), "utf8");
const { centers, walkable, route, step, nearest } = vm.runInNewContext(source + "\nMealPaths");
const entrance = { x: 720, y: 850 };

function checkPath(start, goal) {
  const path = route(start, goal);
  assert.ok(path.length > 0);
  let a = start;
  for (const b of path) {
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    assert.ok(distance > 0, "No redundant waypoint");
    // Independently sample the segment as walked, not just the nodes.
    const steps = Math.ceil(distance * 2);
    for (let i = 1; i <= steps; i++) {
      assert.ok(walkable({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps }));
    }
    a = b;
  }
  if (walkable(goal)) assert.deepEqual({ ...a }, goal);
  return a;
}

test("feet stay on the floor and outside all four rounded tables", () => {
  assert.deepEqual(Array.from(centers, ({ x, y }) => [x, y]),
    [[397, 416], [1043, 416], [397, 731], [1043, 731]]);
  for (const c of centers) {
    assert.ok(!walkable(c));
    assert.ok(!walkable({ x: c.x + 209, y: c.y }));
    assert.ok(!walkable({ x: c.x + 198, y: c.y + 84 }));
    assert.ok(walkable({ x: c.x + 199, y: c.y + 85 }));
  }
  assert.ok(walkable({ x: 110, y: 276 }));
  assert.ok(walkable({ x: 1330, y: 900 }));
  for (const [x, y] of [[109, 400], [1331, 400], [720, 275], [720, 901]])
    assert.ok(!walkable({ x, y }));
});

test("the entrance connects to each side of each table and the aisles along the walls", () => {
  centers.forEach(({ x, y }, index) => {
    for (const [dx, dy] of [[-210, 0], [210, 0], [0, -96], [0, 96]]) {
      const stop = checkPath(entrance, { x: x + dx, y: y + dy });
      assert.equal(nearest(stop), index);
      checkPath(stop, entrance);
    }
  });
  checkPath({ x: 110, y: 276 }, { x: 1330, y: 900 });
  checkPath({ x: 1330, y: 276 }, { x: 110, y: 900 });
  assert.equal(route(entrance, { x: 720, y: 276 }).length, 1);
  assert.equal(route(entrance, entrance).length, 0);
});

test("interaction uses the nearest edge, including both sides of a shared aisle", () => {
  assert.equal(nearest(entrance), -1);
  assert.equal(nearest({ x: 678, y: 416 }), 0);
  assert.equal(nearest({ x: 678.01, y: 416 }), -1);
  assert.equal(nearest({ x: 1043, y: 573 }), 1);
  assert.equal(nearest({ x: 1043, y: 574 }), 3);
  assert.equal(nearest({ x: 646, y: 281 }), 0);
  assert.equal(nearest({ x: 647, y: 280 }), -1);
});

test("invalid clicks end at the closest accessible floor, including around a corner", () => {
  const wall = checkPath(entrance, { x: -500, y: 982 });
  assert.deepEqual({ ...wall }, { x: 110, y: 900 });
  const face = checkPath(entrance, { x: 590, y: 410 });
  assert.ok(face.x > 606 && face.x < 606.1 && face.y === 410);
  const arc = checkPath(entrance, { x: 572, y: 355 });
  assert.ok(Math.abs(Math.hypot(arc.x - 571, arc.y - 356) - 35) < 0.1);
  assert.ok(Math.abs(arc.x - 571 - (356 - arc.y)) < 0.001);
});

test("keyboard motion slides along walls and table edges without jumping through", () => {
  const wall = step({ x: 111, y: 320 }, -10, -10);
  assert.deepEqual({ ...wall }, { x: 110, y: 310 });
  const slide = step({ x: 607, y: 416 }, -5, 4);
  assert.ok(slide.x > 606 && slide.x < 606.1 && slide.y === 420);
  const stop = step({ x: 397, y: 280 }, 0, 580);
  assert.ok(stop.y < 321 && stop.y > 320.9);
  const curve = step({ x: 596, y: 331 }, -5, 0);
  assert.ok(curve.x < 596 && curve.y < 331 && walkable(curve));
});

test("even a tiny diagonal grazing a corner cannot pass through it", () => {
  const mid = 34.999 * Math.SQRT1_2;
  const a = { x: 571 + mid - 1, y: 356 - mid - 1 };
  const b = { x: a.x + 2, y: a.y + 2 };
  assert.ok(walkable(a) && walkable(b));
  assert.ok(!walkable({ x: a.x + 1, y: a.y + 1 }));
  assert.ok(route(a, b).length > 1);
  checkPath(a, b);
  assert.notDeepEqual({ ...step(a, 2, 2) }, b);
});
