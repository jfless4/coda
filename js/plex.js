// Conversa com o Plex: entrar (PIN), achar o servidor, biblioteca de música, faixas, capas, áudio e histórico.
// Tudo com o token na consulta e só o cabeçalho Accept, para o navegador não precisar de pré-voo (CORS simples).
import { ls } from './store.js';

const PRODUCT = 'Coda';
export const VERSION = '0.1.0';

function novoId() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return 'coda-ios-' + Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
}

function comTempo(ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  return { signal: c.signal, fim: () => clearTimeout(t) };
}

export class ErroPlex extends Error {
  constructor(msg, status = 0) { super(msg); this.status = status; }
}

export class Plex {
  constructor() {
    this.cid = ls.get('cid');
    if (!this.cid) { this.cid = novoId(); ls.set('cid', this.cid); }
    this.user = ls.get('userToken');
    this.srv = ls.get('servidor');
    this.secao = ls.get('secao');
    this.onConexao = null;
  }

  get logado() { return !!this.user; }
  get conectado() { return !!(this.srv && this.srv.uri); }

  ident(p = new URLSearchParams()) {
    p.set('X-Plex-Product', PRODUCT);
    p.set('X-Plex-Version', VERSION);
    p.set('X-Plex-Client-Identifier', this.cid);
    p.set('X-Plex-Platform', 'iOS');
    p.set('X-Plex-Device', 'iPhone');
    p.set('X-Plex-Device-Name', 'Coda (iPhone)');
    return p;
  }

  // ------------------------------------------------------------ plex.tv

  async tv(caminho, { method = 'GET', token = this.user, tempo = 15000 } = {}) {
    const [path, q] = caminho.split('?');
    const p = this.ident(new URLSearchParams(q || ''));
    if (token) p.set('X-Plex-Token', token);
    const t = comTempo(tempo);
    try {
      const r = await fetch('https://plex.tv' + path + '?' + p, { method, headers: { Accept: 'application/json' }, signal: t.signal });
      if (r.status === 401) throw new ErroPlex('A sessão do Plex expirou. Entre de novo.', 401);
      if (!r.ok) throw new ErroPlex('O Plex respondeu com erro ' + r.status + '.', r.status);
      return await r.json();
    } catch (e) {
      if (e instanceof ErroPlex) throw e;
      throw new ErroPlex('Sem conexão com o plex.tv. Confira a internet.');
    } finally { t.fim(); }
  }

  async novoPin() {
    const r = await this.tv('/api/v2/pins?strong=true', { method: 'POST', token: null });
    return { id: r.id, code: r.code };
  }

  urlEntrar(pin) {
    const p = new URLSearchParams();
    p.set('clientID', this.cid);
    p.set('code', pin.code);
    p.set('context[device][product]', PRODUCT);
    p.set('context[device][platform]', 'iOS');
    p.set('context[device][device]', 'iPhone');
    p.set('context[device][version]', VERSION);
    return 'https://app.plex.tv/auth#?' + p.toString();
  }

  async conferirPin(pin) {
    const r = await this.tv('/api/v2/pins/' + pin.id + '?code=' + encodeURIComponent(pin.code), { token: null, tempo: 10000 });
    if (r && r.authToken) {
      this.user = r.authToken;
      ls.set('userToken', r.authToken);
      return true;
    }
    return false;
  }

  async conta() {
    const r = await this.tv('/api/v2/user');
    return { nome: r.title || r.username || 'Conta Plex', usuario: r.username || '' };
  }

  async servidores() {
    const arr = await this.tv('/api/v2/resources?includeHttps=1&includeRelay=1&includeIPv6=0', { tempo: 20000 });
    const lista = [];
    for (const o of arr || []) {
      if (!o.provides || !o.provides.includes('server')) continue;
      lista.push({
        id: o.clientIdentifier,
        name: o.name || 'Servidor Plex',
        token: o.accessToken || this.user,
        owned: !!o.owned,
        conns: (o.connections || []).map(c => ({ uri: c.uri, local: !!c.local, relay: !!c.relay })),
      });
    }
    lista.sort((a, b) => (b.owned ? 1 : 0) - (a.owned ? 1 : 0));
    return lista;
  }

  async alcanca(uri, token, ms) {
    const t = comTempo(ms);
    try {
      const r = await fetch(uri + '/identity?X-Plex-Token=' + encodeURIComponent(token), { headers: { Accept: 'application/json' }, signal: t.signal });
      return r.ok;
    } catch { return false; } finally { t.fim(); }
  }

