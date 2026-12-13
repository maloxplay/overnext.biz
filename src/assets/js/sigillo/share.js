// Condivisione: pulsante "copia link" e pulsante di condivisione nativa (Web Share API, con la locandina come file quando il dispositivo lo consente).
// Gli altri canali sono semplici link di condivisione scritti nella pagina (nessun SDK, nessun tracciamento).
export function avviaShare() {
  const box = document.querySelector('#condividi');
  if (!box) return;
  const stato = box.querySelector('#condividi-stato');
  const url = box.dataset.url;
  const titolo = box.dataset.titolo;
  const testo = box.dataset.testo;
  const say = (t) => { if (stato) { stato.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { stato.textContent = ''; }, 5000); } };

  box.querySelector('[data-share="copia"]')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      say('Link copiato negli appunti.');
    } catch {
      const campo = box.querySelector('#condividi-url');
      if (campo) { campo.hidden = false; campo.focus(); campo.select(); try { document.execCommand('copy'); say('Link copiato negli appunti.'); } catch { say('Copia il link selezionato qui sotto.'); } }
    }
  });

  const nativo = box.querySelector('[data-share="nativo"]');
  if (nativo && typeof navigator.share === 'function') {
    nativo.hidden = false;
    nativo.addEventListener('click', async () => {
      const dati = { title: titolo, text: testo, url };
      try {
        if (box.dataset.immagine && navigator.canShare) {
          const res = await fetch(box.dataset.immagine);
          if (res.ok) {
            const blob = await res.blob();
            const file = new File([blob], 'sigillo-meteo-space-locandina.png', { type: blob.type || 'image/png' });
            if (navigator.canShare({ files: [file] })) dati.files = [file];
          }
        }
        await navigator.share(dati);
      } catch (e) {
        if (e && e.name === 'AbortError') return; // l'utente ha chiuso il pannello
        try { await navigator.share({ title: titolo, text: testo, url }); } catch (e2) { if (!e2 || e2.name !== 'AbortError') say('La condivisione non è partita: usa uno dei pulsanti qui accanto.'); }
      }
    });
  }
}
