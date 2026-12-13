// Scrittore PDF minimo, senza librerie e senza font incorporati: pagine A4, testo in Helvetica standard (WinAnsi), linee e rettangoli.
// Basta per schede e tabelle. Le larghezze sono quelle della Helvetica standard; il grassetto è stimato (+6%), quindi si usa solo per titoli brevi.
const LARG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
  334, 260, 334, 584];
const SPECIALI = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '−': 0x2d, '≈': 0x7e, '≥': 0x3e, '≤': 0x3c, '→': 0x3e, '▲': 0x5e, '▼': 0x76, '►': 0x3e };
const LARG_SPECIALI = { 0x80: 556, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0xa0: 278, 0xb0: 400, 0xb1: 584, 0xb2: 333, 0xb3: 333, 0xb7: 278, 0xd7: 584, 0xf7: 584 };

function byteDi(ch) {
  if (SPECIALI[ch] != null) return SPECIALI[ch];
  const c = ch.charCodeAt(0);
  if ((c >= 32 && c <= 126) || (c >= 0xa0 && c <= 0xff)) return c;
  return 0x3f;
}
function largByte(b, ch) {
  if (b >= 32 && b <= 126) return LARG[b - 32];
  if (LARG_SPECIALI[b] != null) return LARG_SPECIALI[b];
  const base = ch.normalize('NFD')[0];
  const bb = base ? base.charCodeAt(0) : 0;
  return bb >= 32 && bb <= 126 ? LARG[bb - 32] : 556;
}
const esadecimale = (s) => [...s].map((ch) => byteDi(ch).toString(16).padStart(2, '0')).join('');
const n2 = (n) => (Math.round(n * 100) / 100).toString();

export class Pdf {
  constructor({ titolo = '', autore = '', soggetto = '', creatore = 'overnext.biz', larghezza = 595.28, altezza = 841.89 } = {}) {
    this.meta = { titolo, autore, soggetto, creatore };
    this.w = larghezza;
    this.h = altezza;
    this.pagine = [];
  }
  nuovaPagina() { this.pagine.push([]); return this.pagine.length; }
  get npagine() { return this.pagine.length; }
  _op(s, pagina) { this.pagine[pagina == null ? this.pagine.length - 1 : pagina].push(s); }
  larghezza(testo, dim = 10, grassetto = false) {
    let w = 0;
    for (const ch of String(testo)) w += largByte(byteDi(ch), ch);
    return (w / 1000) * dim * (grassetto ? 1.06 : 1);
  }
  testo(x, y, s, { dim = 10, grassetto = false, colore = [0, 0, 0], allinea = 'sx', pagina } = {}) {
    s = String(s);
    let px = x;
    const lw = this.larghezza(s, dim, grassetto);
    if (allinea === 'dx') px = x - lw; else if (allinea === 'centro') px = x - lw / 2;
    this._op(n2(colore[0]) + ' ' + n2(colore[1]) + ' ' + n2(colore[2]) + ' rg BT /' + (grassetto ? 'F2' : 'F1') + ' ' + n2(dim) + ' Tf ' + n2(px) + ' ' + n2(y) + ' Td <' + esadecimale(s) + '> Tj ET', pagina);
  }
  linea(x1, y1, x2, y2, { spessore = 0.5, colore = [0.6, 0.6, 0.6], pagina } = {}) {
    this._op(n2(spessore) + ' w ' + n2(colore[0]) + ' ' + n2(colore[1]) + ' ' + n2(colore[2]) + ' RG ' + n2(x1) + ' ' + n2(y1) + ' m ' + n2(x2) + ' ' + n2(y2) + ' l S', pagina);
  }
  rettangolo(x, y, w, h, { riempi = null, bordo = null } = {}) {
    let op = '';
    if (riempi) op += n2(riempi[0]) + ' ' + n2(riempi[1]) + ' ' + n2(riempi[2]) + ' rg ';
    if (bordo) op += n2(bordo[0]) + ' ' + n2(bordo[1]) + ' ' + n2(bordo[2]) + ' RG 0.5 w ';
    op += n2(x) + ' ' + n2(y) + ' ' + n2(w) + ' ' + n2(h) + ' re ' + (riempi && bordo ? 'B' : riempi ? 'f' : 'S');
    this._op(op);
  }
  avvolgi(testo, larghMax, dim = 10) {
    const righe = [];
    for (const par of String(testo).split('\n')) {
      let riga = '';
      for (const parola of par.split(/\s+/).filter(Boolean)) {
        const prova = riga ? riga + ' ' + parola : parola;
        if (riga && this.larghezza(prova, dim) > larghMax) { righe.push(riga); riga = parola; } else riga = prova;
      }
      righe.push(riga);
    }
    return righe;
  }
  costruisci() {
    const oggetti = [];
    const aggiungi = (corpo) => { oggetti.push(corpo); return oggetti.length; };
    const nPag = this.pagine.length;
    // 1 catalogo, 2 pagine, 3 e 4 font, 5 info; poi per ogni pagina: oggetto pagina e contenuto
    aggiungi('<< /Type /Catalog /Pages 2 0 R >>');
    aggiungi('<< /Type /Pages /Kids [' + this.pagine.map((_, i) => (6 + i * 2) + ' 0 R').join(' ') + '] /Count ' + nPag + ' >>');
    aggiungi('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    aggiungi('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const utf16 = (s) => '<FEFF' + [...s].map((ch) => ch.codePointAt(0).toString(16).padStart(4, '0')).join('') + '>';
    const d = new Date();
    const data = 'D:' + d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0') + String(d.getUTCHours()).padStart(2, '0') + String(d.getUTCMinutes()).padStart(2, '0') + String(d.getUTCSeconds()).padStart(2, '0') + 'Z';
    aggiungi('<< /Title ' + utf16(this.meta.titolo) + ' /Author ' + utf16(this.meta.autore) + ' /Subject ' + utf16(this.meta.soggetto) + ' /Creator ' + utf16(this.meta.creatore) + ' /Producer ' + utf16('overnext.biz, scrittore PDF minimo') + ' /CreationDate (' + data + ') >>');
    this.pagine.forEach((ops, i) => {
      const flusso = ops.join('\n');
      aggiungi('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + n2(this.w) + ' ' + n2(this.h) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (7 + i * 2) + ' 0 R >>');
      aggiungi('<< /Length ' + flusso.length + ' >>\nstream\n' + flusso + '\nendstream');
    });
    let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
    const pos = [];
    oggetti.forEach((o, i) => { pos.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xref = out.length;
    out += 'xref\n0 ' + (oggetti.length + 1) + '\n0000000000 65535 f \n' + pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('');
    out += 'trailer\n<< /Size ' + (oggetti.length + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}
