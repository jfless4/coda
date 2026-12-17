// Coda para iPhone (web app instalável), fase 1: entrar no Plex, biblioteca (grade de 3 e cover flow),
// página do álbum, minibarra, Tocando agora, fila e tocar em segundo plano.
import { COR, ICO, simbolo, logotipo } from './marca.js';
import { analisar, tom, profundo } from './cores.js';
import { ls, idbGet, idbSet } from './store.js';
import { Plex, VERSION } from './plex.js';
import { Player } from './player.js';
import { CoverFlow } from './flow.js';
import { Grade } from './grade.js';
import { albunsDemo, faixasDemo, capaDemo } from './demo.js';

const $ = id => document.getElementById(id);
function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const espera = ms => new Promise(r => setTimeout(r, ms));
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`; };
const num = n => n.toLocaleString('pt-BR');

function relogio(s) {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}
/** Duração no formato do Coda: "48min", "1h 12min" (sem espaço entre número e unidade). */
function duracao(ms) {
  const min = Math.round((ms || 0) / 60000);
  const h = Math.floor(min / 60), m = min % 60;
  return h ? (m ? `${h}h ${m}min` : `${h}h`) : `${m}min`;
}

const plex = new Plex();
const player = new Player(plex);
const ehIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const E = {
  albuns: [], lista: [], idx: 0, chaveAtual: ls.get('albumAtual', null),
  ordem: ls.get('ordem', 'artista'), vista: ls.get('vista', 'grade'),
  demo: ls.get('demo', false), cores: new Map(), albumAberto: null, faixasAbertas: null, tela: 'abertura',
};

// ================================================================ navegação (VOLTAR leva ao ponto exato)

const pilha = [];
history.replaceState({ n: 0 }, '');
function empilhar(nome, abrir, fechar) {
  pilha.push({ nome, fechar });
  history.pushState({ n: pilha.length }, '');
  abrir();
  podePaisagem();
}
window.addEventListener('popstate', () => {
  const c = pilha.pop();
  if (c) c.fechar();
  podePaisagem();
  if (pilha.length === 0 && history.state && history.state.n > 0) history.replaceState({ n: 0 }, '');
});
function voltar() { if (pilha.length) history.back(); }
const noTopo = () => (pilha.length ? pilha[pilha.length - 1].nome : null);

function mostrarTela(id) {
  for (const t of document.querySelectorAll('.tela')) t.classList.toggle('ativa', t.id === id);
  E.tela = id;
  podePaisagem();
  atualizarMini();
}

function podePaisagem() {
  document.body.classList.toggle('pode-paisagem', E.tela === 'biblioteca' && pilha.length === 0);
}

// ================================================================ aviso

let avisoH = 0;
function avisar(msg, ms = 2800) {
  const a = $('aviso');
  a.textContent = msg;
  a.classList.add('on');
  clearTimeout(avisoH);
  avisoH = setTimeout(() => a.classList.remove('on'), ms);
}

// ================================================================ marca: logotipo que gira com a música, como na TV

function montarMarca() {
  $('topoLogo').innerHTML = logotipo('girante');
  $('npMarca').innerHTML = simbolo('girante');
  document.querySelector('.entrar-logo').innerHTML = logotipo();
  $('btVista').innerHTML = ICO.flow;
  $('btMenu').innerHTML = ICO.menu;
  document.querySelector('#btOrdem i').innerHTML = ICO.setinha;
  $('btAlbumVoltar').innerHTML = ICO.voltar;
  $('btAlbumTocar').innerHTML = ICO.tocar + '<span>Tocar</span>';
  $('btAlbumAleatorio').innerHTML = ICO.aleatorio + '<span>Aleatório</span>';
  $('btMiniProx').innerHTML = ICO.proxima;
  $('btNpFechar').innerHTML = ICO.baixo;
  $('btNpFila').innerHTML = ICO.fila;
  $('btNpFila2').innerHTML = ICO.fila;
  $('btAnterior').innerHTML = ICO.anterior;
  $('btProxima').innerHTML = ICO.proxima;
  $('btAleatorio').innerHTML = ICO.aleatorio;
  $('btAirplay').innerHTML = ICO.airplay;
}

const giro = { q: 1, h: 0 };
function marcarQuadrante(q) {
  for (const p of document.querySelectorAll('.girante .q')) p.classList.toggle('aceso', p.classList.contains('q' + q));
}
function girar() {
  clearInterval(giro.h); clearTimeout(giro.h);
  if (player.tocando) {
    giro.h = setInterval(() => { giro.q = (giro.q + 1) % 4; marcarQuadrante(giro.q); }, 1000);
  } else {
    // pausou: o quadrante aceso anda depressa até o de cima à direita e fica ali, como no logotipo oficial
    const passo = () => {
      if (giro.q === 1) return;
      giro.q = (giro.q + 1) % 4;
      marcarQuadrante(giro.q);
      giro.h = setTimeout(passo, 140);
    };
    passo();
  }
}

// ================================================================ abertura

const abre = {
  h: 0,
  iniciar() {
    const e = document.querySelector('.abre-simbolo');
    e.innerHTML = simbolo();
    const qs = e.querySelectorAll('.q');
    let i = 0;
    const um = () => { qs.forEach((q, k) => q.classList.toggle('vis', k === i % 4)); i++; };
    um();
    this.h = setInterval(um, 600);
  },
  async concluir() {
    clearInterval(this.h);
    if (E.tela !== 'abertura') return;
    const e = document.querySelector('.abre-simbolo');
    const qs = e.querySelectorAll('.q');
    qs.forEach(q => q.classList.remove('vis'));
    await espera(200);
    for (const k of [2, 3, 0, 1]) { qs[k].classList.add('vis'); await espera(170); }
    e.classList.add('pronto');
    await espera(520);
  },
  status(t) { $('abreStatus').textContent = t || ''; },
};

// ================================================================ capas e cores

function capaUrl(a, px) {
  if (!a) return null;
  if (a.demo != null) return capaDemo(a.demo);
  return plex.foto(a.thumb, px);
}
function capaFaixa(t, px) {
  if (!t) return null;
  if (t.capa) return t.capa;
  if (t.thumb && t.thumb.startsWith('demo:')) return capaDemo(+t.thumb.slice(5));
  return plex.foto(t.thumb, px);
}
const corChave = thumb => (thumb ? E.cores.get(thumb) : undefined);
function corDe(thumb) {
  const k = corChave(thumb);
  if (k == null || k < 0) return { tom: null, prof: null };
  return { tom: tom(k), prof: profundo(k) };
}

const filaCor = [];
const pedidas = new Set();
let corAtivas = 0;
function pedirCor(thumb, urgente = false) {
  if (!thumb || E.cores.has(thumb)) return;
  if (pedidas.has(thumb)) {
    if (urgente) { const i = filaCor.indexOf(thumb); if (i > 0) { filaCor.splice(i, 1); filaCor.unshift(thumb); } }
    return;
  }
  pedidas.add(thumb);
  if (urgente) filaCor.unshift(thumb); else filaCor.push(thumb);
  while (filaCor.length > 80) pedidas.delete(filaCor.splice(40, 1)[0]); // rolando rápido: esquece os do meio
  rodarCores();
}
function rodarCores() {
  while (corAtivas < 2 && filaCor.length) {
    const th = filaCor.shift();
    corAtivas++;
    calcularCor(th).finally(() => { corAtivas--; pedidas.delete(th); rodarCores(); });
  }
}
let tela64 = null;
async function calcularCor(thumb) {
  try {
    const url = thumb.startsWith('demo:') ? capaDemo(+thumb.slice(5)) : plex.foto(thumb, 64);
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error('capa');
    const bmp = await createImageBitmap(await r.blob());
    tela64 = tela64 || Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    const g = tela64.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.clearRect(0, 0, 64, 64);
    g.drawImage(bmp, 0, 0, 64, 64);
    const { key } = analisar(g.getImageData(0, 0, 64, 64).data, 64);
    E.cores.set(thumb, key);
    salvarCores();
  } catch {
    E.cores.set(thumb, -1); // não deu para ler a capa (rede ou permissão): fica sem cor nesta sessão
  }
  aoCor(thumb);
}
let salvarCoresH = 0;
function salvarCores() {
  clearTimeout(salvarCoresH);
  salvarCoresH = setTimeout(() => {
    const o = {};
    for (const [k, v] of E.cores) if (v >= 0) o[k] = v;
    idbSet('cores:' + chaveServidor(), o);
  }, 3000);
}
const chaveServidor = () => (E.demo ? 'demo' : plex.srv ? plex.srv.id : 'nenhum');
let repintarH = 0;
function aoCor(thumb) {
  if (!repintarH) repintarH = requestAnimationFrame(() => { repintarH = 0; if (grade) grade.repintar(); });
  const t = player.atual;
  if (t && t.thumb === thumb) aplicarAcento();
  if (E.albumAberto && E.albumAberto.thumb === thumb) corDoAlbum(E.albumAberto);
}

/** A cor do álbum tocando vale no app inteiro: logotipo, barra de progresso, destaques, fundo do Tocando agora. */
function aplicarAcento() {
  const r = document.documentElement.style;
  const t = player.atual;
  if (!t) {
    r.setProperty('--acento', COR.ceu); r.setProperty('--marca', COR.ceu); r.setProperty('--prof-rgb', '23, 24, 27');
    return;
  }
  if (corChave(t.thumb) == null) pedirCor(t.thumb, true);
  const c = corDe(t.thumb);
  r.setProperty('--acento', c.tom || COR.gelo);
  r.setProperty('--marca', c.tom || COR.gelo);
  r.setProperty('--prof-rgb', c.prof ? hexRgb(c.prof) : '23, 24, 27');
}

// ================================================================ ordem da biblioteca

const COL = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
const ORDENS = {
  artista: { nome: 'Artista (A–Z)', cmp: (a, b) => COL.compare(a.artistSort, b.artistSort) || (a.year - b.year) || COL.compare(a.titleSort, b.titleSort), letra: a => a.artistSort },
  album: { nome: 'Álbum (A–Z)', cmp: (a, b) => COL.compare(a.titleSort, b.titleSort) || COL.compare(a.artistSort, b.artistSort), letra: a => a.titleSort },
  recentes: { nome: 'Adicionados recentemente', cmp: (a, b) => b.addedAt - a.addedAt },
  ano: { nome: 'Ano de lançamento', cmp: (a, b) => (b.year - a.year) || COL.compare(a.artistSort, b.artistSort) },
  ouvidos: { nome: 'Mais ouvidos', cmp: (a, b) => (b.viewCount - a.viewCount) || COL.compare(a.artistSort, b.artistSort) },
  aleatorio: { nome: 'Aleatório' },
};
function embaralhar(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function letraDe(s) {
  const c = (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().charAt(0).toUpperCase();
  return c >= 'A' && c <= 'Z' ? c : '#';
}

function ordenar({ manter = true } = {}) {
  const chave = E.lista.length ? (E.lista[E.idx] || {}).key : E.chaveAtual;
  const o = ORDENS[E.ordem] || ORDENS.artista;
  E.lista = o.cmp ? E.albuns.slice().sort(o.cmp) : embaralhar(E.albuns.slice());
  E.idx = manter && chave ? Math.max(0, E.lista.findIndex(a => a.key === chave)) : 0;
  salvarIdx();
  $('ordemNome').textContent = o.nome;
  montarIndice();
  $('regua').max = Math.max(0, E.lista.length - 1);
  grade.definir(E.lista);
  flowR.definir(E.lista, E.idx);
  flowP.definir(E.lista, E.idx);
  $('vazio').hidden = E.lista.length > 0;
  if (!E.lista.length) $('vazio').innerHTML = '<b>Nenhum álbum por aqui</b>A biblioteca de música deste servidor está vazia.';
  aplicarVista(true);
}

// ================================================================ biblioteca: grade, cover flow e índice

let grade, flowR, flowP;

function montarBiblioteca() {
  const alturaTopo = () => $('topo').offsetHeight;
  grade = new Grade($('rolagem'), {
    capa: capaUrl,
    fundo: a => { if (corChave(a.thumb) == null) pedirCor(a.thumb); return corDe(a.thumb).prof; },
    aoTocar: i => abrirAlbum(E.lista[i]),
    margemTopo: () => alturaTopo() + 14,
    margemBase: () => 96,
  });
  segurar($('rolagem'), '.gc', n => acoesAlbum(E.lista[+n.dataset.i]));
  let rolH = 0;
  $('rolagem').addEventListener('scroll', () => {
    clearTimeout(rolH);
    rolH = setTimeout(() => { if (E.vista === 'grade') { E.idx = grade.indiceVisivel; salvarIdx(); } }, 160);
  }, { passive: true });

  const opcoesFlow = (modo, infoEl) => ({
    modo,
    capa: capaUrl,
    fundo: a => corDe(a.thumb).prof,
    aoMudar: i => {
      const a = E.lista[i];
      if (!a) return;
      const ativo = modo === 'paisagem' ? estaEmPaisagem() : !estaEmPaisagem() && E.vista === 'flow';
      if (ativo) { E.idx = i; salvarIdx(); }
      infoEl.querySelector('b').textContent = a.title;
      infoEl.querySelector('span').textContent = a.artist;
      const sm = infoEl.querySelector('small');
      if (sm) sm.textContent = [a.year || null, a.genre].filter(Boolean).join(' · ');
      if (modo === 'retrato') { $('regua').value = i; $('reguaN').textContent = `${num(i + 1)} de ${num(E.lista.length)}`; }
      pedirCor(a.thumb, true);
    },
    aoTocarCentro: () => (modo === 'paisagem' ? flowP : flowR).abrirVerso(),
    verso: (a, v) => montarVerso(a, v, modo === 'paisagem' ? flowP : flowR),
  });
  flowR = new CoverFlow($('flowRetrato'), opcoesFlow('retrato', $('flowInfo')));
  flowP = new CoverFlow($('flowPaisagem'), opcoesFlow('paisagem', $('paisagemInfo')));
  const regua = $('regua');
  regua.addEventListener('input', () => { flowR.irPara(+regua.value, false); });

  $('btVista').addEventListener('click', () => {
    E.vista = E.vista === 'grade' ? 'flow' : 'grade';
    ls.set('vista', E.vista);
    aplicarVista(false);
  });
  $('btOrdem').addEventListener('click', escolherOrdem);
  $('btMenu').addEventListener('click', abrirMenu);

  const indice = $('indice'), bolha = $('indiceBolha');
  let bolhaH = 0;
  const tocaIndice = e => {
    const alvo = document.elementFromPoint(e.clientX, e.clientY);
    if (!alvo || !alvo.dataset || alvo.dataset.l == null) return;
    const l = alvo.dataset.l;
    if (E._ultLetra === l) return;
    E._ultLetra = l;
    grade.irPara(E.letras.get(l), 'topo');
    bolha.textContent = l;
    bolha.classList.add('on');
  };
  indice.addEventListener('pointerdown', e => { E._ultLetra = null; try { indice.setPointerCapture(e.pointerId); } catch { /* nada */ } tocaIndice(e); });
  indice.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') tocaIndice(e); });
  const solta = () => { clearTimeout(bolhaH); bolhaH = setTimeout(() => bolha.classList.remove('on'), 450); E.idx = grade.indiceVisivel; salvarIdx(); };
  indice.addEventListener('pointerup', solta);
  indice.addEventListener('pointercancel', solta);

  matchMedia('(orientation: landscape)').addEventListener('change', () => {
    if (estaEmPaisagem()) { flowP.medir(); flowP.irPara(E.idx, false); }
    else aplicarVista(true);
  });
}

const estaEmPaisagem = () => matchMedia('(orientation: landscape)').matches && document.body.classList.contains('pode-paisagem');

function montarIndice() {
  const o = ORDENS[E.ordem];
  E.letras = new Map();
  const ind = $('indice');
  ind.innerHTML = '';
  if (!o || !o.letra) return;
  E.lista.forEach((a, i) => { const l = letraDe(o.letra(a)); if (!E.letras.has(l)) E.letras.set(l, i); });
  for (const l of E.letras.keys()) { const s = el('span', null, l); s.dataset.l = l; ind.appendChild(s); }
}

function aplicarVista(posicionar) {
  const g = E.vista === 'grade';
  $('rolagem').hidden = !g;
  $('flowArea').hidden = g;
  $('btVista').innerHTML = g ? ICO.flow : ICO.grade;
  $('btVista').setAttribute('aria-label', g ? 'Ver em cover flow' : 'Ver em grade');
  $('indice').hidden = !g || !(ORDENS[E.ordem] && ORDENS[E.ordem].letra) || E.lista.length < 30;
  if (posicionar !== false) {
    if (g) requestAnimationFrame(() => { grade.medir(); grade.irPara(E.idx, 'topo'); });
    else requestAnimationFrame(() => { flowR.medir(); flowR.irPara(E.idx, false); });
  }
}

let idxH = 0;
function salvarIdx() {
  clearTimeout(idxH);
  idxH = setTimeout(() => { const a = E.lista[E.idx]; if (a) { E.chaveAtual = a.key; ls.set('albumAtual', a.key); } }, 400);
}

// ================================================================ toque longo (opções)

function segurar(raiz, seletor, fn) {
  let h = 0, x = 0, y = 0;
  raiz.addEventListener('pointerdown', e => {
    const alvo = e.target.closest(seletor);
    if (!alvo) return;
    x = e.clientX; y = e.clientY;
    h = setTimeout(() => { h = 0; alvo.dataset.segurou = '1'; fn(alvo); }, 480);
  });
  const cancela = () => { if (h) { clearTimeout(h); h = 0; } };
  raiz.addEventListener('pointermove', e => { if (h && Math.hypot(e.clientX - x, e.clientY - y) > 8) cancela(); });
  raiz.addEventListener('pointerup', cancela);
  raiz.addEventListener('pointercancel', cancela);
  raiz.addEventListener('scroll', cancela, { passive: true });
  raiz.addEventListener('click', e => {
    const a = e.target.closest(seletor);
    if (a && a.dataset.segurou) { e.stopImmediatePropagation(); e.preventDefault(); delete a.dataset.segurou; }
  }, true);
}

// ================================================================ arrastar para fechar

function arrastar(alca, camada, eixo, fechar, { borda = 0, ignorar = null } = {}) {
  let id = null, x0 = 0, y0 = 0, d = 0, t0 = 0, ativo = false;
  alca.addEventListener('pointerdown', e => {
    if (borda && e.clientX > borda) return;
    if (ignorar && e.target.closest(ignorar)) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; d = 0; ativo = false; t0 = performance.now();
  });
  alca.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    const prim = eixo === 'y' ? dy : dx, sec = eixo === 'y' ? dx : dy;
    if (!ativo) {
      if (prim > 10 && prim > Math.abs(sec) * 1.2) {
        ativo = true;
        camada.classList.add('arrastando');
        try { alca.setPointerCapture(id); } catch { /* nada */ }
      } else if (Math.abs(sec) > 12 || prim < -10) { id = null; return; } else return;
    }
    d = Math.max(0, prim);
    camada.style.transform = eixo === 'y' ? `translateY(${d}px)` : `translateX(${d}px)`;
  });
  const fim = e => {
    if (e.pointerId !== id) return;
    id = null;
    if (!ativo) return;
    ativo = false;
    camada.classList.remove('arrastando');
    const v = d / Math.max(1, performance.now() - t0);
    const tam = eixo === 'y' ? camada.clientHeight : camada.clientWidth;
    camada.style.transform = '';
    if (d > tam * 0.28 || v > 0.6) fechar();
  };
  alca.addEventListener('pointerup', fim);
  alca.addEventListener('pointercancel', fim);
}

// ================================================================ faixas (página do álbum e verso do cover flow)

const cacheFaixas = new Map();
async function faixasDe(a) {
  if (cacheFaixas.has(a.key)) return cacheFaixas.get(a.key);
  const f = a.demo != null ? faixasDemo(a) : await plex.faixas(a);
  cacheFaixas.set(a.key, f);
  return f;
}

function montarFaixas(ol, faixas, album) {
  ol.innerHTML = '';
  const discos = new Set(faixas.map(f => f.disc)).size > 1;
  let disco = null;
  faixas.forEach((f, i) => {
    if (discos && f.disc !== disco) {
      disco = f.disc;
      ol.appendChild(el('li', 'disco', 'Disco ' + disco));
    }
    const li = el('li');
    const b = el('button', 'faixa');
    b.type = 'button';
    b.dataset.i = i;
    b.dataset.key = f.key;
    const outro = f.artist && f.artist !== album.artist;
    b.innerHTML = `<span class="n">${f.index || i + 1}</span><span class="t"><b>${esc(f.title)}</b>${outro ? `<small>${esc(f.artist)}</small>` : ''}</span><span class="d">${relogio(f.duration / 1000)}</span>`;
    li.appendChild(b);
    ol.appendChild(li);
  });
  if (!ol._ligado) {
    ol._ligado = true;
    ol.addEventListener('click', e => {
      const b = e.target.closest('.faixa');
      if (!b || !ol._faixas) return;
      player.tocarLista(ol._faixas, +b.dataset.i);
    });
    segurar(ol, '.faixa', b => acoesFaixa(ol._faixas[+b.dataset.i]));
  }
  ol._faixas = faixas;
  marcarAtual(ol);
}

function marcarAtual(raiz) {
  const t = player.atual;
  for (const b of raiz.querySelectorAll('.faixa')) {
    const agora = !!t && b.dataset.key === t.key;
    const n = b.querySelector('.n');
    if (agora !== b.classList.contains('atual') || (agora && !!n.querySelector('.ondas.parado') === player.tocando)) {
      b.classList.toggle('atual', agora);
      const f = raiz._faixas && raiz._faixas[+b.dataset.i];
      n.innerHTML = agora ? `<span class="ondas${player.tocando ? '' : ' parado'}"><i></i><i></i><i></i></span>` : String((f && f.index) || +b.dataset.i + 1);
    }
  }
}
function marcarTodas() {
  for (const ol of document.querySelectorAll('.faixas')) marcarAtual(ol);
}

function corDoAlbum(a) {
  const c = corDe(a.thumb);
  const s = $('album').style;
  s.setProperty('--a', c.tom || COR.nevoa);
  s.setProperty('--a-prof-rgb', hexRgb(c.prof || COR.carvao));
}

async function abrirAlbum(a) {
  if (!a) return;
  E.albumAberto = a;
  const img = $('albumImg');
  img.classList.remove('ok');
  img.onload = () => img.classList.add('ok');
  img.src = capaUrl(a, 600) || '';
  $('albumTitulo').textContent = a.title;
  $('albumArtista').textContent = a.artist;
  $('albumMeta').textContent = [a.year || null, a.genre].filter(Boolean).join(' · ');
  const ol = $('albumFaixas');
  ol.innerHTML = '<li class="verso-carrega">Carregando as faixas…</li>';
  ol._faixas = null;
  $('albumRola').scrollTop = 0;
  if (corChave(a.thumb) == null) pedirCor(a.thumb, true);
  corDoAlbum(a);
  empilhar('album', () => $('album').classList.add('aberta'), () => { $('album').classList.remove('aberta'); E.albumAberto = null; });
  try {
    const f = await faixasDe(a);
    if (E.albumAberto !== a) return;
    E.faixasAbertas = f;
    montarFaixas(ol, f, a);
    const total = f.reduce((s, x) => s + (x.duration || 0), 0);
    $('albumMeta').textContent = [a.year || null, a.genre, `${f.length} ${f.length === 1 ? 'faixa' : 'faixas'}`, duracao(total)].filter(Boolean).join(' · ');
  } catch (e) {
    if (E.albumAberto === a) ol.innerHTML = `<li class="verso-carrega">${esc(e.message || 'Não consegui abrir o álbum.')}</li>`;
  }
}

function montarVerso(a, v, flow) {
  v.innerHTML = `<div class="verso-topo"><img alt=""><div><b></b><span></span><small></small></div><button class="ic" type="button" aria-label="Fechar">${ICO.fechar}</button></div>
    <div class="verso-acoes"><button class="btn primario" type="button">${ICO.tocar}<span>Tocar</span></button><button class="btn" type="button">${ICO.aleatorio}<span>Aleatório</span></button></div>
    <div class="verso-lista"><div class="verso-carrega">Carregando as faixas…</div></div>`;
  v.querySelector('img').src = capaUrl(a, 200) || '';
  v.querySelector('b').textContent = a.title;
  v.querySelector('span').textContent = a.artist;
  v.querySelector('small').textContent = [a.year || null, a.genre].filter(Boolean).join(' · ');
  v.querySelector('.verso-topo .ic').addEventListener('click', () => flow.fecharVerso());
  const [bt, ba] = v.querySelectorAll('.verso-acoes .btn');
  const lista = v.querySelector('.verso-lista');
  let faixas = null;
  const tocar = async alea => {
    player.destravar();
    faixas = faixas || await faixasDe(a);
    player.tocarLista(faixas, 0, { aleatorio: alea });
  };
  bt.addEventListener('click', () => tocar(false));
  ba.addEventListener('click', () => tocar(true));
  faixasDe(a).then(f => {
    faixas = f;
    const ol = el('ol', 'faixas');
    lista.innerHTML = '';
    lista.appendChild(ol);
    montarFaixas(ol, f, a);
    const total = f.reduce((s, x) => s + (x.duration || 0), 0);
    v.querySelector('small').textContent = [a.year || null, `${f.length} ${f.length === 1 ? 'faixa' : 'faixas'}`, duracao(total)].filter(Boolean).join(' · ');
  }).catch(e => { lista.innerHTML = `<div class="verso-carrega">${esc(e.message || 'Não consegui abrir o álbum.')}</div>`; });
}

// ================================================================ minibarra e Tocando agora

function atualizarMini() {
  const t = player.atual;
  $('mini').classList.toggle('on', !!t && E.tela === 'biblioteca');
}

function aoTrocarFaixa() {
  const t = player.atual;
  aplicarAcento();
  atualizarMini();
  if (!t) return;
  const mi = $('miniImg');
  const urlMini = capaFaixa(t, 200);
  if (mi.dataset.src !== urlMini) {
    mi.classList.remove('ok'); mi.onload = () => mi.classList.add('ok'); mi.src = urlMini || ''; mi.dataset.src = urlMini || '';
  }
  $('miniTitulo').textContent = t.title;
  $('miniArtista').textContent = t.artist;
  const ni = $('npImg'), urlNp = capaFaixa(t, 900);
  if (ni.dataset.src !== urlNp) {
    ni.classList.remove('ok'); ni.onload = () => ni.classList.add('ok'); ni.src = urlNp || ''; ni.dataset.src = urlNp || '';
    const bl = $('npBlur');
    bl.classList.remove('ok'); bl.onload = () => bl.classList.add('ok'); bl.src = capaFaixa(t, 200) || '';
  }
  $('npTitulo').textContent = t.title;
  $('npSub').textContent = `${t.artist} — ${t.album}${t.year ? ` (${t.year})` : ''}`;
  const fmt = t.demo ? 'Demonstração' : (t.container || t.codec || '').toUpperCase();
  $('npLegenda').textContent = fmt;
  marcarTodas();
  aoEstado();
}

function aoEstado() {
  const tocando = player.tocando;
  $('btMiniTocar').innerHTML = tocando ? ICO.pausar : ICO.tocar;
  $('btTocar').innerHTML = tocando ? ICO.pausar : ICO.tocar;
  $('npCapa').classList.toggle('pausado', !tocando && !!player.atual);
  const al = $('btAleatorio');
  al.classList.toggle('on', player.aleatorio);
  al.setAttribute('aria-pressed', player.aleatorio);
  const rp = $('btRepetir');
  rp.innerHTML = player.repetir === 'uma' ? ICO.repetirUma : ICO.repetir;
  rp.classList.toggle('on', player.repetir !== 'nao');
  rp.setAttribute('aria-label', player.repetir === 'uma' ? 'Repetir esta música' : player.repetir === 'tudo' ? 'Repetir a fila' : 'Repetir: desligado');
  girar();
  marcarTodas();
}

let mexendo = false;
function aoTempo() {
  const cur = player.tempo, dur = player.duracao;
  const f = dur > 0 ? Math.min(1, cur / dur) : 0;
  $('miniProg').style.width = f * 100 + '%';
  if (!mexendo) {
    $('npEnchido').style.width = f * 100 + '%';
    $('npBolinha').style.left = f * 100 + '%';
    $('npTempo').textContent = relogio(cur);
    $('npResta').textContent = '-' + relogio(Math.max(0, dur - cur));
  }
}

function abrirTocando() {
  if (!player.atual || noTopo() === 'np') return;
  empilhar('np', () => $('tocando').classList.add('aberta'), () => $('tocando').classList.remove('aberta'));
}

function ligarTocando() {
  $('mini').addEventListener('click', e => { if (!e.target.closest('button')) abrirTocando(); });
  $('btMiniTocar').addEventListener('click', () => player.alternar());
  $('btMiniProx').addEventListener('click', () => player.proxima(true));
  $('btTocar').addEventListener('click', () => player.alternar());
  $('btAnterior').addEventListener('click', () => player.anterior());
  $('btProxima').addEventListener('click', () => player.proxima(true));
  $('btAleatorio').addEventListener('click', () => { player.setAleatorio(!player.aleatorio); avisar(player.aleatorio ? 'Aleatório ligado' : 'Aleatório desligado', 1500); });
  $('btRepetir').addEventListener('click', () => {
    player.ciclarRepetir();
    avisar(player.repetir === 'tudo' ? 'Repetindo a fila' : player.repetir === 'uma' ? 'Repetindo esta música' : 'Repetir desligado', 1500);
  });
  $('btNpFechar').addEventListener('click', voltar);
  $('btNpFila').addEventListener('click', abrirFila);
  $('btNpFila2').addEventListener('click', abrirFila);
  arrastar($('tocando'), $('tocando'), 'y', voltar, { ignorar: '#npBarra, .np-controles' });

  // mini: deslizar para cima abre o Tocando agora
  let y0 = null;
  $('mini').addEventListener('pointerdown', e => { y0 = e.clientY; });
  $('mini').addEventListener('pointerup', e => { if (y0 != null && y0 - e.clientY > 30) abrirTocando(); y0 = null; });

  // barra de progresso: arrastar e soltar para mudar de ponto
  const barra = $('npBarra'), trilho = barra.querySelector('.trilho');
  const frac = e => { const r = trilho.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
  const mostra = f => {
    const dur = player.duracao;
    $('npEnchido').style.width = f * 100 + '%';
    $('npBolinha').style.left = f * 100 + '%';
    $('npTempo').textContent = relogio(f * dur);
    $('npResta').textContent = '-' + relogio(Math.max(0, dur - f * dur));
  };
  barra.addEventListener('pointerdown', e => {
    if (!player.atual) return;
    mexendo = true; barra.classList.add('mexendo');
    try { barra.setPointerCapture(e.pointerId); } catch { /* nada */ }
    mostra(frac(e));
  });
  barra.addEventListener('pointermove', e => { if (mexendo) mostra(frac(e)); });
  const solta = e => {
    if (!mexendo) return;
    mexendo = false; barra.classList.remove('mexendo');
    player.buscar(frac(e) * player.duracao);
  };
  barra.addEventListener('pointerup', solta);
  barra.addEventListener('pointercancel', () => { mexendo = false; barra.classList.remove('mexendo'); aoTempo(); });

  // AirPlay (o Safari do iPhone mostra o seletor de caixas e TVs)
  if (window.WebKitPlaybackTargetAvailabilityEvent) {
    player.audio.addEventListener('webkitplaybacktargetavailabilitychanged', e => { $('btAirplay').hidden = e.availability !== 'available'; });
    $('btAirplay').addEventListener('click', () => { try { player.audio.webkitShowPlaybackTargetPicker(); } catch { /* nada */ } });
  }

  player.addEventListener('faixa', aoTrocarFaixa);
  player.addEventListener('estado', aoEstado);
  player.addEventListener('tempo', aoTempo);
  player.addEventListener('fila', () => { if (noTopo() === 'fila') montarFila(); });
  player.addEventListener('faixa', () => { if (noTopo() === 'fila') montarFila(); });
  player.addEventListener('aviso', e => avisar(e.detail, 3600));

  // volta do segundo plano: no iOS 26, o áudio de app da Tela de Início às vezes não toca de novo ao reabrir;
  // parado, o Coda recarrega a faixa no próximo toque.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && player.carregado && !player.tocando && player.atual && !player.atual.demo) {
      player._salvoPos = player.tempo;
      player.carregado = false;
    }
  });
}

// ================================================================ folhas: fila, menu, ordem, opções

function abrirFolha(montar) {
  const corpo = $('folhaCorpo');
  if (noTopo() === 'folha') { corpo.innerHTML = ''; montar(corpo); return; }
  corpo.innerHTML = '';
  montar(corpo);
  empilhar('folha', () => {
    $('folhaFundo').classList.add('on');
    $('folha').classList.add('on');
  }, () => {
    $('folhaFundo').classList.remove('on');
    $('folha').classList.remove('on');
  });
}

function opcao(icone, rotulo, acao, { valor, nota, perigo, ok } = {}) {
  const b = el('button', 'opcao' + (perigo ? ' perigo' : ''));
  b.type = 'button';
  b.innerHTML = `${icone || ''}<span class="rot">${esc(rotulo)}${nota ? `<small>${esc(nota)}</small>` : ''}</span>${valor ? `<span class="val">${esc(valor)}</span>` : ''}${ok ? `<span class="marca-ok">${ICO.ok}</span>` : ''}`;
  b.addEventListener('click', acao);
  return b;
}

function titulo(t) { return el('div', 'folha-titulo', t); }

function cabecalho(img, b, s) {
  const c = el('div', 'folha-cab');
  c.innerHTML = `<img alt=""><div><b></b><span></span></div>`;
  c.querySelector('img').src = img || '';
  c.querySelector('b').textContent = b;
  c.querySelector('span').textContent = s;
  return c;
}

function montarFila() {
  const corpo = $('folhaCorpo');
  corpo.innerHTML = '';
  corpo.appendChild(titulo('A seguir'));
  const lista = el('div', 'folha-lista');
  const t = player.atual;
  if (!t) { lista.appendChild(el('p', 'folha-nota', 'Nada na fila.')); corpo.appendChild(lista); return; }
  const item = (f, j, agora) => {
    const b = el('div', 'fila-item' + (agora ? ' agora' : ''));
    b.setAttribute('role', 'button');
    b.innerHTML = `<img alt=""><span class="t"><b></b><small></small></span>${agora ? '' : `<button class="ic" type="button" aria-label="Tirar da fila">${ICO.fechar}</button>`}`;
    b.querySelector('img').src = capaFaixa(f, 200) || '';
    b.querySelector('b').textContent = f.title;
    b.querySelector('small').textContent = `${f.artist} · ${relogio(f.duration / 1000)}`;
    b.addEventListener('click', e => {
      if (e.target.closest('.ic')) { player.remover(j); return; }
      if (!agora) player.pular(j);
    });
    return b;
  };
  lista.appendChild(el('div', 'fila-sub', 'Tocando'));
  lista.appendChild(item(t, player.i, true));
  const prox = player.fila.slice(player.i + 1);
  if (prox.length) {
    const resto = prox.reduce((s, f) => s + (f.duration || 0), 0);
    lista.appendChild(el('div', 'fila-sub', `Próximas · ${prox.length} · ${duracao(resto)}`));
    prox.slice(0, 200).forEach((f, k) => lista.appendChild(item(f, player.i + 1 + k, false)));
    if (prox.length > 200) lista.appendChild(el('p', 'folha-nota', `E mais ${num(prox.length - 200)} músicas.`));
  } else {
    lista.appendChild(el('p', 'folha-nota', player.repetir === 'tudo' ? 'Fim da fila: volta para o começo (repetir ligado).' : 'Esta é a última música da fila.'));
  }
  corpo.appendChild(lista);
}
function abrirFila() { abrirFolha(montarFila); }

function escolherOrdem() {
  abrirFolha(corpo => {
    corpo.appendChild(titulo('Ordenar álbuns'));
    const l = el('div', 'folha-lista');
    for (const [k, o] of Object.entries(ORDENS)) {
      l.appendChild(opcao('', o.nome, () => {
        E.ordem = k;
        ls.set('ordem', k);
        voltar();
        ordenar({ manter: false });
      }, { ok: E.ordem === k && k !== 'aleatorio', nota: k === 'aleatorio' ? 'Sorteia de novo a cada vez' : null }));
    }
    corpo.appendChild(l);
  });
}

function acoesAlbum(a) {
  if (!a) return;
  abrirFolha(corpo => {
    corpo.appendChild(cabecalho(capaUrl(a, 200), a.title, a.artist));
    const l = el('div', 'folha-lista');
    const com = fn => async () => {
      player.destravar();
      voltar();
      try { fn(await faixasDe(a)); } catch (e) { avisar(e.message || 'Não consegui abrir o álbum.'); }
    };
    l.appendChild(opcao(ICO.tocar, 'Tocar', com(f => player.tocarLista(f, 0, { aleatorio: false }))));
    l.appendChild(opcao(ICO.aleatorio, 'Aleatório', com(f => player.tocarLista(f, 0, { aleatorio: true }))));
    l.appendChild(opcao(ICO.fila, 'Tocar a seguir', com(f => { player.tocarASeguir(f); avisar('Vai tocar depois desta música', 1800); })));
    l.appendChild(opcao(ICO.fila, 'Pôr no fim da fila', com(f => { player.porNoFim(f); avisar('No fim da fila', 1800); })));
    corpo.appendChild(l);
  });
}

function acoesFaixa(f) {
  if (!f) return;
  abrirFolha(corpo => {
    corpo.appendChild(cabecalho(capaFaixa(f, 200), f.title, `${f.artist} — ${f.album}`));
    const l = el('div', 'folha-lista');
    l.appendChild(opcao(ICO.tocar, 'Tocar agora', () => { voltar(); player.tocarLista([f], 0, { aleatorio: false }); }));
    l.appendChild(opcao(ICO.fila, 'Tocar a seguir', () => { voltar(); player.tocarASeguir([f]); avisar('Vai tocar depois desta música', 1800); }));
    l.appendChild(opcao(ICO.fila, 'Pôr no fim da fila', () => { voltar(); player.porNoFim([f]); avisar('No fim da fila', 1800); }));
    corpo.appendChild(l);
  });
}

function abrirMenu() {
  abrirFolha(corpo => {
    corpo.appendChild(titulo('Coda'));
    const l = el('div', 'folha-lista');
    if (E.demo) {
      l.appendChild(opcao(ICO.servidor, 'Demonstração', () => {}, { nota: `${num(E.albuns.length)} álbuns inventados, sem áudio de verdade` }));
      l.appendChild(el('div', 'separador'));
      l.appendChild(opcao(ICO.sair, 'Sair da demonstração', () => { ls.del('demo'); ls.del('fila'); ls.del('albumAtual'); location.reload(); }));
    } else {
      const s = plex.srv || {};
      const onde = s.relay ? 'pelo relay do Plex' : s.local ? 'na rede de casa' : 'fora de casa';
      l.appendChild(opcao(ICO.servidor, s.name || 'Servidor', () => {}, { nota: `${(plex.secao && plex.secao.title) || 'Música'} · ${num(E.albuns.length)} álbuns · ${onde}` }));
      l.appendChild(el('div', 'separador'));
      l.appendChild(opcao(ICO.atualizar, 'Atualizar a biblioteca', () => { voltar(); atualizarBiblioteca(true); }));
      l.appendChild(opcao(ICO.servidor, 'Trocar de servidor ou biblioteca', () => { voltar(); player.limpar(); telaServidores(); }));
      l.appendChild(opcao(ICO.sair, 'Sair da conta do Plex', () => {
        voltar(); player.limpar(); plex.sair(); telaEntrar();
      }, { perigo: true }));
    }
    corpo.appendChild(l);
    corpo.appendChild(el('p', 'folha-nota', `Coda para iPhone ${VERSION} · Música, do início ao fim.`));
  });
}

// ================================================================ entrar no Plex

let pin = null, pinQuando = 0, sondaH = 0;
async function prepararPin() {
  try { pin = await plex.novoPin(); pinQuando = Date.now(); } catch (e) { pin = null; $('entrarTexto').textContent = e.message; }
}

function telaEntrar(msg) {
  mostrarTela('entrar');
  $('entrarTexto').textContent = msg || 'Entre com a sua conta do Plex para abrir a sua biblioteca.';
  $('btVoltei').hidden = true;
  $('dicaInstalar').hidden = !(ehIOS && !instalado);
  prepararPin();
}

async function entrarComPlex() {
  let janela = null;
  if (!pin || Date.now() - pinQuando > 9 * 60e3) {
    janela = window.open('', '_blank');
    await prepararPin();
    if (!pin) { if (janela) janela.close(); return; }
  }
  const url = plex.urlEntrar(pin);
  ls.set('pinPendente', { ...pin, quando: Date.now() });
  if (janela) janela.location = url;
  else janela = window.open(url, '_blank');
  if (!janela) {
    // sem janela nova: vai na mesma e o Plex traz de volta para o Coda
    location.href = url + '&forwardUrl=' + encodeURIComponent(location.href.split('#')[0]);
    return;
  }
  $('entrarTexto').textContent = 'Entre na janela do Plex e depois volte para cá.';
  $('btVoltei').hidden = false;
  sondar();
}

function sondar() {
  clearTimeout(sondaH);
  const p = ls.get('pinPendente');
  if (!p) return;
  if (Date.now() - p.quando > 15 * 60e3) { ls.del('pinPendente'); return; }
  plex.conferirPin(p).then(ok => {
    if (ok) { ls.del('pinPendente'); clearTimeout(sondaH); telaServidores(); }
    else sondaH = setTimeout(sondar, 2000);
  }).catch(() => { sondaH = setTimeout(sondar, 3000); });
}

// ================================================================ servidor e biblioteca de música

async function telaServidores() {
  mostrarTela('servidores');
  $('servTitulo').textContent = 'Escolha o servidor';
  $('servSub').textContent = 'Procurando os servidores da sua conta…';
  const lista = $('servLista');
  lista.innerHTML = '';
  let servs;
  try { servs = await plex.servidores(); } catch (e) {
    if (e.status === 401) { plex.sair(); return telaEntrar(e.message); }
    $('servSub').textContent = e.message;
    lista.appendChild(opcao(ICO.atualizar, 'Tentar de novo', telaServidores));
    return;
  }
  if (!servs.length) { $('servSub').textContent = 'Nenhum servidor Plex nesta conta.'; return; }
  $('servSub').textContent = servs.length === 1 ? 'Conectando ao seu servidor…' : 'Os servidores da sua conta do Plex.';
  for (const s of servs) {
    const c = el('button', 'cartao');
    c.type = 'button';
    c.innerHTML = `${ICO.servidor}<div><b></b><span></span></div>`;
    c.querySelector('b').textContent = s.name;
    c.querySelector('span').textContent = s.owned ? 'Seu servidor' : 'Compartilhado com você';
    c.addEventListener('click', () => escolherServidor(s, c));
    lista.appendChild(c);
  }
  if (servs.length === 1) escolherServidor(servs[0], lista.firstChild);
}

async function escolherServidor(s, cartao) {
  const span = cartao && cartao.querySelector('span');
  const antes = span && span.textContent;
  if (span) span.textContent = 'Conectando…';
  try {
    await plex.conectar(s);
    const secs = await plex.secoesDeMusica();
    if (!secs.length) { if (span) span.textContent = 'Sem biblioteca de música'; return; }
    if (secs.length === 1) { plex.escolherSecao(secs[0]); return primeiraCarga(); }
    $('servTitulo').textContent = 'Escolha a biblioteca';
    $('servSub').textContent = s.name;
    const lista = $('servLista');
    lista.innerHTML = '';
    for (const sec of secs) {
      const c = el('button', 'cartao');
      c.type = 'button';
      c.innerHTML = `${ICO.grade}<div><b></b><span>Música</span></div>`;
      c.querySelector('b').textContent = sec.title;
      c.addEventListener('click', () => { plex.escolherSecao(sec); primeiraCarga(); });
      lista.appendChild(c);
    }
  } catch (e) {
    if (span) span.textContent = e.message || antes;
  }
}

const chaveBib = () => `bib:${plex.srv.id}:${plex.secao.key}`;

async function baixarBiblioteca(status) {
  const albuns = await plex.biblioteca((n, tot) => status && status(tot ? `Lendo a biblioteca… ${num(Math.min(n, tot))} de ${num(tot)} álbuns` : `Lendo a biblioteca… ${num(n)} álbuns`));
  idbSet(chaveBib(), { quando: Date.now(), albuns });
  return albuns;
}

async function carregarCores() {
  const o = await idbGet('cores:' + chaveServidor());
  if (o) for (const k in o) if (!E.cores.has(k)) E.cores.set(k, o[k]);
}

async function primeiraCarga() {
  mostrarTela('abertura');
  abre.iniciar();
  try {
    await carregarCores();
    E.albuns = await baixarBiblioteca(abre.status);
    abre.status('');
    await abre.concluir();
    abrirBiblioteca({ manter: false });
  } catch (e) {
    abre.status(e.message || 'Não consegui ler a biblioteca.');
    await espera(2400);
    telaServidores();
  }
}

function abrirBiblioteca({ manter = true } = {}) {
  mostrarTela('biblioteca');
  requestAnimationFrame(() => ordenar({ manter }));
}

async function atualizarBiblioteca(avisando) {
  if (E.demo || !plex.conectado) return;
  if (avisando) avisar('Atualizando a biblioteca…', 2000);
  try {
    await plex.reconectar();
    const novos = await baixarBiblioteca();
    const antes = new Set(E.albuns.map(a => a.key));
    const chegaram = novos.filter(a => !antes.has(a.key)).length;
    const mudou = novos.length !== E.albuns.length || chegaram > 0;
    E.albuns = novos;
    if (mudou) ordenar({ manter: true });
    if (avisando || chegaram) avisar(chegaram ? `${num(chegaram)} ${chegaram === 1 ? 'álbum novo' : 'álbuns novos'} na biblioteca` : 'Biblioteca em dia');
  } catch (e) {
    if (e.status === 401) { plex.sair(); player.limpar(); return telaEntrar(e.message); }
    avisar(avisando ? e.message : 'Sem conexão com o servidor: mostrando a biblioteca guardada.', 3600);
  }
}

// ================================================================ começo

async function iniciar() {
  montarMarca();
  montarBiblioteca();
  ligarTocando();
  document.querySelector('#topo').addEventListener('click', e => { if (e.target.closest('h1')) { if (E.vista === 'grade') $('rolagem').scrollTo({ top: 0, behavior: 'smooth' }); } });
  $('btEntrar').addEventListener('click', entrarComPlex);
  $('btVoltei').addEventListener('click', sondar);
  $('btDemo').addEventListener('click', () => { ls.set('demo', true); location.reload(); });
  $('btSairServ').addEventListener('click', () => { plex.sair(); telaEntrar(); });
  $('btAlbumVoltar').addEventListener('click', voltar);
  $('btAlbumMais').addEventListener('click', () => acoesAlbum(E.albumAberto));
  $('btAlbumTocar').addEventListener('click', async () => {
    const a = E.albumAberto; if (!a) return;
    player.destravar();
    player.tocarLista($('albumFaixas')._faixas || await faixasDe(a), 0, { aleatorio: false });
  });
  $('btAlbumAleatorio').addEventListener('click', async () => {
    const a = E.albumAberto; if (!a) return;
    player.destravar();
    player.tocarLista($('albumFaixas')._faixas || await faixasDe(a), 0, { aleatorio: true });
  });
  arrastar($('album'), $('album'), 'x', voltar, { borda: 32 });
  $('folhaFundo').addEventListener('click', voltar);
  arrastar(document.querySelector('#folha'), $('folha'), 'y', voltar, { ignorar: '.folha-lista' });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && E.tela === 'entrar') sondar(); });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  aplicarAcento();
  if (player.atual) aoTrocarFaixa();
  abre.iniciar();

  if (E.demo) {
    await carregarCores();
    E.albuns = albunsDemo();
    await abre.concluir();
    abrirBiblioteca();
    avisar('Demonstração: álbuns e capas inventados, sem áudio de verdade.', 4200);
    return;
  }
  if (!plex.logado) {
    await abre.concluir();
    telaEntrar();
    if (ls.get('pinPendente')) { $('entrarTexto').textContent = 'Conferindo a entrada no Plex…'; sondar(); }
    return;
  }
  if (!plex.conectado || !plex.secao) { await abre.concluir(); return telaServidores(); }

  await carregarCores();
  const guardada = await idbGet(chaveBib());
  if (guardada && guardada.albuns && guardada.albuns.length) {
    E.albuns = guardada.albuns;
    await abre.concluir();
    abrirBiblioteca();
    atualizarBiblioteca(false);
  } else {
    try {
      abre.status('Conectando ao servidor…');
      await plex.reconectar();
      E.albuns = await baixarBiblioteca(abre.status);
      abre.status('');
      await abre.concluir();
      abrirBiblioteca();
    } catch (e) {
      if (e.status === 401) { plex.sair(); await abre.concluir(); return telaEntrar(e.message); }
      abre.status(e.message || 'Não consegui falar com o servidor.');
      await espera(2600);
      telaServidores();
    }
  }
}

iniciar();
