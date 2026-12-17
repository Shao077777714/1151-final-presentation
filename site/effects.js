// The same artwork is sampled at t = .55 for collection cards and over time in the forest.
const effectPathCache = new Map();
function paintEffect(canvas, id, t) {
  const c = canvas.getContext('2d');
  if (!c) return;
  const { sin, cos, PI, abs, min, max, sqrt } = Math,
    tau = PI * 2,
    clock = tau * t;
  const gold = '#ffca75',
    ivory = '#fff4da',
    aqua = '#66dfd4',
    blue = '#87bbfa',
    rose = '#ff9bb8',
    violet = '#af95f2',
    mint = '#c9ee99',
    ochre = '#df9157';
  const colors = [gold, aqua, rose, blue, violet, mint];
  const frac = (x) => x - Math.floor(x);
  const noise = (n) => frac(sin(n * 127.1 + 31.7) * 43758.5453);
  const clamp = (x) => max(0, min(1, x));
  const ease = (x) => 1 - (1 - clamp(x)) ** 3;
  const grad = (x1, y1, x2, y2, stops) => {
    const g = c.createLinearGradient(x1, y1, x2, y2);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  };
  function path(d, fill, stroke, width = 1) {
    if (!effectPathCache.has(d)) effectPathCache.set(d, new Path2D(d));
    const p = effectPathCache.get(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(p);
    }
  }
  function at(x, y, s, angle, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(s, s);
    draw();
    c.restore();
  }
  function pen(points, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  function curve(fn, color, width = 1, count = 28) {
    c.beginPath();
    for (let i = 0; i <= count; i++) {
      const [x, y] = fn(i / count);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function oval(x, y, rx, ry, angle, fill, stroke, width = 1, from = 0, to = tau) {
    if (rx <= 0 || ry <= 0) return;
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, from, to);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function dot(x, y, r, col) {
    oval(x, y, r, r, 0, col);
  }
  function glow(x, y, r, col, strength = '58') {
    if (r <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col + strength);
    g.addColorStop(0.36, col + '25');
    g.addColorStop(1, col + '00');
    dot(x, y, r, g);
  }
  function glint(x, y, r, col = ivory, angle = 0) {
    at(x, y, r, angle, () =>
      path('M0 -1 Q.13 -.13 .72 0 Q.13 .1 0 1 Q-.11 .12 -.72 0 Q-.1 -.14 0 -1Z', col)
    );
  }
  function dust(x, y, spread, amount, col, seed = 0) {
    for (let i = 0; i < amount; i++) {
      const j = i + seed,
        a = noise(j) * tau + clock * 0.15,
        r = sqrt(noise(j + 53)) * spread;
      const px = x + cos(a) * r,
        py = y + sin(a) * r * 0.68 - 7 * t;
      if (i % 8 === 0) glint(px, py, 2.5 + noise(j + 11) * 2, col);
      else dot(px, py, 0.6 + noise(j + 67) * 1.1, col + 'b8');
    }
  }
  // A comet is tapered along its actual trajectory, including a strand of lagging stardust.
  function comet(fn, head, tail, col, size, seed = 0) {
    const end = fn(head),
      start = fn(head - tail);
    const ink = grad(...start, ...end, [
      [0, col + '00'],
      [0.38, col + '52'],
      [0.78, col + 'c8'],
      [1, ivory]
    ]);
    curve((q) => fn(head - tail + q * tail), ink, size * 1.5, 12);
    curve((q) => fn(head - tail * 0.7 + q * tail * 0.7), ink, max(1, size * 0.53), 10);
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.6) / 9,
        [x, y] = fn(head - tail * u);
      dot(
        x + (noise(i + seed) - 0.5) * 8 * u,
        y + (noise(i + seed + 18) - 0.5) * 9 * u,
        size * (1 - u * 0.62) * 0.34,
        col + 'b0'
      );
    }
    glow(...end, size * 4, col);
    glint(...end, size * 1.65, ivory);
  }
  c.save();
  c.scale(canvas.width / 320, canvas.height / 240);
  c.clearRect(0, 0, 320, 240);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.globalAlpha = clamp(t * 9) * clamp((1 - t) * 6);
  switch (id) {
    case 'firework': {
      const bursts = [
        [151, 70, 0.18, gold, 1],
        [76, 100, 0.32, aqua, 0.68],
        [241, 88, 0.42, rose, 0.8]
      ];
      for (const [x, y, delay, color, scale] of bursts) {
        if (t < delay) {
          const u = t / delay;
          comet((q) => [x + 13 * sin(q * PI), 214 - (214 - y) * q], u, 0.17, color, 2);
          continue;
        }
        const u = (t - delay) / (0.99 - delay),
          radius = 69 * scale;
        glow(x, y, 20 * (1 - u), color);
        dust(x, y, radius * ease(u), 17, color, 12);
        for (let i = 0; i < 31; i++) {
          const a = (tau * i) / 31 + noise(i) * 0.08,
            speed = radius * (0.64 + 0.4 * noise(i + 14));
          const trajectory = (q) => [
            x + cos(a) * speed * ease(q),
            y + sin(a) * speed * ease(q) + 55 * q * q
          ];
          const p = trajectory(u),
            prev = trajectory(max(0, u - 0.16));
          const g = grad(...prev, ...p, [
            [0, color + '00'],
            [0.52, color + '82'],
            [1, ivory]
          ]);
          curve((q) => trajectory(max(0, u - (1 - q) * 0.16)), g, i % 3 ? 1.5 : 2.2, 6);
          if (i % 3 === 0) {
            const [dx, dy] = trajectory(max(0, u - 0.25));
            dot(dx, dy, 1.1, color);
            glint(...p, max(0.5, 2.8 * (1 - u)), ivory);
          } else dot(...p, 1, color);
        }
      }
      break;
    }
    case 'sparkler': {
      const x = 170 + 24 * cos(clock * 0.72),
        y = 91 + 17 * sin(clock * 0.72);
      pen(
        [
          [124, 184],
          [x, y]
        ],
        '#4b6077',
        4
      );
      pen(
        [
          [124, 182],
          [x, y]
        ],
        '#d1bab1',
        1.5
      );
      glow(x, y, 47, ochre);
      glow(x, y, 18, gold);
      for (let i = 0; i < 37; i++) {
        const u = frac(t * (1.1 + noise(i)) + noise(i + 38)),
          a = i * 2.4;
        const point = (q) => [x + cos(a) * 64 * q, y + sin(a) * 53 * q + 29 * q * q];
        const p = point(u),
          prev = point(max(0, u - 0.16));
        pen([prev, p], i % 4 ? gold + 'ab' : ivory, 1.15);
        if (i % 4 === 0) glint(...p, 3.6, gold);
      }
      glint(x, y, 11, ivory, 0.3);
      break;
    }
    case 'ripple': {
      for (let i = 0; i < 4; i++) {
        const u = frac(t * 0.7 + i / 4),
          r = 12 + 107 * u,
          y = 157;
        oval(160, y, r, r * 0.28, 0, null, aqua + '60', 1.3);
        oval(
          160,
          y,
          r,
          r * 0.28,
          0,
          null,
          '#d8fbff',
          2.3,
          i * 0.94 + clock * 0.18,
          i * 0.94 + 1.4 + clock * 0.18
        );
      }
      const drop = frac(t * 1.15 + 0.09);
      at(160, 49 + 97 * drop * drop, 1, 0, () =>
        path('M0 -12 C-2 -6 -8 -1 -7 4 C-5 13 5 12 7 5 C8 1 3 -6 0 -12Z', '#83dbed', '#e0ffff', 1.3)
      );
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        glint(160 + cos(a) * 37, 151 + sin(a) * 9 - abs(sin(t * PI)) * noise(i) * 19, 2.5, aqua);
      }
      glow(160, 158, 34, aqua);
      break;
    }
    case 'heart': {
      const fn = (q) => {
        const a = q * tau;
        return [
          160 + 75 * sin(a) ** 3,
          101 - 4.6 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))
        ];
      };
      curve(fn, rose + '45', 5, 100);
      curve(fn, rose + 'b9', 1.4, 100);
      for (let i = 0; i < 45; i++) {
        const [x, y] = fn(i / 45);
        dot(x, y, i % 4 ? 1 : 2, gold + 'ca');
      }
      for (const pos of [t, t + 0.5]) comet(fn, pos, 0.19, rose, 3.5);
      dust(160, 116, 61, 17, rose, 13);
      break;
    }
    case 'snow': {
      for (let i = 0; i < 26; i++) {
        const depth = noise(i + 7),
          x = 18 + noise(i) * 282 + 9 * sin(clock + i),
          y = 14 + frac(noise(i + 73) + t * (0.49 + depth * 0.35)) * 199;
        if (depth < 0.45) {
          dot(x, y, 1.4, blue + 'ad');
          continue;
        }
        at(x, y, 0.48 + depth * 0.64, i + clock * 0.13, () => {
          for (let k = 0; k < 6; k++) {
            c.rotate(tau / 6);
            path('M0 0V-9 M-3 -6L0 -3L3 -6 M-2 -8L0 -6L2 -8', null, '#dbf6ff', 1.25);
          }
          dot(0, 0, 1.7, ivory);
        });
      }
      break;
    }
    case 'bubble': {
      for (let i = 0; i < 15; i++) {
        const r = 4 + noise(i + 53) ** 1.9 * 17,
          x = 30 + noise(i) * 254 + 9 * sin(clock + i),
          y = 215 - frac(noise(i + 97) + t * 0.82) * 191;
        const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
        g.addColorStop(0, '#d2faff36');
        g.addColorStop(0.64, '#91bffc10');
        g.addColorStop(1, '#bbceff70');
        oval(x, y, r, r * 0.98, 0.1, g, '#b6eefaac', 1);
        oval(x, y, r * 0.79, r * 0.79, 0, null, ivory, 1.8, 3.66, 4.7);
        oval(x, y, r * 0.88, r * 0.88, 0, null, rose + 'b0', 1.7, 0.26, 1.27);
        dot(x - r * 0.41, y - r * 0.45, max(1, r * 0.11), ivory);
      }
      break;
    }
    case 'firefly': {
      for (let i = 0; i < 17; i++) {
        const fn = (q) => [
          160 + sin(i * 7 + q * 4) * 94 + sin(i + q * 8) * 17,
          117 + cos(i * 4 + q * 4.8) * 45 + sin(i * 2 + q * 5) * 16
        ];
        const [x, y] = fn(t);
        curve((q) => fn(t - 0.1 + 0.1 * q), '#d4e97a50', 1, 12);
        glow(x, y, 7 + noise(i) * 10, '#d5ed73');
        dot(x, y, 1.6 + noise(i), '#f4ffa4');
        if (i % 4 === 0) {
          oval(x - 2, y - 2.7, 3.3, 1.3, 0.6, '#ddfbd59a');
          oval(x + 2, y - 3, 3, 1.3, -0.55, '#ddfbd59a');
        }
      }
      break;
    }
    case 'petal':
    case 'leaf': {
      const autumn = id === 'leaf';
      for (let n = 0; n < 2; n++)
        curve(
          (q) => [
            23 + 274 * q,
            110 + sin(q * 6 + clock * 0.3 + n * 0.4) * (25 + n * 8) + (n - 1) * 15
          ],
          autumn ? '#ddb47545' : '#e39da548',
          1,
          45
        );
      for (let i = 0; i < 25; i++) {
        const u = frac(noise(i + 53) + t * 0.7);
        const x = autumn
          ? 160 + cos(u * 9 + clock * 0.5) * (115 - 29 * u)
          : 18 + frac(noise(i) + u * 0.3) * 286;
        const y = 17 + u * 183 + 8 * sin(i + clock),
          s = 0.48 + noise(i + 21) * 0.78;
        at(x, y, s, i + clock * (autumn ? 0.47 : 0.32), () => {
          c.scale(0.56 + 0.44 * abs(cos(i + clock * 0.65)), 1);
          if (autumn) {
            path(
              'M-10 1Q-9 -7 -3 -5L0 -8L3 -4L9 -5L7 -1L12 1Q4 8 -6 4Z',
              i % 2 ? '#e19349' : '#d3af53',
              '#fee3a4',
              0.85
            );
            path('M-13 3Q-2 0 9 0M0 0L2 -3M-4 1L-1 3', null, '#886344', 0.9);
          } else {
            path(
              'M-8 4Q-7 -3 -3 -6Q1 -9 1 -4Q7 -7 9 -4Q7 2 -1 4Q-5 6 -8 4Z',
              i % 3 ? rose : '#ffdbcf',
              '#ffe4da',
              0.7
            );
            path('M-7 4Q-1 2 3 -3', null, '#ca7f98', 0.9);
          }
        });
      }
      break;
    }
    case 'rain': {
      for (let i = 0; i < 49; i++) {
        const u = frac(noise(i) + t * 1.36),
          x = 14 + noise(i + 91) * 294 - u * 17,
          y = 14 + u * 183,
          len = 6 + noise(i + 11) * 15;
        if (u < 0.87)
          pen(
            [
              [x + len * 0.27, y - len],
              [x, y]
            ],
            grad(x, y - len, x, y, [
              [0, blue + '00'],
              [1, '#bdeaff']
            ]),
            1 + noise(i) * 0.8
          );
        else oval(x, 190, (u - 0.86) * 73, (u - 0.86) * 18, 0, null, aqua + 'a0', 1.1);
      }
      break;
    }
    case 'confetti': {
      for (let i = 0; i < 57; i++) {
        const u = clamp((t - noise(i) * 0.13) / 0.88),
          a = -PI * 0.5 + (noise(i + 37) - 0.5) * 2.43,
          speed = 99 + noise(i + 61) * 112;
        const x = 160 + cos(a) * speed * u,
          y = 184 + sin(a) * speed * 1.95 * u + 160 * u * u;
        at(x, y, 0.58 + noise(i) * 0.62, i + clock * (0.45 + noise(i)), () => {
          c.scale(0.38 + 0.62 * abs(cos(clock + i)), 1);
          path('M-4 -4L4 -3L3 5L-4 3Z', colors[i % 6]);
          path('M-4 -4L4 -3L2 -1L-3 -2Z', ivory + 'a0');
        });
      }
      dust(160, 120, 94, 14, gold);
      break;
    }
    case 'spiral': {
      glow(159, 115, 61, violet);
      glow(160, 115, 23, blue);
      for (let j = 0; j < 3; j++) {
        const fn = (q) => {
          const a = q * 5 + (tau * j) / 3 + clock * 0.42,
            r = 8 + q * 92;
          return [160 + cos(a) * r, 113 + sin(a) * r * 0.63];
        };
        curve(fn, [violet, blue, rose][j] + 'aa', 2.1, 55);
        for (let i = 0; i < 56; i++) {
          const q = noise(i + j * 71),
            [x, y] = fn(q),
            size = 0.5 + noise(i + 29) * 1.6;
          dot(
            x + (noise(i + 14) - 0.5) * 18 * q,
            y + (noise(i + 36) - 0.5) * 16 * q,
            size,
            colors[(i + j) % 6]
          );
        }
        comet(fn, frac(t * 0.54 + j * 0.28), 0.11, [rose, blue, violet][j], 2.8, j);
      }
      glint(160, 113, 7, ivory, 0.3);
      break;
    }
    case 'meteor': {
      for (let i = 0; i < 7; i++) {
        const fn = (q) => [318 - q * 292 + noise(i) * 20, 9 + q * 149 + (noise(i + 9) - 0.5) * 77];
        comet(
          fn,
          frac(t * 0.91 + i / 7),
          0.16 + noise(i) * 0.1,
          i % 3 ? blue : gold,
          2 + noise(i + 18) * 1.7,
          i * 8
        );
      }
      break;
    }
    case 'music': {
      for (let i = 0; i < 5; i++)
        curve(
          (q) => [31 + 258 * q, 146 - 57 * q + 13 * sin(q * 6 + clock * 0.34) + i * 4],
          i === 2 ? '#e2c39492' : '#abc9e55b',
          0.9,
          45
        );
      for (let i = 0; i < 8; i++) {
        const u = frac(t * 0.37 + i / 8),
          x = 34 + 250 * u,
          y = 143 - 60 * u + 13 * sin(u * 6 + clock * 0.34) - 8 + (i % 3) * 6;
        at(x, y, 0.62 + noise(i + 5) * 0.57, 0.14 * sin(clock + i), () => {
          const col = colors[i % 6];
          glow(0, -9, 15, col);
          oval(-3, 0, 5, 3.4, -0.4, col, ivory + '9d', 0.8);
          path('M1 -1V-24Q12 -21 10 -15Q8 -19 1 -18Z', col, col, 1.5);
          if (i % 3 === 0) {
            path('M1 -24L15 -27V-6', null, col, 2.3);
            oval(12, -5, 4.5, 3, -0.4, col);
          }
        });
      }
      break;
    }
    case 'butterfly': {
      for (let i = 0; i < 5; i++) {
        const fn = (q) => [160 + sin(q * 4 + i * 1.26) * 85, 111 + sin(q * 7 + i * 2.8) * 43];
        const [x, y] = fn(t),
          col = [aqua, violet, rose, blue, gold][i];
        curve((q) => fn(t - 0.16 + 0.16 * q), col + '58', 1.4, 18);
        glow(x, y, 21, col);
        at(x, y, 0.66 + noise(i) * 0.53, 0.32 * cos(clock + i), () => {
          c.scale(0.48 + 0.52 * abs(sin(clock * 1.6 + i)), 1);
          for (const s of [-1, 1]) {
            c.save();
            c.scale(s, 1);
            path(
              'M0 1C1 -6 8 -21 17 -16C22 -10 15 -3 9 0C20 -2 13 12 7 12Q3 11 0 1Z',
              grad(0, -15, 12, 12, [
                [0, ivory],
                [0.36, col],
                [1, '#555189']
              ]),
              col,
              1
            );
            path('M1 0Q9 -4 15 -13M1 1L10 7', null, '#344769a8', 1);
            dot(13, -10, 1.6, ivory);
            c.restore();
          }
          path('M0 6L0 -5M0 -4Q-2 -10 -4 -9M0 -4Q2 -10 4 -9', null, '#ffedcf', 1.4);
        });
      }
      break;
    }
    case 'ring': {
      const x = 159,
        y = 117,
        tilt = -0.36;
      function orbit(q, rx, ry) {
        return [
          x + rx * cos(q) * cos(tilt) - ry * sin(q) * sin(tilt),
          y + rx * cos(q) * sin(tilt) + ry * sin(q) * cos(tilt)
        ];
      }
      for (let i = 0; i < 3; i++)
        oval(x, y, 65 + i * 19, 17 + i * 7, tilt, null, [gold, blue, violet][i] + 'ba', 1.2);
      glow(x, y, 43, blue);
      const sphere = c.createRadialGradient(x - 8, y - 9, 1, x, y, 21);
      sphere.addColorStop(0, '#fff3cb');
      sphere.addColorStop(0.38, '#deb69b');
      sphere.addColorStop(1, '#5a557d');
      dot(x, y, 21, sphere);
      oval(x, y, 64, 17, tilt, null, gold, 2.2, 0, PI);
      for (let i = 0; i < 3; i++) {
        const [mx, my] = orbit(clock * (0.6 + i * 0.2) + i * 2.2, 65 + i * 19, 17 + i * 7);
        glow(mx, my, 10, colors[i]);
        dot(mx, my, 4 + i, colors[i]);
        dot(mx - 1, my - 1, 1.2, ivory);
      }
      dust(x, y, 119, 15, blue);
      break;
    }
    case 'lotuslight':
    case 'wings': {
      const lotus = id === 'lotuslight',
        col = lotus ? rose : aqua,
        centerY = lotus ? 162 : 141;
      glow(160, centerY - 22, 68, col);
      for (let layer = 0; layer < 2; layer++)
        for (const side of [-1, 1]) {
          const n = lotus ? 4 : 7;
          for (let i = n - 1; i >= 0; i--) {
            const a = lotus
              ? side * (i * 0.29 + 0.08) * (0.48 + 0.55 * sin(PI * t))
              : side * (0.65 + i * 0.136 + 0.09 * sin(clock));
            const h = (lotus ? 76 - i * 7 : 107 - i * 3) * (layer ? 0.72 : 1),
              w = lotus ? 17 : 9;
            at(160 + (lotus ? 0 : side * 11), centerY + (layer ? 6 : 0), 1, a, () => {
              c.scale(w / 12, h / 70);
              path(
                'M0 0C-14 -15 -15 -46 0 -70C5 -50 16 -34 10 -17Q7 -6 0 0Z',
                grad(0, -70, 6, 0, [
                  [0, ivory + 'f2'],
                  [0.42, col + 'b5'],
                  [1, lotus ? '#a45a9066' : '#659bb266']
                ]),
                col,
                0.95
              );
              path('M0 -2Q-3 -36 0 -65', null, ivory + 'ab', 0.95);
            });
          }
        }
      if (lotus) {
        oval(160, 169, 48, 7, 0, null, aqua + '75', 1);
        for (let i = 0; i < 7; i++) glint(145 + i * 5, 151 - sin((i * PI) / 6) * 10, 3.8, gold);
      } else {
        glint(160, 141, 10, gold);
        dust(160, 125, 103, 25, ivory);
      }
      break;
    }
    case 'lightning': {
      const paths = [
        [
          [100, 25],
          [89, 55],
          [99, 53],
          [76, 91],
          [95, 83],
          [73, 126],
          [90, 118],
          [68, 165]
        ],
        [
          [209, 48],
          [194, 76],
          [206, 71],
          [187, 106],
          [204, 98],
          [179, 153]
        ]
      ];
      for (const pts of paths) {
        const visible = pts.slice(0, min(pts.length, 2 + Math.floor(t * 19)));
        pen(visible, '#baa3ed27', 10);
        pen(visible, '#ba9cf3', 3.3);
        pen(visible, '#f0e2ff', 1.4);
        const [x, y] = visible[visible.length - 1];
        glow(x, y, 16 + 5 * sin(PI * t), violet);
        if (t > .34) {
          const fall = (t - .34) / .66;
          for (let i = 0; i < 9; i++) {
            const spread = (noise(i + 3) - .5) * 28 * fall;
            const py = y + (3 + 16 * noise(i + 31)) * fall * fall;
            dot(x + spread, py, 1.5 - fall * .8, blue);
          }
        }
        const [bx, by] = pts[3];
        if (t > 0.28)
          pen(
            [
              [bx, by],
              [bx + 22, by + 5],
              [bx + 18, by + 13],
              [bx + 38, by + 24]
            ],
            '#b9bcf3',
            1.3
          );
      }
      for (let i = 0; i < 9; i++)
        glow(81 + i * 18 + 5*t, 35 + sin(i + clock*.18) * 8, 14 + noise(i) * 10, '#8d9ecd', '40');
      break;
    }
    case 'rainbowtrail': {
      const advance = ease(t * 1.31);
      const rainbow = [rose, ochre, gold, mint, aqua, violet];
      for (let i = 0; i < 6; i++) {
        const fn = (q) => [
          160 - (111 - i * 4.8) * cos(PI * q),
          153 - (101 - i * 4.8) * sin(PI * q)
        ];
        curve((q) => fn(q * advance), rainbow[i] + 'ce', 4.6, 55);
        if (i === 0) comet(fn, advance, 0.12, gold, 3.6);
      }
      dust(57, 148, 24, 12, ivory, 7);
      break;
    }
    case 'fish': {
      for (let i = 0; i < 7; i++) {
        const u = frac(t * 0.65 + i / 7),
          x = 24 + u * 270,
          y = 113 + sin(u * 8 + i * 0.4) * 34 + ((i % 3) - 1) * 15;
        const col = [gold, aqua, rose][i % 3];
        at(x, y, 0.62 + noise(i + 9) * 0.65, 0.18 * cos(u * 8), () => {
          path('M-9 0Q-18 -9 -20 -7L-18 0L-20 8Q-16 7 -8 2Z', col + 'd0', col, 0.9);
          path(
            'M-10 0Q0 -11 12 -5Q17 -2 19 0Q10 12 -2 6Z',
            grad(0, -7, 4, 8, [
              [0, ivory],
              [0.45, col],
              [1, '#667c95']
            ]),
            col,
            0.95
          );
          path('M-1 -5L3 -11L9 -6M0 2L-4 8L4 5', col + 'b0');
          path('M9 -5Q6 1 10 5', null, '#465e75', 1);
          dot(13, -1.5, 1.7, '#253959');
          dot(13.5, -2, 0.7, ivory);
        });
        oval(x - 22, y + 4, 2.3, 2.1, 0, null, blue + 'ba', 1);
      }
      break;
    }
    case 'pulse': {
      const map = (x, y) =>
        grad(x, y, x + 244, y, [
          [0, violet + '60'],
          [0.28, blue],
          [0.52, aqua],
          [0.78, gold],
          [1, rose + '85']
        ]);
      const ink = map(35, 0);
      for (let i = 0; i < 45; i++) {
        const x = 30 + i * 5.9,
          h = 4 + (14 + 32 * abs(sin(i * 0.24 + clock * 0.28))) * abs(cos(i * 0.33 - clock * 0.62));
        pen(
          [
            [x, 121 - h],
            [x, 121 + h * 0.74]
          ],
          ink,
          2.7
        );
        dot(x, 118 - h, 1.5, ivory);
      }
      curve((q) => [29 + 264 * q, 121 + 9 * sin(q * 26 - clock)], ivory + '9a', 1.4, 80);
      break;
    }
    case 'ribbon': {
      const fn = (q, n) => [
        18 + 282 * q,
        119 +
          sin(q * 7 - clock * 0.48) * 24 +
          sin(q * 12 + clock * 0.33) * 10 +
          n * (0.3 + 0.7 * sin(PI * q))
      ];
      for (let i = 0; i < 27; i++) {
        const col = i < 9 ? aqua : i < 18 ? blue : violet;
        curve(
          (q) => fn(q, i - 13),
          col + (i % 8 === 0 ? 'ce' : '62'),
          i % 8 === 0 ? 1.65 : 1.15,
          53
        );
      }
      for (let i = 0; i < 48; i++) {
        const q = i / 47,
          [x, y] = fn(q, -10);
        const h = 6 + 16 * (1 + sin(q * 7 - clock * 0.48)) * 0.5;
        pen(
          [
            [x, y],
            [x + 1, y - h]
          ],
          grad(x, y - h, x, y, [
            [0, aqua + '00'],
            [1, aqua + '55']
          ]),
          1
        );
      }
      dust(162, 119, 106, 17, ivory);
      break;
    }
    case 'portal': {
      const x = 160,
        y = 109,
        r = 67 * (0.63 + 0.37 * ease(t * 3));
      glow(x, y, r + 12, violet);
      for (let j = 0; j < 2; j++) {
        const radius = r * (1 - j * 0.19),
          angle = clock * (j ? 0.2 : -0.16) + j * 0.23;
        curve(
          (q) => {
            const a = q * tau + angle;
            return [x + radius * cos(a), y + radius * sin(a)];
          },
          j ? blue + 'a5' : violet,
          1.5,
          6
        );
      }
      for (let i = 0; i < 24; i++) {
        const a = (tau * i) / 24 + clock * 0.13,
          inner = r + (i % 3 ? 3 : -1);
        pen(
          [
            [x + inner * cos(a), y + inner * sin(a)],
            [x + (r + 7) * cos(a), y + (r + 7) * sin(a)]
          ],
          i % 3 ? blue + '9c' : gold,
          1.5
        );
      }
      oval(x, y, r - 7, r - 7, 0, null, blue + '9c', 1);
      glint(x, y, 16, aqua);
      dust(x, y, r * 0.75, 18, violet, 5);
      break;
    }
    case 'constellation': {
      const pts = [
        [43, 135],
        [77, 81],
        [108, 99],
        [154, 58],
        [194, 77],
        [225, 58],
        [253, 84],
        [268, 130],
        [226, 113],
        [194, 77]
      ];
      const advance = ease(t * 1.27) * (pts.length - 1);
      for (let i = 0; i < pts.length - 1; i++) {
        const u = clamp(advance - i),
          [x, y] = pts[i],
          [xx, yy] = pts[i + 1];
        pen(
          [
            [x, y],
            [x + (xx - x) * u, y + (yy - y) * u]
          ],
          blue + 'c2',
          1.45
        );
      }
      pts.forEach(([x, y], i) => {
        glow(x, y, 11, blue);
        glint(x, y, 5 + (i % 3) * 1.6, ivory, 0.15);
        dot(x, y, 1.4, gold);
      });
      dust(156, 102, 125, 28, blue, 9);
      break;
    }
    case 'jelly': {
      for (let i = 0; i < 3; i++) {
        const col = [aqua, rose, violet][i],
          x = 65 + i * 93 + 7 * cos(clock * 0.6 + i),
          y = 95 + 16 * sin(clock * 0.7 + i * 2);
        at(x, y, [0.83, 1.15, 0.72][i], 0.11 * sin(i + clock * 0.5), () => {
          glow(0, -4, 34, col);
          const w = 1 + 0.065 * sin(clock * 1.3 + i);
          c.scale(w, 1 / w);
          for (let j = 0; j < 7; j++)
            curve(
              (q) => [
                -16 + j * 5 + sin(q * 6 + clock + i + j * 0.35) * q * 5,
                2 + q * (30 + noise(j + 21) * 25)
              ],
              j % 2 ? col : col + '9e',
              j % 2 ? 1.15 : 1.8,
              19
            );
          path(
            'M-22 2C-21 -28 18 -31 23 1Q17 8 13 3Q8 10 4 3Q-2 9 -7 3Q-12 8 -16 2Q-19 5 -22 2Z',
            grad(0, -24, 0, 6, [
              [0, ivory + 'ee'],
              [0.35, col + '9f'],
              [1, col + '62']
            ]),
            col,
            1.4
          );
          path('M-16 -6Q-12 -16 -4 -17M-9 1Q-8 -12 -2 -18M5 2Q5 -11 2 -18', null, ivory + 'af', 1);
        });
      }
      break;
    }
    case 'lantern': {
      for (let i = 0; i < 8; i++) {
        const far = noise(i + 31),
          x = 31 + noise(i) * 256 + 6 * sin(clock + i),
          y = 211 - frac(noise(i + 18) + t * (0.55 + far * 0.21)) * 187;
        at(x, y, 0.52 + far * 0.67, i * 0.02 - 0.11 + sin(clock + i) * 0.06, () => {
          glow(0, 0, 29, ochre);
          path(
            'M-12 -14Q-3 -18 12 -13L10 2L6 13H-6L-10 4Z',
            grad(-12, -6, 11, 4, [
              [0, '#c6584e'],
              [0.45, '#ffc477'],
              [0.68, '#ffdc94'],
              [1, '#ba5d47']
            ]),
            '#f4b387',
            1
          );
          path('M-8 -12L-5 9M7 -12L5 9', null, '#ae654f9c', 0.85);
          oval(0, 12, 6.6, 2.1, 0, '#704956', '#f6bf7c', 0.85);
          glint(0, 8, 4.1, ivory);
        });
      }
      break;
    }
    case 'paw': {
      for (let i = 0; i < 9; i++) {
        const u = clamp((t - i * 0.078) * 8);
        if (!u) continue;
        const x = 43 + i * 29,
          y = 167 - i * 11 + (i % 2) * 19 + (1 - u) * 6;
        at(x, y, (0.7 + u * 0.23) * (1 - i * 0.023), -0.33 + i * 0.03, () => {
          const g = grad(-7, -5, 8, 9, [
            [0, '#fff3c7'],
            [0.62, '#f0c276'],
            [1, '#b98175']
          ]);
          path('M-7 4Q-8 1 -4 -2Q0 -9 4 -3Q11 3 7 6Q5 8 1 6Q-6 10 -7 4Z', g, gold, 0.8);
          for (const [dx, dy, a] of [
            [-8, -5, -0.45],
            [-3, -10, -0.22],
            [3, -10, 0.12],
            [8, -6, 0.46]
          ])
            oval(dx, dy, 2.3, 3.7, a, g, ivory + '9a', 0.6);
        });
        if (i % 2 === 0) glint(x + 12, y - 9, 2.7, ivory);
      }
      break;
    }
    case 'pinwheel': {
      const x = 157,
        y = 100,
        a = clock * 0.39 - 0.25;
      pen(
        [
          [x, y],
          [x + 7, 190]
        ],
        '#ae8572',
        4
      );
      pen(
        [
          [x + 1, y],
          [x + 8, 189]
        ],
        '#f1cba1',
        1.2
      );
      for (let i = 0; i < 6; i++) {
        const col = colors[i];
        at(x, y, 1, a + (i * tau) / 6, () => {
          path(
            'M0 0L58 -41Q64 -27 55 -3L27 13Z',
            grad(31, -34, 16, 11, [
              [0, ivory],
              [0.42, col],
              [1, '#777492']
            ]),
            col,
            1
          );
          path('M0 0L55 -3L27 13Z', '#384c735c');
          path('M1 0L55 -3', null, ivory + 'b0', 1);
        });
      }
      dot(x, y, 5.6, gold);
      dot(x - 1, y - 1, 2.7, ivory);
      for (let i = 0; i < 2; i++)
        oval(
          x,
          y,
          77 + i * 6,
          77 + i * 6,
          0,
          null,
          gold + '75',
          1,
          i * PI + clock * 0.39,
          i * PI + 0.65 + clock * 0.39
        );
      break;
    }
    case 'crane': {
      for (let i = 0; i < 4; i++) {
        const u = frac(t * 0.58 + i * 0.245),
          x = 25 + u * 267,
          y = 153 - 81 * u + (i % 2) * 13 + 8 * sin(u * 7 + i);
        const col = [ivory, blue, rose, aqua][i];
        at(x, y, 0.51 + noise(i + 12) * 0.62, -0.13, () => {
          const wing = -20 - 10 * sin(clock * 0.84 + i);
          path('M-24 -6L-8 -2L3 7L-6 10Z', '#b7b5ca', ivory, 0.7);
          path('M-15 0L-4 -15L4 3L12 0L20 -11L24 -10L28 -4L22 -6L14 6L2 10Z', col, ivory, 0.7);
          pen(
            [
              [-12, 0],
              [-4, -14],
              [3, 5]
            ],
            '#8895bb',
            0.9
          );
          c.beginPath();
          c.moveTo(-11, 0);
          c.lineTo(-13, wing);
          c.lineTo(7, 5);
          c.lineTo(-1, 8);
          c.closePath();
          c.fillStyle = grad(-8, wing, 7, 6, [
            [0, ivory],
            [0.58, col],
            [1, '#a8a6c1']
          ]);
          c.fill();
          c.strokeStyle = ivory;
          c.lineWidth = 0.8;
          c.stroke();
          pen(
            [
              [-13, wing],
              [-2, 3],
              [6, 5]
            ],
            '#9ba2bb',
            0.85
          );
        });
        if (i === 1) dust(x - 21, y + 5, 17, 7, gold);
      }
      break;
    }
  }
  c.restore();
}

