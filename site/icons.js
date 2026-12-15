// Tiny pixel illustrations drawn specifically for the forest's landmarks.
const artPalette = {
  k: '#212438',
  d: '#393650',
  p: '#69548d',
  v: '#9c83d0',
  u: '#c9b6f2',
  b: '#506d99',
  t: '#38665f',
  g: '#5c9477',
  l: '#9ec792',
  r: '#98575b',
  c: '#d28376',
  a: '#e9b16e',
  y: '#ffdc87',
  w: '#fff1c9',
  h: '#75513f',
  n: '#aa7352',
  f: '#dca378',
  s: '#a4c8d1'
};
const artMaps = {
  logo: [
    '.......y........',
    '.......y........',
    '......yyy....w..',
    '......ywy...www.',
    '.....yywyy...w..',
    '...yyywwwyyy....',
    '.yyywwwwwwwyyy..',
    '...yyywwwyyy....',
    '.....yywyy......',
    '......ywy.......',
    '..y...yyy.......',
    '.yyy...y........',
    '..y....y........'
  ],
  stars: [
    '.............y...',
    '......w.....yyy..',
    '.....yyy.....y...',
    '..yyyywyyyy......',
    '...yywwwyy.......',
    '....ywyyy........',
    '...yy...yy.......',
    '..............s..',
    '..s.......ss.....',
    '.....b...sb......',
    '......bbbs.......',
    '........b........'
  ],
  meals: [
    '.......ss........',
    '......s..s.......',
    '.....s..s........',
    '......s..........',
    '.........a...a...',
    '.....llll.g.ll...',
    '....fyyyaaggggg..',
    '...wwwwwwwwwwwww.',
    '...cfffffffffffc.',
    '....rcccccccfrr..',
    '.....rrccccrrr...',
    '.......rrrrr.....',
    '......hhhhhhh....'
  ],
  diary: [
    '..........l......',
    '.........gl.gl...',
    '.........tggl....',
    '..nnn....tg..nnn.',
    '.hyywwnn.nnyywwwh',
    '.hyywwwynywwwwwwh',
    '.hyaannynywnaawwh',
    '.hyyyyyynywwwwwwh',
    '.hyaannynywnaawwh',
    '.hyyyyyynywwwwwwh',
    '.nnhhhhhnnhhhhhhn',
    '..nnnnnnhnnnnnnn.'
  ],
  booking: [
    '........w........',
    '......uuuuu......',
    '....uvwwwvuup....',
    '...pvvuwuvvvup...',
    '...pvvuuuvvvvp...',
    '...pvuuuvvuvvp...',
    '....pvvvvvuvp....',
    '.....ppvvvpp.....',
    '.....aaayaaa.....',
    '......hnnnh......',
    '.....nyyyyan.....',
    '....nnnnnnnnn....'
  ],
  ideas: [
    '........rrr......',
    '........rcc......',
    '....bbbsrbbbb....',
    '...bsssssssbdb...',
    '..bssssssssbdbb..',
    '..bbddddsssbdbb..',
    '..bbyyyasssbdbb..',
    '..bbbbbbsbbbdbb..',
    '...ddddddddddd...',
    '.......nn........',
    '.......nh........',
    '.......nh........',
    '.....ggnhgg......'
  ]
};
const iconPaths = {
  campus: 'M2 9 12 3l10 6-10 6L2 9Zm4 3v5q6 5 12 0v-5m4-3v8',
  hanger: 'M10 6a2 2 0 1 1 3 1.7L12 9v2l9 5a1.4 1.4 0 0 1-.7 2.6H3.7A1.4 1.4 0 0 1 3 16l9-5',
  coin: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5 1.6 3.4L17 12l-3.4 1.6L12 17l-1.6-3.4L7 12l3.4-1.6Z',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2Z',
  pin: 'M12 21s7-7.4 7-12a7 7 0 0 0-14 0c0 4.6 7 12 7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  spark:
    'm14 2 2.4 6.6L23 11l-6.6 2.4L14 20l-2.4-6.6L5 11l6.6-2.4L14 2ZM2 17l3 1 1 3 1-3 3-1',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16 8l-3 5-5 3 3-5 5-3Z',
  map: 'm2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2V5Zm6-2v15m8-12v15',
  chevron: 'm6 9 6 6 6-6',
  star: 'm12 2 3 6.3 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1L12 2Z',
  plus: 'M12 5v14M5 12h14'
};
function decorate(root = document) {
  for (const el of root.querySelectorAll('[data-art]:empty')) {
    const rows = artMaps[el.dataset.art];
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(...rows.map((row) => row.length));
    canvas.height = rows.length;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    rows.forEach((row, y) =>
      [...row].forEach((color, x) => {
        if (artPalette[color]) {
          ctx.fillStyle = artPalette[color];
          ctx.fillRect(x, y, 1, 1);
        }
      })
    );
    canvas.setAttribute('aria-hidden', 'true');
    el.append(canvas);
  }
  for (const el of root.querySelectorAll('[data-icon]:empty')) {
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      iconPaths[el.dataset.icon] +
      '"/></svg>';
  }
}
