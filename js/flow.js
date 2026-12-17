// Cover flow com as medidas do Coda da TV (CoverFlowView): capas laterais giradas 66°, reflexo curto.
// Vertical (retrato): capa do meio grande e poucas em volta. Horizontal (paisagem): o clássico do iPod.

const ANGLE = 66, CENTER_OFF = 0.60, SPACING = 0.23, SIDE_SCALE = 0.90, CAMERA = 2.7, REFL = 0.16;

export class CoverFlow {
  /**
   * opts: modo ('retrato' | 'paisagem'), capa(album, px) → url, fundo(album) → cor de espera,
   * aoMudar(i), aoTocarCentro(i, no), verso(album, el) (monta o verso com as faixas).
   */
  constructor(root, opts) {
    this.root = root;
    this.o = opts;
    this.modo = opts.modo || 'retrato';
    root.classList.add('flow', 'flow-' + this.modo);
    root.innerHTML = '<div class="flow-palco"></div><div class="flow-verso" hidden></div>';
    this.palco = root.querySelector('.flow-palco');
    this.versoEl = root.querySelector('.flow-verso');
    this.itens = [];
    this.pos = 0;
    this.alvo = 0;
    this.nos = new Map();
    this.pool = [];
    this.centro = -1;
    this.raf = 0;
    this.virado = false;
    this.medir();
    new ResizeObserver(() => { this.medir(); this.desenhar(); }).observe(root);
    this.toques();
  }

  medir() {
    const w = this.root.clientWidth || 1, h = this.root.clientHeight || 1;
    this.w = w; this.h = h;
    if (this.modo === 'paisagem') {
      this.cw = Math.round(h * 0.52);
      this.topo = Math.round(h * 0.125);
      this.lado = 7;
    } else {
      this.cw = Math.round(Math.min(w * 0.62, h * 0.62));
      this.topo = Math.max(8, Math.round((h - this.cw * (1 + REFL)) / 2));
      this.lado = 4;
    }
    this.palco.style.perspective = Math.round(CAMERA * this.cw) + 'px';
    this.palco.style.perspectiveOrigin = '50% ' + (this.topo + this.cw / 2) + 'px';
    this.passo = this.cw * 0.42;
    for (const n of this.nos.values()) this.tamanho(n);
  }

  tamanho(n) {
    n.style.width = n.style.height = this.cw + 'px';
    n.style.marginLeft = -this.cw / 2 + 'px';
    n.style.top = this.topo + 'px';
  }

  definir(itens, i = 0) {
    this.itens = itens;
    for (const [k, n] of this.nos) { n.remove(); this.pool.push(n); this.nos.delete(k); }
    this.pos = this.alvo = Math.max(0, Math.min(i, itens.length - 1));
    this.centro = -1;
    this.fecharVerso(true);
    this.desenhar();
  }

  get indice() { return Math.round(this.alvo); }

  irPara(i, animar = true) {
    if (!this.itens.length) return;
    i = Math.max(0, Math.min(i, this.itens.length - 1));
    if (this.virado) this.fecharVerso();
    this.alvo = i;
    if (!animar) { this.pos = i; this.desenhar(); return; }
    this.animar();
  }

  animar() {
    if (this.raf) return;
    let ult = performance.now();
    const passo = ag => {
      const dt = Math.min(0.05, (ag - ult) / 1000);
      ult = ag;
      const d = this.alvo - this.pos;
      if (Math.abs(d) < 0.001 && !this.arrastando) { this.pos = this.alvo; this.raf = 0; this.desenhar(); return; }
      if (!this.arrastando) this.pos += d * (1 - Math.exp(-dt * 11));
      this.desenhar();
      this.raf = requestAnimationFrame(passo);
    };
    this.raf = requestAnimationFrame(passo);
  }

  no(i) {
    let n = this.nos.get(i);
    if (n) return n;
    n = this.pool.pop();
    if (!n) {
      n = document.createElement('div');
      n.className = 'fc';
      n.innerHTML = '<div class="fc-gira"><img alt="" decoding="async" draggable="false"></div>';
      this.tamanho(n);
    }
    const a = this.itens[i];
    n.dataset.i = i;
    const img = n.querySelector('img');
    img.classList.remove('ok');
    img.onload = () => img.classList.add('ok');
    const gira = n.querySelector('.fc-gira');
    gira.style.transition = 'none';
    gira.style.transform = '';
    gira.style.backgroundColor = (this.o.fundo && this.o.fundo(a)) || '';
    const px = Math.round(this.cw * Math.min(3, window.devicePixelRatio || 2));
    const url = this.o.capa(a, px <= 420 ? 400 : px <= 640 ? 600 : 900);
    if (url) img.src = url; else img.removeAttribute('src');
    this.palco.appendChild(n);
    this.nos.set(i, n);
    return n;
  }