// Previews and the walking scene share a single animator. Replay clicks during
// the same animation are ignored, and switching items cancels pending work.
let activeEffect;
function playForestEffect(container, id) {
  if (!id || id === 'quiet' || document.hidden || !container.isConnected) return;
  const dialog = container.closest('dialog');
  if (dialog && !dialog.open) return;
  if (activeEffect?.container === container && activeEffect.id === id && activeEffect.canvas.isConnected)
    return;
  activeEffect?.stop();
  const canvas = document.createElement('canvas');
  canvas.className = 'forest-effect';
  canvas.dataset.effect = id;
  canvas.width = 640;
  canvas.height = 480;
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  const start = performance.now();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame, timer;
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    dialog?.removeEventListener('close', stop);
    canvas.remove();
    activeEffect = null;
  }
  function draw(now) {
    const t = Math.max(0, (now - start) / 2800);
    if (t >= 1 || !canvas.isConnected || (dialog ? !dialog.open : document.querySelector('dialog[open]')))
      return stop();
    paintEffect(canvas, id, still ? 0.55 : t);
    if (still) timer = setTimeout(stop, 2600);
    else frame = requestAnimationFrame(draw);
  }
  activeEffect = { container, id, canvas, stop };
  dialog?.addEventListener('close', stop);
  frame = requestAnimationFrame(draw);
}

