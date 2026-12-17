/* overnext.biz /networking/ — zoom al clic sulle schermate, senza dipendenze */
(function () {
  'use strict';
  var sel = '.heroshot img, .shots img, .rep img';
  var imgs = Array.prototype.slice.call(document.querySelectorAll(sel));
  if (!imgs.length) return;
  var T = {
    it: { open: 'Ingrandisci', close: 'Chiudi', prev: 'Immagine precedente', next: 'Immagine successiva', dlg: 'Immagine ingrandita', hero: 'iSINAPSi | networKING' },
    en: { open: 'Enlarge', close: 'Close', prev: 'Previous image', next: 'Next image', dlg: 'Enlarged image', hero: 'iSINAPSi | networKING' }
  };
  function langOf(el) { var l = el.closest('[lang]'); return l && l.getAttribute('lang') === 'en' ? 'en' : 'it'; }
  function capOf(img) { return img.getAttribute('alt') || (img.closest('.heroshot') ? T[langOf(img)].hero : ''); }

  imgs.forEach(function (img) {
    img.classList.add('lb-zoom');
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', T[langOf(img)].open + (capOf(img) ? ': ' + capOf(img) : ''));
    img.addEventListener('click', function () { open(img); });
    img.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); }
    });
  });

  var lb = document.createElement('div');
  lb.className = 'lb';
  lb.hidden = true;
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.innerHTML = '<button type="button" class="lb-x">\u00d7</button>' +
    '<button type="button" class="lb-p">\u2039</button>' +
    '<figure><img alt=""><figcaption><span class="lb-t"></span><span class="lb-n"></span></figcaption></figure>' +
    '<button type="button" class="lb-s">\u203a</button>';
  document.body.appendChild(lb);
  var big = lb.querySelector('figure img'), tEl = lb.querySelector('.lb-t'), nEl = lb.querySelector('.lb-n');
  var bX = lb.querySelector('.lb-x'), bP = lb.querySelector('.lb-p'), bS = lb.querySelector('.lb-s');
  var group = [], idx = 0, opener = null;

  function show(i) {
    idx = (i + group.length) % group.length;
    var img = group[idx], t = T[langOf(img)], cap = capOf(img);
    big.src = img.currentSrc || img.src;
    big.alt = cap;
    tEl.textContent = cap;
    nEl.textContent = group.length > 1 ? (idx + 1) + ' / ' + group.length : '';
    bP.hidden = bS.hidden = group.length < 2;
    lb.setAttribute('aria-label', t.dlg);
    bX.setAttribute('aria-label', t.close); bX.title = t.close;
    bP.setAttribute('aria-label', t.prev); bP.title = t.prev;
    bS.setAttribute('aria-label', t.next); bS.title = t.next;
  }
  function open(img) {
    var lang = img.closest('.lingua') || document;
    group = imgs.filter(function (x) { return (x.closest('.lingua') || document) === lang; });
    opener = img;
    show(group.indexOf(img));
    lb.hidden = false;
    document.body.classList.add('lb-open');
    bX.focus();
  }
  function close() {
    if (lb.hidden) return;
    lb.hidden = true;
    document.body.classList.remove('lb-open');
    big.removeAttribute('src');
    if (opener) opener.focus({ preventScroll: true });
  }
  bX.addEventListener('click', close);
  bP.addEventListener('click', function (e) { e.stopPropagation(); show(idx - 1); });
  bS.addEventListener('click', function (e) { e.stopPropagation(); show(idx + 1); });
  lb.addEventListener('click', function (e) {
    if (e.target === lb || e.target.tagName === 'FIGURE' || e.target.tagName === 'FIGCAPTION') close();
  });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft' && group.length > 1) { e.preventDefault(); show(idx - 1); }
    else if (e.key === 'ArrowRight' && group.length > 1) { e.preventDefault(); show(idx + 1); }
    else if (e.key === 'Tab') {
      var f = [bX, bP, bS].filter(function (b) { return !b.hidden; });
      var k = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
})();
