(function () {
  var link = Array.prototype.slice.call(document.querySelectorAll('a[data-visore]'));
  if (!link.length || typeof HTMLDialogElement === 'undefined') return;

  var visore = document.createElement('dialog');
  visore.className = 'visore';
  visore.setAttribute('aria-label', 'Foto ingrandita');
  visore.innerHTML =
    '<figure class="visore-figura">' +
    '  <img class="visore-foto" alt="">' +
    '  <figcaption class="visore-didascalia"></figcaption>' +
    '</figure>' +
    '<p class="visore-conta" aria-live="polite"></p>' +
    '<button type="button" class="visore-chiudi">Chiudi <span aria-hidden="true">×</span></button>' +
    '<button type="button" class="visore-prima" aria-label="Foto precedente"><span aria-hidden="true">←</span></button>' +
    '<button type="button" class="visore-dopo" aria-label="Foto successiva"><span aria-hidden="true">→</span></button>';
  document.body.appendChild(visore);

  var foto = visore.querySelector('.visore-foto');
  foto.draggable = false;
  var didascalia = visore.querySelector('.visore-didascalia');
  var conta = visore.querySelector('.visore-conta');
  var attuale = 0;

  function mostra(n) {
    attuale = (n + link.length) % link.length;
    var l = link[attuale];
    var piccola = l.querySelector('img');
    foto.src = l.getAttribute('href');
    foto.alt = piccola ? piccola.alt : '';
    didascalia.textContent = piccola ? piccola.alt : '';
    conta.textContent = (attuale + 1) + ' / ' + link.length;
    [attuale - 1, attuale + 1].forEach(function (i) {
      var vicina = link[(i + link.length) % link.length];
      new Image().src = vicina.getAttribute('href');
    });
  }

  link.forEach(function (l, i) {
    l.addEventListener('click', function (e) {
      e.preventDefault();
      mostra(i);
      visore.showModal();
    });
  });

  visore.querySelector('.visore-chiudi').addEventListener('click', function () { visore.close(); });
  visore.querySelector('.visore-prima').addEventListener('click', function () { mostra(attuale - 1); });
  visore.querySelector('.visore-dopo').addEventListener('click', function () { mostra(attuale + 1); });

  visore.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); mostra(attuale - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); mostra(attuale + 1); }
  });

  visore.addEventListener('click', function (e) {
    if (trascinato) { trascinato = false; return; }
    if (!e.target.closest('.visore-foto, .visore-didascalia, button')) visore.close();
  });

  visore.addEventListener('close', function () {
    link[attuale].focus();
  });

  var inizioX = null;
  var trascinato = false;
  visore.addEventListener('pointerdown', function (e) {
    inizioX = e.clientX;
    trascinato = false;
  });
  visore.addEventListener('pointerup', function (e) {
    if (inizioX === null) return;
    var dx = e.clientX - inizioX;
    inizioX = null;
    if (Math.abs(dx) > 50) {
      trascinato = true;
      mostra(attuale + (dx < 0 ? 1 : -1));
    }
  });
})();
