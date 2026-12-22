// Busca do jeito que a pessoa escreve: sem acento, com erro de digitacao, por apelido e por sinonimo.
import { d, feita } from './dados.js';

/** Minusculas sem acento; cada letra continua na mesma posicao. */
export const dobra = s => !s ? '' : s.replace(/[^\x00-\x7f]/g, c => { const n = c.normalize('NFD')[0].toLowerCase(); return n < '\x80' ? n : ' '; }).toLowerCase();
const letra = c => c >= 97 && c <= 122 || c >= 48 && c <= 57;
export const NOMES_GRAU = { platina: 'Platina', ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze' };
export const LISTAS = ['animais', 'peixes', 'alvos', 'veiculos', 'armas'];
const VAZIAS = new Set('de da do das dos o a os as e em no na nos nas um uma the of para pra com que eu onde fica ficam tem meu minha ao como qual quais quero preciso achar encontrar mais perto proximo proxima proximos proximas falta faltam faltando todos todas'.split(' '));
const PERTO = new Set(['perto', 'proximo', 'proxima', 'proximos', 'proximas']), FALTA = new Set(['falta', 'faltam', 'faltando']);
let sin = [], sinIdx = new Map(), nome = null, outros, texto, vistos = new Map(), catTem = [];

export function sinonimos(s) { sin = s || []; sin.forEach((g, i) => g.forEach(w => sinIdx.set(w, i))); setTimeout(montar, 1200); }
function montar() {
  if (nome) return;
  nome = d.locais.map(m => dobra(m.nome));
  outros = d.locais.map(m => dobra(m.en + ' | ' + m.ap + ' | ' + m.regiao));
  texto = d.locais.map(m => dobra(m.texto.replace(/\\n/g, '  ')));
}

/** Som parecido (portugues e ingles): bryan = brian, velozis = velozes. */
function som(w) {
  let o = '';
  for (let i = 0; i < w.length; i++) {
    let c = w[i]; const n = w[i + 1] || '';
    if (c === 'p' && n === 'h') { o += 'f'; i++; continue; }
    if ((c === 's' || c === 'c') && n === 'h') { o += 'x'; i++; continue; }
    if (c === 'q' && n === 'u') { o += 'k'; i++; continue; }
    if (c === 'c') { o += n === 'e' || n === 'i' ? 's' : 'k'; continue; }
    if (c === 'h') continue;
    c = { y: 'i', w: 'v', z: 's', q: 'k' }[c] || c;
    if (o && o[o.length - 1] === c) continue;
    o += c;
  }
  return o.length > 3 && o.endsWith('s') ? o.slice(0, -1) : o;
}
function parecida(a, b, max) {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > max) return false;
  let v = [], p = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const c = [i]; let menor = i;
    for (let j = 1; j <= m; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], v[j - 2] + 1);
      if (c[j] < menor) menor = c[j];
    }
    if (menor > max) return false;
    v = p; p = c;
  }
  return p[m] <= max;
}
function quase(pw, t) {
  if (pw.length < 4) return false;
  const max = pw.length >= 8 ? 2 : 1;
  for (const w of t.match(/[a-z0-9]{3,}/g) || []) {
    if (w.length > pw.length + 6) continue;
    let r = vistos.get(w);
    if (r === undefined) { const s = som(w); vistos.set(w, r = s.startsWith(pw) || parecida(pw, s, max) || (pw.length >= 5 && s.length > pw.length && parecida(pw, s.slice(0, pw.length), max))); }
    if (r) return true;
  }
  return false;
}
/** 0 = palavra inteira, 1 = comeco de palavra, 2 = no meio de uma palavra, -1 = nao tem. */
function acha(t, w) {
  let melhor = -1;
  for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) {
    if (i === 0 || !letra(t.charCodeAt(i - 1))) {
      const f = i + w.length;
      if (f === t.length || !letra(t.charCodeAt(f)) || (t[f] === 's' && (f + 1 === t.length || !letra(t.charCodeAt(f + 1))))) return 0;
      melhor = 1;
    } else if (melhor < 0 && w.length >= 4) melhor = 2;
  }
  return melhor;
}
function singular(w) {
  if (w.length < 5 || !w.endsWith('s')) return null;
  if (w.endsWith('oes')) return w.slice(0, -3) + 'ao';
  if (w.endsWith('ais')) return w.slice(0, -2) + 'l';
  if (w.endsWith('res') || w.endsWith('zes')) return w.slice(0, -2);
  return w.slice(0, -1);
}
const sins = w => sinIdx.has(w) ? sin[sinIdx.get(w)] : null;
function nivel(w, sing, g, i, cat) {
  let v = acha(nome[i], w);
  if (v < 0 && sing) v = acha(nome[i], sing);
  if (v >= 0) return v;
  v = acha(outros[i], w);
  if (v >= 0) return 2 + v;
  if (catTem[cat]) return 3;
  if (g) for (const s of g) {
    if (s.length < 3 || s === w) continue;
    if (acha(nome[i], s) === 0) return 2;
    if (acha(outros[i], s) === 0) return 4;
  }
  return w.length >= 4 && acha(texto[i], w) >= 0 ? 9 : -1;
}
function bate(w, t, erro) {
  const k = acha(t, w);
  if (k === 0 || k === 1 || k === 2 && w.length >= 6) return true;  // "aviao" nao e "gaviao"
  const s = singular(w), g = sins(w);
  if (s && acha(t, s) >= 0) return true;
  if (g) for (const q of g) if (q.length >= 3 && acha(t, q) === 0) return true;
  if (!erro) return false;
  vistos.clear();
  return quase(som(w), t);
}
const todas = (w, t, erro) => w.every(p => bate(p, t, erro));
const novo = () => ({ q: '', frase: '', palavras: [], perto: false, falta: false, parecido: false, cats: [], lojas: [], itens: [], conquistas: [], cheats: [], historia: [], trilhas: [], locais: [] });
export const vazio = r => !(r.cats.length || r.lojas.length || r.itens.length || r.conquistas.length || r.cheats.length || r.historia.length || r.trilhas.length || r.locais.length);