  /** Testa as conexões ao mesmo tempo: rede de casa primeiro, depois fora de casa, por último o relay do Plex. */
  async escolherConexao(s) {
    const https = s.conns.filter(c => c.uri && c.uri.startsWith('https://'));
    const tiers = [
      https.filter(c => c.local && !c.relay),
      https.filter(c => !c.local && !c.relay),
      https.filter(c => c.relay),
    ];
    const tenta = c => this.alcanca(c.uri, s.token, 6000).then(ok => (ok ? c : Promise.reject(new Error('não'))));
    const corridas = tiers.map(t => (t.length ? Promise.any(t.map(tenta)) : Promise.reject(new Error('vazio'))));
    corridas.forEach(p => p.catch(() => {}));
    for (const p of corridas) {
      try { return await p; } catch { /* próxima camada */ }
    }
    throw new ErroPlex('Não consegui falar com "' + s.name + '". Ele está ligado? Fora de casa, o acesso remoto do Plex precisa estar ativo.');
  }

  async conectar(s) {
    const c = await this.escolherConexao(s);
    this.srv = { id: s.id, name: s.name, token: s.token, uri: c.uri, local: c.local, relay: c.relay, conns: s.conns };
    ls.set('servidor', this.srv);
    if (this.onConexao) this.onConexao(this.srv);
    return this.srv;
  }

  /** Quando a rede muda (saiu de casa, voltou), refaz a escolha da conexão. */
  async reconectar() {
    if (!this.srv) throw new ErroPlex('Nenhum servidor escolhido.');
    if (this._reconn) return this._reconn;
    this._reconn = (async () => {
      try {
        let s = this.srv;
        try {
          const lista = await this.servidores();
          s = lista.find(x => x.id === this.srv.id) || s;
        } catch { /* sem plex.tv: tenta com as conexões guardadas */ }
        return await this.conectar(s);
      } finally { setTimeout(() => { this._reconn = null; }, 1000); }
    })();
    return this._reconn;
  }

  // ------------------------------------------------------------ servidor

  url(path, extra) {
    const sep = path.includes('?') ? '&' : '?';
    let u = this.srv.uri + path + sep + 'X-Plex-Token=' + encodeURIComponent(this.srv.token);
    if (extra) u += '&' + extra;
    return u;
  }

  async get(path, { tempo = 25000, tentar = true } = {}) {
    if (!this.srv) throw new ErroPlex('Nenhum servidor escolhido.');
    const t = comTempo(tempo);
    let r;
    try {
      r = await fetch(this.url(path), { headers: { Accept: 'application/json' }, signal: t.signal });
    } catch (e) {
      t.fim();
      if (tentar) {
        await this.reconectar();
        return this.get(path, { tempo, tentar: false });
      }
      throw new ErroPlex('O servidor não respondeu. Confira a conexão.');
    }
    t.fim();
    if (r.status === 401) throw new ErroPlex('O servidor recusou o acesso. Entre de novo.', 401);
    if (!r.ok) throw new ErroPlex('O servidor respondeu com erro ' + r.status + '.', r.status);
    const j = await r.json();
    return j.MediaContainer || {};
  }

  async secoesDeMusica() {
    const mc = await this.get('/library/sections');
    return (mc.Directory || []).filter(d => d.type === 'artist').map(d => ({ key: d.key, title: d.title }));
  }

  escolherSecao(s) { this.secao = s; ls.set('secao', s); }

  async paginado(path, cada, onProg) {
    const size = 400;
    let start = 0, total = null;
    for (;;) {
      const sep = path.includes('?') ? '&' : '?';
      const mc = await this.get(path + sep + 'X-Plex-Container-Start=' + start + '&X-Plex-Container-Size=' + size, { tempo: 40000 });
      const itens = mc.Metadata || [];
      if (total == null) total = mc.totalSize != null ? +mc.totalSize : null;
      itens.forEach(cada);
      start += itens.length;
      if (onProg) onProg(start, total);
      if (!itens.length || itens.length < size || (total != null && start >= total)) break;
    }
  }

