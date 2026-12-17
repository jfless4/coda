// Marca Coda: cores do manual 2.2, símbolo novo (15/12) e ícones da interface.
// O símbolo e o logotipo são os mesmos das páginas do celular da TV (PedidosPage.java).

export const COR = {
  ceu: '#1ABBF2', grafite: '#282A2D', gelo: '#F3F4F6',
  breu: '#17181B', carvao: '#383B3E', chumbo: '#55585D', cinza: '#95989D', nevoa: '#CFD1D4',
  ouro: '#E1CD20',
};

// Paleta estendida, na ordem do manual (tom / tom profundo).
export const NOMES = ['Vermelho', 'Tangerina', 'Mostarda', 'Ouro', 'Folha', 'Jade', 'Turquesa', 'Céu', 'Azul', 'Lavanda', 'Orquídea', 'Rosa'];
export const TOM = ['#ED4857', '#FA7415', '#EFA619', '#E1CD20', '#8BD96E', '#1CCC8E', '#21DEE2', '#1ABBF2', '#5A96FA', '#AD9CF3', '#C76FDB', '#E257A2'];
export const PROFUNDO = ['#5C2225', '#5A2708', '#4C3204', '#3F3904', '#214114', '#06432C', '#064142', '#053E52', '#1E3761', '#393155', '#4B2753', '#57233E'];

// Quadrantes em ordem horária a partir do superior esquerdo (como no CodaMark da TV): 0 SE, 1 SD, 2 ID, 3 IE.
// Raio externo 180; furo 24/44, meio corte da cruz 4/44, ponto 10/44.
const QS = [
  'M-16.36,-179.25A180,180 0 0 0 -179.25,-16.36L-96.81,-16.36A98.18,98.18 0 0 1 -16.36,-96.81Z',
  'M16.36,-179.25A180,180 0 0 1 179.25,-16.36L96.81,-16.36A98.18,98.18 0 0 0 16.36,-96.81Z',
  'M16.36,179.25A180,180 0 0 0 179.25,16.36L96.81,16.36A98.18,98.18 0 0 1 16.36,96.81Z',
  'M-16.36,179.25A180,180 0 0 1 -179.25,16.36L-96.81,16.36A98.18,98.18 0 0 0 -16.36,96.81Z',
];

export function simbolo(cls = '') {
  return `<svg class="simbolo ${cls}" viewBox="-180 -180 360 360" aria-hidden="true">`
    + QS.map((d, i) => `<path class="q q${i}${i === 1 ? ' aceso' : ''}" d="${d}"/>`).join('')
    + '<circle class="ponto" r="40.91"/></svg>';
}

const LETRAS = 'M615.76,502.78c-52.62-62.71-146.11-70.89-208.81-18.27-62.71,52.62-70.89,146.11-18.27,208.81,52.62,62.71,146.11,70.89,208.81,18.27,6.61-5.55,12.72-11.66,18.27-18.27l-33.12-27.78c-37.27,44.42-103.49,50.21-147.91,12.93-44.42-37.27-50.21-103.49-12.93-147.91,37.27-44.42,103.49-50.21,147.91-12.93,4.68,3.93,9.01,8.25,12.93,12.93l33.12-27.78Z M1206.98,333.73v161.81c-26.98-28.17-64.96-45.71-107.05-45.71-81.86,0-148.22,66.36-148.22,148.22s66.36,148.22,148.22,148.22c42.08,0,80.07-17.54,107.05-45.71,25.5-26.62,41.17-62.74,41.17-102.51v-264.32h-41.17ZM1099.94,703.04c-57.98,0-104.99-47-104.99-104.99s47-104.99,104.99-104.99,104.99,47,104.99,104.99-47,104.99-104.99,104.99Z M1524.83,495.54c-26.98-28.17-64.96-45.71-107.05-45.71-81.86,0-148.22,66.36-148.22,148.22s66.36,148.22,148.22,148.22c42.08,0,80.07-17.54,107.05-45.71v45.71h41.17v-148.22c0-39.78-15.67-75.89-41.17-102.51ZM1417.78,703.04c-57.98,0-104.99-47-104.99-104.99s47-104.99,104.99-104.99,104.99,47,104.99,104.99-47,104.99-104.99,104.99Z';
const LQ = [
  'M768.63,450.44A148.22,148.22 0 0 0 634.49,584.58L702.38,584.58A80.85,80.85 0 0 1 768.63,518.33Z',
  'M795.57,450.44A148.22,148.22 0 0 1 929.71,584.58L861.82,584.58A80.85,80.85 0 0 0 795.57,518.33Z',
  'M795.57,745.66A148.22,148.22 0 0 0 929.71,611.52L861.82,611.52A80.85,80.85 0 0 1 795.57,677.77Z',
  'M768.63,745.66A148.22,148.22 0 0 1 634.49,611.52L702.38,611.52A80.85,80.85 0 0 0 768.63,677.77Z',
];