export function procurar(q, cx, cy) {
  montar();
  const r = novo();
  r.q = q.trim();
  const tudo = dobra(r.q).split(/[^a-z0-9&+.]+/).filter(Boolean);
  if (!tudo.length) return r;
  let w = tudo.filter(p => !VAZIAS.has(p));
  if (!w.length) w = tudo; else for (const p of tudo) { r.perto = r.perto || PERTO.has(p); r.falta = r.falta || FALTA.has(p); }
  r.palavras = w;
  let ini = 0, fim = tudo.length;
  while (ini < fim && !w.includes(tudo[ini])) ini++;
  while (fim > ini && !w.includes(tudo[fim - 1])) fim--;
  r.frase = tudo.slice(ini, fim).join(' ');  // "onde fica o cofre" = "cofre"
  preenche(r, w, cx, cy, false, 0);
  if (!vazio(r) && !r.locais.length && !r.itens.length) {  // achou pouco: junta o que soa parecido
    const m = novo();
    m.palavras = w; m.frase = r.frase;
    preenche(m, w, cx, cy, true, 0);
    if (m.locais.length < 60) r.locais = m.locais;
    r.itens = m.itens;
  }
  if (vazio(r)) { r.parecido = true; preenche(r, w, cx, cy, true, 0); }
  if (vazio(r) && w.length > 1) preenche(r, w, cx, cy, true, 1);
  return r;
}
function preenche(r, w, cx, cy, erro, sobra) {
  const f = r.frase, nc = c => (c.fold.startsWith(f) ? 0 : c.fold.includes(f) ? 1 : 2) * 2 + (c.oculta ? 1 : 0);
  r.cats = d.cats.filter(c => todas(w, c.kw, erro)).sort((a, b) => nc(a) - nc(b)).map(c => c.i);
  const it = [];
  for (const k of LISTAS) for (const t of d.guia[k] || []) if (todas(w, t.fold, erro)) it.push([t, k, nota(t.nome, r)]);
  r.itens = it.sort((a, b) => a[2] - b[2]);
  r.conquistas = d.conquistas.filter(c => todas(w, dobra(c.nome + ' | ' + c.en + ' | ' + NOMES_GRAU[c.grau] + ' | trofeu conquista | ' + (c.oculta && !feita(c) ? '' : c.fazer)), erro));
  r.cheats = d.cheats.flatMap(g => g.l).filter(c => todas(w, dobra(c.nome + ' | ' + c.faz + ' | cheat trapaca codigo'), erro));
  r.lojas = d.lojas.flatMap(g => g.l).filter(l => todas(w, [dobra(l.nome + ' | ' + l.faz), ...l.cats.map(c => d.cats[c].kw)].join(' | '), erro));
  r.trilhas = d.trilhas.filter(t => todas(w, t.kw, erro));
  r.historia = d.perdiveis.filter(c => d.capitulo === 0 || c.cap <= d.capitulo).flatMap(c => c.l).filter(p => todas(w, dobra(p.nome), erro) || (!erro && w.length > 1 && todas(w, dobra(p.nome + ' | ' + p.como), false)));
  // locais
  const n = nome.length, nt = new Int32Array(n), fa = new Uint8Array(n), a = [];
  for (const p of w) {
    vistos.clear();
    const s = erro ? som(p) : null, sg = singular(p), g = sins(p);
    catTem = d.cats.map(c => bate(p, c.kw, false));
    for (let i = 0; i < n; i++) {
      if (fa[i] > sobra) continue;
      let v = nivel(p, sg, g, i, d.locais[i].cat);
      if (v < 0 && erro && (quase(s, nome[i]) || quase(s, outros[i]))) v = 5;
      if (v < 0) { fa[i]++; nt[i] += 20; } else nt[i] += v;
    }
  }
  for (let i = 0; i < n; i++) {
    const m = d.locais[i];
    if (fa[i] > sobra || (fa[i] > 0 && fa[i] >= w.length) || (d.capitulo > 0 && m.cap > d.capitulo)) continue;
    const v = 40 + nt[i] * 4 + (nome[i] === f ? -12 : nome[i].startsWith(f) ? -8 : nome[i].includes(f) ? -4 : 0) + (d.cats[m.cat].oculta ? 6 : 0) + (m.achado ? 3 : 0);
    a.push([v * 1e5 + Math.min(99999, Math.hypot(m.x - cx, m.y - cy)), i]);
  }
  r.locais = a.sort((x, y) => x[0] - y[0]).map(x => x[1]);
}
/** Quao bem um titulo bate com o que foi escrito: ordena as partes do resultado. */
export function nota(t, r) {
  t = dobra(t);
  if (t === r.frase) return 0;
  if (t.startsWith(r.frase)) return 1;
  if (acha(t, r.frase) >= 0) return 2;
  return r.palavras.every(p => bate(p, t, false)) ? 3 : 4;
}
/** O mesmo texto com as palavras procuradas em destaque (lista de pedacos: texto ou [texto]). */
export function destaca(s, r) {
  const t = dobra(s), on = new Uint8Array(t.length), o = [];
  for (const w of r.palavras) for (const p of [w, singular(w)]) {
    if (!p || p.length < 2) continue;
    for (let i = t.indexOf(p); i >= 0; i = t.indexOf(p, i + p.length)) if (!(i > 0 && letra(t.charCodeAt(i - 1)) && p.length < 4)) on.fill(1, i, i + p.length);
  }
  for (let i = 0; i < s.length;) { let j = i; while (j < s.length && on[j] === on[i]) j++; o.push(on[i] ? [s.slice(i, j)] : s.slice(i, j)); i = j; }
  return o;
}
/** Pedaco do texto onde a palavra aparece, quando ela nao esta no nome. */
export function trecho(i, r) {
  for (const w of r.palavras) {
    if (acha(nome[i], w) >= 0 || acha(outros[i], w) >= 0 || acha(d.cats[d.locais[i].cat].kw, w) >= 0) continue;
    const k = w.length < 3 ? -1 : texto[i].indexOf(w);
    if (k < 0) continue;
    const s = d.locais[i].texto.replace(/\\n/g, '  ');
    let a = Math.max(0, k - 26), b = Math.min(s.length, k + 60);
    while (a > 0 && s[a - 1] !== ' ') a--;
    while (b < s.length && s[b] !== ' ') b++;
    return destaca((a > 0 ? '…' : '') + s.slice(a, b) + (b < s.length ? '…' : ''), r);
  }
  return null;
}