  desenhar() {
    const n = this.itens.length;
    if (!n) return;
    const a = Math.max(0, Math.floor(this.pos) - this.lado), b = Math.min(n - 1, Math.ceil(this.pos) + this.lado);
    for (const [k, el] of this.nos) {
      if (k < a || k > b) { el.remove(); this.pool.push(el); this.nos.delete(k); }
    }
    for (let i = a; i <= b; i++) {
      const el = this.no(i);
      const d = i - this.pos, ad = Math.abs(d), sg = Math.sign(d), t = Math.min(ad, 1);
      const x = ad <= 1 ? d * CENTER_OFF * this.cw : sg * (CENTER_OFF + (ad - 1) * SPACING) * this.cw;
      const rot = -sg * t * ANGLE;
      const sc = 1 - t * (1 - SIDE_SCALE);
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,0) rotateY(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      el.style.zIndex = String(1000 - Math.round(ad * 10));
      el.style.opacity = ad > this.lado - 0.5 ? String(Math.max(0, this.lado + 0.5 - ad)) : '1';
    }
    const c = Math.round(this.pos);
    if (c !== this.centro && c >= 0 && c < n) {
      this.centro = c;
      if (this.o.aoMudar) this.o.aoMudar(c);
    }
  }

  toques() {
    const r = this.root;
    let x0 = 0, y0 = 0, p0 = 0, mov = false, amostras = [], id = null, horizontal = null;
    r.addEventListener('pointerdown', e => {
      if (e.target.closest('.flow-verso')) return;
      if (this.virado) { this.fecharVerso(); return; } // tocar fora do verso vira a capa de volta
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; p0 = this.pos; mov = false; horizontal = null;
      amostras = [[performance.now(), this.pos]];
      this.arrastando = true;
      this.alvo = this.pos;
    });
    r.addEventListener('pointermove', e => {
      if (e.pointerId !== id || !this.arrastando) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (horizontal === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        horizontal = Math.abs(dx) >= Math.abs(dy);
        if (horizontal) { try { r.setPointerCapture(id); } catch { /* nada */ } }
      }
      if (!horizontal) return;
      mov = true;
      const max = this.itens.length - 1;
      let p = p0 - dx / this.passo;
      if (p < 0) p = p * 0.3;
      if (p > max) p = max + (p - max) * 0.3;
      this.pos = this.alvo = p;
      amostras.push([performance.now(), p]);
      if (amostras.length > 6) amostras.shift();
      this.desenhar();
    });
    const fim = e => {
      if (e.pointerId !== id) return;
      id = null;
      this.arrastando = false;
      if (!mov) {
        if (horizontal === false) return;
        const el = e.target.closest && e.target.closest('.fc');
        if (!el) return;
        const i = +el.dataset.i;
        if (i === Math.round(this.pos)) { if (this.o.aoTocarCentro) this.o.aoTocarCentro(i, el); } else this.irPara(i);
        return;
      }
      const [t1, p1] = amostras[0], [t2, p2] = amostras[amostras.length - 1];
      const v = t2 > t1 ? (p2 - p1) / ((t2 - t1) / 1000) : 0;
      const max = this.itens.length - 1;
      this.alvo = Math.max(0, Math.min(max, Math.round(this.pos + v * 0.28)));
      this.animar();
    };
    r.addEventListener('pointerup', fim);
    r.addEventListener('pointercancel', fim);
  }

  // ------------------------------------------------------------ verso (faixas), virando como no iPod

  abrirVerso() {
    const i = Math.round(this.pos), el = this.nos.get(i);
    if (!el || this.virado) return;
    this.virado = true;
    this.root.classList.add('virado');
    const gira = el.querySelector('.fc-gira');
    gira.style.transition = 'transform 220ms cubic-bezier(.4,0,1,1)';
    gira.style.transform = 'rotateY(-90deg)';
    const v = this.versoEl;
    v.innerHTML = '';
    this.o.verso(this.itens[i], v);
    v.hidden = false;
    v.style.transition = 'none';
    v.style.transform = 'perspective(1400px) rotateY(90deg)';
    v.style.opacity = '0';
    setTimeout(() => {
      v.style.transition = 'transform 300ms cubic-bezier(0,0,.2,1), opacity 120ms linear';
      v.style.transform = 'perspective(1400px) rotateY(0deg)';
      v.style.opacity = '1';
    }, 210);
  }

  fecharVerso(ja = false) {
    if (!this.virado) return;
    this.virado = false;
    this.root.classList.remove('virado');
    const v = this.versoEl;
    const el = this.nos.get(Math.round(this.pos));
    const gira = el && el.querySelector('.fc-gira');
    if (ja) {
      v.hidden = true;
      if (gira) { gira.style.transition = 'none'; gira.style.transform = ''; }
      return;
    }
    v.style.transition = 'transform 200ms cubic-bezier(.4,0,1,1), opacity 200ms linear';
    v.style.transform = 'perspective(1400px) rotateY(90deg)';
    v.style.opacity = '0';
    setTimeout(() => {
      v.hidden = true;
      if (gira) {
        gira.style.transition = 'transform 280ms cubic-bezier(0,0,.2,1)';
        gira.style.transform = '';
      }
    }, 190);
  }
}
