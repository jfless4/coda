// Grade de capas, 3 por linha, desenhando só o que está na tela (bibliotecas com milhares de álbuns).

export class Grade {
  /** opts: capa(album, px), fundo(album), aoTocar(i, el), margemTopo(), margemBase() */
  constructor(scroller, opts) {
    this.sc = scroller;
    this.o = opts;
    this.cols = 3;
    this.itens = [];
    this.nos = new Map();
    this.pool = [];
    this.cont = document.createElement('div');
    this.cont.className = 'grade-conteudo';
    scroller.appendChild(this.cont);
    this.medir();
    let pedido = false;
    scroller.addEventListener('scroll', () => {
      if (pedido) return;
      pedido = true;
      requestAnimationFrame(() => { pedido = false; this.desenhar(); });
    }, { passive: true });
    new ResizeObserver(() => { const i = this.indiceVisivel; this.medir(); this.desenhar(); if (this._jaMedido) this.irPara(i, 'topo'); this._jaMedido = true; }).observe(scroller);
    this.cont.addEventListener('click', e => {
      const el = e.target.closest('.gc');
      if (el && this.o.aoTocar) this.o.aoTocar(+el.dataset.i, el);
    });
  }

  medir() {
    const W = this.sc.clientWidth || 360;
    this.pad = W >= 600 ? 24 : 16;
    this.gap = W >= 600 ? 18 : 12;
    this.cols = W >= 900 ? 6 : W >= 600 ? 4 : 3;
    this.cel = Math.floor((W - this.pad * 2 - this.gap * (this.cols - 1)) / this.cols);
    this.texto = 44;
    this.linhaH = this.cel + this.texto + this.gap + 4;
    this.topo = this.o.margemTopo ? this.o.margemTopo() : 0;
    this.base = this.o.margemBase ? this.o.margemBase() : 0;
    this.cont.style.height = this.topo + Math.ceil(this.itens.length / this.cols) * this.linhaH + this.base + 'px';
    for (const [i, n] of this.nos) this.posicionar(n, i);
  }

  definir(itens) {
    this.itens = itens;
    for (const [k, n] of this.nos) { n.remove(); this.pool.push(n); this.nos.delete(k); }
    this.medir();
    this.desenhar();
  }

  posicionar(n, i) {
    const r = Math.floor(i / this.cols), c = i % this.cols;
    n.style.width = this.cel + 'px';
    n.style.transform = `translate(${this.pad + c * (this.cel + this.gap)}px, ${this.topo + r * this.linhaH}px)`;
    n.querySelector('.gc-capa').style.height = this.cel + 'px';
  }

  no(i) {
    let n = this.nos.get(i);
    if (n) return n;
    n = this.pool.pop();
    if (!n) {
      n = document.createElement('button');
      n.className = 'gc';
      n.type = 'button';
      n.innerHTML = '<div class="gc-capa"><img alt="" decoding="async" draggable="false"></div><b></b><span></span>';
    }
    const a = this.itens[i];
    n.dataset.i = i;
    n.querySelector('b').textContent = a.title;
    n.querySelector('span').textContent = a.artist;
    const capa = n.querySelector('.gc-capa');
    capa.style.backgroundColor = (this.o.fundo && this.o.fundo(a)) || '';
    const img = n.querySelector('img');
    img.classList.remove('ok');
    img.onload = () => img.classList.add('ok');
    const px = this.cel * Math.min(3, window.devicePixelRatio || 2);
    const url = this.o.capa(a, px <= 220 ? 200 : px <= 420 ? 400 : 600);
    if (url) img.src = url; else img.removeAttribute('src');
    this.posicionar(n, i);
    this.cont.appendChild(n);
    this.nos.set(i, n);
    return n;
  }

  desenhar() {
    const H = this.sc.clientHeight, y = this.sc.scrollTop;
    const r0 = Math.max(0, Math.floor((y - this.topo) / this.linhaH) - 2);
    const r1 = Math.ceil((y + H - this.topo) / this.linhaH) + 2;
    const a = r0 * this.cols, b = Math.min(this.itens.length - 1, (r1 + 1) * this.cols - 1);
    for (const [k, n] of this.nos) {
      if (k < a || k > b) { n.remove(); this.pool.push(n); this.nos.delete(k); }
    }
    for (let i = a; i <= b; i++) this.no(i);
  }

  /** Atualiza a cor de espera das capas na tela (quando a cor de um álbum fica pronta). */
  repintar() {
    for (const [i, n] of this.nos) n.querySelector('.gc-capa').style.backgroundColor = (this.o.fundo && this.o.fundo(this.itens[i])) || '';
  }

  get indiceVisivel() {
    const r = Math.max(0, Math.floor((this.sc.scrollTop + 4) / this.linhaH));
    return Math.min(this.itens.length - 1, r * this.cols);
  }

  irPara(i, onde = 'meio', suave = false) {
    if (!this.itens.length) return;
    const r = Math.floor(Math.max(0, i) / this.cols);
    let y = this.topo + r * this.linhaH;
    if (onde === 'meio') y -= (this.sc.clientHeight - this.linhaH) / 2;
    else y -= this.topo;
    this.sc.scrollTo({ top: Math.max(0, y), behavior: suave ? 'smooth' : 'auto' });
    this.desenhar();
  }

  no_(i) { return this.nos.get(i) || null; }
}
