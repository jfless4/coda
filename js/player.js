// Tocador: um elemento de áudio só (o iPhone deixa ele continuar com a tela bloqueada), fila, aleatório, repetir,
// controles da tela de bloqueio (Media Session) e o histórico no Plex.
import { ls } from './store.js';

const SALVAR = ['key', 'title', 'artist', 'albumArtist', 'album', 'albumKey', 'year', 'thumb', 'duration', 'index', 'disc', 'part', 'container', 'codec', 'demo', 'capa'];
const enxuto = t => { const o = {}; for (const k of SALVAR) if (t[k] != null) o[k] = t[k]; return o; };

function embaralhar(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function silencio() {
  const sr = 8000, n = 1600, b = new ArrayBuffer(44 + n), v = new DataView(b);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}

/** Relógio de mentira para o modo demonstração (sem áudio de verdade). */
class Falso extends EventTarget {
  constructor() { super(); this.currentTime = 0; this.duration = NaN; this.paused = true; this._h = null; }
  set src(v) { this.pause(); this.currentTime = 0; this.duration = NaN; this._src = v; }
  get src() { return this._src; }
  definir(ms) { this.duration = ms / 1000; this.dispatchEvent(new Event('loadedmetadata')); }
  play() {
    if (!this.paused) return Promise.resolve();
    this.paused = false;
    this.dispatchEvent(new Event('play'));
    let ult = performance.now();
    this._h = setInterval(() => {
      const ag = performance.now();
      this.currentTime += (ag - ult) / 1000;
      ult = ag;
      if (this.currentTime >= this.duration) {
        this.currentTime = this.duration;
        this.pause();
        this.dispatchEvent(new Event('ended'));
        return;
      }
      this.dispatchEvent(new Event('timeupdate'));
    }, 250);
    return Promise.resolve();
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    clearInterval(this._h);
    this.dispatchEvent(new Event('pause'));
  }
}

export class Player extends EventTarget {
  constructor(plex) {
    super();
    this.plex = plex;
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.setAttribute('playsinline', '');
    this.audio.setAttribute('x-webkit-airplay', 'allow');
    this.falso = new Falso();
    this.fila = [];
    this.original = null;
    this.i = -1;
    this.aleatorio = false;
    this.repetir = 'nao';
    this.sessao = 'coda-' + Math.random().toString(36).slice(2, 10);
    this.carregado = false;
    this._destravado = false;
    this._silencio = null;
    this._contado = false;
    this._convertido = false;
    this._adiantou = false;
    this._ultTL = 0;
    this._ultSalvo = 0;
    this._posInicial = 0;

    for (const m of [this.audio, this.falso]) {
      const so = fn => e => { if (m === this.m) fn(e); };
      m.addEventListener('play', so(() => this.estado('playing')));
      m.addEventListener('playing', so(() => this.emit('estado')));
      m.addEventListener('pause', so(() => this.estado('paused')));
      m.addEventListener('waiting', so(() => this.emit('estado')));
      m.addEventListener('timeupdate', so(() => this.aoTempo()));
      m.addEventListener('ended', so(() => { if (!this._adiantou) this.proxima(false); }));
      m.addEventListener('loadedmetadata', so(() => {
        if (this._posInicial > 0) { try { m.currentTime = this._posInicial; } catch { /* nada */ } this._posInicial = 0; }
        this.emit('tempo');
      }));
      m.addEventListener('error', so(() => this.aoErro()));
    }
    this.sessaoDeMidia();
    this.restaurar();
  }

  get m() { const t = this.atual; return t && t.demo ? this.falso : this.audio; }
  get atual() { return this.fila[this.i] || null; }
  get tocando() { return !this.m.paused; }
  get tempo() { return this.carregado ? (this.m.currentTime || 0) : (this._salvoPos || 0); }
  get duracao() {
    const d = this.m.duration;
    if (isFinite(d) && d > 0) return d;
    const t = this.atual;
    return t && t.duration ? t.duration / 1000 : 0;
  }
  get temProxima() { return this.i < this.fila.length - 1 || this.repetir === 'tudo'; }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail })); }

  /** Chamar dentro de um toque, antes de qualquer espera: deixa o áudio liberado para tocar depois. */
  destravar() {
    if (this._destravado || this.carregado) return;
    this._destravado = true;
    try {
      this._silencio = this._silencio || silencio();
      this.audio.src = this._silencio;
      const p = this.audio.play();
      if (p) p.then(() => { if (this.audio.src === this._silencio) this.audio.pause(); }).catch(() => {});
    } catch { /* nada */ }
  }

  // ------------------------------------------------------------ fila

  tocarLista(faixas, inicio = 0, { aleatorio } = {}) {
    if (!faixas.length) return;
    const alea = aleatorio === undefined ? this.aleatorio : aleatorio;
    if (alea) {
      // aleatório: a faixa escolhida (ou uma sorteada, no botão Aleatório) e depois o resto embaralhado
      const lista = faixas.slice();
      const k = aleatorio === true && inicio === 0 ? Math.floor(Math.random() * lista.length) : inicio;
      const [primeira] = lista.splice(k, 1);
      this.fila = [primeira, ...embaralhar(lista)];
      this.original = faixas.slice();
      this.aleatorio = true;
      this.carregar(0, true);
    } else {
      this.fila = faixas.slice();
      this.original = null;
      this.aleatorio = false;
      this.carregar(inicio, true);
    }
    this.emit('fila');
  }

  tocarASeguir(faixas) {
    if (!this.atual) return this.tocarLista(faixas, 0);
    this.fila.splice(this.i + 1, 0, ...faixas);
    if (this.original) this.original.push(...faixas);
    this.emit('fila'); this.salvar(true);
  }

  porNoFim(faixas) {
    if (!this.atual) return this.tocarLista(faixas, 0);
    this.fila.push(...faixas);
    if (this.original) this.original.push(...faixas);
    this.emit('fila'); this.salvar(true);
  }

  remover(j) {
    if (j <= this.i || j >= this.fila.length) return;
    const [t] = this.fila.splice(j, 1);
    if (this.original) {
      const k = this.original.indexOf(t);
      if (k >= 0) this.original.splice(k, 1);
    }
    this.emit('fila'); this.salvar(true);
  }

  pular(j) { if (j >= 0 && j < this.fila.length) this.carregar(j, true); }

  carregar(j, tocar = true, pos = 0) {
    const t = this.fila[j];
    if (!t) return;
    const antes = this.m;
    this.i = j;
    if (antes !== this.m) antes.pause();
    this._contado = false;
    this._convertido = false;
    this._adiantou = false;
    this._posInicial = pos;
    const m = this.m;
    if (t.demo) {
      m.src = 'demo:' + t.key;
      m.definir(t.duration);
    } else {
      m.src = this.plex.stream(t);
    }
    this.carregado = true;
    this.metadados();
    this.emit('faixa');
    this.emit('tempo');
    if (tocar) {
      const p = m.play();
      if (p) p.catch(() => this.emit('estado'));
    }
    this.salvar(true);
  }

  tocar() {
    if (!this.atual) return;
    if (!this.carregado) {
      this.carregar(this.i, true, this._salvoPos || 0);
      return;
    }
    const p = this.m.play();
    if (p) p.catch(() => this.emit('estado'));
  }

  pausar() { this.m.pause(); }
  alternar() { if (this.tocando) this.pausar(); else this.tocar(); }

  proxima(manual = true) {
    if (!this.fila.length) return;
    if (!manual && this.repetir === 'uma') { this.carregar(this.i, true); return; }
    if (this.i < this.fila.length - 1) this.carregar(this.i + 1, true);
    else if (this.repetir === 'tudo') this.carregar(0, true);
    else if (manual) this.carregar(this.i, false);
    else { this.pausar(); try { this.m.currentTime = 0; } catch { /* nada */ } this.emit('estado'); }
  }

  anterior() {
    if (this.tempo > 3 || this.i <= 0) { this.buscar(0); if (!this.tocando) this.tocar(); return; }
    this.carregar(this.i - 1, true);
  }

  buscar(s) {
    if (!this.carregado) { this._salvoPos = s; this.emit('tempo'); return; }
    try { this.m.currentTime = Math.max(0, Math.min(s, this.duracao || s)); } catch { /* nada */ }
    this.emit('tempo');
  }

  setAleatorio(on) {
    if (on === this.aleatorio) return;
    const t = this.atual;
    if (on) {
      this.original = this.fila.slice();
      this.fila = [...this.fila.slice(0, this.i + 1), ...embaralhar(this.fila.slice(this.i + 1))];
    } else if (this.original) {
      this.fila = this.original;
      this.i = Math.max(0, this.fila.indexOf(t));
      this.original = null;
    }
    this.aleatorio = on;
    this.emit('fila'); this.emit('estado'); this.salvar(true);
  }

  ciclarRepetir() {
    this.repetir = this.repetir === 'nao' ? 'tudo' : this.repetir === 'tudo' ? 'uma' : 'nao';
    this.emit('estado'); this.salvar(true);
  }

  // ------------------------------------------------------------ eventos do áudio

  estado(st) {
    this.emit('estado');
    const t = this.atual;
    if (t) this.plex.linhaDoTempo(t, st, this.tempo * 1000, this.sessao);
    this.posicaoNaTela(true);
    this.salvar(true);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = st === 'playing' ? 'playing' : 'paused';
  }

  aoTempo() {
    const t = this.atual;
    if (!t) return;
    const cur = this.tempo, dur = this.duracao;
    this.emit('tempo');
    if (!this._contado && dur > 0 && cur >= dur * 0.9) { this._contado = true; this.plex.contar(t); }
    const ag = Date.now();
    if (ag - this._ultTL > 10000 && this.tocando) { this._ultTL = ag; this.plex.linhaDoTempo(t, 'playing', cur * 1000, this.sessao); }
    this.posicaoNaTela(false);
    this.salvar(false);
    // Com a tela bloqueada, o iPhone às vezes não deixa começar a próxima depois que a faixa acaba
    // (bug do WebKit em app da Tela de Início). Troca um instante antes do fim, com o áudio ainda tocando.
    if (document.hidden && !this._adiantou && dur > 0 && dur - cur < 0.3 && this.repetir !== 'uma' && this.temProxima && this.m === this.audio) {
      this._adiantou = true;
      this.proxima(false);
    }
  }

  aoErro() {
    const t = this.atual;
    if (!t || t.demo || this.audio.src === this._silencio) return;
    if (!this._convertido) {
      this._convertido = true;
      this.emit('aviso', 'Formato que o iPhone não toca direto: o Plex está convertendo.');
      this.audio.src = this.plex.convertido(t, this.sessao);
      const p = this.audio.play();
      if (p) p.catch(() => {});
      return;
    }
    this.emit('aviso', 'Não consegui tocar "' + t.title + '".');
    setTimeout(() => { if (this.atual === t) this.proxima(false); }, 1500);
  }

  // ------------------------------------------------------------ tela de bloqueio

  sessaoDeMidia() {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const h = (a, f) => { try { ms.setActionHandler(a, f); } catch { /* ação não suportada */ } };
    h('play', () => this.tocar());
    h('pause', () => this.pausar());
    h('previoustrack', () => this.anterior());
    h('nexttrack', () => this.proxima(true));
    h('seekto', d => { if (d && d.seekTime != null) this.buscar(d.seekTime); });
    h('seekbackward', null);
    h('seekforward', null);
  }

  metadados() {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    const t = this.atual;
    if (!t) return;
    const arte = t.capa || (t.thumb ? this.plex.foto(t.thumb, 600) : null);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title, artist: t.artist, album: t.album,
        artwork: arte ? [{ src: arte, sizes: '600x600', type: 'image/jpeg' }] : [],
      });
    } catch { /* nada */ }
  }

  posicaoNaTela(forcar) {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    const ag = Date.now();
    if (!forcar && ag - (this._ultPos || 0) < 4000) return;
    this._ultPos = ag;
    const d = this.duracao;
    if (!(d > 0)) return;
    try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(this.tempo, d), playbackRate: 1 }); } catch { /* nada */ }
  }

  // ------------------------------------------------------------ guardar a fila

  salvar(agora) {
    const ag = Date.now();
    if (!agora && ag - this._ultSalvo < 5000) return;
    this._ultSalvo = ag;
    if (!this.fila.length) { ls.del('fila'); return; }
    const ini = Math.max(0, this.i - 50);
    const fila = this.fila.slice(ini, ini + 500);
    ls.set('fila', {
      fila: fila.map(enxuto), i: this.i - ini, pos: this.tempo,
      aleatorio: this.aleatorio, repetir: this.repetir,
    });
  }

  restaurar() {
    const s = ls.get('fila');
    if (!s || !s.fila || !s.fila.length) return;
    this.fila = s.fila;
    this.i = Math.min(s.i || 0, this.fila.length - 1);
    this.aleatorio = !!s.aleatorio;
    this.repetir = s.repetir || 'nao';
    this._salvoPos = s.pos || 0;
  }

  limpar() {
    this.pausar();
    this.fila = []; this.original = null; this.i = -1; this.carregado = false;
    ls.del('fila');
    this.emit('fila'); this.emit('faixa'); this.emit('estado');
  }
}
