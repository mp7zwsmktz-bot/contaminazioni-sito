(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var CHIAVE = 'ferma-animazioni';
  var riduci = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ascoltatori = [];
  var spuntato = false;

  function leggi() {
    try { spuntato = localStorage.getItem(CHIAVE) === '1'; } catch (e) {}
  }

  function fermo() {
    return spuntato || riduci.matches;
  }

  function aggiorna() {
    root.classList.toggle('fermo', fermo());
    var casella = document.getElementById(CHIAVE);
    if (casella) casella.checked = spuntato;
    ascoltatori.forEach(function (fn) { fn(fermo()); });
  }

  function pronto(fn) {
    function vai() {
      if (document.prerendering) {
        document.addEventListener('prerenderingchange', fn, { once: true });
      } else {
        fn();
      }
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', vai, { once: true });
    } else {
      vai();
    }
  }

  function inVista(el, entra, esce, opzioni) {
    if (!('IntersectionObserver' in window)) {
      entra(el);
      return null;
    }
    var osservatore = new IntersectionObserver(function (voci) {
      voci.forEach(function (v) {
        if (v.isIntersecting) { entra(el); } else if (esce) { esce(el); }
      });
    }, opzioni || { threshold: 0.05 });
    osservatore.observe(el);
    return osservatore;
  }

  function ciclo(el, disegna) {
    var visibile = false;
    var richiesta = 0;
    var tempo = 0;
    var prima = 0;

    function passo(adesso) {
      var dt = prima ? Math.min((adesso - prima) / 1000, 0.05) : 0;
      prima = adesso;
      tempo += dt;
      disegna(tempo, dt);
      richiesta = requestAnimationFrame(passo);
    }

    function regola() {
      var deve = visibile && !document.hidden && !fermo();
      if (deve && !richiesta) {
        prima = 0;
        richiesta = requestAnimationFrame(passo);
      } else if (!deve) {
        if (richiesta) cancelAnimationFrame(richiesta);
        richiesta = 0;
        if (visibile) disegna(tempo, 0);
      }
    }

    inVista(el, function () { visibile = true; regola(); }, function () { visibile = false; regola(); });
    document.addEventListener('visibilitychange', regola);
    ascoltatori.push(regola);

    return {
      ridisegna: function () { if (!richiesta) disegna(tempo, 0); }
    };
  }

  function misura(tela, dopo) {
    function fai() {
      var r = tela.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.max(1, Math.round(r.width * dpr));
      var h = Math.max(1, Math.round(r.height * dpr));
      if (tela.width !== w || tela.height !== h) {
        tela.width = w;
        tela.height = h;
      }
      if (dopo) dopo(w, h, dpr);
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(fai).observe(tela);
    } else {
      window.addEventListener('resize', fai);
    }
    fai();
  }

  pronto(function () {
    Array.prototype.forEach.call(document.querySelectorAll('video[data-ciclo]'), function (video) {
      var visibile = false;
      function regola() {
        if (visibile && !fermo()) {
          var avvio = video.play();
          if (avvio && avvio.catch) avvio.catch(function () {});
        } else {
          video.pause();
        }
      }
      video.muted = true;
      inVista(video, function () { visibile = true; regola(); }, function () { visibile = false; regola(); });
      ascoltatori.push(regola);
    });
  });

  window.CA = {
    fermo: fermo,
    suCambio: function (fn) { ascoltatori.push(fn); },
    pronto: pronto,
    inVista: inVista,
    ciclo: ciclo,
    misura: misura
  };

  leggi();
  aggiorna();

  var ascolto = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (ascolto.addEventListener) ascolto.addEventListener('change', aggiorna);
  window.addEventListener('storage', function () { leggi(); aggiorna(); });
  document.addEventListener('prerenderingchange', function () { leggi(); aggiorna(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { leggi(); aggiorna(); } });

  document.addEventListener('DOMContentLoaded', function () {
    var casella = document.getElementById(CHIAVE);
    if (casella) {
      casella.checked = spuntato;
      casella.addEventListener('change', function () {
        spuntato = casella.checked;
        try { localStorage.setItem(CHIAVE, spuntato ? '1' : '0'); } catch (e) {}
        aggiorna();
      });
    }

    var menu = document.getElementById('menu');
    function chiudi() {
      try { if (menu && menu.matches(':popover-open')) menu.hidePopover(); } catch (e) {}
    }
    var largo = window.matchMedia('(min-width: 800px)');
    if (largo.addEventListener) largo.addEventListener('change', chiudi);
    window.addEventListener('pagehide', chiudi);
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.origin !== location.origin || !e.clientX) return;
    try {
      sessionStorage.setItem('clic', JSON.stringify([
        Math.round(e.clientX / window.innerWidth * 100),
        Math.round(e.clientY / window.innerHeight * 100)
      ]));
    } catch (err) {}
  }, true);

  window.addEventListener('pagereveal', function (e) {
    if (!e.viewTransition) return;
    try {
      var p = JSON.parse(sessionStorage.getItem('clic'));
      if (p) {
        root.style.setProperty('--clic-x', p[0] + '%');
        root.style.setProperty('--clic-y', p[1] + '%');
      }
    } catch (err) {}
    if (fermo()) e.viewTransition.skipTransition();
  });
})();