const effectButton = document.getElementById('play-effect');
const effectCooldownMs = 5000;
let equippedEffect = 'quiet';
let effectReadyAt = 0;
let effectTimer;

// Use one deadline for both controls, even after a render or outfit change.
function refreshEffectButton(effect = equippedEffect) {
  equippedEffect = effect;
  effectButton.hidden = !effect || effect === 'quiet';
  clearTimeout(effectTimer);
  const remaining = Math.max(0, effectReadyAt - performance.now());
  const seconds = Math.ceil(remaining / 1000);
  effectButton.disabled = seconds > 0;
  effectButton.querySelector('span').textContent = seconds ? `冷卻 ${seconds} 秒` : '✦ 施放特效';
  effectButton.style.setProperty('--effect-charge', 1 - remaining / effectCooldownMs);
  if (seconds && !effectButton.hidden && !document.hidden)
    effectTimer = setTimeout(refreshEffectButton, Math.ceil(remaining % 1000 || 1000));
}

function castForestEffect() {
  if (
    effectButton.hidden || performance.now() < effectReadyAt || document.hidden ||
    document.querySelector('dialog[open]')
  ) return;
  effectReadyAt = performance.now() + effectCooldownMs;
  refreshEffectButton();
  playForestEffect(document.getElementById('walker'), equippedEffect);
}

effectButton.addEventListener('click', castForestEffect);
window.addEventListener('keydown', (event) => {
  if (
    event.key.toLowerCase() !== 'f' || event.repeat || event.isComposing ||
    event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
    event.target.closest?.('input, textarea, select, [contenteditable]')
  ) return;
  castForestEffect();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) activeEffect?.stop();
  refreshEffectButton();
});
