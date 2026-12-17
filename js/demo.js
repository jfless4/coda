// Modo demonstração: álbuns e artistas inventados, capas desenhadas na hora (nada de capa real) e um relógio
// no lugar do áudio. Serve para ver o app no celular antes de ligar o Plex.

const ARTISTAS = ['Lia Moreno', 'Os Faróis', 'Clara Venâncio', 'Bruma', 'Teo Sampaio', 'Quarteto Avenida', 'Nina Sol', 'Maré Baixa',
  'Rui Albuquerque', 'Delta Sul', 'Helena Prado', 'Vento Norte', 'Ana Lis', 'Casa Amarela', 'Jonas Reis', 'Orquestra do Bairro'];
const TITULOS = ['Maré Alta', 'Luz de Inverno', 'Cidade Acesa', 'Rádio Antigo', 'Depois da Chuva', 'Varanda', 'Primeira Hora',
  'Sal e Areia', 'Tarde em Lisboa', 'Estrada Longa', 'Neon', 'Quintal', 'Ponto Final', 'Correnteza', 'Céu de Agosto', 'Fim de Festa',
  'Linha do Horizonte', 'Sétimo Andar', 'Fogo Brando', 'Janela Aberta', 'Noite Clara', 'Ladeira', 'Pequenas Coisas', 'Vinte e Poucos',
  'Laranjeira', 'Domingo Lento', 'Holofote', 'Bússola', 'Mar de Dentro', 'Último Bonde', 'Aquarela Azul', 'Atlântico',
  'Feira Livre', 'Meia-Noite', 'Ventania', 'Avesso'];
const FAIXAS = ['Abertura', 'Leve', 'Passo a passo', 'Fim de tarde', 'Nossa rua', 'Sem pressa', 'Volta', 'Outra vez', 'Silêncio',
  'Canção do porto', 'Lá fora', 'Quase', 'Recado', 'Madrugada', 'Seu nome', 'Barco', 'Paralelo', 'Ruído bom', 'Interlúdio', 'Coda',
  'Brilho', 'Horizonte', 'Ponte', 'Calmaria', 'Alvorada', 'Retrato', 'Desvio', 'Refrão'];
const GENEROS = ['MPB', 'Pop/Rock', 'Jazz', 'Eletrônica', 'Soul', 'Indie', 'Samba', 'R&B'];
// Cores de capa de propósito fora da paleta também (marrom, salmão, verde-musgo), para ver a cor cair na família certa.
const FUNDOS = ['#E8533F', '#F28C28', '#F2C230', '#2E6FD8', '#1F9E77', '#7A4FB8', '#E06C9F', '#F4EFE6', '#141414', '#7B5236',
  '#F2747C', '#5E6B3A', '#20B7C9', '#C93B4B', '#9AA0A6', '#0E2A47', '#E7D7B8', '#3A3A3A'];

function rnd(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

const capas = new Map();

function desenhar(i) {
  const r = rnd(i * 7919 + 13);
  const S = 600, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cor = () => FUNDOS[Math.floor(r() * FUNDOS.length)];
  const fundo = FUNDOS[i % FUNDOS.length];
  g.fillStyle = fundo; g.fillRect(0, 0, S, S);
  const estilo = i % 6;
  if (estilo === 0) {
    g.fillStyle = cor(); g.beginPath(); g.arc(S * (0.3 + r() * 0.4), S * (0.35 + r() * 0.3), S * (0.18 + r() * 0.16), 0, 7); g.fill();
  } else if (estilo === 1) {
    for (let k = 0; k < 5; k++) { g.fillStyle = cor(); g.fillRect(0, S * (0.5 + k * 0.1), S, S * 0.06); }
  } else if (estilo === 2) {
    const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, fundo); gr.addColorStop(1, cor());
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2;
    for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(0, k * 44); g.lineTo(S, k * 44 + 80); g.stroke(); }
  } else if (estilo === 3) {
    g.fillStyle = cor(); g.fillRect(S * 0.18, S * 0.18, S * 0.64, S * 0.64);
    g.fillStyle = fundo; g.beginPath(); g.arc(S / 2, S / 2, S * 0.12, 0, 7); g.fill();
  } else if (estilo === 4) {
    g.strokeStyle = cor(); g.lineWidth = S * 0.05;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.28, 0, 7); g.stroke();
  } else {
    const n = 4;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (r() < 0.45) { g.fillStyle = cor(); g.fillRect(x * S / n + 6, y * S / n + 6, S / n - 12, S / n - 12); }
    }
  }
  return c.toDataURL('image/jpeg', 0.86);
}

export function capaDemo(i) {
  if (!capas.has(i)) capas.set(i, desenhar(i));
  return capas.get(i);
}

export function albunsDemo() {
  const r = rnd(2026);
  const agora = Math.floor(Date.now() / 1000);
  return TITULOS.map((t, i) => {
    const artist = ARTISTAS[(i * 5 + 3) % ARTISTAS.length];
    return {
      key: 'demo-' + i, title: t, titleSort: t, artist, artistKey: 'da' + artist, artistSort: artist,
      thumb: 'demo:' + i, year: 1968 + Math.floor(r() * 57), addedAt: agora - Math.floor(r() * 3e7),
      viewCount: Math.floor(r() * 40), genre: GENEROS[i % GENEROS.length], leafCount: 0, demo: i,
    };
  });
}

export function faixasDemo(album) {
  const r = rnd(album.demo * 31 + 7);
  const n = 7 + Math.floor(r() * 5);
  const usadas = new Set();
  const out = [];
  for (let k = 0; k < n; k++) {
    let nome;
    do { nome = FAIXAS[Math.floor(r() * FAIXAS.length)]; } while (usadas.has(nome));
    usadas.add(nome);
    out.push({
      key: album.key + '-' + k, title: nome, artist: album.artist, albumArtist: album.artist, album: album.title,
      albumKey: album.key, year: album.year, thumb: album.thumb, duration: (150 + Math.floor(r() * 180)) * 1000,
      index: k + 1, disc: 1, part: null, demo: true, capa: capaDemo(album.demo),
    });
  }
  return out;
}
