// Icones em vetor (grade 24x24), os mesmos do app do Android.
const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const raios = (n, a0, r0, r1) => Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a); return `M${(12 + c * r0).toFixed(2)} ${(12 + s * r0).toFixed(2)}L${(12 + c * r1).toFixed(2)} ${(12 + s * r1).toFixed(2)}`; }).join('');
const estrela = 'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.1 : 9.3; return (12 + Math.cos(a) * r).toFixed(2) + ' ' + (12.6 + Math.sin(a) * r).toFixed(2); }).join('L') + 'z';
const olho = 'M2.5 12Q12 3 21.5 12Q12 21 2.5 12z' + circ(12, 12, 3);
export const PINO = 'M12 21.5C7 16 5 12.8 5 9.5C5 5.6 8.1 2.5 12 2.5C15.9 2.5 19 5.6 19 9.5C19 12.8 17 16 12 21.5z' + circ(12, 9.5, 2.7);
export const CERTO = 'M5 12.5L10 17.5L19 7';
// nome: [traco, preenchido, espessura]
const G = {
  menu: ['M4 7H20M4 12H20M4 17H20'], buscar: [circ(10.5, 10.5, 6.2) + 'M15.2 15.2L20 20'], fechar: ['M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5'], volta: ['M19.5 12H5M11 6L5 12L11 18'],
  mais: ['M12 5V19M5 12H19'], menos: ['M5 12H19'], estrela: [estrela], cheia: [estrela, estrela], certo: [CERTO, '', 2.4], olho: [olho], semolho: [olho + 'M4 4L20 20'],
  baixo: ['M6.5 9.5L12 15L17.5 9.5'], cima: ['M6.5 14.5L12 9L17.5 14.5'], direita: ['M9.5 6.5L15 12L9.5 17.5'],
  alvo: [circ(12, 12, 7) + 'M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5', circ(12, 12, 2.6)], pino: ['', PINO],
  camadas: ['M12 3.5L21 8.5L12 13.5L3 8.5zM3 12.5L12 17.5L21 12.5M3 16.5L12 21.5L21 16.5'],
  mapa: ['M3.5 6.5L9 4.5L15 6.5L20.5 4.5V17.5L15 19.5L9 17.5L3.5 19.5zM9 4.5V17.5M15 6.5V19.5'], perto: [circ(12, 12, 8.5) + circ(12, 12, 4.5), circ(12, 12, 1.8)],
  rota: [circ(6, 18, 2.4) + circ(18, 6, 2.4) + 'M8.4 18H15C19 18 19 12 15 12H9C5 12 5 6 9 6H15.6'],
  trofeu: ['M7 4H17V9C17 12.5 14.8 14.5 12 14.5C9.2 14.5 7 12.5 7 9zM7 6C3.5 6 3.5 10.5 7.4 10.5M17 6C20.5 6 20.5 10.5 16.6 10.5M12 14.5V18M8 20H16L15 18H9z'],
  lua: ['M19.5 14.5C15 16.5 8.5 13 9.5 4.5C5.5 6 3.5 10 4.5 14C6 19.5 15.5 21 19.5 14.5z'], sol: [circ(12, 12, 4) + raios(8, 0, 7, 9.5)],
  filtro: ['M4 7H20M4 17H20', circ(9, 7, 3.1) + circ(15, 17, 3.1)], baixar: ['M12 4V15M7 10.5L12 15.5L17 10.5M5 20H19'], salvar: ['M12 15V4M7 8.5L12 3.5L17 8.5M5 13V20H19V13'],
  grafico: ['M5 20V13M12 20V5M19 20V10', '', 3.4], relogio: [circ(12, 12, 8.5) + 'M12 7.5V12L15.2 14'],
  inteiro: ['M4.5 9V4.5H9M15 4.5H19.5V9M19.5 15V19.5H15M9 19.5H4.5V15'], link: ['M10 6H5V19H18V14M13.5 4.5H19.5V10.5M19.5 4.5L11.5 12.5'],
  livro: ['M12 6.5C9.5 4.8 6.5 4.5 3.5 5V18.5C6.5 18 9.5 18.3 12 20C14.5 18.3 17.5 18 20.5 18.5V5C17.5 4.5 14.5 4.8 12 6.5zM12 6.5V20']
};
const NS = 'http://www.w3.org/2000/svg';
export function glifo(n, cor, tam = 22) {
  const s = document.createElementNS(NS, 'svg'), g = G[n];
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: tam, height: tam, 'aria-hidden': 'true' })) s.setAttribute(k, v);
  if (cor) s.style.color = cor;
  if (g[0]) { const p = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ d: g[0], fill: 'none', stroke: 'currentColor', 'stroke-width': g[2] || 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v); s.append(p); }
  if (g[1]) { const p = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ d: g[1], fill: 'currentColor', 'fill-rule': 'evenodd' })) p.setAttribute(k, v); s.append(p); }
  return s;
}
