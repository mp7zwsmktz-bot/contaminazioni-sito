(function () {
  'use strict';

  var html = document.documentElement;
  var CA = window.CA;
  var forza = location.hash === '#intro';

  if (!CA || CA.fermo()) return;
  if (!forza) {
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

  var NERO = '#000000', CARTA = '#e4e4e1', LIME = '#d8ff1e', CIELO = '#9cc0ea', AZZURRO = '#4a80d6', BLU = '#15234a';

  var SCRIVE = 2500, FINE = 3150;

  function caso(seme) {
    return function () {
      seme = (seme * 16807) % 2147483647;
      return (seme - 1) / 2147483646;
    };
  }

  var intro, tela, ctx;
  var W = 0, H = 0, C = 8, NX = 0, NY = 0;
  var eventi = [], prossimo = 0;
  var sipario = [], prossimoSipario = 0;
  var inizio = null, giro = null, finita = false, scoperto = false;

  function programma() {
    var r = caso(2027);
    var righe = W < H * 0.9 ? ['Contamin', 'Azioni'] : ['ContaminAzioni'];
    var misure = righe.map(function (parola) {
      return parola.split('').reduce(function (n, l) { return n + LETTERE[l][0].length + 1; }, -1);
    });
    var larga = Math.max.apply(null, misure), alta = righe.length * 9 - 2;

    var lettera = Math.max(4, Math.floor(Math.min(W * 0.9 / larga, H * 0.3 / alta)));
    var figura = Math.max(3, Math.floor(Math.min(H * 0.68 / 64, W * 0.7 / 32)));
    C = Math.max(3, Math.min(lettera > 8 ? Math.floor(lettera / 2) : lettera, figura));
    var n = Math.max(1, Math.floor(lettera / C));
    var u = Math.max(1, Math.floor(figura / C));
    NX = Math.ceil(W / C);
    NY = Math.ceil(H / C);

    var celle = [];
    for (var i = 0; i < NX * NY; i++) celle.push([[0, CARTA]]);
    function evento(x, y, t, colore) {
      if (x >= 0 && y >= 0 && x < NX && y < NY) celle[y * NX + x].push([t, colore]);
    }

    var bx = Math.floor((NX - 32 * u) / 2), by = Math.floor((NY - 64 * u) / 2);
    var tx = Math.floor((NX - larga * n) / 2), ty = Math.floor((NY - alta * n) / 2);

    function dentro(x, y, lista) {
      return lista.some(function (q) { return x >= q[0] && x < q[0] + q[2] && y >= q[1] && y < q[1] + q[3]; });
    }

    function inFascia(riga) { return riga >= ty - 2 * n && riga < ty + (alta + 2) * n; }

    var partenza = [];
    for (var x = 0; x < 32; x++) partenza.push(520 + r() * 420);
    var fondo = [];
    for (var y = 0; y < 64; y++) {
      for (x = 0; x < 32; x++) {
        if (!dentro(x >> 1, y >> 1, PIENO) || dentro(x >> 1, y >> 1, BUCO)) continue;
        var guasto = r() < 0.2 ? 140 + r() * 420 : 0;
        var tinta = r() < 0.55 ? AZZURRO : r() < 0.6 ? CIELO : r() < 0.5 ? LIME : BLU;
        fondo[x] = y;
        for (var a = 0; a < u; a++) {
          for (var b = 0; b < u; b++) {
            var cx = bx + x * u + a, cy = by + y * u + b;
            if (cx < 0 || cy < 0 || cx >= NX || cy >= NY) continue;
            celle[cy * NX + cx] = [[0, NERO]];
            if (guasto && !inFascia(cy)) evento(cx, cy, guasto, tinta);
            evento(cx, cy, partenza[x] + y * 6, CARTA);
          }
        }
      }
    }
    fondo.forEach(function (base, x) {
      var da = by + (base + 1) * u;
      var lunga = Math.floor((NY - da) * (0.3 + r() * 0.7));
      var passo = 340 / Math.max(1, lunga);
      for (var k = 0; k < lunga; k++) {
        if (inFascia(da + k)) continue;
        var t = partenza[x] + base * 6 + k * passo;
        for (var a = 0; a < u; a++) {
          evento(bx + x * u + a, da + k, t, k > lunga * 0.7 ? BLU : k > lunga * 0.4 ? AZZURRO : CIELO);
          evento(bx + x * u + a, da + k, t + 420, CARTA);
        }
      }
    });

    var quante = Math.round(NX * 0.32);
    for (var k = 0; k < quante; k++) {
      var col = Math.floor(r() * NX);
      var lungo = 4 + Math.floor(r() * 12);
      var alto = Math.floor(r() * Math.max(1, NY - lungo));
      var quando = 420 + r() * 1100;
      var colore = [AZZURRO, CIELO, BLU, LIME][Math.floor(r() * 4)];
      if (col >= bx - 1 && col <= bx + 32 * u) continue;
      for (var j = 0; j < lungo; j++) {
        var riga = alto + j;
        if (inFascia(riga) || inFascia(riga + n)) continue;
        if (j < lungo * 0.35 && (j & 1)) continue;
        evento(col, riga, quando + j * 22, colore);
        evento(col, riga, quando + j * 22 + 520, CARTA);
      }
    }

    var arrivo = {};
    for (var gy = -2 * n; gy < (alta + 2) * n; gy += 2 * n) {
      for (var gx = -2 * n; gx < (larga + 2) * n; gx += 2 * n) {
        var ondata = Math.max(0, Math.min(2, Math.floor(gx / (larga * n) * 3)));
        var quandoTassello = 1350 + ondata * 180;
        for (var a2 = 0; a2 < 2 * n; a2++) {
          for (var b2 = 0; b2 < 2 * n; b2++) arrivo[(tx + gx + a2) + ',' + (ty + gy + b2)] = quandoTassello;
        }
      }
    }
    var accese = {};
    righe.forEach(function (parola, numero) {
      var colonna = Math.floor((larga - misure[numero]) / 2);
      parola.split('').forEach(function (l) {
        LETTERE[l].forEach(function (linea, y) {
          for (var x = 0; x < linea.length; x++) {
            if (linea[x] !== '#') continue;
            var prima = r() < 0.5 ? AZZURRO : BLU;
            for (var a = 0; a < n; a++) {
              for (var b = 0; b < n; b++) {
                var cx = tx + (colonna + x) * n + a, cy = ty + (numero * 9 + y) * n + b;
                var chiave = cx + ',' + cy;
                accese[chiave] = true;
                evento(cx, cy, arrivo[chiave], prima);
                evento(cx, cy, 2250, NERO);
              }
            }
          }
        });
        colonna += LETTERE[l][0].length + 1;
      });
    });
    Object.keys(arrivo).forEach(function (chiave) {
      if (accese[chiave]) return;
      var punto = chiave.split(',');
      evento(+punto[0], +punto[1], arrivo[chiave], LIME);
    });

    var lato = 8 * Math.max(6, Math.ceil(W / (W < 700 ? 8 : 18) / 8));
    var larghi = Math.ceil(W / lato), sipari = [];
    for (var sy = 0; sy * lato < H; sy++) {
      for (var sx = 0; sx < larghi; sx++) {
        var turno = 0.55 * (sy * lato / H) + 0.33 * r();
        if (r() < 0.08) turno = 0.9 + 0.08 * r();
        sipari.push({ x: sx * lato, y: sy * lato, lato: lato, t: SCRIVE + turno * (FINE - SCRIVE - 40) });
      }
    }

    ritmo(celle, sipari, lato, larghi);
    sipario = sipari.sort(function (p, q) { return p.t - q.t; });
    prossimoSipario = 0;
  }

  function ritmo(celle, sipari, lato, larghi) {
    var SCATTO = 90, BLOCCO = 8, SECONDO = 12 * SCATTO;
    var tutti = [];
    celle.forEach(function (lista, numero) {
      var colore = null;
      lista.sort(function (p, q) { return p[0] - q[0]; });
      lista.forEach(function (e, ordine) {
        if (e[1] === colore) return;
        colore = e[1];
        tutti.push([Math.ceil(e[0] / SCATTO) * SCATTO, numero, colore, ordine]);
      });
    });
    tutti.sort(function (p, q) { return p[0] - q[0] || p[3] - q[3]; });

    var bx = Math.ceil(NX * C / BLOCCO) + 1, by = Math.ceil(NY * C / BLOCCO) + 1;
    var tempi = new Array(bx * by);
    var ultimo = new Float64Array(NX * NY);
    function tenda(i, j) {
      var colonna = Math.min(larghi - 1, Math.floor(i * BLOCCO / lato));
      var q = sipari[Math.floor(j * BLOCCO / lato) * larghi + colonna];
      return q ? q.t : FINE;
    }
    eventi = [];
    tutti.forEach(function (e) {
      var numero = e[1], x = (numero % NX) * C, y = Math.floor(numero / NX) * C;
      if (e[0] === 0) {
        eventi.push([0, numero, e[2]]);
        return;
      }
      var t = Math.max(e[0], ultimo[numero]);
      var toccati = [], fine = FINE;
      for (var j = Math.floor(y / BLOCCO); j <= Math.floor((y + C - 1) / BLOCCO); j++) {
        for (var i = Math.floor(x / BLOCCO); i <= Math.floor((x + C - 1) / BLOCCO); i++) {
          toccati.push(j * bx + i);
          fine = Math.min(fine, tenda(i, j));
        }
      }
      var prima = t - 1;
      while (t !== prima) {
        prima = t;
        toccati.forEach(function (k) {
          var l = tempi[k] || (tempi[k] = []);
          if (l.length && t < l[l.length - 1]) t = l[l.length - 1];
          if (l.length >= 3 && t !== l[l.length - 1] && t - l[l.length - 3] < SECONDO) t = l[l.length - 3] + SECONDO;
        });
      }
      if (t >= fine) return;
      var troppi = toccati.some(function (k) {
        var l = tempi[k];
        return t !== l[l.length - 1] && l.length >= 2 && t > fine - SECONDO && l[l.length - 2] > fine - SECONDO;
      });
      if (troppi) return;
      toccati.forEach(function (k) {
        var l = tempi[k];
        if (l[l.length - 1] !== t) l.push(t);
      });
      ultimo[numero] = t;
      eventi.push([t, numero, e[2]]);
    });
    eventi.sort(function (p, q) { return p[0] - q[0]; });
    prossimo = 0;
  }

  function misure() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    tela.width = Math.round(W * dpr);
    tela.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    programma();
  }

  function fotogramma(t) {
    while (prossimo < eventi.length && eventi[prossimo][0] <= t) {
      var e = eventi[prossimo++];
      ctx.fillStyle = e[2];
      ctx.fillRect((e[1] % NX) * C, Math.floor(e[1] / NX) * C, C, C);
    }
    while (prossimoSipario < sipario.length && sipario[prossimoSipario].t <= t) {
      var q = sipario[prossimoSipario++];
      ctx.clearRect(q.x, q.y, q.lato, q.lato);
    }
  }

  function scopri() {
    if (scoperto) return;
    scoperto = true;
    html.classList.remove('intro-attiva');
    if (intro) intro.classList.add('intro-scrive');
    document.dispatchEvent(new CustomEvent('intro-finita'));
  }

  function chiudi() {
    if (finita) return;
    finita = true;
    cancelAnimationFrame(giro);
    document.removeEventListener('keydown', tasto);
    window.removeEventListener('resize', ridimensiona);
    scopri();
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
  }

  function tasto(e) {
    if (e.key === 'Escape') chiudi();
  }

  var ora_intro = 0;
  function ridimensiona() {
    if (finita) return;
    misure();
    fotogramma(ora_intro);
  }

  function passo(ora) {
    if (finita) return;
    if (inizio === null) inizio = ora;
    var t = ora - inizio;
    ora_intro = t;
    if (t >= FINE) {
      chiudi();
      return;
    }
    if (t >= SCRIVE) scopri();
    fotogramma(t);
    giro = requestAnimationFrame(passo);
  }

  function avvia() {
    try {
      intro = document.createElement('div');
      intro.className = 'intro';
      intro.innerHTML =
        '<canvas aria-hidden="true"></canvas>' +
        '<button type="button" class="intro-salta">Salta l\'intro</button>';
      tela = intro.querySelector('canvas');
      ctx = tela.getContext('2d');
      document.body.insertBefore(intro, document.body.firstChild);
      misure();
      window.addEventListener('resize', ridimensiona);
      intro.addEventListener('click', chiudi);
      document.addEventListener('keydown', tasto);
      CA.suCambio(function (fermo) { if (fermo) chiudi(); });
      fotogramma(0);
      CA.pronto(function () {
        giro = requestAnimationFrame(passo);
        setTimeout(chiudi, FINE + 1500);
      });
    } catch (err) {
      finita = false;
      chiudi();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', avvia);
  } else {
    avvia();
  }
})();
