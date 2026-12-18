(function () {
  var html = document.documentElement;
  var forza = location.hash === '#intro';

  if (!forza) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try { if (sessionStorage.getItem('intro-vista')) return; } catch (e) {}
  }
  if (!document.createElement('canvas').getContext) return;
  try { sessionStorage.setItem('intro-vista', '1'); } catch (e) {}

  html.classList.add('intro-attiva');

  var PIENO = [
    [6, 1, 4, 5], [7, 6, 2, 1], [4, 7, 8, 10], [2, 8, 2, 9], [12, 8, 2, 9],
    [1, 17, 2, 2], [13, 17, 2, 2], [4, 17, 8, 2], [4, 19, 3, 12], [9, 19, 3, 12],
    [3, 31, 4, 1], [9, 31, 4, 1]
  ];
  var BUCO = [[6, 9, 2, 1], [9, 15, 1, 2], [5, 24, 1, 1], [10, 27, 1, 2]];
  var SPOSTATO = [[14, 11, 1, 1], [15, 13, 1, 1], [0, 14, 1, 1], [13, 23, 1, 1], [1, 26, 1, 1], [11, 3, 1, 1]];
  var FETTA = [4, 12, 8, 2];

  var LETTERE = {
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
    n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
    t: ['.#..', '.#..', '###.', '.#..', '.#..', '.#..', '..##'],
    a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
    m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
    i: ['#', '.', '#', '#', '#', '#', '#'],
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####']
  };
  var NOME = 'ContaminAzioni';

  function celle(rettangoli) {
    var out = [];
    rettangoli.forEach(function (r) {
      for (var y = r[1]; y < r[1] + r[3]; y++) {
        for (var x = r[0]; x < r[0] + r[2]; x++) out.push([x, y]);
      }
    });
    return out;
  }

  function dentro(c, r) {
    return c[0] >= r[0] && c[0] < r[0] + r[2] && c[1] >= r[1] && c[1] < r[1] + r[3];
  }

  var corpo = [];
  celle(PIENO).forEach(function (c) {
    if (BUCO.some(function (b) { return dentro(c, b); })) return;
    corpo.push({ c: c[0], r: c[1], colore: dentro(c, FETTA) ? 'fetta' : 'nero' });
  });
  celle(SPOSTATO).forEach(function (c) {
    corpo.push({ c: c[0], r: c[1], colore: 'spostato' });
  });

  var bersagli = [];
  var colonna = 0;
  NOME.split('').forEach(function (lettera, i) {
    var righe = LETTERE[lettera];
    righe.forEach(function (riga, r) {
      for (var c = 0; c < riga.length; c++) {
        if (riga[c] === '#') bersagli.push({ c: colonna + c, r: r });
      }
    });
    colonna += righe[0].length + (i < NOME.length - 1 ? 1 : 0);
  });
  var larghezzaNome = colonna;

  corpo.sort(function (a, b) { return a.r - b.r || a.c - b.c; });
  bersagli.sort(function (a, b) { return a.c - b.c || a.r - b.r; });

  var pixel = corpo.map(function (p) {
    return {
      c: p.c, r: p.r, colore: p.colore, t: null,
      ex: (p.c - 8) * 0.25 + (Math.random() - 0.5) * 3,
      ey: (p.r - 16) * 0.1 + (Math.random() - 0.5) * 3,
      ritardo: Math.random() * 400,
      angolo: Math.random() * Math.PI * 2
    };
  });
  bersagli.forEach(function (b, i) {
    var p = pixel[Math.floor(i * pixel.length / bersagli.length)];
    if (p.t) {
      p = Object.create(p);
      pixel.push(p);
    }
    p.t = b;
  });

  var intro, tela, ctx, colori, W, H, ub, ut, bx, by, tx, ty;
  var inizio = null, giro = null, uscita = false, finita = false;

  function misure() {
    var dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    tela.width = Math.round(W * dpr);
    tela.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ub = Math.max(2, Math.floor(Math.min(H * 0.6, 600) / 32));
    ut = Math.max(2, Math.floor(Math.min(W * 0.86 / larghezzaNome, H * 0.25 / 7)));
    bx = Math.round((W - 16 * ub) / 2);
    by = Math.round((H - 32 * ub) / 2);
    tx = Math.round((W - larghezzaNome * ut) / 2);
    ty = Math.round((H - 7 * ut) / 2);
  }

  function limita(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function frena(v) { return 1 - Math.pow(1 - v, 3); }
  function morbido(v) { return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }

  function scivola(t) {
    if (t >= 250 && t < 330) return 2;
    if (t >= 330 && t < 400) return -1;
    if (t >= 520 && t < 570) return -2;
    return 0;
  }

  function disegna(ora) {
    if (inizio === null) inizio = ora;
    var t = ora - inizio;
    ctx.clearRect(0, 0, W, H);

    pixel.forEach(function (p) {
      var x = bx + p.c * ub;
      var y = by + p.r * ub;
      var s = ub;
      var a = 1;
      var colore = colori[p.colore];

      if (t < 700) {
        if (p.colore === 'fetta') x += scivola(t) * ub;
      } else {
        var e = frena(limita((t - 700 - p.r * 8) / 500));
        x += p.ex * ub * e;
        y += p.ey * ub * e;
        s = ub * (1 - 0.3 * e);

        var f = limita((t - 1300 - p.ritardo) / 900);
        if (p.t) {
          var g = morbido(f);
          var x2 = tx + p.t.c * ut;
          var y2 = ty + p.t.r * ut;
          if (t > 2900 && t < 2970 && (p.t.r === 3 || p.t.r === 4)) x2 += ut;
          x += (x2 - x) * g;
          y += (y2 - y) * g;
          s += (ut - s) * g;
          if (g > 0.5) colore = colori.nero;
        } else {
          var lontano = f * f * Math.max(W, H) * 0.6;
          x += Math.cos(p.angolo) * lontano;
          y += Math.sin(p.angolo) * lontano;
          a = 1 - f;
        }
      }

      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.fillStyle = colore;
      ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(s), Math.ceil(s));
    });
    ctx.globalAlpha = 1;

    if (t >= 3500) esci();
    if (!finita) giro = requestAnimationFrame(disegna);
  }

  function tasto(e) {
    if (e.key === 'Escape') esci();
  }

  function chiudi() {
    if (finita) return;
    finita = true;
    cancelAnimationFrame(giro);
    document.removeEventListener('keydown', tasto);
    if (intro.parentNode) intro.parentNode.removeChild(intro);
  }

  function esci() {
    if (uscita) return;
    uscita = true;
    html.classList.remove('intro-attiva');
    intro.classList.add('intro-via');
    intro.addEventListener('transitionend', chiudi);
    setTimeout(chiudi, 900);
  }

  function avvia() {
    try {
      var stile = getComputedStyle(html);
      colori = {
        nero: stile.getPropertyValue('--nero').trim() || '#111111',
        fetta: stile.getPropertyValue('--grigio-scuro').trim() || '#2e2e2c',
        spostato: stile.getPropertyValue('--grigio-medio').trim() || '#a9a9a6'
      };

      intro = document.createElement('div');
      intro.className = 'intro';
      intro.innerHTML =
        '<canvas aria-hidden="true"></canvas>' +
        '<button type="button" class="intro-salta">Salta l\'intro</button>';
      tela = intro.querySelector('canvas');
      ctx = tela.getContext('2d');
      document.body.insertBefore(intro, document.body.firstChild);

      misure();
      window.addEventListener('resize', function () { if (!finita) misure(); });
      intro.addEventListener('click', esci);
      document.addEventListener('keydown', tasto);
      giro = requestAnimationFrame(disegna);
    } catch (err) {
      html.classList.remove('intro-attiva');
      if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', avvia);
  } else {
    avvia();
  }
})();
