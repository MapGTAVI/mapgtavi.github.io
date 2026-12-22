// O mapa: quadrados de imagem, um icone por local, rota e pino. Arrastar, pinca, toque duplo, segurar.
import { d, mostra } from './dados.js';
import { PINO, CERTO } from './desenho.js';

const O = 16384, LADO0 = 8192, Z_AQUI = 4, Z_MAX = 5, TEMA = ['day', 'night'], ROSA = '#ff2e88', LARANJA = '#ff9a3c', OURO = '#ffc83a', VERDE = '#3bd16f';
const OESTE = -10800, LESTE = 5400, SUL = -9200, NORTE = 10800;
const JUNTO = 0.28, PERTO = 0.95, POUCOS = 80;
const COND = '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif', TXT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';

const cv = document.getElementById('mapa'), g = cv.getContext('2d', { alpha: false });
let W = 0, H = 0, D = 1;                        // medidas em pontos de css; D = pixels por ponto
export const m = { cx: -3700, cy: 1200, res: 30, topo: 0, base: 0, sel: -1, areas: null, marcando: false, ouvinte: null, temVista: false };

let pedido = 0;
export function redesenha() { if (!pedido) pedido = requestAnimationFrame(quadro); }

// ================================================================== geometria
const sx = x => (x - m.cx) / m.res + W / 2, sy = y => (m.cy - y) / m.res + H / 2;
const meio = () => (m.topo + H - m.base) / 2;
const limite = r => Math.max(0.12, Math.min(26000 / Math.max(1, Math.min(W, H)), r));
function mudou() { m.cx = Math.max(OESTE, Math.min(LESTE, m.cx)); m.cy = Math.max(SUL, Math.min(NORTE, m.cy)); redesenha(); m.ouvinte.moveu(); }
function fixa(r, wx, wy, fx, fy) { m.res = limite(r); m.cx = wx - (fx - W / 2) * m.res; m.cy = wy + (fy - H / 2) * m.res; mudou(); }
export function zoom(f, fx, fy) {
  const wx = m.cx + (fx - W / 2) * m.res, wy = m.cy - (fy - H / 2) * m.res, a = Math.log(m.res), b = Math.log(limite(m.res * f));
  animar(220, t => fixa(Math.exp(a + (b - a) * t), wx, wy, fx, fy));
}
let anim = 0;
function animar(ms, passo) {
  parar();
  const t0 = performance.now(), eu = ++anim;
  const f = () => { if (eu !== anim) return; const t = Math.min(1, (performance.now() - t0) / ms); passo(1 - Math.pow(1 - t, 3)); if (t < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function parar() { anim++; }
export function voar(tx, ty, tr) {
  const x0 = m.cx, y0 = m.cy, a = Math.log(m.res), b = Math.log(limite(tr));
  animar(340, t => { m.cx = x0 + (tx - x0) * t; m.cy = y0 + (ty - y0) * t; m.res = Math.exp(a + (b - a) * t); mudou(); });
}
export const centro = () => [m.cx, m.cy - (meio() - H / 2) * m.res];
export function centrar(i, aproximar) { const l = d.locais[i], r = aproximar && m.res > 1.6 ? 0.9 : m.res; voar(l.x, l.y + (meio() - H / 2) * r, r); }
export function garantirVisivel(i) { const l = d.locais[i], x = sx(l.x), y = sy(l.y), p = 44; if (x < p || x > W - p || y < m.topo + p || y > H - m.base - p) centrar(i, false); }
export function enquadrar(x0, y0, x1, y1, suave) {
  if (!W) return;
  const v = Math.max(1, H - m.topo - m.base), k = suave ? 48 : 6, r = limite(Math.max((x1 - x0) / Math.max(1, W - k * 2), (y1 - y0) / Math.max(1, v - k * 2)));
  const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2 + (meio() - H / 2) * r;
  if (suave) voar(tx, ty, Math.max(r, 0.8)); else { m.cx = tx; m.cy = ty; m.res = r; mudou(); }
}
export const tudo = s => enquadrar(-9900, -6300, 2500, 8700, s);
export function medir() {
  W = cv.clientWidth; H = cv.clientHeight; D = Math.min(3, window.devicePixelRatio || 1);
  const w = Math.round(W * D), h = Math.round(H * D);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  if (!m.temVista && W) { m.temVista = true; tudo(false); }
  redesenha();
}

// ================================================================== quadrados do mapa
const mem = new Map(), voando = new Set(), falhou = new Map(), vazio = new Set(), todo = [null, null];
let fila = [], livres = 4;
const LIM = 26;                                 // 4 MB cada um na memoria
const chave = (t, z, x, y) => t + '/' + z + '/' + x + '/' + y;
const pega = k => { const b = mem.get(k); if (b) { mem.delete(k); mem.set(k, b); } return b; };
const endereco = (t, z, x, y) => z <= Z_AQUI ? `mapa/${TEMA[t]}/${z}/${z},${y},${x}.webp` : d.urlMapa.replaceAll('{t}', TEMA[t]).replaceAll('{z}', z).replaceAll('{y}', y).replaceAll('{x}', x);
const existe = (z, x, y) => { const q = 2 ** (4 - z), a = Math.floor(10 / q), f = v => z > 4 ? (v + 1) / q - 1 : Math.floor(v / q); return x >= a && y >= a && x <= f(51) && y <= f(49); };
export const quadrados = z => { const l = []; for (let y = 0; y < 4 << z; y++) for (let x = 0; x < 4 << z; x++) if (existe(z, x, y)) l.push([x, y]); return l; };
export { endereco };
async function imagem(u) {
  const r = await fetch(u, { mode: 'cors', credentials: 'omit' });
  if (r.status === 404) return null;
  if (!r.ok) throw 0;
  const b = await r.blob();
  if (!b.size) return null;
  return createImageBitmap(b);
}
function proximo() {
  while (livres > 0 && fila.length) {
    const [k, t, z, x, y] = fila.shift();
    if (mem.has(k) || voando.has(k)) continue;
    livres--; voando.add(k);
    imagem(endereco(t, z, x, y)).then(b => {
      if (!b) { vazio.add(k); return; }
      mem.set(k, b); falhou.delete(k);
      while (mem.size > LIM) { const v = mem.keys().next().value; mem.get(v).close?.(); mem.delete(v); }
      redesenha();
    }, () => falhou.set(k, performance.now())).finally(() => { livres++; voando.delete(k); proximo(); });
  }
}
export function carregarTodo(t) { if (todo[t] === null) { todo[t] = false; imagem(`mapa/${TEMA[t]}/todo.webp`).then(b => { todo[t] = b; redesenha(); }, () => { todo[t] = null; }); } }

function desenharMapa() {
  const t = d.noite ? 1 : 0, r = m.res / D;     // metros por pixel de verdade
  carregarTodo(t);
  const z = Math.max(0, Math.min(Z_MAX, Math.ceil(Math.log2(8 / r) - 0.75))), lado = LADO0 / 2 ** z, max = (4 << z) - 1;
  const lim = (v, a, b) => Math.max(a, Math.min(b, Math.floor(v)));
  const x0 = lim((m.cx - W / 2 * m.res + O) / lado, 0, max), x1 = lim((m.cx + W / 2 * m.res + O) / lado, 0, max), y0 = lim((O - m.cy - H / 2 * m.res) / lado, 0, max), y1 = lim((O - m.cy + H / 2 * m.res) / lado, 0, max);
  const quer = [], pedidos = new Set(), my = meio(), agora = performance.now(), R = v => Math.round(v * D) / D;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const l = R(sx(tx * lado - O)), c = R(sy(O - ty * lado)), w = R(sx((tx + 1) * lado - O)) - l, h = R(sy(O - (ty + 1) * lado)) - c, k = chave(t, z, tx, ty);
    const bm = pega(k);
    if (bm) { g.drawImage(bm, l, c, w, h); continue; }
    if (existe(z, tx, ty) && !vazio.has(k) && !voando.has(k) && !(agora - (falhou.get(k) ?? -1e9) < 10000)) quer.push([(l + w / 2 - W / 2) ** 2 + (c + h / 2 - my) ** 2, [k, t, z, tx, ty]]);
    if (z > Z_AQUI) {                            // enquanto o zoom maximo nao vem (ou sem internet), o anterior, que e daqui
      const px = tx >> 1, py = ty >> 1, pk = chave(t, Z_AQUI, px, py);
      if (existe(Z_AQUI, px, py) && !mem.has(pk) && !vazio.has(pk) && !voando.has(pk) && !pedidos.has(pk)) { pedidos.add(pk); quer.push([-1, [pk, t, Z_AQUI, px, py]]); }
    }
    let ok = false;
    for (let dz = 1; dz <= z && !ok; dz++) {
      const pb = pega(chave(t, z - dz, tx >> dz, ty >> dz));
      if (!pb) continue;
      const q = 1024 >> dz;
      g.drawImage(pb, (tx & (1 << dz) - 1) * q, (ty & (1 << dz) - 1) * q, q, q, l, c, w, h); ok = true;
    }
    if (!ok && todo[t]) { const q = todo[t].width / 4 / 2 ** z; g.drawImage(todo[t], tx * q, ty * q, q, q, l, c, w, h); }
  }
  fila = quer.sort((a, b) => a[0] - b[0]).map(q => q[1]);
  proximo();
}

// ================================================================== icones
const imgs = [], cache = new Map();
export function carregarIcones() { for (const c of d.cats) { const i = new Image(); i.onload = redesenha; i.src = c.icone; imgs[c.i] = i; } }
let ordem = null, naTela = 0, chaveG = '', filtro = 0;
let rep = [], quantos = [], dono = null;
const peso = c => c.tipo === 'c' ? c.total : c.oculta ? 20000 + c.total : 5000 + c.total;
const tamanho = r => r > 14 ? 15 : r > 8 ? 18 : r > 4.5 ? 22 : r > 2.5 ? 26 : r > 1.2 ? 29 : 32;
const icone = r => Math.max(naTela <= POUCOS ? 27 : naTela <= 260 ? 20 : 0, tamanho(r));
export function filtrou() { filtro++; redesenha(); }

/** Cada local tem o seu icone. So nao desenha o que ficaria escondido atras de outro. */
function juntar() {
  const p = Math.round(Math.log2(m.res) * 2), c = p + '/' + d.versao + '/' + filtro;
  if (c === chaveG) return;
  chaveG = c;
  if (!ordem) {
    ordem = [];
    for (const q of [...d.cats].sort((a, b) => peso(a) - peso(b))) for (let i = q.ini; i < q.fim; i++) ordem.push(i);  // os mais raros mandam
    for (const l of d.locais) if (l.dois) ordem.push(l.i);
    dono = new Int32Array(d.locais.length);
  }
  const ve = ordem.filter(i => mostra(d.locais[i])), r = 2 ** (p / 2);
  naTela = ve.length;
  const raio = icone(r) * JUNTO * r, r2 = raio * raio, gr = new Map();
  rep = []; quantos = []; dono.fill(-1);
  for (const i of ve) {
    const l = d.locais[i], gx = Math.floor(l.x / raio), gy = Math.floor(l.y / raio);
    let melhor = r2, achou = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const v = gr.get((gx + a) * 100003 + gy + b);
      if (v) for (const k of v) { const q = d.locais[rep[k]], e = (q.x - l.x) ** 2 + (q.y - l.y) ** 2; if (e < melhor) { melhor = e; achou = k; } }
    }
    if (achou >= 0) { quantos[achou]++; dono[i] = achou; continue; }
    const k = gx * 100003 + gy, n = rep.length;
    rep.push(i); quantos.push(1); dono[i] = n;
    const v = gr.get(k); if (v) v.push(n); else gr.set(k, [n]);
  }
}

const pPino = new Path2D(PINO), pCerto = new Path2D(CERTO);
function bola(c, x, y, r, cor) { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function certo(c, x, y, t, cor) { c.save(); c.translate(x - t / 2, y - t / 2); c.scale(t / 24, t / 24); c.strokeStyle = cor; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.stroke(pCerto); c.restore(); }
function pinta(c, l, x, y, h, forte) {
  if (l.fav) bola(c, x, y, h * 1.16, OURO);
  c.globalAlpha = l.achado && !forte ? 0.41 : 1;
  const b = imgs[l.cat];
  if (b.complete && b.naturalWidth) { const e = 2 * h / Math.max(b.naturalWidth, b.naturalHeight), w = b.naturalWidth * e, a = b.naturalHeight * e; c.drawImage(b, x - w / 2, y - a / 2, w, a); } else bola(c, x, y, h * 0.4, '#fff');
  c.globalAlpha = 1;
  if (l.achado) { const r = h * 0.42; bola(c, x + h * 0.72, y - h * 0.72, r, VERDE); certo(c, x + h * 0.72, y - h * 0.72, r * 1.6, '#08130c'); }
}
/** O icone ja no tamanho certo: desenhar milhares fica barato. */
function pronto(l, s) {
  const k = l.cat * 4 + (l.fav ? 1 : 0) + (l.achado ? 2 : 0) + ':' + s;
  let q = cache.get(k);
  if (q) return q;
  const b = imgs[l.cat];
  if (!b.complete || !b.naturalWidth) return null;
  q = document.createElement('canvas');
  q.width = q.height = Math.ceil(s * 1.36 * D);
  const c = q.getContext('2d');
  c.scale(D, D); c.imageSmoothingQuality = 'high';
  pinta(c, l, s * 0.68, s * 0.68, s / 2, false);
  if (cache.size > 900) cache.clear();
  cache.set(k, q);
  return q;
}
const usado = [];
function ocupa(l, t, r, b) { for (const u of usado) if (l < u[2] && r > u[0] && t < u[3] && b > u[1]) return false; if (usado.length < 220) usado.push([l, t, r, b]); return true; }
const rotulos = new Map();
function rotulo(i, cidade) {
  let q = rotulos.get(i);
  if (!q) { const n = d.locais[i].nome, t = cidade ? n.toUpperCase() : n.length > 24 ? n.slice(0, 23).trim() + '…' : n; rotulos.set(i, q = [t, g.measureText(t).width]); }
  return q;
}
const fora = (x, y, r) => x < -r || y < -r || x > W + r || y > H + r;
function escreve(t, x, y, b) { g.lineWidth = b; g.strokeStyle = 'rgba(8,5,16,.9)'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = '#fff'; g.fillText(t, x, y); }

function desenharIcones() {
  juntar();
  const r = m.res, s = icone(r), h = s / 2, ct = d.catIdx.get('city-town');
  usado.length = 0; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = rep.length - 1; k >= 0; k--) {   // os raros por ultimo, por cima
    const i = rep[k], l = d.locais[i], x = sx(l.x), y = sy(l.y);
    if (i === m.sel || fora(x, y, s) || (l.cat === ct && r > 1.4)) continue;
    const q = pronto(l, s);
    if (q) g.drawImage(q, x - s * 0.68, y - s * 0.68, s * 1.36, s * 1.36); else bola(g, x, y, h * 0.4, '#fff');
    if (quantos[k] > 1 && r <= PERTO) {
      const n = quantos[k], bx = x + h * 0.8, by = y + h * 0.8, w = n > 99 ? 11 : n > 9 ? 8.5 : 7;
      for (const [e, cor] of [[1.3, '#fff'], [0, '#1b1428']]) { g.fillStyle = cor; g.beginPath(); g.roundRect(bx - w - e, by - 7 - e, 2 * (w + e), 14 + 2 * e, 7 + e); g.fill(); }
      g.font = '700 10px ' + COND; g.fillStyle = '#fff'; g.fillText(n, bx, by + 0.5);
    }
  }
  if (naTela <= POUCOS) for (const i of rep) { const l = d.locais[i], x = sx(l.x), y = sy(l.y), k = h * 0.9; if (!fora(x, y, s) && l.cat !== ct) usado.push([x - k, y - k, x + k, y + k]); }
  if (r > 1.4) {                                // cidades: o nome por cima de tudo quando o mapa esta longe
    g.font = '700 15px ' + COND;
    for (let i = d.cats[ct].ini; i < d.cats[ct].fim; i++) {
      const l = d.locais[i], x = sx(l.x); let y = sy(l.y);
      if (fora(x, y, 80)) continue;
      const [t, w] = rotulo(i, true);
      let coube = false;
      for (let k = 0; k < 5 && !coube; k++) { const e = ((k + 1) >> 1) * 20 * (k % 2 ? 1 : -1); if ((coube = ocupa(x - w / 2, y + e - 9, x + w / 2, y + e + 9))) y += e; if (naTela > POUCOS) break; }
      if (coube) escreve(t, x, y, 3.5);
    }
  }
  if (r <= PERTO) {                             // nomes, onde couber sem tapar outro icone
    if (naTela > POUCOS) for (const i of rep) { if (usado.length >= 220) break; const l = d.locais[i], x = sx(l.x), y = sy(l.y), k = h * 0.72; if (!fora(x, y, s)) usado.push([x - k, y - k, x + k, y + k]); }
    g.font = '500 11.5px ' + TXT;
    for (let k = 0, q = 0; k < rep.length && q < 28; k++) {
      const i = rep[k], l = d.locais[i], x = sx(l.x), y = sy(l.y);
      if (i === m.sel || quantos[k] > 1 || fora(x, y, 0)) continue;
      q++;
      const [t, w] = rotulo(i, l.cat === ct && false);
      if (ocupa(x - w / 2 - 2, y + h, x + w / 2 + 2, y + h + 15)) escreve(t, x, y + h + 8, 3);
    }
  }
  if (m.sel >= 0) {
    const l = d.locais[m.sel], x = sx(l.x), y = sy(l.y);
    bola(g, x, y, s * 1.02, 'rgba(255,46,136,.33)');
    g.strokeStyle = ROSA; g.lineWidth = 3; g.beginPath(); g.arc(x, y, s * 0.8, 0, 7); g.stroke();
    pinta(g, l, x, y, h * 1.2, true);
  }
}

function quadro() {
  pedido = 0;
  if (!W || !d.locais.length) return;
  g.setTransform(D, 0, 0, D, 0, 0);
  g.fillStyle = d.noite ? '#07152c' : '#005b91'; g.fillRect(0, 0, W, H);
  desenharMapa();
  if (m.areas) for (let i = 0; i + 2 < m.areas.length; i += 3) {
    const x = sx(m.areas[i]), y = sy(m.areas[i + 1]), r = Math.max(7, m.areas[i + 2] / m.res);
    if (fora(x, y, r)) continue;
    bola(g, x, y, r, 'rgba(255,154,60,.31)'); g.strokeStyle = 'rgba(255,154,60,.94)'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  }
  if (d.rota.length > (d.pino ? 0 : 1)) {
    g.beginPath();
    if (d.pino) g.moveTo(sx(d.pino[0]), sy(d.pino[1]));
    for (const i of d.rota) g.lineTo(sx(d.locais[i].x), sy(d.locais[i].y));
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = 'rgba(18,14,28,.67)'; g.lineWidth = 7; g.stroke(); g.strokeStyle = ROSA; g.lineWidth = 3.5; g.stroke();
  }
  desenharIcones();
  const s = icone(m.res);
  d.rota.forEach((i, k) => {
    const l = d.locais[i], x = sx(l.x) - s * 0.48, y = sy(l.y) - s * 0.48;
    if (fora(x, y, 10)) return;
    bola(g, x, y, 10.9, '#fff'); bola(g, x, y, 9.5, l.achado ? VERDE : ROSA);
    if (l.achado) certo(g, x, y, 14, '#fff'); else { g.font = '700 11px ' + COND; g.fillStyle = '#fff'; g.fillText(k + 1, x, y + 0.5); }
  });
  if (d.pino) {
    const x = sx(d.pino[0]), y = sy(d.pino[1]);
    if (!fora(x, y, 40)) {
      bola(g, x, y, 4, 'rgba(0,0,0,.4)');
      for (const [t, cor] of [[43.3, '#fff'], [36.5, ROSA]]) { g.save(); g.translate(x - t / 2, y - 15.2 - t / 2); g.scale(t / 24, t / 24); g.fillStyle = cor; g.fill(pPino, 'evenodd'); g.restore(); }
      bola(g, x, y - 19, 4.75, '#fff');
    }
  }
}

// ================================================================== dedos
const dedos = new Map();
let ini = null, pinca = null, segura = 0, ultimo = 0, ux = 0, uy = 0, espera = 0, duplo = null, rastro = [];
const mundo = (x, y) => [m.cx + (x - W / 2) * m.res, m.cy - (y - H / 2) * m.res];
const marcou = (x, y) => m.ouvinte.marcou(...mundo(x, y));
const xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

cv.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  parar();
  const [x, y] = xy(e);
  dedos.set(e.pointerId, [x, y]);
  clearTimeout(segura);
  if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; ini = null; duplo = null; clearTimeout(espera); return; }
  if (dedos.size > 2) return;
  ini = { x, y, mexeu: false, longo: false };
  rastro = [[performance.now(), x, y]];
  if (performance.now() - ultimo < 300 && Math.hypot(x - ux, y - uy) < 40) { clearTimeout(espera); duplo = { x, y, y0: y, res: m.res, w: mundo(x, y), usou: false }; return; }
  segura = setTimeout(() => { if (ini && !ini.mexeu && dedos.size === 1) { ini.longo = true; navigator.vibrate?.(15); marcou(x, y); } }, 480);
});
cv.addEventListener('pointermove', e => {
  const p = dedos.get(e.pointerId);
  if (!p) return;
  const [x, y] = xy(e), dx = x - p[0], dy = y - p[1];
  p[0] = x; p[1] = y;
  if (pinca && dedos.size >= 2) {
    const [a, b] = [...dedos.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]), fx = (a[0] + b[0]) / 2, fy = (a[1] + b[1]) / 2, w = mundo(pinca.x, pinca.y);
    if (q > 0 && pinca.d > 0) fixa(m.res * pinca.d / q, w[0], w[1], fx, fy);
    pinca = { d: q, x: fx, y: fy };
    return;
  }
  if (!ini) return;
  if (duplo) { const v = y - duplo.y0; if (duplo.usou || Math.abs(v) > 6) { duplo.usou = true; fixa(duplo.res * Math.exp(-v / 110), duplo.w[0], duplo.w[1], duplo.x, duplo.y); } return; }
  if (!ini.mexeu) { if (Math.hypot(x - ini.x, y - ini.y) < 8) return; ini.mexeu = true; clearTimeout(segura); }
  if (ini.longo) return;
  m.cx -= dx * m.res; m.cy += dy * m.res; mudou();
  rastro.push([performance.now(), x, y]); if (rastro.length > 8) rastro.shift();
});
function soltou(e) {
  if (!dedos.delete(e.pointerId)) return;
  clearTimeout(segura);
  if (pinca) { if (dedos.size < 2) { pinca = null; if (dedos.size === 1) { const p = [...dedos.values()][0]; ini = { x: p[0], y: p[1], mexeu: true, longo: false }; rastro = []; } } return; }
  const i = ini, [x, y] = xy(e);
  ini = null;
  if (!i || e.type === 'pointercancel') { duplo = null; return; }
  if (duplo) { const q = duplo; duplo = null; ultimo = 0; if (!q.usou) zoom(0.45, q.x, q.y); return; }
  if (i.longo) return;
  if (!i.mexeu) {
    ultimo = performance.now(); ux = x; uy = y;
    if (m.marcando) { marcou(x, y); return; }
    clearTimeout(espera); espera = setTimeout(() => tocou(x, y), 210);
    return;
  }
  const t = performance.now(), q = rastro.find(r => t - r[0] < 90);
  if (!q || t - rastro[rastro.length - 1][0] > 60 || t - q[0] < 8) return;
  const vx = (x - q[1]) / (t - q[0]), vy = (y - q[2]) / (t - q[0]), v = Math.hypot(vx, vy);
  if (v < 0.15) return;
  const eu = ++anim, t0 = t; let ant = 0;
  const f = () => { if (eu !== anim) return; const a = performance.now() - t0, q = 325 * (1 - Math.exp(-a / 325)), p = q - ant; ant = q; m.cx -= vx * p * m.res; m.cy += vy * p * m.res; mudou(); if (v * Math.exp(-a / 325) > 0.02) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
cv.addEventListener('pointerup', soltou);
cv.addEventListener('pointercancel', soltou);
cv.addEventListener('wheel', e => { e.preventDefault(); parar(); const [x, y] = xy(e), w = mundo(x, y); fixa(m.res * Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.004), w[0], w[1], x, y); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());

function tocou(tx, ty) {
  juntar();
  let bd = Math.max(icone(m.res) * 0.62, 23) ** 2, k = -1;
  rep.forEach((i, q) => { const l = d.locais[i], e = (sx(l.x) - tx) ** 2 + (sy(l.y) - ty) ** 2; if (e < bd) { bd = e; k = q; } });
  if (d.pino && (sx(d.pino[0]) - tx) ** 2 + (sy(d.pino[1]) - 16 - ty) ** 2 < Math.min(bd, 484)) { m.ouvinte.tocouPino(); return; }
  if (k < 0) { m.ouvinte.tocouNada(); return; }
  if (quantos[k] === 1 || rep[k] === m.sel) { m.ouvinte.tocouLocal(rep[k]); return; }
  const l = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  dono.forEach((q, i) => { if (q === k) { l.push(i); const o = d.locais[i]; x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); } });
  if (m.res <= PERTO || Math.max(x1 - x0, y1 - y0) < 12) m.ouvinte.tocouGrupo(l); else m.ouvinte.tocouLocal(rep[k]);
}
