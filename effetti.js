(function () {
  'use strict';

  var CA = window.CA;
  if (!CA) return;
  var root = document.documentElement;

  var fermo = CA.fermo();
  CA.suCambio(function (valore) { fermo = valore; });

  var COLORI = [null, '#000000', '#15234a', '#9a9a96', '#d8ff1e', '#9cc0ea', '#4a80d6', '#e4e4e1', '#cfcfcb'];
  var NERO = 1, BLU = 2, GRIGIO = 3, LIME = 4, CIELO = 5, AZZURRO = 6, CARTA = 7, CHIARO = 8;

  var NUMERI = COLORI.map(function (c) {
    if (!c) return 0;
    var n = parseInt(c.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (n & 65280) | (n >> 16)) >>> 0;
  });

  function caso(seme) {
    return function () {
      seme = (seme + 0x6D2B79F5) | 0;
      var t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function impronta(x, y, seme) {
    var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seme, 982451653);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function rumore(x, y, seme) {
    var xi = Math.floor(x), yi = Math.floor(y);
    var fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var a = impronta(xi, yi, seme), b = impronta(xi + 1, yi, seme);
    var c = impronta(xi, yi + 1, seme), d = impronta(xi + 1, yi + 1, seme);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  function limita(v, a, b) { return v < a ? a : v > b ? b : v; }

  function tra(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }

  function scegli(r, lista) { return lista[Math.floor(r() * lista.length)]; }

  function crea(nome, classe) {
    var el = document.createElement(nome);
    if (classe) el.className = classe;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  var COPIA = {
    pieno: [[6, 1, 4, 5], [7, 6, 2, 1], [4, 7, 8, 10], [2, 8, 2, 9], [12, 8, 2, 9], [1, 17, 2, 2],
      [13, 17, 2, 2], [4, 17, 8, 2], [4, 19, 3, 12], [9, 19, 3, 12], [3, 31, 4, 1], [9, 31, 4, 1]],
    buco: [[6, 9, 2, 1], [9, 15, 1, 2], [5, 24, 1, 1], [10, 27, 1, 2]],
    spostato: [[14, 11, 1, 1], [15, 13, 1, 1], [0, 14, 1, 1], [13, 23, 1, 1], [1, 26, 1, 1], [11, 3, 1, 1]],
    fetta: [[4, 12, 8, 2]]
  };

  function leggiCorpo() {
    var svg = document.querySelector('svg.figura');
    var parti = {};
    ['pieno', 'buco', 'spostato', 'fetta'].forEach(function (nome) {
      var rettangoli = [];
      if (svg) {
        var trovati = svg.querySelectorAll('g.' + nome + ' rect, rect.' + nome);
        Array.prototype.forEach.call(trovati, function (r) {
          rettangoli.push([+r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width'), +r.getAttribute('height')]);
        });
      }
      parti[nome] = rettangoli.length ? rettangoli : COPIA[nome];
    });
    var griglia = new Uint8Array(16 * 32);
    function riempi(lista, colore) {
      lista.forEach(function (r) {
        for (var y = r[1]; y < r[1] + r[3]; y++) {
          for (var x = r[0]; x < r[0] + r[2]; x++) {
            if (x >= 0 && x < 16 && y >= 0 && y < 32) griglia[y * 16 + x] = colore;
          }
        }
      });
    }
    riempi(parti.pieno, NERO);
    riempi(parti.fetta, BLU);
    riempi(parti.buco, 0);
    riempi(parti.spostato, GRIGIO);
    return griglia;
  }

  function motore(cfg) {
    var tela = cfg.tela;
    var ctx = tela.getContext && tela.getContext('2d');
    if (!ctx) return null;

    var corpo = cfg.corpo;
    var GW = cfg.larg || 16, GH = cfg.alt || 32;
    var mappa = crea('canvas', 'tela-blocchi');
    var mctx = mappa.getContext('2d');
    tela.parentNode.insertBefore(mappa, tela.nextSibling);

    var W = 0, H = 0, lato = 4, K = 3, col = 0, rig = 0, ox = 0, oy = 0, bx = 0, by = 0;
    var base, vietato, immagine, pixel;
    var danni = [];
    var r = caso(cfg.seme || 7);
    var bordoSotto = [], bordoLati = [], pieni = [];
    var blocchi = {};
    var scalaX = 1, passoSim = 0, orologio = 0, fotogramma = 0, daRifare = true, pronto = false;
    var punta = null, prima = null, ciclo = null;
    var punti = [], prossimoSedimento = 0;

    for (var cy = 0; cy < GH; cy++) {
      for (var cx = 0; cx < GW; cx++) {
        var v = corpo[cy * GW + cx];
        if (!v) continue;
        pieni.push([cx, cy]);
        if (cy === GH - 1 || !corpo[(cy + 1) * GW + cx]) bordoSotto.push([cx, cy, v]);
        if (cx === 0 || !corpo[cy * GW + cx - 1]) bordoLati.push([cx, cy, -1, v]);
        if (cx === GW - 1 || !corpo[cy * GW + cx + 1]) bordoLati.push([cx, cy, 1, v]);
      }
    }

    function misure(w, h) {
      if (w < 4 || h < 4) return;
      var rt = tela.getBoundingClientRect();
      if (!rt.width) return;
      W = w;
      H = h;
      scalaX = W / rt.width;
      var q = cfg.riquadro(rt);
      var u = q.u * scalaX;
      K = limita(Math.round(q.u / 6.5), 2, 7);
      lato = Math.max(2, Math.round(u / K));
      var x0 = Math.round(q.x * scalaX + (GW * u - GW * K * lato) / 2);
      var y0 = Math.round(q.y * scalaX + (GH * u - GH * K * lato) / 2);
      ox = ((x0 % lato) + lato) % lato - lato;
      oy = ((y0 % lato) + lato) % lato - lato;
      bx = Math.round((x0 - ox) / lato);
      by = Math.round((y0 - oy) / lato);
      col = Math.ceil((W - ox) / lato) + 1;
      rig = Math.ceil((H - oy) / lato) + 1;

      mappa.width = col;
      mappa.height = rig;
      mappa.style.left = tela.offsetLeft + ox / scalaX + 'px';
      mappa.style.top = tela.offsetTop + oy / scalaX + 'px';
      mappa.style.width = col * lato / scalaX + 'px';
      mappa.style.height = rig * lato / scalaX + 'px';
      immagine = mctx.createImageData(col, rig);
      pixel = new Uint32Array(immagine.data.buffer);

      base = new Uint8Array(col * rig);
      for (var y = 0; y < GH * K; y++) {
        for (var x = 0; x < GW * K; x++) {
          var c = corpo[Math.floor(y / K) * GW + Math.floor(x / K)];
          var gx = bx + x, gy = by + y;
          if (c && gx >= 0 && gx < col && gy >= 0 && gy < rig) base[gy * col + gx] = c;
        }
      }

      vietato = new Uint8Array(col * rig);
      var margine = Math.max(2, Math.ceil(10 * scalaX / lato));
      (cfg.vietati || []).forEach(function (el) {
        var re = el.getBoundingClientRect();
        if (!re.width) return;
        var coda = el.tagName === 'H1' ? parseFloat(getComputedStyle(el).fontSize) * 0.22 : 0;
        var x1 = Math.floor(((re.left - rt.left) * scalaX - ox) / lato) - margine;
        var y1 = Math.floor(((re.top - rt.top) * scalaX - oy) / lato) - margine;
        var x2 = Math.ceil(((re.right + coda - rt.left) * scalaX - ox) / lato) + margine;
        var y2 = Math.ceil(((re.bottom - rt.top) * scalaX - oy) / lato) + margine;
        for (var yy = Math.max(0, y1); yy < Math.min(rig, y2); yy++) {
          for (var xx = Math.max(0, x1); xx < Math.min(col, x2); xx++) {
            vietato[yy * col + xx] = 1;
            base[yy * col + xx] = 0;
          }
        }
      });

      sedimento();
      danni = [];
      blocchi = {};
      avviaDanni();
      daRifare = true;
      if (ciclo) ciclo.ridisegna();
    }

    function sedimento() {
      ctx.clearRect(0, 0, W, H);
      punti = [];
      var passo = Math.max(6, lato * 2);
      var nx = Math.ceil(W / passo), ny = Math.ceil(H / passo);
      var centro = (bx + GW / 2 * K) * lato + ox;
      var mezzo = (GW / 2 + 1) * K * lato;
      for (var j = 0; j < ny; j++) {
        for (var i = 0; i < nx; i++) {
          var x = (i + 0.5) / nx, y = (j + 0.5) / ny;
          var d = cfg.campo(x, y, ((i + 0.5) * passo - centro) / mezzo);
          if (d <= 0) continue;
          var gx = Math.floor(((i + 0.5) * passo - ox) / lato);
          var gy = Math.floor(((j + 0.5) * passo - oy) / lato);
          if (vietato[gy * col + gx]) continue;
          var n = rumore(i / 4.5, j / 4.5, 11) * 0.75 + impronta(i, j, 5) * 0.45;
          var zona = rumore(i / 9, j / 7, 23) * 1.5 + x * 0.3 - 0.25;
          var colore = zona < 0.28 ? LIME : zona < 0.5 ? CHIARO : zona < 0.68 ? CIELO : zona < 0.84 ? AZZURRO : zona < 0.93 ? GRIGIO : BLU;
          punti.push({ x: i * passo, y: j * passo, p: passo, colore: colore, acceso: n < d, d: d });
        }
      }
      punti.forEach(punto);
    }

    function punto(p) {
      ctx.clearRect(p.x, p.y, p.p, p.p);
      if (!p.acceso) return;
      ctx.fillStyle = COLORI[p.colore];
      var m = p.d > 0.55 ? 0 : p.p * 0.12;
      var lg = p.p - 2 * m;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(p.x + m, p.y + m, lg, lg, lg * (p.d > 0.55 ? 0.3 : 0.5));
        ctx.fill();
      } else {
        ctx.fillRect(p.x + m, p.y + m, lg, lg);
      }
    }

    function sulCorpo() {
      var p = scegli(r, pieni);
      return [bx + p[0] * K, by + p[1] * K, p[0], p[1]];
    }

    function nasci(tipo, eta) {
      var d = { tipo: tipo, seme: tra(r, 1, 99999), t0: orologio - (eta || 0), vita: 2.6 + r() * 5 };
      var p, a;
      if (tipo === 'copia') {
        p = sulCorpo();
        d.w = K * tra(r, 2, 5);
        d.h = K * tra(r, 1, 2);
        d.x = p[0] - K * tra(r, 0, 2);
        d.y = p[1];
        d.dx = K * scegli(r, [-4, -3, -2, 2, 3, 4]);
        d.dy = K * scegli(r, [0, 0, 0, -1, 1]);
        d.tinta = scegli(r, [0, 0, 0, BLU, AZZURRO, CIELO, LIME]);
      } else if (tipo === 'buco') {
        p = sulCorpo();
        d.w = K * tra(r, 1, 3);
        d.h = K * tra(r, 1, 3);
        d.x = p[0] + K * tra(r, -2, 1);
        d.y = p[1] + K * tra(r, -1, 1);
        d.tinta = scegli(r, [LIME, LIME, CIELO, AZZURRO, GRIGIO]);
        d.trama = tra(r, 0, 2);
      } else if (tipo === 'cola') {
        a = scegli(r, bordoSotto);
        d.x = bx + a[0] * K + tra(r, 0, K - 1);
        d.y = by + (a[1] + 1) * K;
        d.w = tra(r, 1, Math.max(1, K - 1));
        d.L = K * tra(r, 3, 11);
        d.v = K * (2 + r() * 4);
        d.colore = a[2];
        d.vita = Math.max(d.vita, d.L / d.v + 1.5);
      } else if (tipo === 'ordina') {
        p = sulCorpo();
        d.x = p[0] - K;
        d.y = p[1];
        d.w = K * tra(r, 1, 3);
        d.L = K * tra(r, 3, 7);
        d.v = K * (4 + r() * 5);
        d.vita = Math.max(d.vita, d.L / d.v + 1.8);
      } else if (tipo === 'striscia') {
        a = scegli(r, bordoLati);
        d.verso = a[2];
        d.x = bx + a[0] * K + (a[2] > 0 ? K : -1);
        d.y = by + a[1] * K + tra(r, 0, K - 1);
        d.h = tra(r, 1, K);
        d.L = K * tra(r, 2, 9);
        d.v = K * (5 + r() * 8);
        d.colore = scegli(r, [a[3], a[3], BLU, AZZURRO]);
      } else {
        p = sulCorpo();
        d.w = d.h = K * scegli(r, [2, 2, 4]);
        d.x = bx + Math.floor((p[2] - 1) / 2) * 2 * K;
        d.y = by + Math.floor(p[3] / 2) * 2 * K;
      }
      danni.push(d);
    }

    function unDanno(eta) {
      var n = r();
      nasci(n < 0.26 ? 'copia' : n < 0.45 ? 'buco' : n < 0.63 ? 'cola' : n < 0.75 ? 'ordina' : n < 0.9 ? 'striscia' : 'grezzo', eta);
    }

    function quanti() {
      var f = ((orologio + 5) % 16) / 16;
      var onda = f < 0.5 ? f / 0.5 : f < 0.74 ? 1 : 1 - (f - 0.74) / 0.26;
      onda = onda * onda * (3 - 2 * onda);
      return Math.round((cfg.intensita || 1) * (9 + 25 * onda));
    }

    function avviaDanni() {
      var n = quanti();
      for (var i = 0; i < n; i++) unDanno(0.7 + r() * 1.5);
    }

    function scrivi(x, y, colore) {
      if (x < 0 || y < 0 || x >= col || y >= rig) return;
      var i = y * col + x;
      if (vietato[i]) return;
      pixel[i] = NUMERI[colore];
    }

    function leggiBase(x, y) {
      return x < 0 || y < 0 || x >= col || y >= rig ? 0 : base[y * col + x];
    }

    function cellaCopia(x, y, dx, dy, tinta) {
      var c = leggiBase(x + dx, y + dy);
      if (c && tinta) c = tinta;
      return c;
    }

    function disegnaDanno(d) {
      var eta = orologio - d.t0;
      var x, y, i, j, h, c, lungo, da, q;
      function presente(x, y) {
        var h = impronta(x, y, d.seme);
        return eta >= h * 0.45 && eta <= d.vita - (1 - h) * 0.7;
      }
      if (d.tipo === 'copia' || d.tipo === 'buco' || d.tipo === 'grezzo') {
        if (d.tipo === 'grezzo') {
          var pieno = 0;
          for (j = 0; j < d.h; j += 2) {
            for (i = 0; i < d.w; i += 2) if (leggiBase(d.x + i, d.y + j)) pieno++;
          }
          pieno = pieno / (d.w * d.h / 4);
          c = pieno > 0.6 ? NERO : pieno > 0.3 ? BLU : pieno > 0.05 ? GRIGIO : 0;
          if (!c) return;
        }
        for (j = 0; j < d.h; j++) {
          for (i = 0; i < d.w; i++) {
            x = d.x + i;
            y = d.y + j;
            if (!presente(x, y)) continue;
            if (d.tipo === 'copia') {
              scrivi(x, y, cellaCopia(x, y, d.dx, d.dy, d.tinta));
            } else if (d.tipo === 'buco') {
              h = d.trama === 0 ? (i + j) & 1 : d.trama === 1 ? ((i >> 1) + (j >> 1)) & 1 : (j % 3 === 0 && impronta(i >> 1, j, d.seme) > 0.25 ? 1 : 0);
              scrivi(x, y, h ? d.tinta : (leggiBase(x, y) && d.trama === 1 ? BLU : 0));
            } else {
              scrivi(x, y, c);
            }
          }
        }
      } else if (d.tipo === 'cola') {
        lungo = Math.min(d.L, Math.floor(eta * d.v));
        da = eta > d.vita - 1.2 ? Math.floor((eta - (d.vita - 1.2)) / 1.2 * d.L) : 0;
        for (j = da; j < lungo; j++) {
          q = j / d.L;
          for (i = 0; i < d.w; i++) {
            c = q < 0.34 ? d.colore : q < 0.55 ? BLU : q < 0.76 ? AZZURRO : q < 0.9 ? CIELO : LIME;
            if (q > 0.8 && ((i + j) & 1)) continue;
            scrivi(d.x + i, d.y + j, c);
          }
        }
        if (lungo > 2 && da < lungo - 2) {
          for (i = 0; i < d.w; i++) {
            scrivi(d.x + i, d.y + lungo + 1, lungo >= d.L ? LIME : d.colore);
          }
        }
      } else if (d.tipo === 'ordina') {
        for (i = 0; i < d.w; i++) {
          var alto = Math.floor(d.L * (0.45 + 0.55 * impronta(i, 3, d.seme)));
          lungo = Math.min(alto, Math.floor(eta * d.v));
          da = eta > d.vita - 1 ? Math.floor((eta - (d.vita - 1)) * alto) : 0;
          for (j = da; j < lungo; j++) {
            if (!leggiBase(d.x + i, d.y)) break;
            q = j / alto;
            c = q < 0.3 ? NERO : q < 0.55 ? BLU : q < 0.75 ? AZZURRO : q < 0.9 ? CIELO : LIME;
            scrivi(d.x + i, d.y + j, c);
          }
        }
      } else if (d.tipo === 'striscia') {
        lungo = Math.min(d.L, Math.floor(eta * d.v));
        da = eta > d.vita - 0.9 ? Math.floor((eta - (d.vita - 0.9)) / 0.9 * d.L) : 0;
        for (i = da; i < lungo; i++) {
          for (j = 0; j < d.h; j++) {
            if (i > d.L * 0.6 && ((i + j) & 1)) continue;
            scrivi(d.x + i * d.verso, d.y + j, i > d.L * 0.82 ? CIELO : d.colore);
          }
        }
      }
    }

    function disegnaBlocchi() {
      for (var chiave in blocchi) {
        var b = blocchi[chiave];
        if (orologio > b.fino) {
          delete blocchi[chiave];
          continue;
        }
        var resto = b.fino - orologio;
        var x0 = bx + b.i * K, y0 = by + b.j * K;
        for (var j = 0; j < K; j++) {
          for (var i = 0; i < K; i++) {
            var x = x0 + i, y = y0 + j;
            if (x < 0 || y < 0 || x >= col || y >= rig) continue;
            var h = impronta(x, y, b.seme);
            if (b.sano) {
              if (base[y * col + x] || !vietato[y * col + x]) pixel[y * col + x] = NUMERI[base[y * col + x]];
              continue;
            }
            if (resto < h * 1.2) continue;
            if (b.tipo === 0) scrivi(x, y, cellaCopia(x, y, b.dx, b.dy, b.tinta));
            else if (b.tipo === 1) scrivi(x, y, (i + j) & 1 ? b.tinta : (leggiBase(x, y) ? NERO : 0));
            else if (h > 0.18) scrivi(x, y, b.tinta);
          }
        }
      }
    }

    function componi(pulito) {
      if (!col) return;
      for (var i = 0; i < base.length; i++) pixel[i] = NUMERI[base[i]];
      if (!pulito) {
        for (var k = 0; k < danni.length; k++) disegnaDanno(danni[k]);
        disegnaBlocchi();
      }
      mctx.putImageData(immagine, 0, 0);
      daRifare = false;
      if (!pronto) {
        pronto = true;
        if (cfg.viva) cfg.viva();
      }
    }

    function tocca(px, py) {
      var gi = Math.floor(((px - ox) / lato - bx) / K);
      var gj = Math.floor(((py - oy) / lato - by) / K);
      for (var dj = -1; dj <= 1; dj++) {
        for (var di = -1; di <= 1; di++) {
          var i = gi + di, j = gj + dj;
          if (di && dj && impronta(i, j, fotogramma) > 0.4) continue;
          var chiave = i + ',' + j;
          var b = blocchi[chiave];
          if (b && (fotogramma - b.visto < 8 || orologio - b.nato < 0.8)) {
            b.visto = fotogramma;
            continue;
          }
          var cx = bx + i * K + (K >> 1), cy = by + j * K + (K >> 1);
          var rotto = b ? !b.sano : danni.some(function (d) {
            return d.w && d.h && cx >= d.x && cx < d.x + d.w && cy >= d.y && cy < d.y + d.h;
          });
          var vicinoAlCorpo = leggiBase(cx, cy) || leggiBase(cx - K * 2, cy) || leggiBase(cx + K * 2, cy);
          var tipo = vicinoAlCorpo ? tra(r, 0, 2) : tra(r, 1, 2);
          blocchi[chiave] = {
            i: i, j: j, visto: fotogramma, nato: orologio, sano: rotto, tipo: tipo, seme: tra(r, 1, 99999),
            fino: orologio + (rotto ? 2.5 : 5 + r() * 5),
            dx: K * scegli(r, [-3, -2, 2, 3]), dy: 0,
            tinta: scegli(r, [LIME, LIME, CIELO, AZZURRO, BLU, NERO, GRIGIO])
          };
          daRifare = true;
        }
      }
    }

    function pennello() {
      if (!punta) return;
      var a = prima || punta;
      var dist = Math.max(Math.abs(punta.x - a.x), Math.abs(punta.y - a.y));
      var passi = Math.min(24, Math.ceil(dist / (K * lato)) || 1);
      for (var s = 1; s <= passi; s++) tocca(a.x + (punta.x - a.x) * s / passi, a.y + (punta.y - a.y) * s / passi);
      prima = punta;
    }

    if (cfg.ospite) {
      var muovi = function (e) {
        if (fermo || !col) return;
        var rt = tela.getBoundingClientRect();
        punta = { x: (e.clientX - rt.left) * scalaX, y: (e.clientY - rt.top) * scalaX };
      };
      cfg.ospite.addEventListener('pointerdown', function (e) { prima = null; muovi(e); }, { passive: true });
      cfg.ospite.addEventListener('pointermove', muovi, { passive: true });
      ['pointerleave', 'pointercancel', 'pointerup'].forEach(function (nome) {
        cfg.ospite.addEventListener(nome, function (e) {
          if (nome === 'pointerup' && e.pointerType === 'mouse') return;
          punta = prima = null;
        }, { passive: true });
      });
    }

    function avanza(tempo, dt) {
      if (!col) return;
      if (fermo) {
        punta = prima = null;
        componi(true);
        return;
      }
      if (!dt) {
        componi(false);
        return;
      }
      orologio += dt;
      passoSim += dt;
      fotogramma++;
      pennello();
      if (passoSim >= 0.07) {
        passoSim = 0;
        danni = danni.filter(function (d) { return orologio - d.t0 < d.vita + 0.05; });
        var n = quanti();
        for (var k = 0; k < 2 && danni.length < n; k++) unDanno();
        if (orologio > prossimoSedimento && punti.length) {
          prossimoSedimento = orologio + 0.28;
          for (var s = 0; s < 6; s++) {
            var p = scegli(r, punti);
            p.acceso = r() < p.d;
            punto(p);
          }
        }
        daRifare = true;
      }
      if (daRifare) componi(false);
    }

    ciclo = CA.ciclo(cfg.ospite, avanza);
    CA.misura(tela, misure);

    return {
      rimisura: function () { if (W) misure(W, H); }
    };
  }

  function apertura(corpo) {
    var hero = document.querySelector('.hero');
    var tela = hero && hero.querySelector('.hero-tela');
    var figura = hero && hero.querySelector('.figura');
    if (!tela || !figura) return;

    function sopra() {
      root.style.setProperty('--sopra', Math.round(hero.getBoundingClientRect().top + window.scrollY) + 'px');
    }
    sopra();
    window.addEventListener('resize', sopra);

    var m = motore({
      ospite: hero,
      tela: tela,
      corpo: corpo,
      seme: 2027,
      intensita: 1,
      vietati: Array.prototype.slice.call(hero.querySelectorAll('.coordinate, .hero-sopra, .hero h1, .hero-sotto')),
      riquadro: function (rt) {
        var rf = figura.getBoundingClientRect();
        var u = Math.min(rf.height / 32, rf.width / 16);
        var x = rf.left - rt.left + (rf.width - 16 * u) / 2, y = rf.top - rt.top + (rf.height - 32 * u) / 2;
        var spazio = 18, alto = y + u, basso = y + 32 * u;
        function misure(nome) {
          var el = hero.querySelector(nome);
          return el ? el.getBoundingClientRect() : { top: Infinity, right: -Infinity, bottom: -Infinity };
        }
        var etichetta = misure('.hero-sopra'), coordinate = misure('.coordinate');
        if (etichetta.top - rt.top > y && etichetta.right - rt.left + spazio > x + 2 * u) {
          basso = Math.min(basso, etichetta.top - rt.top - spazio);
        }
        if (coordinate.bottom - rt.top + spazio > alto && coordinate.right - rt.left + spazio > x + 6 * u) {
          var serve = coordinate.right - rt.left + spazio - 6 * u;
          if (serve + 14 * u <= rt.width - 6) x = serve;
          else alto = coordinate.bottom - rt.top + spazio;
        }
        var nuovo = Math.min(u, (basso - alto) / 31);
        x += (u - nuovo) * 8;
        return { u: nuovo, x: x, y: alto - nuovo };
      },
      campo: function (x, y, lontano) {
        var fondo = Math.max(0, (y - 0.7) / 0.3);
        var alone = Math.max(0, 1 - Math.abs(lontano) / 1.7) * Math.max(0, (y - 0.3) / 0.7) * 0.5;
        return fondo * fondo * 0.95 + alone;
      },
      viva: function () { hero.classList.add('tela-viva'); }
    });
    if (m && document.fonts && document.fonts.ready) document.fonts.ready.then(m.rimisura);
  }

  var PARTI = {
    mano: [
      '.........###..........',
      '.........###..........',
      '.....###.###.###......',
      '.....###.###.###......',
      '.....###.###.###......',
      '.....###.###.###......',
      '.....###.###.###.###..',
      '.....###.###.###.###..',
      '.....###.###.###.###..',
      '.....###.###.###.###..',
      '.....###.###.###.###..',
      '.....###.###.###.###..',
      '.....###.###.###.###..',
      '.....###############..',
      '.....###############..',
      '##...###############..',
      '###..###############..',
      '.###.###############..',
      '..##################..',
      '...#################..',
      '....###############...',
      '.....##############...',
      '......#############...',
      '.......###########....',
      '........#########.....',
      '........#########.....',
      '........bbbbbbbbb.....',
      '........#########.....',
      '........#########.....'
    ],
    dito: [
      '.......###............',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####...........',
      '......#####.###.......',
      '......#####.###.###...',
      '......#####.###.###...',
      '......#####.###.###.##',
      '......#####.###.###.##',
      '##....################',
      '###...################',
      '.###..################',
      '..###.################',
      '...###################',
      '....##################',
      '.....#################',
      '......###############.',
      '.......#############..',
      '........###########...',
      '........bbbbbbbbbbb...',
      '........###########...',
      '........###########...'
    ],
    viso: [
      '......##########......',
      '....##############....',
      '...################...',
      '..##################..',
      '..##################..',
      '..##################..',
      '..####..######..####..',
      '..##################..',
      '###....######....#####',
      '###.##.######.##.#####',
      '###....######....#####',
      '..##################..',
      '..########..########..',
      '..########..########..',
      '..#######....#######..',
      '..##################..',
      '...####........####...',
      '...#####......#####...',
      '....##############....',
      '......##########......',
      '.......########.......',
      '.......########.......',
      '.......########.......',
      '....bbbbbbbbbbbbbb....',
      '..##################..',
      '######################'
    ],
    profilo: [
      '.........########.......',
      '......##############....',
      '....##################..',
      '...###################..',
      '...####################.',
      '..#####################.',
      '..######################',
      '..######################',
      '..######################',
      '..##...#################',
      '..##.#.#################',
      '.#######################',
      '######################..',
      '#####################...',
      '..##################....',
      '..#################.....',
      '.....#############......',
      '..################......',
      '...###############......',
      '...##############.......',
      '....############........',
      '..........########......',
      '..........########......',
      '..........########......',
      '.......bbbbbbbbbbbbb....',
      '....###################.',
      '..######################',
      '########################'
    ],
    occhio: [
      '...............##...............',
      '..........##...##...##..........',
      '..........##...##...##..........',
      '..........############..........',
      '...##....##############.....##..',
      '....##.##################..##...',
      '.....######..bbbbbb..#######....',
      '...#####...bbbbbbbbbb...#####...',
      '..####.....bbbbbbbbbb.....####..',
      '.###......bbb..###bbbb......###.',
      '###.......bbb..####bbb.......###',
      '##........bbb######bbb........##',
      '#.........bbb######bbb.........#',
      '.##.......bbb######bbb.......##.',
      '..##......bbbb####bbbb......##..',
      '...###.....bbbbbbbbbb.....###...',
      '.....####..bbbbbbbbbb..####.....',
      '.......#####.bbbbbb.#####.......',
      '..........############..........',
      '................................'
    ]
  };

  var PARTICOLARI = {
    'pag-2027': { parte: 'corpo', seme: 1 },
    'pag-programma': { parte: 'dito', seme: 2, dalBasso: true },
    'pag-artisti': { parte: 'viso', seme: 3, dalBasso: true },
    'pag-opencall': { parte: 'mano', seme: 4, dalBasso: true },
    'pag-2026': { parte: 'profilo', seme: 5, dalBasso: true },
    'pag-galleria': { parte: 'occhio', seme: 6 },
    'pag-about': { parte: 'insieme', seme: 8, dalBasso: true }
  };

  function daDisegno(righe) {
    var larg = righe[0].length;
    var g = new Uint8Array(larg * righe.length);
    righe.forEach(function (riga, y) {
      for (var x = 0; x < larg; x++) g[y * larg + x] = riga[x] === '#' ? NERO : riga[x] === 'b' ? BLU : 0;
    });
    return { g: g, larg: larg, alt: righe.length };
  }

  function insieme(corpo) {
    var larg = 36, g = new Uint8Array(larg * 32);
    for (var y = 0; y < 32; y++) {
      for (var x = 0; x < 16; x++) {
        g[y * larg + x] = corpo[y * 16 + x];
        if (y >= 3) g[y * larg + 20 + (15 - x)] = corpo[(y - 3) * 16 + x];
      }
    }
    return { g: g, larg: larg, alt: 32 };
  }

  function testata(corpo) {
    var sezione = document.querySelector('.pagina-titolo');
    if (!sezione) return;
    var dati = PARTICOLARI[document.body.className] || PARTICOLARI['pag-2027'];
    var forma = dati.parte === 'corpo' ? { g: corpo, larg: 16, alt: 32 }
      : dati.parte === 'insieme' ? insieme(corpo) : daDisegno(PARTI[dati.parte]);
    var testi = Array.prototype.slice.call(sezione.querySelectorAll('.etichetta, h1, .pagina-sotto'));
    var tela = crea('canvas', 'mosaico');
    sezione.insertBefore(tela, sezione.firstChild);
    motore({
      ospite: sezione,
      tela: tela,
      corpo: forma.g,
      larg: forma.larg,
      alt: forma.alt,
      seme: dati.seme,
      intensita: 0.4,
      vietati: testi,
      riquadro: function (rt) {
        var destra = 0, cima = rt.height;
        testi.forEach(function (el) {
          var q = el.getBoundingClientRect();
          var coda = el.tagName === 'H1' && rt.width >= 600 ? parseFloat(getComputedStyle(el).fontSize) * 0.22 : 0;
          destra = Math.max(destra, q.right + coda - rt.left);
          cima = Math.min(cima, q.top - rt.top);
        });
        var x1 = destra + 36, x2 = rt.width - Math.max(12, rt.width * 0.04), y1 = 16, y2 = rt.height - 24;
        var aLato = (rt.width >= 800 || window.innerHeight <= 540) && x2 - x1 >= Math.max(150, rt.width * 0.24);
        if (!aLato) {
          x1 = 28;
          x2 = rt.width - 24;
          y1 = 20;
          y2 = cima - 14;
        }
        var u = Math.max(3, Math.min((x2 - x1) / forma.larg, (y2 - y1) / forma.alt, rt.width >= 800 ? 14 : 10));
        var w = forma.larg * u, h = forma.alt * u;
        var x = x1 + Math.max(0, x2 - x1 - w) * (aLato ? 0.62 : 0.85);
        var y = y1 + (y2 - y1 - h) * 0.55;
        if (aLato && dati.dalBasso) y = rt.height - h - 4;
        return { u: u, x: x, y: y };
      },
      campo: function (x, y, lontano) {
        if (window.innerWidth < 600 || Math.abs(lontano) < 1.3) return 0;
        var destra = Math.max(0, (x - 0.68) / 0.32);
        var basso = Math.max(0, (y - 0.72) / 0.28);
        return destra * destra * (0.08 + 0.9 * y * y) + basso * basso * (x > 0.4 ? 0.42 : 0.1);
      }
    });
  }

  function banda() {
    var sezione = document.querySelector('.banda-nera');
    if (!sezione) return;
    var tela = crea('canvas', 'banda-dati');
    var ctx = tela.getContext && tela.getContext('2d');
    if (!ctx) return;
    sezione.insertBefore(tela, sezione.firstChild);
    var celle = [], passo = 12, r = caso(31), prossimo = 0, ciclo = null;
    var testi = sezione.querySelectorAll('.etichetta, h2 span, h2, p, .pulsante');

    function cella(c) {
      ctx.clearRect(c.x, c.y, passo, passo);
      if (!c.acceso) return;
      ctx.fillStyle = COLORI[c.colore];
      var m = c.d > 0.5 ? 0 : passo * 0.14;
      ctx.fillRect(c.x + m, c.y + m, passo - 2 * m, passo - 2 * m);
    }

    function misure(w, h, dpr) {
      var rt = tela.getBoundingClientRect();
      if (!rt.width) return;
      passo = Math.round(limita(rt.width / 90, 9, 20) * w / rt.width);
      var zone = Array.prototype.map.call(testi, function (el) {
        var intervallo = document.createRange();
        intervallo.selectNodeContents(el);
        var b = intervallo.getBoundingClientRect();
        var k = w / rt.width;
        return [(b.left - rt.left - 16) * k, (b.top - rt.top - 16) * k, (b.right - rt.left + 16) * k, (b.bottom - rt.top + 16) * k];
      });
      celle = [];
      var nx = Math.ceil(w / passo), ny = Math.ceil(h / passo);
      for (var j = 0; j < ny; j++) {
        for (var i = 0; i < nx; i++) {
          var x = i * passo, y = j * passo;
          var fx = i / nx, fy = j / ny;
          var d = Math.pow(Math.max(0, (fx - 0.42) / 0.58), 1.7) * (0.45 + 0.5 * fy) + Math.pow(Math.max(0, (fy - 0.8) / 0.2), 2) * 0.35;
          if (d <= 0.02) continue;
          if (zone.some(function (z) { return x + passo > z[0] && x < z[2] && y + passo > z[1] && y < z[3]; })) continue;
          var zona = rumore(i / 8, j / 6, 41) * 1.6 - 0.3 + fy * 0.25;
          var colore = zona < 0.2 ? LIME : zona < 0.42 ? CIELO : zona < 0.66 ? AZZURRO : zona < 0.9 ? BLU : GRIGIO;
          var n = rumore(i / 4, j / 4, 17) * 0.8 + impronta(i, j, 3) * 0.4;
          celle.push({ x: x, y: y, d: d, colore: colore, acceso: n < d });
        }
      }
      ctx.clearRect(0, 0, w, h);
      celle.forEach(cella);
    }

    ciclo = CA.ciclo(sezione, function (tempo, dt) {
      if (!dt || fermo || tempo < prossimo || !celle.length) return;
      prossimo = tempo + 0.25;
      for (var s = 0; s < 14; s++) {
        var c = scegli(r, celle);
        c.acceso = r() < c.d;
        cella(c);
      }
    });
    CA.misura(tela, misure);
  }

  function comparse() {
    if (fermo || !('IntersectionObserver' in window)) return;
    var elementi = Array.prototype.slice.call(document.querySelectorAll(
      'main h2, .frase-grande, .indice li, .riga-info, .riga-programma, .artista, .team li, .modulo, .scheda, .anteprima-titolo, .lista-nomi li, .loghi li'
    ));
    var attesi = elementi.filter(function (el) {
      return el.getBoundingClientRect().top > window.innerHeight;
    });
    if (!attesi.length) return;

    function libera(el) {
      el.classList.remove('attesa', 'decodifica');
      el.style.removeProperty('--attesa');
    }

    var osservatore = new IntersectionObserver(function (voci) {
      var n = 0;
      voci.forEach(function (v) {
        if (!v.isIntersecting && v.boundingClientRect.top > 0) return;
        var el = v.target;
        osservatore.unobserve(el);
        el.style.setProperty('--attesa', Math.min(n++ * 0.08, 0.4) + 's');
        el.classList.add('decodifica');
        setTimeout(function () { libera(el); }, 1600);
      });
    }, { rootMargin: '0px 0px -24px 0px', threshold: 0.01 });

    attesi.forEach(function (el) {
      el.classList.add('attesa');
      el.addEventListener('animationend', function (e) {
        if (e.target === el && e.animationName === 'decodifica') libera(el);
      });
      el.addEventListener('focusin', function () { libera(el); });
      osservatore.observe(el);
    });

    CA.suCambio(function (fermo) {
      if (!fermo) return;
      osservatore.disconnect();
      attesi.forEach(libera);
    });
  }

  function titoloGrande() {
    var h1 = document.querySelector('.hero h1, .pagina-titolo h1');
    if (!h1 || fermo) return;
    h1.classList.add('scrivi');
    h1.addEventListener('animationend', function (e) {
      if (e.animationName === 'decodifica') h1.classList.remove('scrivi');
    });
    CA.suCambio(function (fermo) {
      if (fermo) h1.classList.remove('scrivi');
    });
  }

  var ICONE = [
    ['....nnnn....', '....nnnn....', '.....nn.....', '..nnnnnnnn..', '.nnnllnnnnn.', '.n.nnnnnn.n.', '.n.aaaaaa.n.', '.n.nnnnnn.n.', '...nnnnnn...', '...nn..nn...', '...nn..cc...', '..nnn..nnn..'],
    ['nnnnnnnnnnnn', 'n..........n', 'nnnnnnnnnnnn', '............', 'll.nnnnnnn..', '............', 'aa.nnnnn....', '............', 'nn.nnnnnnnnn', '............', 'cc.nnnnnn...', '............'],
    ['.nnn....nnn.', '.nnn....lll.', '.nnn....nnn.', '..n......n..', 'nnnnn..nnnnn', '............', '............', '.aaa....nnn.', '.ccc....nnn.', '.aaa....nnn.', '..a......n..', 'aaaaa..nnnnn'],
    ['nnnnnnnnnnnn', 'n..........n', 'n..........n', 'n....ll....n', 'n...llll....', 'n..llllll...', '.....nn.....', 'n....nn....n', 'n....aa....n', 'n....cc....n', 'n..........n', 'nnnnn..nnnnn']
  ];
  var LETTERA = { n: NERO, l: LIME, a: AZZURRO, c: CIELO };

  function icone() {
    var link = document.querySelectorAll('.indice a');
    Array.prototype.forEach.call(link, function (a, k) {
      var tela = crea('canvas', 'glifo');
      var ctx = tela.getContext && tela.getContext('2d');
      if (!ctx) return;
      var disegno = ICONE[k % ICONE.length];
      tela.width = 12;
      tela.height = 12;
      a.appendChild(tela);
      var r = caso(50 + k), attesa = [];

      function cella(x, y, c) {
        ctx.clearRect(x, y, 1, 1);
        if (!c) return;
        ctx.fillStyle = c === LIME && sopra ? '#ffffff' : COLORI[c];
        ctx.fillRect(x, y, 1, 1);
      }
      var sopra = false;
      function pulito() {
        for (var y = 0; y < 12; y++) {
          for (var x = 0; x < 12; x++) cella(x, y, LETTERA[disegno[y][x]] || 0);
        }
      }
      function smetti() {
        attesa.forEach(clearTimeout);
        attesa = [];
      }
      function blocco(x, y, tinta) {
        for (var j = y; j < y + 2; j++) {
          for (var i = x; i < x + 2; i++) {
            var vero = LETTERA[disegno[j][i]] || 0;
            cella(i, j, tinta === null ? vero : (i + j) % 2 ? tinta : vero);
          }
        }
      }
      function guasta() {
        smetti();
        sopra = true;
        pulito();
        if (fermo) return;
        var liberi = [];
        for (var y = 0; y < 12; y += 2) {
          for (var x = 0; x < 12; x += 2) {
            if ((disegno[y][x] + disegno[y][x + 1] + disegno[y + 1][x] + disegno[y + 1][x + 1]) !== '....') liberi.push([x, y]);
          }
        }
        for (var n = 0; n < 5 && liberi.length; n++) {
          (function (b, tinta, n) {
            attesa.push(setTimeout(function () { blocco(b[0], b[1], tinta); }, n * 80));
            attesa.push(setTimeout(function () { blocco(b[0], b[1], null); }, 560 + n * 110));
          })(liberi.splice(tra(r, 0, liberi.length - 1), 1)[0], scegli(r, [AZZURRO, CIELO, 0, BLU]), n);
        }
      }
      function esci() {
        smetti();
        sopra = false;
        pulito();
      }
      pulito();
      a.addEventListener('pointerenter', guasta);
      a.addEventListener('focus', guasta);
      a.addEventListener('pointerleave', esci);
      a.addEventListener('blur', esci);
      CA.suCambio(function (fermo) {
        if (!fermo) return;
        smetti();
        pulito();
      });
    });
  }

  function velo(img) {
    var w = img.offsetWidth, h = img.offsetHeight;
    if (!w || !h || !img.naturalWidth) return null;
    var tela = crea('canvas', 'velo-foto');
    tela.style.left = img.offsetLeft + 'px';
    tela.style.top = img.offsetTop + 'px';
    tela.style.width = w + 'px';
    tela.style.height = h + 'px';
    var s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    var sw = w / s, sh = h / s;
    var taglio = [(img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh];
    return { tela: tela, w: w, h: h, taglio: taglio };
  }

  function grana(v, img, blocco) {
    var t = v.tela;
    t.width = Math.max(1, Math.ceil(v.w / blocco));
    t.height = Math.max(1, Math.ceil(v.h / blocco));
    var x = v.taglio;
    t.getContext('2d').drawImage(img, x[0], x[1], x[2], x[3], 0, 0, t.width, t.height);
  }

  function foto() {
    var immagini = document.querySelectorAll('.anteprima-foto, .striscia-foto img, .galleria img, .team img');
    Array.prototype.forEach.call(immagini, function (img) {
      var casa = img.parentNode;
      var v = null, fatta = false;

      function togli() {
        if (v && v.tela.parentNode) v.tela.parentNode.removeChild(v.tela);
        v = null;
      }

      function metti() {
        if (fatta || v || fermo) return;
        v = velo(img);
        if (!v) return;
        grana(v, img, Math.max(18, v.w / 16));
        casa.appendChild(v.tela);
      }

      function aFuoco() {
        if (fatta) return;
        fatta = true;
        if (!v) return;
        var passi = [v.w / 24, v.w / 40, v.w / 72, v.w / 140];
        var k = 0;
        (function avanti() {
          if (!v) return;
          if (k >= passi.length || fermo) {
            togli();
            return;
          }
          grana(v, img, Math.max(2, passi[k++]));
          setTimeout(avanti, 110);
        })();
      }

      function prepara() {
        if (fermo || !('IntersectionObserver' in window)) return;
        if (img.getBoundingClientRect().top <= window.innerHeight) return;
        metti();
        var oss = new IntersectionObserver(function (voci) {
          voci.forEach(function (x) {
            if (!x.isIntersecting && x.boundingClientRect.top > 0) return;
            oss.disconnect();
            metti();
            setTimeout(aFuoco, 180);
          });
        }, { rootMargin: '0px 0px -40px 0px' });
        oss.observe(img);
      }
      if (img.complete && img.naturalWidth) prepara();
      else img.addEventListener('load', prepara, { once: true });

      CA.suCambio(function (fermo) {
        if (fermo) {
          fatta = true;
          togli();
        }
      });
      window.addEventListener('resize', function () {
        if (v && !fatta) {
          togli();
          metti();
        }
      });

      var link = img.closest('a');
      if (!link) return;
      var tasselli = null, attese = [];
      function via() {
        attese.forEach(clearTimeout);
        attese = [];
        if (tasselli && tasselli.parentNode) tasselli.parentNode.removeChild(tasselli);
        tasselli = null;
      }
      link.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' || fermo || v) return;
        via();
        var q = velo(img);
        if (!q) return;
        var t = q.tela, ctx = t.getContext('2d');
        t.width = q.w;
        t.height = q.h;
        var lato = Math.max(14, Math.round(q.w / 14));
        var k = q.taglio[2] / q.w;
        var r = caso(Date.now() & 65535);
        var pezzi = [];
        for (var i = 0; i < 9; i++) {
          var pw = lato * tra(r, 1, 3), ph = lato;
          var x = tra(r, 0, Math.max(0, Math.floor((q.w - pw) / lato))) * lato;
          var y = tra(r, 0, Math.max(0, Math.floor((q.h - ph) / lato))) * lato;
          var da = limita(x + lato * scegli(r, [-2, -1, 1, 2]), 0, q.w - pw);
          ctx.drawImage(img, q.taglio[0] + da * k, q.taglio[1] + y * k, pw * k, ph * k, x, y, pw, ph);
          if (i % 4 === 0) {
            ctx.fillStyle = scegli(r, ['#d8ff1e', '#9cc0ea']);
            ctx.fillRect(x, y + ph - 4, pw, 4);
          }
          pezzi.push([x, y, pw, ph]);
        }
        tasselli = t;
        casa.appendChild(t);
        pezzi.forEach(function (p, i) {
          attese.push(setTimeout(function () { ctx.clearRect(p[0], p[1], p[2], p[3]); }, 320 + i * 60));
        });
        attese.push(setTimeout(via, 950));
      });
      link.addEventListener('pointerleave', via);
      CA.suCambio(function (fermo) { if (fermo) via(); });
    });
  }

  function visore() {
    document.addEventListener('load', function (e) {
      var img = e.target;
      if (!img.classList || !img.classList.contains('visore-foto') || fermo) return;
      img.classList.remove('attesa', 'decodifica');
      void img.offsetWidth;
      img.classList.add('attesa', 'decodifica');
      setTimeout(function () { img.classList.remove('attesa', 'decodifica'); }, 700);
    }, true);
  }

  function ritratto(g, nx, ny, r, n) {
    var temi = [[CARTA, NERO, LIME, AZZURRO], [LIME, NERO, CARTA, BLU], [CIELO, BLU, LIME, CARTA], [NERO, CARTA, LIME, AZZURRO],
      [CHIARO, NERO, CIELO, LIME], [BLU, CIELO, LIME, CARTA], [CARTA, BLU, CIELO, LIME], [AZZURRO, NERO, LIME, CARTA]];
    var t = temi[n % temi.length];
    var cx = nx / 2 + (r() - 0.5) * 3;
    var testaY = ny * 0.36, testaX = nx * (0.17 + r() * 0.05), testaH = ny * (0.19 + r() * 0.04);
    var x, y, i;
    for (y = 0; y < ny; y++) {
      for (x = 0; x < nx; x++) {
        var dx = (x + 0.5 - cx) / testaX, dy = (y + 0.5 - testaY) / testaH;
        var dentro = dx * dx + dy * dy < 1;
        var collo = Math.abs(x + 0.5 - cx) < testaX * 0.45 && y > testaY && y < ny * 0.7;
        var spalle = y >= ny * 0.64 && Math.pow((x + 0.5 - cx) / (nx * 0.42), 2) + Math.pow((y - ny * 0.98) / (ny * 0.34), 2) < 1;
        g[y * nx + x] = dentro || collo || spalle ? t[1] : t[0];
        if (!(dentro || collo || spalle) && rumore(x / 4, y / 4, n + 3) * 0.8 + y / ny * 0.5 > 0.93 && (x + y) % 2 === 0) g[y * nx + x] = t[3];
      }
    }
    for (i = 0; i < 6; i++) {
      var gx = tra(r, 0, Math.floor(nx / 4) - 2) * 4, gy = tra(r, 1, Math.floor(ny / 4) - 2) * 4;
      var medio = g[(gy + 2) * nx + gx + 2];
      for (y = gy; y < gy + 4; y++) {
        for (x = gx; x < gx + 4; x++) g[y * nx + x] = medio;
      }
    }
    for (i = 0; i < 7; i++) {
      x = tra(r, 2, nx - 3);
      y = tra(r, Math.floor(ny * 0.35), Math.floor(ny * 0.75));
      var c = g[y * nx + x], lungo = tra(r, 4, Math.floor(ny * 0.4));
      for (var j = 0; j < lungo && y + j < ny; j++) {
        g[(y + j) * nx + x] = j < lungo * 0.6 ? c : j < lungo * 0.85 ? t[3] : t[2];
      }
    }
    for (i = 0; i < 4; i++) {
      var bx = tra(r, 2, nx - 7), by = tra(r, 2, ny - 7), bw = tra(r, 2, 5), bh = tra(r, 1, 3);
      for (y = by; y < by + bh; y++) {
        for (x = bx; x < bx + bw; x++) g[y * nx + x] = (x + y) % 2 ? t[2] : t[0];
      }
    }
  }

  function scia(g, nx, ny, r, corpo) {
    var x, y, k;
    for (x = 0; x < nx * ny; x++) g[x] = CARTA;
    var u = Math.max(1, Math.floor(ny * 0.9 / 32));
    var colori = [CIELO, CIELO, AZZURRO, BLU, NERO];
    var y0 = Math.floor((ny - 32 * u) / 2);
    colori.forEach(function (colore, n) {
      var x0 = Math.floor(nx * 0.08 + (nx * 0.84 - 16 * u) * n / (colori.length - 1));
      for (var py = 0; py < 32; py++) {
        for (var px = 0; px < 16; px++) {
          if (!corpo[py * 16 + px]) continue;
          var manca = impronta(px >> 1, py >> 1, n + 9) < 0.32 - n * 0.08;
          for (var j = 0; j < u; j++) {
            for (var i = 0; i < u; i++) {
              var cx = x0 + px * u + i, cy = y0 + py * u + j;
              if (cx >= 0 && cx < nx && cy >= 0 && cy < ny && !(manca && (i + j) % 2)) g[cy * nx + cx] = colore;
            }
          }
        }
      }
    });
    for (k = 0; k < 14; k++) {
      var riga = tra(r, 1, ny - 2), da = tra(r, 0, nx - 10), lungo = tra(r, 5, Math.floor(nx * 0.4));
      var c = k % 3 ? LIME : AZZURRO;
      for (x = da; x < Math.min(nx, da + lungo); x++) if (k % 4 || x % 2) g[riga * nx + x] = c;
    }
    y = 0;
  }

  function montaggio(g, nx, ny, r, corpo) {
    var x, y;
    for (x = 0; x < nx * ny; x++) g[x] = LIME;
    var u = Math.max(2, Math.floor(ny / 20));
    var x0 = Math.floor(nx / 2 - 8 * u), y0 = Math.floor(ny * 0.14);
    for (var py = 0; py < 22; py++) {
      for (var px = 0; px < 16; px++) {
        if (!corpo[py * 16 + px]) continue;
        var fuori = impronta(px >> 1, py >> 1, 12) < 0.2;
        var sx = fuori ? Math.round((impronta(px >> 1, py >> 1, 2) - 0.5) * 6) * u : 0;
        var sy = fuori ? Math.round((impronta(px >> 1, py >> 1, 8) - 0.5) * 6) * u : 0;
        for (var j = 0; j < u; j++) {
          for (var i = 0; i < u; i++) {
            x = x0 + px * u + i + sx;
            y = y0 + py * u + j + sy;
            if (x >= 0 && x < nx && y >= 0 && y < ny) g[y * nx + x] = fuori ? (i + j) % 2 ? BLU : LIME : NERO;
          }
        }
      }
    }
    for (var k = 0; k < 26; k++) {
      x = tra(r, 0, nx - 2);
      y = tra(r, Math.floor(ny * 0.7), ny - 2);
      var c = scegli(r, [CARTA, CIELO, NERO]);
      g[y * nx + x] = g[y * nx + x + 1] = c;
    }
  }

  function paesaggio(g, nx, ny, r) {
    for (var x = 0; x < nx; x++) {
      var onda = rumore(x / 14, 1, 5) * 0.55 + rumore(x / 4, 2, 6) * 0.2;
      var suolo = Math.floor(ny * (0.22 + onda * 0.7));
      var lime = suolo - Math.floor(impronta(x >> 1, 3, 1) * ny * 0.14);
      for (var y = 0; y < ny; y++) {
        var c = NERO;
        if (y >= suolo) {
          var q = (y - suolo) / Math.max(1, ny - suolo);
          c = q < 0.2 ? CIELO : q < 0.48 ? AZZURRO : q < 0.75 ? BLU : NERO;
          if (q > 0.75 && impronta(x, y, 8) < 0.12) c = GRIGIO;
        } else if (y >= lime && impronta(x >> 1, 5, 2) > 0.55) {
          c = LIME;
        }
        g[y * nx + x] = c;
      }
    }
    for (var k = 0; k < 30; k++) {
      var cx = tra(r, 0, nx - 3), cy = tra(r, 0, Math.floor(ny * 0.3));
      var col = k % 5 ? CARTA : LIME;
      g[cy * nx + cx] = col;
      if (k % 3 === 0) g[cy * nx + cx + 1] = col;
    }
  }

  function segnaposto(corpo) {
    var riquadri = document.querySelectorAll('.immagine');
    Array.prototype.forEach.call(riquadri, function (el, n) {
      var tela = crea('canvas', 'disegno');
      var ctx = tela.getContext && tela.getContext('2d');
      if (!ctx) return;
      var scritta = document.createElement('span');
      scritta.className = 'didascalia-finta';
      while (el.firstChild) scritta.appendChild(el.firstChild);
      el.appendChild(tela);
      el.appendChild(scritta);

      var tipo = el.classList.contains('immagine-orizzontale') ? 'scia'
        : el.classList.contains('immagine-striscia') ? 'paesaggio'
          : el.closest('.formati') ? 'montaggio' : 'ritratto';
      var griglia, nx, ny, lato, attese = [];

      function cella(x, y) {
        ctx.fillStyle = COLORI[griglia[y * nx + x]] || '#e4e4e1';
        ctx.fillRect(x * lato, y * lato, lato, lato);
      }

      function pulito() {
        for (var y = 0; y < ny; y++) {
          for (var x = 0; x < nx; x++) cella(x, y);
        }
      }

      function disegna() {
        var w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        lato = Math.max(2, Math.round(w / (tipo === 'ritratto' ? 34 : tipo === 'montaggio' ? 40 : 96)));
        nx = Math.ceil(w / lato);
        ny = Math.ceil(h / lato);
        tela.width = nx * lato;
        tela.height = ny * lato;
        tela.style.width = nx * lato + 'px';
        tela.style.height = ny * lato + 'px';
        griglia = new Uint8Array(nx * ny);
        var r = caso(100 + n);
        if (tipo === 'ritratto') ritratto(griglia, nx, ny, r, n);
        else if (tipo === 'scia') scia(griglia, nx, ny, r, corpo);
        else if (tipo === 'montaggio') montaggio(griglia, nx, ny, r, corpo);
        else paesaggio(griglia, nx, ny, r);
        pulito();
      }

      if ('ResizeObserver' in window) new ResizeObserver(disegna).observe(el);
      else disegna();

      function smetti() {
        attese.forEach(clearTimeout);
        attese = [];
      }
      var casa = el.closest('.artista, .team li, .scheda') || el;
      casa.addEventListener('pointerenter', function () {
        if (fermo || !griglia) return;
        smetti();
        pulito();
        var r = caso(Date.now() & 65535);
        var passo = 4, presi = {};
        for (var k = 0; k < 8; k++) {
          var bx = tra(r, 0, Math.max(0, Math.floor(nx / passo) - 2)) * passo;
          var by = tra(r, 0, Math.max(0, Math.floor(ny / passo) - 1)) * passo;
          if (presi[bx + ',' + by]) continue;
          presi[bx + ',' + by] = true;
          (function (bx, by, k) {
            function scrivi(guasto) {
              for (var j = by; j < by + passo && j < ny; j++) {
                for (var i = bx; i < bx + passo * 2 && i < nx; i++) {
                  var c = guasto ? griglia[Math.min(ny - 1, j - j % 4 + 1) * nx + Math.min(nx - 1, i - i % 4 + 1)] : griglia[j * nx + i];
                  ctx.fillStyle = COLORI[c] || '#e4e4e1';
                  ctx.fillRect(i * lato, j * lato, lato, lato);
                }
              }
            }
            attese.push(setTimeout(function () { scrivi(true); }, k * 70));
            attese.push(setTimeout(function () { scrivi(false); }, 520 + k * 80));
          })(bx, by, k);
        }
        attese.push(setTimeout(pulito, 1100));
      });
      casa.addEventListener('pointerleave', function () {
        if (!griglia) return;
        smetti();
        pulito();
      });
      CA.suCambio(function (fermo) {
        if (!fermo || !griglia) return;
        smetti();
        pulito();
      });
    });
  }

  function traccia(g, nx, ny, k, passo, corpo) {
    var x, y, i;
    for (i = 0; i < nx * ny; i++) g[i] = 0;
    function metti(x, y, c) {
      if (x >= 0 && y >= 0 && x < nx && y < ny) g[y * nx + x] = c;
    }
    var tipo = k % 4;
    if (tipo === 0) {
      var u = Math.max(1, Math.floor(ny / 32));
      var y0 = Math.floor((ny - 32 * u) / 2);
      [[2, 3], [Math.floor(nx / 2 - 8 * u), 2], [nx - 16 * u - 2, 1]].forEach(function (copia) {
        for (var py = 0; py < 32; py++) {
          for (var px = 0; px < 16; px++) {
            if (!corpo[py * 16 + px]) continue;
            for (var j = 0; j < u; j++) {
              for (var h = 0; h < u; h++) metti(copia[0] + px * u + h, y0 + py * u + j, copia[1]);
            }
          }
        }
      });
    } else if (tipo === 1) {
      for (x = 0; x < nx; x += 3) {
        var alto = Math.floor(ny * (0.15 + 0.8 * rumore(x / 9 + passo * 0.22, passo * 0.13, 61)));
        for (y = ny - 1; y >= ny - alto; y--) {
          var c = y < ny - alto + 2 ? 2 : y < ny - alto * 0.55 ? 3 : 1;
          metti(x, y, c);
          metti(x + 1, y, c);
        }
      }
    } else if (tipo === 2) {
      for (i = 0; i < 4; i++) {
        var m = i * Math.max(3, Math.floor(ny / 10));
        var col = i === 3 ? 2 : i === 2 ? 3 : 1;
        for (x = m; x < nx - m; x++) {
          metti(x, m, col);
          metti(x, ny - 1 - m, col);
        }
        for (y = m; y < ny - m; y++) {
          metti(m, y, col);
          metti(nx - 1 - m, y, col);
        }
      }
    } else {
      var t = Math.max(4, Math.floor(ny / 5));
      for (y = 0; y * t < ny - t + 1; y++) {
        for (x = 0; x * t < nx - t + 1; x++) {
          var n = impronta(x, y, 71);
          if (n > 0.25 + 0.75 * (1 - y * t / ny)) {
            var c2 = n > 0.92 ? 2 : n > 0.82 ? 3 : 1;
            for (var j = 0; j < t - 1; j++) {
              for (i = 0; i < t - 1; i++) metti(x * t + i, y * t + j, c2);
            }
          }
        }
      }
    }
  }

  function nuovoGuasto(r, g, nx, ny, t) {
    var w = tra(r, 4, 8), h = tra(r, 3, 6), x = 0, y = 0;
    for (var prova = 0; prova < 12; prova++) {
      x = tra(r, 0, Math.max(0, nx - w));
      y = tra(r, 0, Math.max(0, ny - h));
      if (g[Math.min(ny - 1, y + (h >> 1)) * nx + Math.min(nx - 1, x + (w >> 1))]) break;
    }
    return { x: x, y: y, w: w, h: h, tipo: scegli(r, ['buco', 'grezzo', 'manca']), nato: t, vita: 2.4 + r() * 3, seme: tra(r, 1, 999) };
  }

  function guastaTraccia(g, nx, ny, danni, t) {
    danni.forEach(function (d) {
      var eta = t - d.nato, x, y;
      var medio = g[Math.min(ny - 1, d.y + (d.h >> 1)) * nx + Math.min(nx - 1, d.x + (d.w >> 1))];
      for (y = d.y; y < d.y + d.h && y < ny; y++) {
        for (x = d.x; x < d.x + d.w && x < nx; x++) {
          var turno = impronta(x, y, d.seme);
          if (eta < turno * 0.5 || eta > d.vita - turno * 0.8) continue;
          if (d.tipo === 'buco') g[y * nx + x] = (x + y) % 2 ? 2 : 0;
          else g[y * nx + x] = d.tipo === 'grezzo' ? medio : 0;
        }
      }
    });
  }

  function programma(corpo) {
    Array.prototype.forEach.call(document.querySelectorAll('.programma'), function (lista) {
      var schede = [];
      Array.prototype.forEach.call(lista.querySelectorAll('.riga-programma'), function (li, k) {
        var tela = crea('canvas', 'traccia');
        var ctx = tela.getContext && tela.getContext('2d');
        var titolo = li.querySelector('.titolo-evento');
        if (!ctx || !titolo) return;
        li.insertBefore(tela, titolo);
        schede.push({ li: li, tela: tela, ctx: ctx, k: k, g: null, nx: 0, ny: 0, danni: [], prossimo: 0.4, r: caso(300 + k * 17) });
      });
      if (!schede.length) return;

      function disegna(q, t) {
        var lato = 4;
        var nx = Math.floor(q.tela.clientWidth / lato), ny = Math.floor(q.tela.clientHeight / lato);
        if (nx < 8 || ny < 8) return;
        if (nx !== q.nx || ny !== q.ny) {
          q.nx = nx;
          q.ny = ny;
          q.tela.width = nx;
          q.tela.height = ny;
          q.g = new Uint8Array(nx * ny);
        }
        traccia(q.g, nx, ny, q.k, t < 0 ? -1 : Math.floor(t / 0.55), corpo);
        if (t >= 0) {
          q.danni = q.danni.filter(function (d) { return t - d.nato < d.vita; });
          if (t >= q.prossimo && q.danni.length < 4) {
            q.danni.push(nuovoGuasto(q.r, q.g, nx, ny, t));
            q.prossimo = t + 0.75;
          }
          guastaTraccia(q.g, nx, ny, q.danni, t);
        }
        var n = q.k % 4;
        var colori = n === 2 ? [null, '#e4e4e1', '#d8ff1e', '#4a80d6']
          : n === 1 ? [null, '#000000', '#ffffff', '#15234a']
            : n === 3 ? [null, '#15234a', '#d8ff1e', '#000000']
              : [null, '#000000', '#9cc0ea', '#4a80d6'];
        q.ctx.clearRect(0, 0, nx, ny);
        for (var y = 0; y < ny; y++) {
          for (var x = 0; x < nx; x++) {
            var c = q.g[y * nx + x];
            if (!c) continue;
            q.ctx.fillStyle = colori[c];
            q.ctx.fillRect(x, y, 1, 1);
          }
        }
      }

      var ultimo = -1, adesso = 0;
      function tutte(t) {
        schede.forEach(function (q) { disegna(q, t); });
      }
      var ciclo = CA.ciclo(lista, function (tempo) {
        adesso = tempo;
        var passo = fermo ? -1 : Math.floor(tempo / 0.2);
        if (passo === ultimo) return;
        ultimo = passo;
        tutte(fermo ? -1 : tempo);
      });
      function rifai() {
        ultimo = fermo ? -1 : Math.floor(adesso / 0.2);
        tutte(fermo ? -1 : adesso);
      }
      if ('ResizeObserver' in window) new ResizeObserver(rifai).observe(lista);
      else rifai();
      ciclo.ridisegna();
    });
  }

  function candidatura(corpo) {
    var modulo = document.getElementById('candidatura');
    if (!modulo) return;
    var riquadro = crea('div', 'modulo-corpo');
    var tela = crea('canvas');
    var ctx = tela.getContext && tela.getContext('2d');
    if (!ctx) return;
    riquadro.appendChild(tela);
    modulo.parentNode.insertBefore(riquadro, modulo.nextSibling);
    modulo.parentNode.classList.add('con-corpo');

    var scelte = [];
    for (var m = 0; m < 32; m++) {
      var quanti = 0;
      for (var k = 0; k < 16; k++) {
        if (corpo[(Math.floor(m / 4) * 4 + Math.floor(k / 4)) * 16 + (m % 4) * 4 + k % 4]) quanti++;
      }
      if (quanti >= 6) scelte.push(m);
    }

    var r = caso(41);
    function posto(m) { return (m % 4 < 2 ? 'sx' : 'dx') + Math.floor(m / 4); }
    var fuori = [], entra = -1, esce = -1, turno = -1;
    function libero(m) {
      return fuori.indexOf(m) < 0 && !fuori.some(function (f) { return posto(f) === posto(m); });
    }
    function pesca() {
      var buoni = scelte.filter(function (m) {
        return libero(m) && m !== entra && (entra < 0 || posto(m) !== posto(entra));
      });
      return buoni.length ? scegli(r, buoni) : -1;
    }
    while (fuori.length < 3) {
      var primo = pesca();
      if (primo < 0) break;
      fuori.push(primo);
    }

    var W = 0, H = 0, dpr = 1;

    function contenuto(m, x, y, q, colore, tieni) {
      var mezzo = q / 2;
      for (var k = 0; k < 16; k++) {
        var gx = (m % 4) * 4 + k % 4, gy = Math.floor(m / 4) * 4 + Math.floor(k / 4);
        var v = corpo[gy * 16 + gx];
        if (!v) continue;
        for (var a = 0; a < 4; a++) {
          var px = gx * 2 + a % 2, py = gy * 2 + Math.floor(a / 2);
          if (!tieni(impronta(px, py, 77))) continue;
          var h = impronta(px, py, 79);
          ctx.fillStyle = colore ? COLORI[h < 0.55 ? colore : h < 0.8 ? AZZURRO : h < 0.93 ? CIELO : LIME] : COLORI[v];
          ctx.fillRect(x + (k % 4) * q + (a % 2) * mezzo, y + Math.floor(k / 4) * q + Math.floor(a / 2) * mezzo, mezzo, mezzo);
        }
      }
    }

    function tessera(m, X, Y, q, tieni) {
      var x = X + (m % 4 < 2 ? -6 * q : 18 * q), y = Y + Math.floor(m / 4) * 4 * q;
      for (var k = 0; k < 16; k++) {
        if (!tieni(impronta(m * 4 + k % 4, Math.floor(k / 4), 78))) continue;
        ctx.fillStyle = '#fbfbf9';
        ctx.fillRect(x + (k % 4) * q, y + Math.floor(k / 4) * q, q, q);
      }
      contenuto(m, x, y, q, BLU, tieni);
    }

    function cornice(m, X, Y, q) {
      ctx.strokeStyle = '#6f6f6b';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(X + (m % 4) * 4 * q + 0.5, Y + Math.floor(m / 4) * 4 * q + 0.5, 4 * q - 1, 4 * q - 1);
    }

    function disegna(p) {
      if (W < 200 || H < 200) return;
      var q = 2 * Math.max(2, Math.floor(Math.min(W / 30, (H - 4) / 32) / 2));
      var X = Math.round((W - 16 * q) / 2), Y = Math.round((H - 32 * q) / 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var tutto = function () { return true; };
      for (var m = 0; m < 32; m++) {
        var x = X + (m % 4) * 4 * q, y = Y + Math.floor(m / 4) * 4 * q;
        if (m === entra) {
          cornice(m, X, Y, q);
          contenuto(m, x, y, q, null, function (h) { return h < p; });
          tessera(m, X, Y, q, function (h) { return h >= p; });
        } else if (m === esce) {
          if (p > 0) cornice(m, X, Y, q);
          contenuto(m, x, y, q, null, function (h) { return h >= p; });
          tessera(m, X, Y, q, function (h) { return h < p; });
        } else if (fuori.indexOf(m) >= 0) {
          cornice(m, X, Y, q);
          tessera(m, X, Y, q, tutto);
        } else {
          contenuto(m, x, y, q, null, tutto);
        }
      }
    }

    var ultimo = '', adesso = 0;
    function passo(tempo) {
      adesso = tempo;
      var n = Math.floor(tempo / 3.4);
      var p = fermo ? 0 : limita((tempo - n * 3.4 - 2) / 1.4, 0, 1);
      if (n !== turno) {
        if (esce >= 0) fuori.push(esce);
        turno = n;
        entra = fuori.length ? fuori.shift() : -1;
        esce = pesca();
      }
      var chiave = n + ':' + Math.floor(p * 14);
      if (chiave === ultimo) return;
      ultimo = chiave;
      disegna(Math.floor(p * 14) / 14);
    }

    var ciclo = CA.ciclo(riquadro, function (tempo) { passo(tempo); });
    CA.misura(tela, function (w, h, scala) {
      dpr = scala;
      W = w / scala;
      H = h / scala;
      disegna(fermo ? 0 : limita((adesso - Math.max(0, turno) * 3.4 - 2) / 1.4, 0, 1));
    });
    ciclo.ridisegna();
  }

  function marchio() {
    var p = document.querySelector('.footer-marchio');
    if (!p) return;
    var riga = p.parentNode;   // la riga con il logo a sinistra e la scritta
    var scritta = document.createElement('span');
    scritta.textContent = p.textContent;
    p.textContent = '';
    p.appendChild(scritta);
    var tela = crea('canvas', 'footer-tela');
    var ctx = tela.getContext && tela.getContext('2d');
    if (!ctx) return;
    p.appendChild(tela);

    var lato = 16, nx = 0, ny = 0, pezzi = [], r = caso(77), prossimo = 0, larghezza = 0;

    function adatta() {
      var spazio = riga.clientWidth;
      if (spazio <= 0) return;
      riga.style.fontSize = '100px';
      var w = scritta.getBoundingClientRect().width;
      var logo = p.getBoundingClientRect().left - riga.getBoundingClientRect().left;
      if (!w) return;
      riga.style.fontSize = Math.floor(100 * (spazio - 2) / (w + logo) * 100) / 100 + 'px';
      var rp = p.getBoundingClientRect();
      tela.width = Math.ceil(rp.width);
      tela.height = Math.ceil(rp.height);
      tela.style.width = tela.width + 'px';
      tela.style.height = tela.height + 'px';
      lato = tela.width < 600 ? 3 : Math.max(5, Math.round(tela.height / 9));
      nx = Math.ceil(tela.width / lato);
      ny = Math.ceil(tela.height / lato);
      pezzi = [];
      for (var i = 0; i < quanti(); i++) pezzi.push(nuovo(true));
      disegna();
    }

    function quanti() { return Math.round(nx * (tela.width < 600 ? 0.14 : 0.5)); }

    function nuovo(gia) {
      return {
        x: tra(r, 0, nx - 1), y: tra(r, 1, ny - 2), w: scegli(r, [1, 1, 1, 2, 3]),
        t: gia ? r() * 4 : 0, vita: 2 + r() * 5, colore: scegli(r, [LIME, AZZURRO, CIELO, GRIGIO, 0, 0]), seme: tra(r, 1, 999)
      };
    }

    function disegna() {
      ctx.clearRect(0, 0, tela.width, tela.height);
      if (fermo) return;
      var m = lato / 2;
      pezzi.forEach(function (q) {
        ctx.fillStyle = '#000';
        ctx.fillRect(q.x * lato, q.y * lato, q.w * lato, lato);
        if (!q.colore) return;
        ctx.fillStyle = COLORI[q.colore];
        for (var i = 0; i < q.w * 2; i++) {
          for (var j = 0; j < 2; j++) {
            if (impronta(i, j, q.seme) < 0.5) ctx.fillRect(q.x * lato + i * m, q.y * lato + j * m, Math.ceil(m), Math.ceil(m));
          }
        }
      });
    }

    var ciclo = CA.ciclo(p, function (tempo, dt) {
      if (!dt || fermo) {
        disegna();
        return;
      }
      if (tempo < prossimo) return;
      var passo = 0.2;
      prossimo = tempo + passo;
      for (var i = pezzi.length - 1; i >= 0; i--) {
        pezzi[i].t += passo;
        if (pezzi[i].t > pezzi[i].vita) pezzi.splice(i, 1);
      }
      if (pezzi.length < quanti()) pezzi.push(nuovo(false));
      disegna();
    });

    function misura() {
      if (riga.clientWidth !== larghezza) {
        larghezza = riga.clientWidth;
        adatta();
        ciclo.ridisegna();
      }
    }
    if ('ResizeObserver' in window) new ResizeObserver(misura).observe(riga);
    else window.addEventListener('resize', misura);
    misura();

    p.addEventListener('pointermove', function (e) {
      if (fermo || !nx) return;
      var rp = tela.getBoundingClientRect();
      var x = Math.floor((e.clientX - rp.left) / lato), y = Math.floor((e.clientY - rp.top) / lato);
      var c = pezzi[pezzi.length - 1];
      if (c && c.x === x && c.y === y) return;
      pezzi.push({ x: x, y: y, w: 1, t: 0, vita: 1.4, colore: scegli(r, [LIME, CIELO, 0]), seme: tra(r, 1, 999) });
      if (pezzi.length > quanti() + 24) pezzi.shift();
      disegna();
    });
  }

  function censure() {
    var r = caso(9);
    var tutti = document.querySelectorAll('.censura');
    function cambia(el) {
      el.style.setProperty('--seme', tra(r, 0, 31) * 0.25 + 'em');
    }
    Array.prototype.forEach.call(tutti, cambia);
    if (!tutti.length) return;
    setInterval(function () {
      if (fermo || document.hidden) return;
      cambia(tutti[Math.floor(r() * tutti.length)]);
    }, Math.max(350, Math.round(2400 / tutti.length)));
  }

  function menuTelefono() {
    var menu = document.getElementById('menu');
    var apri = document.querySelector('.menu-apri');
    var chiudi = menu && menu.querySelector('.menu-chiudi');
    if (!menu || !apri || !chiudi) return;
    var bloccati = [];
    function blocca() {
      var intorno = Array.prototype.slice.call(document.body.children)
        .concat(Array.prototype.slice.call(menu.parentNode.children));
      intorno.forEach(function (el) {
        if (el === menu || el.contains(menu) || el.hasAttribute('inert')) return;
        el.setAttribute('inert', '');
        bloccati.push(el);
      });
    }
    function sblocca() {
      bloccati.forEach(function (el) { el.removeAttribute('inert'); });
      bloccati = [];
    }
    menu.addEventListener('beforetoggle', function (e) {
      if (e.newState === 'open') blocca();
      else sblocca();
    });
    menu.addEventListener('toggle', function (e) {
      if (e.newState === 'open') chiudi.focus();
      else if (document.activeElement === document.body || menu.contains(document.activeElement)) apri.focus();
    });
    menu.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !bloccati.length) return;
      var voci = menu.querySelectorAll('button, a[href]');
      var primo = voci[0], ultimo = voci[voci.length - 1];
      if (e.shiftKey && document.activeElement === primo) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primo.focus();
      }
    });
  }

  function prova(fn) {
    try { fn(); } catch (e) {
      if (window.console) console.error(e);
    }
  }

  function linguetta() {
    var barra = document.querySelector('.sezione-menu');
    var qui = barra && barra.querySelector('[aria-current="page"]');
    if (!qui) return;
    var b = barra.getBoundingClientRect(), q = qui.getBoundingClientRect();
    if (q.right > b.right - 12) barra.scrollLeft += q.right - b.right + 12;
  }

  var corpo = leggiCorpo();
  prova(linguetta);
  prova(menuTelefono);
  prova(censure);
  prova(function () { segnaposto(corpo); });
  prova(function () { programma(corpo); });
  prova(function () { candidatura(corpo); });
  prova(icone);
  prova(function () { apertura(corpo); });
  prova(function () { testata(corpo); });
  prova(banda);
  prova(marchio);
  prova(visore);

  CA.pronto(function () {
    if (root.classList.contains('intro-attiva')) {
      document.addEventListener('intro-finita', function () { prova(titoloGrande); }, { once: true });
    } else {
      prova(titoloGrande);
    }
    prova(comparse);
    prova(foto);
  });
})();
