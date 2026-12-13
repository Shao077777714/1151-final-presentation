// Original four-facing pixel traveller. The cloak, boots and lantern move independently.
const travelerColors = {
  k: '#1e192b',
  d: '#253345',
  t: '#1e5457',
  g: '#37847c',
  m: '#6fb6a0',
  l: '#c3dbac',
  a: '#f4b458',
  y: '#ffe4a4',
  o: '#af6139',
  b: '#613d3d',
  h: '#3c2b39',
  s: '#ecb582',
  f: '#ffdab1',
  r: '#9d5547',
  w: '#fff3c6',
  p: '#745367'
};
const hood = [
  '......kkkkkk....',
  '....kktgmmggkk..',
  '...ktgmmmmlmgmk.',
  '..ktgmgggggggmgk',
  '.ktgmggttttttggk',
  '.ktggthhbhhhtggk',
  '.ktgthhsshsfhtgk',
  '.kttthsfksfkkgtk',
  '..kttbsffsfstgtk',
  '...kgtbsffsbtgk.',
  '....kgtthbbtgk..'
];
const backHood = [
  '......kkkkkk....',
  '....kktgmmggkk..',
  '...ktgmmmmlmgmk.',
  '..ktgmmmgmmggmgk',
  '.ktgmggggmmggmgk',
  '.ktgggttgggggggk',
  '.ktggtttttgggggk',
  '.kttgttggtttggtk',
  '..kttgtgggttggtk',
  '...kgtggggttggk.',
  '....kgttttttgk..'
];
const sideHood = [
  '......kkkkkk....',
  '....kktgmmggkk..',
  '...ktgmmmmlmgmk.',
  '..ktgmgggggggmgk',
  '.ktgmggggtttttgk',
  '.ktggggtthhhbbbk',
  '.ktggttthhhssfsk',
  '.kttgttthhssfkfk',
  '..kttgttthssfsfk',
  '...kgtggtbsffsk.',
  '....kgttgtbbbk..'
];
const coat = [
  '...koyyyyaak...',
  '..kgyyyaaogtk..',
  '.ktgmaaomgggkk.',
  'kttgmaommgmgttk',
  'ktggmobmgmgttgk',
  'kgtgobggggtkkfk',
  '.kkobggggttk.sk',
  '..kbgggtttgk...',
  '.ktgmgttgggtk..',
  '.ktgtggggttgk..',
  '..kttttkttttk..'
];
function paintTraveler(canvas, facing, step) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, 26, 34);
  ctx.save();
  if (facing === 'left') {
    ctx.translate(26, 0);
    ctx.scale(-1, 1);
  }
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = travelerColors[c];
    ctx.fillRect(x, y, w, h);
  };
  const rows = (pattern, x, y) =>
    pattern.forEach((line, j) =>
      [...line].forEach((c, i) => {
        if (c !== '.') rect(x + i, y + j, 1, 1, c);
      })
    );
  const bob = step === 0 ? 0 : 1;
  const boot = (x, y) => {
    rect(x, y, 4, 6, 'k');
    rect(x + 1, y, 2, 3, 'p');
    rect(x - 1, y + 4, 5, 2, 'k');
    rect(x, y + 4, 3, 1, 'o');
  };
  boot(9, 25 + (step === 1 ? 1 : 0));
  boot(14, 25 + (step === 2 ? 1 : 0));
  rows(coat, 5, 14 + bob);
  if (facing === 'up') {
    rect(9, 17 + bob, 8, 6, 'b');
    rect(10, 17 + bob, 6, 3, 'o');
    rect(12, 19 + bob, 2, 1, 'y');
  }
  rows(
    facing === 'up' ? backHood : facing === 'down' ? hood : sideHood,
    5,
    4 + bob
  );
  // The amber lantern stays visible against a dark trail.
  rect(21, 20 + bob, 3, 2, 'b');
  rect(20, 22 + bob, 5, 6, 'k');
  rect(21, 23 + bob, 3, 4, 'a');
  rect(22, 24 + bob, 1, 2, 'w');
  rect(20, 27 + bob, 5, 1, 'o');
  ctx.restore();
}
