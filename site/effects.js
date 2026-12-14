// Preview and world use the same normalized timeline. No motion runs while an effect is idle.
function paintEffect(canvas, id, t) {
  const c = canvas.getContext('2d');
  const pi = Math.PI,
    turn = 2 * pi;
  c.save();
  c.scale(canvas.width / 320, canvas.height / 240);
  c.clearRect(0, 0, 320, 240);
  const gold = '#ffe69a',
    teal = '#72fff1',
    pink = '#ff94ba';
  const palette = [gold, teal, pink, '#a3baff', '#ffba73', '#e0b0fa'];
  const { sin, cos } = Math;
  function dot(x, y, r, color) {
    c.beginPath();
    c.fillStyle = color;
    c.arc(x, y, r, 0, turn);
    c.fill();
  }
  function line(points, color, width = 2, fill = false) {
    c.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = width;
    c.lineJoin = 'round';
    if (fill) c.fill();
    else c.stroke();
  }
  function ring(x, y, rx, ry, color, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, turn);
    c.lineWidth = 1.8;
    c.strokeStyle = color;
    c.stroke();
  }
  function spark(x, y, r, color) {
    line(
      [
        [x - r, y],
        [x + r, y]
      ],
      color,
      1.8
    );
    line(
      [
        [x, y - r],
        [x, y + r]
      ],
      color,
      1.8
    );
    dot(x, y, r * 0.36, '#fff8cf');
  }
  const curve = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / (n - 1), i));
  const time = turn * t;
  c.lineCap = 'round';
  c.globalAlpha = Math.min(1, t * 9, (1 - t) * 6);
  c.shadowBlur = 4;
  c.shadowColor = '#ffc57999';
  switch (id) {
    case 'firework':
      for (const [x, y, delay, color] of [
        [156, 74, 0, gold],
        [86, 90, 0.18, teal],
        [239, 91, 0.31, pink]
      ]) {
        const u = (t - delay) * 1.48;
        if (u < 0 || u > 1) continue;
        for (let i = 0; i < 24; i++) {
          const a = (turn * i) / 24,
            r = (i % 2 ? 62 : 42) * Math.sqrt(u);
          const px = x + r * cos(a),
            py = y + r * sin(a) + 25 * u * u;
          line(
            [
              [px - cos(a) * 9, py - sin(a) * 9],
              [px, py]
            ],
            color,
            2
          );
          dot(px, py, 2.4 * (1 - u), gold);
        }
      }
      break;
    case 'sparkler': {
      const x = 194 + 19 * sin(time),
        y = 113 + 18 * cos(time);
      line(
        [
          [181, 166],
          [x, y]
        ],
        '#f8dbc1',
        3
      );
      for (let i = 0; i < 31; i++) {
        const a = i * 2.4,
          r = 10 + ((i / 31 + 5 * t) % 1) * 36;
        line(
          [
            [x + cos(a) * r * 0.57, y + sin(a) * r * 0.57],
            [x + cos(a) * r, y + sin(a) * r]
          ],
          i % 3 ? gold : '#fff',
          1.6
        );
      }
      spark(x, y, 10, 'white');
      break;
    }
    case 'ripple':
      for (let i = 0; i < 4; i++) {
        const r = 124 * ((t + i / 4) % 1);
        ring(160, 181, r, r * 0.25, teal);
      }
      break;
    case 'heart':
      for (let i = 0; i < 52; i++) {
        const a = (i / 52) * turn + time;
        dot(
          160 + 78 * sin(a) ** 3,
          92 - 5 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)),
          2.7 + (i % 3) * 0.5,
          pink
        );
      }
      break;
    case 'snow':
      for (let i = 0; i < 34; i++) {
        const x = ((i * 47) % 296) + 10 + sin(time + i) * 11,
          y = (i * 67 + t * 211) % 216;
        for (let j = 0; j < 3; j++) {
          const a = (j * pi) / 3 + t;
          line(
            [
              [x - 5 * cos(a), y - 5 * sin(a)],
              [x + 5 * cos(a), y + 5 * sin(a)]
            ],
            '#d9f9ff',
            1.4
          );
        }
      }
      break;
    case 'bubble':
      for (let i = 0; i < 15; i++) {
        const x = 46 + ((i * 37) % 224) + sin(time + i) * 19,
          y = 206 - ((i * 23 + t * 194) % 190),
          r = 6 + (i % 5) * 2;
        ring(x, y, r, r, '#abedff');
        dot(x - r * 0.4, y - r * 0.5, 2, 'white');
      }
      break;
    case 'firefly':
      for (let i = 0; i < 28; i++) {
        const a = time * 2 + i * 17;
        dot(160 + cos(a) * Math.sin(i) * 112, 125 + sin(a * 1.4) * 54, 2 + sin(a * 3), '#ddff79');
      }
      break;
    case 'petal':
      for (let i = 0; i < 31; i++) {
        const x = ((i * 19 + 98 * t) % 283) + 12,
          y = (210 * t + i * 47) % 205;
        line(
          [
            [x, y],
            [x + sin(i + time) * 5, y - 8],
            [x + 9, y - 4],
            [x + 8, y + 2]
          ],
          i % 2 ? pink : '#ffe8ec',
          1,
          true
        );
      }
      break;
    case 'rain':
      for (let i = 0; i < 65; i++) {
        const x = 10 + ((i * 47) % 305),
          y = (i * 88 + t * 460) % 218;
        line(
          [
            [x, y],
            [x - 5, y + 12]
          ],
          '#95dbff',
          1.6
        );
        if (y > 189) ring(x, 210, 6, 2, teal);
      }
      break;
    case 'confetti':
      for (let i = 0; i < 58; i++) {
        const x = 160 + sin(i * 12) * 130 * t,
          y = 174 - (300 + (i % 9) * 30) * t * (1 - t) - 24 * t;
        c.save();
        c.translate(x, y);
        c.rotate(time * 3 + i);
        c.fillStyle = palette[i % 6];
        c.fillRect(-4, -2, 9, 5);
        c.restore();
      }
      break;
    case 'spiral':
      for (let i = 0; i < 75; i++) {
        const r = i * 1.3,
          a = i * 0.27 - time;
        dot(160 + r * cos(a), 104 + r * 0.86 * sin(a), 1 + i / 32, palette[Math.floor(i / 13)]);
      }
      break;
    case 'meteor':
      for (let i = 0; i < 8; i++) {
        const u = (i * 0.18 + t) % 1,
          x = 280 - u * 250,
          y = u * 140 + i * 9;
        line(
          [
            [x, y],
            [x + 46, y - 25]
          ],
          '#9cd7fe',
          2
        );
        spark(x, y, 5, gold);
      }
      break;
    case 'music':
      for (let i = 0; i < 8; i++) {
        const u = (i * 0.13 + t) % 1,
          x = 150 + sin(i * 7 + time) * 93,
          y = 190 - u * 154;
        dot(x, y, 5, palette[i % 6]);
        line(
          [
            [x + 4, y],
            [x + 4, y - 22],
            [x + 14, y - 17]
          ],
          palette[i % 6],
          3
        );
      }
      break;
    case 'butterfly':
      for (let i = 0; i < 5; i++) {
        const a = time + i * 1.21,
          x = 160 + sin(a) * 87,
          y = 120 + sin(a * 2) * 55;
        for (const s of [-1, 1]) {
          const w = s * (6 + Math.abs(sin(time * 5)) * 11);
          line(
            [
              [x, y],
              [x + w, y - 14],
              [x + w * 0.95, y],
              [x + w * 0.55, y + 11],
              [x, y]
            ],
            palette[i],
            1,
            true
          );
        }
        line(
          [
            [x, y - 6],
            [x, y + 6]
          ],
          gold,
          2
        );
      }
      break;
    case 'ring':
      for (let i = 0; i < 3; i++) {
        const a = (i * pi) / 3,
          u = time + i;
        ring(160, 120, 96, 24, palette[i], a);
        dot(
          160 + 96 * cos(u) * cos(a) - 24 * sin(u) * sin(a),
          120 + 96 * cos(u) * sin(a) + 24 * sin(u) * cos(a),
          6,
          palette[i]
        );
      }
      break;
    case 'lotuslight':
      for (let i = 0; i < 11; i++) {
        const a = (i - 5) * 0.27 * sin(pi * t),
          r = 84;
        line(
          [
            [160, 167],
            [160 + r * sin(a - 0.2) * 0.7, 167 - r * cos(a - 0.2) * 0.7],
            [160 + r * sin(a), 167 - r * cos(a)],
            [160 + r * sin(a + 0.2) * 0.7, 167 - r * cos(a + 0.2) * 0.7],
            [160, 167]
          ],
          i % 2 ? pink : gold,
          2.4
        );
      }
      break;
    case 'lightning':
      for (const side of [-1, 1]) {
        const x = 160 + side * 78;
        line(
          [
            [x, 18],
            [x - 21, 68],
            [x + 4, 62],
            [x - 16, 100],
            [x + 19, 87],
            [x - 8, 157 + 18 * t]
          ],
          '#bcafff',
          5
        );
        line(
          [
            [x - 16, 100],
            [x - 41, 115],
            [x - 32, 136]
          ],
          'white',
          2
        );
      }
      break;
    case 'rainbowtrail':
      for (let i = 0; i < 6; i++)
        line(
          curve(50, (q) => [
            160 - (117 - i * 6) * cos(pi * q * t),
            159 - (117 - i * 6) * sin(pi * q * t)
          ]),
          palette[i],
          5
        );
      break;
    case 'fish':
      for (let i = 0; i < 7; i++) {
        const x = ((i * 41 + t * 284) % 284) + 15,
          y = 88 + 39 * sin(i * 13 + time);
        line(
          [
            [x - 16, y - 8],
            [x + 4, y + 5],
            [x + 16, y],
            [x + 4, y - 6],
            [x - 16, y + 8]
          ],
          palette[i % 3],
          1,
          true
        );
        dot(x + 8, y, 1.7, '#173450');
      }
      break;
    case 'wings':
      for (const s of [-1, 1])
        for (let i = 0; i < 8; i++) {
          const h = 80 - i * 6 + 14 * sin(time);
          line(
            [
              [160 + 18 * s, 142],
              [160 + s * (117 - 7 * i), 142 - h + i * 5],
              [160 + s * (90 - 5 * i), 142 - h + 24 + i * 5],
              [160 + s * 21, 153]
            ],
            i % 2 ? '#bbfaff' : gold,
            2
          );
        }
      break;
    case 'pulse':
      for (let i = 0; i < 40; i++) {
        const h = 7 + Math.abs(sin(time * 3 + i * 0.4)) * Math.abs(cos(i * 0.38)) * 49;
        line(
          [
            [24 + i * 7, 121 - h],
            [24 + i * 7, 121 + h]
          ],
          i % 3 ? teal : gold,
          4
        );
      }
      break;
    case 'ribbon':
      for (let i = 0; i < 6; i++)
        line(
          curve(60, (u) => [20 + u * 280, 90 + Math.sin(u * 9 + time + i * 0.13) * 30 + i * 5]),
          palette[i],
          2.2
        );
      break;
    case 'portal':
      for (let i = 0; i < 5; i++) {
        const r = 35 + i * 13;
        line(
          curve(7, (u) => [
            160 + r * cos(u * turn + t + i * 0.2),
            115 + r * sin(u * turn + t + i * 0.2)
          ]),
          palette[i],
          1.7
        );
      }
      break;
    case 'leaf':
      for (let i = 0; i < 24; i++) {
        const u = (t + i / 24) % 1,
          x = 160 + cos(u * 18 + time) * (133 - 92 * u),
          y = 20 + u * 170;
        line(
          [
            [x, y],
            [x + 11, y - 8],
            [x + 16, y],
            [x + 8, y + 4]
          ],
          i % 2 ? '#ef9c45' : '#d3e987',
          1,
          true
        );
      }
      break;
    case 'constellation': {
      const points = [
        [38, 110],
        [74, 57],
        [110, 79],
        [174, 50],
        [224, 75],
        [257, 55],
        [289, 99],
        [224, 75]
      ];
      line(points.slice(0, 2 + Math.floor(t * 12)), '#99cdfa', 1.6);
      points.forEach(([x, y], i) => spark(x, y, 6 + sin(time + i) * 2, gold));
      break;
    }
    case 'jelly':
      for (let i = 0; i < 3; i++) {
        const x = 65 + i * 95,
          y = 90 + sin(time + i * 2) * 35;
        c.beginPath();
        c.arc(x, y, 23, pi, turn);
        c.fillStyle = palette[(i + 1) % 6];
        c.fill();
        for (let j = 0; j < 5; j++)
          line(
            curve(15, (u) => [x - 16 + j * 8 + sin(u * 8 + time) * 4, y + u * 36]),
            palette[i + 1],
            1.7
          );
      }
      break;
    case 'lantern':
      for (let i = 0; i < 9; i++) {
        const x = 41 + ((i * 47) % 230),
          y = 202 - ((i * 38 + t * 184) % 186);
        line(
          [
            [x - 10, y - 15],
            [x + 10, y - 15],
            [x + 7, y + 9],
            [x - 7, y + 9]
          ],
          '#ff8846',
          1,
          true
        );
        dot(x, y, 5, gold);
        line(
          [
            [x - 7, y + 9],
            [x + 7, y + 9]
          ],
          '#7f3f4e',
          3
        );
      }
      break;
    case 'paw':
      for (let i = 0; i < Math.min(9, 1 + Math.floor(t * 14)); i++) {
        const x = 39 + i * 30,
          y = 179 - i * 13 + (i % 2) * 20;
        dot(x, y, 7, gold);
        for (let j = 0; j < 3; j++) dot(x - 5 + j * 6, y - 10 + (j - 1) ** 2 * 3, 3, gold);
      }
      break;
    case 'pinwheel':
      for (let i = 0; i < 6; i++) {
        const a = (i * pi) / 3 + time;
        line(
          [
            [160, 99],
            [160 + 86 * cos(a), 99 + 86 * sin(a)],
            [160 + 57 * cos(a + 0.71), 99 + 57 * sin(a + 0.71)]
          ],
          palette[i],
          1,
          true
        );
      }
      dot(160, 99, 10, 'white');
      break;
    case 'crane':
      for (let i = 0; i < 4; i++) {
        const x = 32 + ((210 * t + i * 59) % 255),
          y = 140 - i * 23 + sin(time) * 18,
          h = 24 * cos(time * 3 + i);
        line(
          [
            [x - 22, y - 10],
            [x, y],
            [x - 8, y - h],
            [x + 14, y],
            [x + 22, y - 13],
            [x + 28, y - 9],
            [x + 12, y + 8],
            [x, y + 8]
          ],
          i % 2 ? '#fff5d8' : '#a2eeff',
          1,
          true
        );
      }
      break;
  }
  c.restore();
}

function playForestEffect(container, id) {
  container.querySelector('.forest-effect')?.remove();
  if (!id || id === 'quiet') return;
  const canvas = document.createElement('canvas');
  canvas.className = 'forest-effect';
  canvas.width = 640;
  canvas.height = 480;
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  const start = performance.now();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(now) {
    if (!canvas.isConnected) return;
    const t = Math.max(0, (now - start) / 2800);
    if (t >= 1) {
      canvas.remove();
      return;
    }
    paintEffect(canvas, id, still ? 0.55 : t);
    if (still) setTimeout(() => canvas.remove(), 2600);
    else requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