  /** Todos os álbuns da seção de música (com o nome de ordenação do artista, como na TV). */
  async biblioteca(onProg) {
    const sec = this.secao.key;
    const artSort = new Map();
    await this.paginado('/library/sections/' + sec + '/all?type=8', o => {
      if (o.titleSort) artSort.set(String(o.ratingKey), o.titleSort);
    });
    const albuns = [];
    await this.paginado('/library/sections/' + sec + '/all?type=9', o => {
      let year = o.year || 0;
      if (!year && o.originallyAvailableAt) year = parseInt(o.originallyAvailableAt.slice(0, 4), 10) || 0;
      albuns.push({
        key: String(o.ratingKey),
        title: o.title || '',
        titleSort: o.titleSort || o.title || '',
        artist: o.parentTitle || '',
        artistKey: o.parentRatingKey ? String(o.parentRatingKey) : null,
        artistSort: (o.parentRatingKey && artSort.get(String(o.parentRatingKey))) || o.parentTitle || '',
        thumb: o.thumb || null,
        year,
        addedAt: o.addedAt || 0,
        viewCount: o.viewCount || 0,
        lastViewedAt: o.lastViewedAt || 0,
        genre: o.Genre && o.Genre[0] ? o.Genre[0].tag : null,
        leafCount: o.leafCount || 0,
      });
    }, onProg);
    return albuns;
  }

  async faixas(album) {
    const mc = await this.get('/library/metadata/' + album.key + '/children');
    return (mc.Metadata || []).map(m => {
      const media = m.Media && m.Media[0];
      const part = media && media.Part && media.Part[0];
      return {
        key: String(m.ratingKey),
        title: m.title || '',
        artist: m.originalTitle || m.grandparentTitle || album.artist,
        albumArtist: m.grandparentTitle || album.artist,
        album: m.parentTitle || album.title,
        albumKey: String(m.parentRatingKey || album.key),
        year: m.parentYear || album.year || 0,
        thumb: m.parentThumb || album.thumb || m.thumb || null,
        duration: m.duration || (part && part.duration) || 0,
        index: m.index || 0,
        disc: m.parentIndex || 1,
        part: part ? part.key : null,
        container: (part && part.container) || (media && media.container) || '',
        codec: (media && media.audioCodec) || '',
      };
    });
  }

  foto(thumb, size) {
    if (!thumb || !this.srv) return null;
    return this.url('/photo/:/transcode?width=' + size + '&height=' + size + '&minSize=1&upscale=1&url=' + encodeURIComponent(thumb));
  }

  stream(t) { return t.part ? this.url(t.part) : null; }

  /** Para formatos que o iPhone não toca (ex.: OGG, WMA, APE): o Plex converte para MP3 320 (mesma chamada do jogo da TV). */
  convertido(t, sessao) {
    const perfil = 'add-transcode-target(type=musicProfile&context=streaming&protocol=http&container=mp3&audioCodec=mp3)'
      + '+add-limitation(scope=musicCodec&scopeName=mp3&type=upperBound&name=audio.bitrate&value=320)';
    const p = this.ident(new URLSearchParams());
    p.set('path', '/library/metadata/' + t.key);
    p.set('mediaIndex', '0'); p.set('partIndex', '0'); p.set('protocol', 'http');
    p.set('directPlay', '0'); p.set('directStream', '0'); p.set('hasMDE', '1');
    p.set('musicBitrate', '320'); p.set('maxAudioBitrate', '320');
    p.set('session', sessao); p.set('X-Plex-Session-Identifier', sessao);
    p.set('X-Plex-Client-Profile-Extra', perfil);
    return this.url('/music/:/transcode/universal/start.mp3?' + p.toString());
  }

  /** Avisa o Plex do que está tocando (aparece no painel e no histórico, como na TV). */
  linhaDoTempo(t, estado, ms, sessao) {
    if (!this.srv || !t || !t.key || t.demo) return;
    const p = this.ident(new URLSearchParams());
    p.set('ratingKey', t.key); p.set('key', '/library/metadata/' + t.key);
    p.set('state', estado); p.set('time', String(Math.max(0, Math.round(ms))));
    p.set('duration', String(t.duration || 0)); p.set('type', 'music'); p.set('context', 'library'); p.set('hasMDE', '1');
    p.set('X-Plex-Session-Identifier', sessao);
    fetch(this.url('/:/timeline?' + p.toString()), { headers: { Accept: 'application/json' } }).catch(() => {});
  }

  contar(t) {
    if (!this.srv || !t || !t.key || t.demo) return;
    const p = this.ident(new URLSearchParams());
    p.set('identifier', 'com.plexapp.plugins.library'); p.set('key', t.key);
    fetch(this.url('/:/scrobble?' + p.toString()), { headers: { Accept: 'application/json' } }).catch(() => {});
  }

  sair() {
    this.user = null; this.srv = null; this.secao = null;
    ['userToken', 'servidor', 'secao'].forEach(k => ls.del(k));
  }
}