export function logotipo(cls = '') {
  return `<svg class="logotipo ${cls}" viewBox="354 333.73 1212 412.54" role="img" aria-label="coda">`
    + `<path class="letras" d="${LETRAS}"/>`
    + LQ.map((d, i) => `<path class="q q${i}${i === 1 ? ' aceso' : ''}" d="${d}"/>`).join('')
    + '<circle class="ponto" cx="782.1" cy="598.05" r="33.69"/></svg>';
}

const s = (body, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${body}</svg>`;
const st = (body) => s(body, 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');

export const ICO = {
  // tocar/pausar/anterior/próxima: os mesmos desenhos da página do celular da TV
  tocar: s('<path fill="currentColor" d="M6.5 4.6v14.8a.9.9 0 0 0 1.4.75l11.2-7.4a.9.9 0 0 0 0-1.5L7.9 3.85a.9.9 0 0 0-1.4.75z"/>'),
  pausar: s('<rect fill="currentColor" x="6" y="4.5" width="4.2" height="15" rx="1.3"/><rect fill="currentColor" x="13.8" y="4.5" width="4.2" height="15" rx="1.3"/>'),
  anterior: s('<path d="M6 5v14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path fill="currentColor" d="M19 5.5v13a.8.8 0 0 1-1.2.7L8.6 12.7a.8.8 0 0 1 0-1.4l9.2-6.5a.8.8 0 0 1 1.2.7z"/>'),
  proxima: s('<path d="M18 5v14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path fill="currentColor" d="M5 5.5v13a.8.8 0 0 0 1.2.7l9.2-6.5a.8.8 0 0 0 0-1.4L6.2 4.8A.8.8 0 0 0 5 5.5z"/>'),
  aleatorio: st('<path d="M3 17h3.2c1.7 0 2.7-.7 3.6-2.1l3.4-5.8C14.1 7.7 15.1 7 16.8 7H21"/><path d="M3 7h3.2c1.7 0 2.7.7 3.6 2.1M13.4 14.9c.9 1.4 1.9 2.1 3.6 2.1H21"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
  repetir: st('<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20"/><path d="M17 3l3 3-3 3"/><path d="M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/><path d="M7 21l-3-3 3-3"/>'),
  repetirUma: st('<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20"/><path d="M17 3l3 3-3 3"/><path d="M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/><path d="M7 21l-3-3 3-3"/><path d="M11 10.6l1.5-1.1v5.3" stroke-width="1.8"/>'),
  fila: st('<path d="M4 6h11M4 12h11M4 18h7"/><path fill="currentColor" stroke="none" d="M16.5 14.6v6.8a.6.6 0 0 0 .9.5l5-3.4a.6.6 0 0 0 0-1L17.4 14a.6.6 0 0 0-.9.6z"/>'),
  baixo: st('<path d="M6 9l6 6 6-6"/>'),
  voltar: st('<path d="M15 5l-7 7 7 7"/>'),
  menu: st('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  grade: st('<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>'),
  flow: st('<rect x="8.5" y="5" width="7" height="12" rx="1"/><path d="M5.5 7.2L2.5 8.6v6.8l3 1.4M18.5 7.2l3 1.4v6.8l-3 1.4"/>'),
  ordem: st('<path d="M7 4v16M4 17l3 3 3-3M13.5 6H21M13.5 11h5.5M13.5 16h3"/>'),
  airplay: st('<path d="M6 17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-1"/><path fill="currentColor" stroke="none" d="M12 14.2l5.2 6.3a.6.6 0 0 1-.5 1H7.3a.6.6 0 0 1-.5-1z"/>'),
  fechar: st('<path d="M6 6l12 12M18 6L6 18"/>'),
  ok: st('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  setinha: st('<path d="M7 10l5 5 5-5"/>'),
  atualizar: st('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  sair: st('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>'),
  servidor: st('<rect x="3.5" y="4" width="17" height="7" rx="1.5"/><rect x="3.5" y="13" width="17" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>'),
};
