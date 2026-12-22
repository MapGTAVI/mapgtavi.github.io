// Tudo que o app sabe (locais, categorias, conquistas, guia) e tudo que a pessoa marcou. Nada sai do aparelho.
import { dobra, sinonimos } from './busca.js';

const LS = 'mapa6.';
export const ler = (k, d) => { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
export const grava = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); return true; } catch (_) { return false; } };
const apaga = k => { try { localStorage.removeItem(LS + k); } catch (_) { } };
export const num = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.');
export const metros = m => m < 995 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
const separa = s => new Set(Array.isArray(s) ? s.map(String) : String(s || '').split(',').filter(Boolean));

export const d = {
  grupos: [], cats: [], catIdx: new Map(), locais: [], idx: new Map(), regioes: [], conquistas: [], conqGrupos: [], cem: [], guia: {}, cheats: [], lojas: [], perdiveis: [], trilhas: [],
  perdFeitos: new Set(), etapas: new Set(), creditos: [], cartas: [], cheatComo: '', rota: [], pino: null,
  noite: false, esconder: false, capitulo: 0, soFav: false, soCats: null, soLocais: null, versao: 0
};
let etapaDeLocal = new Map(), trocas = {};

export async function carregar() {
  const pega = async n => { const r = await fetch(n); if (!r.ok) throw new Error(n + ' ' + r.status); return r; };
  const [r, t] = await Promise.all([pega('dados/base.json').then(x => x.json()), pega('dados/locais.tsv').then(x => x.text())]);
  d.atualizado = r.atualizado.split('-').reverse().join('/');
  d.credito = r.credito; d.urlMapa = r.mapa.url; d.urlFotos = r.mapa.fotos; d.regioes = r.regioes; d.creditos = r.creditos || []; trocas = r.trocas || {};
  d.grupos = r.grupos; sinonimos(r.sinonimos);
  const gi = new Map(d.grupos.map((g, i) => [g.id, i])), seg = new Set(r.segredos);
  r.categorias.forEach((o, i) => {
    const c = { i, id: o.id, nome: o.nome, um: o.um || '', dica: o.dica || '', cem: o.cem || '', grupo: gi.get(o.grupo), tipo: o.tipo || 'l', oculta: !!o.oculta, desl: !!(o.desl || o.oculta), segredo: seg.has(o.id),
      total: 0, achados: 0, ini: 0, fim: 0, icone: o.icone ? 'dados/' + o.icone : '', visivel: true };
    c.fold = dobra(c.nome + ' ' + c.um); c.kw = c.fold + (o.a || []).map(s => ' | ' + dobra(s)).join('');
    d.catIdx.set(c.id, i); d.cats.push(c);
  });
  d.grupos.forEach((g, k) => { g.cats = d.cats.filter(c => c.grupo === k).map(c => c.i); });
  d.cartas = d.grupos[gi.get('cartas')].cats;
  for (const ln of t.split('\n')) {
    if (!ln) continue;
    const c = ln.split('\t'), i = d.locais.length;
    const m = { id: c[0], i, cat: +c[1], x: +c[2], y: +c[3], cap: +c[4], g: +c[5], ult: c[6] === '1', nome: c[7], regiao: c[8], en: c[9], texto: c[10], fatos: c[11], codigo: c[12], foto: c[13], fj: c[14] || '', ap: c[15] || '',
      achado: false, fav: false, par: -1, dois: false };
    const ct = d.cats[m.cat], til = m.id.indexOf('~');
    if (til > 0) {  // o segundo lugar da mesma carta vem depois de todas as categorias
      m.dois = true;
      const o = d.idx.get(m.id.slice(0, til));
      if (o !== undefined) { m.par = o; d.locais[o].par = i; }
    } else { if (!ct.fim) ct.ini = i; ct.fim = i + 1; }
    d.idx.set(m.id, i); d.locais.push(m);
  }
  for (const c of d.cats) c.total = c.fim - c.ini;
  const cs = a => (a || []).flatMap(s => d.catIdx.has(s) ? [d.catIdx.get(s)] : gi.has(s) ? d.grupos[gi.get(s)].cats : []);
  d.conqGrupos = r.conquistasGrupos;
  d.conquistas = r.conquistas.map(o => ({ id: o.id, nome: o.n, en: o.en || '', grau: o.grau, pontos: o.gs || 0, grupo: o.grupo, oculta: o.oculta === 1, fazer: o.fazer || '', dica: o.dica || '', meta: o.meta || 0, conta: o.conta || '', cats: cs(o.cats), valor: 0, feita: false }));
  d.cem = r.cem.map(o => ({ id: o.id, nome: o.n, meta: o.meta, peso: o.peso, grupo: o.grupo, fazer: o.fazer || '', un: o.un || '', conq: o.conq || '', cats: cs(o.cats), onde: cs(o.onde), mult: Math.max(1, o.mult || 1), valor: 0, base: 0 }));
  for (const k in r.guia) d.guia[k] = r.guia[k].map(o => ({ id: o.id, nome: o.n, en: o.en || '', texto: o.d || '', foto: o.p || '', tipo: o.tp || '', areas: o.ar || [], fold: dobra(o.n + ' | ' + (o.en || '') + ' | ' + (o.tp || '') + ' | ' + (o.b || '')), tem: false }));
  d.lojas = r.lojasGuia.map(g => ({ nome: g[0], l: g[1].map(l => ({ nome: l[0], faz: l[1], cats: cs(l[2]) })).filter(l => l.cats.length) }));
  d.cheatComo = r.cheats.como;
  d.cheats = r.cheats.grupos.map(g => ({ nome: g.nome, l: g.cheats.map(c => ({ nome: c[0], codigo: c[1], libera: c[2] || '', faz: c[3] || '' })) }));
  d.perdiveis = r.perdiveis.capitulos.map(o => ({ cap: o.cap || 0, titulo: o.titulo || '', semVolta: o.sem_volta || '', antes: o.antes || '', l: o.itens.map((s, k) => ({ nome: s[0], quando: s[1] || '', como: s[2] || '', onde: s[3] || '', chave: (o.cap || 0) * 100 + k })) }));
  lerEstado();
  for (const o of r.trilhas) {
    const q = { id: o.id, nome: o.n, en: o.en || '', premio: o.s || '', cap: o.cap || 0 };
    q.p = o.p.map((p, j) => {
      const e = { de: q, t: p.t, d: p.d || '', chave: q.id + ':' + j, um: p.n === 'um', l: (p.l || []).map(s => d.idx.get(s)).filter(i => i !== undefined), solta: false };
      e.n = e.um ? 1 : +p.n || 0;
      e.quer = e.um ? 1 : e.n > 0 ? e.n : e.l.length;
      for (const i of e.l) if (etapaDeLocal.has(i) || d.cats[d.locais[i].cat].tipo === 'l') e.solta = true; else etapaDeLocal.set(i, e);
      return e;
    });
    q.kw = dobra([q.nome, q.en, q.premio, o.a || '', 'missao secreta passo a passo', ...q.p.map(e => e.t)].join(' | '));
    d.trilhas.push(q);
  }
  copiaDoDia();
}

// ================================================================== o que a pessoa marcou
// a lista da historia mudou: cada marca do site antigo vai para o item novo que pede a mesma coisa
const TROCA = '0>0 101+114>102 102>105 103+104>107 106>106 108>100 112>101 113>103 115>108 117>104 201>201 202>202 203>203 204>200 206>204 300>300 301>302 302>304 303>305 304>301 400>400 401>402 501>500'.split(' ');

function lerEstado() {
  if (ler('encontrados', null) && !ler('site2', null)) grava('site2', { encontrados: ler('encontrados', []), favoritos: ler('favoritos', []) });  // as marcas do site antigo, como estavam
  aplicar(separa(ler('encontrados', [])), separa(ler('favoritos', [])));
  const lig = separa(ler('ligadas', [])), des = separa(ler('desligadas', []));
  for (const c of d.cats) c.visivel = c.desl ? lig.has(c.id) : !des.has(c.id);
  d.noite = !!ler('noite', false); d.esconder = !!ler('esconder', ler('esconderAchados', false)); d.capitulo = Math.min(5, Math.max(0, ler('capitulo', 0) | 0));
  const p2 = ler('perdiveis2', null);
  if (p2) d.perdFeitos = new Set(p2);
  else {
    const a = new Set(ler('perdiveis', []));
    for (const t of TROCA) { const [de, para] = t.split('>'); if (de.split('+').every(x => a.has(+x))) d.perdFeitos.add(+para); }
    salvarPerdiveis();
  }
  d.etapas = separa(ler('etapas', []));
  lerJson(ler('progresso', {}));
  for (const id of ler('rota', [])) { const i = d.idx.get(d.idx.has(id) ? id : trocas[id]); if (i !== undefined && !d.rota.includes(i)) d.rota.push(i); }
  const p = ler('pino', null);
  if (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) d.pino = p;
}

function aplicar(ach, fav) {
  for (const v in trocas) { if (ach.has(v)) ach.add(trocas[v]); if (fav.has(v)) fav.add(trocas[v]); }
  for (const c of d.cats) c.achados = 0;
  for (const m of d.locais) {
    m.fav = fav.has(m.id);
    m.achado = ach.has(m.dois ? m.id.slice(0, m.id.indexOf('~')) : m.id);
    if (m.achado && !m.dois) d.cats[m.cat].achados++;
  }
  d.versao++;
}

function lerJson(o) {
  const a = o.conquistas || {}, b = o.cem || {}, it = separa(o.itens), q = o.base;
  for (const c of d.conquistas) { const v = a[c.id]; c.valor = v ? +v[0] || 0 : 0; c.feita = !!v && v[1] === 1; }
  for (const k in d.guia) for (const t of d.guia[k]) t.tem = it.has(t.id);
  for (const l of d.cem) { l.valor = +b[l.id] || 0; l.base = l.valor === 0 ? 0 : !q ? Math.max(0, automatico(l)) : +q[l.id] || 0; }
  ligarConquistas();
}

function gravaJson() {
  const o = { conquistas: {}, cem: {}, base: {}, itens: '' }, s = [];
  for (const c of d.conquistas) if (c.valor > 0 || c.feita) o.conquistas[c.id] = [c.valor, c.feita ? 1 : 0];
  for (const l of d.cem) if (l.valor > 0) { o.cem[l.id] = l.valor; if (l.base > 0) o.base[l.id] = l.base; }
  for (const k in d.guia) for (const t of d.guia[k]) if (t.tem) s.push(t.id);
  o.itens = s.join(',');
  return o;
}

const ids = f => d.locais.filter(f).map(m => m.id);
export const salvarProgresso = () => grava('progresso', gravaJson());
export function salvarMarcas() { d.versao++; grava('favoritos', ids(m => m.fav)); grava('encontrados', ids(m => m.achado)); }
export const salvarRota = () => grava('rota', d.rota.map(i => d.locais[i].id));
const salvarPerdiveis = () => grava('perdiveis2', [...d.perdFeitos]);
const salvarEtapas = () => grava('etapas', [...d.etapas]);
export function salvarFiltros() {
  grava('ligadas', d.cats.filter(c => c.desl && c.visivel).map(c => c.id)); grava('desligadas', d.cats.filter(c => !c.desl && !c.visivel).map(c => c.id));
  grava('noite', d.noite); grava('esconder', d.esconder); grava('capitulo', d.capitulo);
}
export function porPino(p) { d.pino = p; grava('pino', p); }
export function perdivel(k) { if (!d.perdFeitos.delete(k)) d.perdFeitos.add(k); salvarPerdiveis(); }

export function achou(i, v) {
  const m = d.locais[i];
  if (m.achado === v) return;
  m.achado = v;
  if (m.par >= 0) d.locais[m.par].achado = v;
  d.cats[m.cat].achados += v ? 1 : -1;
  salvarMarcas();
}
export const recentes = () => ler('buscas', []);
export function lembrar(q) {
  q = q.trim();
  if (q.length < 2) return;
  grava('buscas', [q, ...recentes().filter(s => s.toLowerCase() !== q.toLowerCase())].slice(0, 8));
}
export const esquecerBuscas = () => apaga('buscas');

// ------------------------------------------------------------------ missoes secretas passo a passo
export const etapaDe = i => etapaDeLocal.get(d.locais[i].dois ? d.locais[i].par : i);
export const achados = e => e.l.filter(i => d.locais[i].achado).length;
const pelosLocais = e => !e.solta && e.l.length > 0 && achados(e) >= e.quer;
export const pronta = e => d.etapas.has(e.chave) || pelosLocais(e);
export const feitas = t => t.p.filter(pronta).length;
/** A etapa de agora: a seguinte a ultima feita. -1 = terminou. */
export function atual(t) {
  let u = -1;
  t.p.forEach((e, i) => { if (pronta(e)) u = i; });
  return u + 1 < t.p.length ? u + 1 : t.p.findIndex(e => !pronta(e));
}
export const podeDesmarcar = e => e.um || e.l.length <= 1 || !pelosLocais(e);
export function etapa(e, v) {
  const m = [];
  if (v) d.etapas.add(e.chave); else d.etapas.delete(e.chave);
  if (!e.solta && (e.um || e.l.length === 1)) for (const i of e.l) if (d.locais[i].achado !== v) { achou(i, v); m.push(i); }
  salvarEtapas();
  return m;
}
export function desfazEtapa(e, v, m) { if (v) d.etapas.add(e.chave); else d.etapas.delete(e.chave); for (const i of m) achou(i, v); salvarEtapas(); }
export function trilhaToda(t, v) { for (const e of t.p) { etapa(e, v); if (!v && !e.solta) for (const i of e.l) achou(i, false); } }
export const guardaTrilha = t => ({ e: t.p.map(e => [e.chave, d.etapas.has(e.chave)]), l: t.p.flatMap(e => e.l.map(i => [i, d.locais[i].achado])) });
export function voltaTrilha(g) { for (const [i, v] of g.l) achou(i, v); for (const [k, v] of g.e) if (v) d.etapas.add(k); else d.etapas.delete(k); salvarEtapas(); }

// ------------------------------------------------------------------ copias de seguranca (mesmo arquivo do PC e do Android)
export function copia() {
  return JSON.stringify({ app: 'mapa-gta-vi', versao: 2, encontrados: ids(m => m.achado).join(','), favoritos: ids(m => m.fav).join(','), perdiveis: [...d.perdFeitos].join(','), etapas: [...d.etapas].join(','), ...gravaJson() }, null, 1);
}
/** Junta uma copia ao que ja esta marcado (nada e desmarcado). Devolve quantos locais ela tinha, ou -1. */
export function restaurar(s) {
  let o;
  try { o = JSON.parse(s); } catch (_) { return -1; }
  if (!o || o.app !== 'mapa-gta-vi') return -1;
  const a = separa(o.encontrados), f = separa(o.favoritos), n = a.size;
  for (const m of d.locais) { if (m.achado) a.add(m.id); if (m.fav) f.add(m.id); }
  aplicar(a, f);
  const c = o.conquistas || {}, l = o.cem || {}, it = separa(o.itens);
  for (const k of d.conquistas) { const v = c[k.id]; if (Array.isArray(v)) { k.valor = Math.max(k.valor, +v[0] || 0); k.feita = k.feita || v[1] === 1; } }
  for (const k in d.guia) for (const t of d.guia[k]) t.tem = t.tem || it.has(t.id);
  for (const k of d.cem) { const v = +l[k.id] || 0, b = !o.base ? Math.max(0, automatico(k)) : +o.base[k.id] || 0; if (v - b > k.valor - k.base) { k.valor = v; k.base = b; } }
  ligarConquistas();
  for (const k of separa(o.perdiveis)) if (Number.isFinite(+k)) d.perdFeitos.add(+k);
  for (const k of separa(o.etapas)) d.etapas.add(k);
  salvarEtapas(); salvarPerdiveis(); salvarMarcas(); salvarProgresso();
  return n;
}
function copiaDoDia() {  // uma por dia, as 7 ultimas
  const t = new Date(), k = `copia.${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  if (ler(k, null) != null) return;
  const l = copias();
  while (l.length > 6) apaga('copia.' + l.pop());
  if (!grava(k, copia()) && l.length) { apaga('copia.' + l.pop()); grava(k, copia()); }
}
export function copias() {
  const l = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LS + 'copia.')) l.push(k.slice(LS.length + 6)); } } catch (_) { }
  return l.sort().reverse();
}
export const lerCopia = n => ler('copia.' + n, '');

// ================================================================== contas
export const doPino = m => d.pino ? Math.hypot(m.x - d.pino[0], m.y - d.pino[1]) : -1;
export const longe = m => d.pino ? metros(doPino(m)) : '';
export const lugar = m => m.regiao || (m.g >= 0 && m.g < d.regioes.length ? 'Mar, perto do ' + d.regioes[m.g] : '');
export const tipoDe = c => c.um || c.nome;
const igual = (a, b) => a.toLowerCase() === b.toLowerCase();
export function tipoLugar(m) { const t = tipoDe(d.cats[m.cat]), l = lugar(m); return igual(t, m.nome) ? l : t + (l ? '  ·  ' + l : ''); }
/** Foto tirada do jogo: cartas, armas unicas e carros especiais. */
export function fotoJogo(i) { const c = d.cats[d.locais[i].cat].id; return c.startsWith('card-') || c === 'unique-weapon' || c.endsWith('-vehicle') || c.startsWith('vehicle-request') || c === 'wyman-car' ? d.locais[i].fj : ''; }

export function mostra(m) {
  if (d.soLocais) return d.soLocais.has(m.i);
  if (d.capitulo > 0 && m.cap > d.capitulo) return false;
  if (d.soFav) return m.fav;
  if (d.soCats) return d.soCats.has(m.cat) && !(d.esconder && m.achado);
  return d.cats[m.cat].visivel && !(d.esconder && m.achado);
}
const soma = cs => cs.reduce((n, c) => n + d.cats[c].achados, 0);
export const conjuntos = () => d.cartas.filter(c => d.cats[c].achados >= d.cats[c].total).length;
export const tem = k => (d.guia[k] || []).filter(t => t.tem).length;
function titulo(m) { let t = dobra(m.nome); for (const c of [' - ', ' (', ' #']) { const k = t.indexOf(c); if (k > 2) t = t.slice(0, k); } return t.trim(); }

/** O que foi marcado, um por um, para esta parte dos 100% (-1: nao ha o que marcar). */
export function automatico(l) {
  if (l.id === 'cartas') return conjuntos();
  if (l.id === 'veiculos' || l.id === 'armas' || l.id === 'animais') return tem(l.id);
  if (l.id === 'leitura') {  // o mesmo titulo em dois lugares vale uma vez
    const t = new Set();
    for (const c of l.cats) for (let i = d.cats[c].ini; i < d.cats[c].fim; i++) if (d.locais[i].achado) t.add(titulo(d.locais[i]));
    return t.size;
  }
  return l.cats.length ? soma(l.cats) * l.mult : -1;
}
export const linha = id => d.cem.find(l => l.id === id);
export const linhaDe = c => d.cem.find(l => l.conq === c.id);
const conquistaDe = l => l.conq ? d.conquistas.find(c => c.id === l.conq) : null;
/** Numero sem o teto: o que esta marcado mais o que a pessoa disse que ja tinha feito sem marcar quais. */
function bruto(l) {
  const a = Math.max(0, automatico(l)), v = Math.max(a, l.valor + a - l.base), c = conquistaDe(l);
  return c && c.feita ? Math.max(v, c.meta) : v;
}
export const valor = l => Math.min(l.meta, bruto(l));
export const soltos = l => { const a = automatico(l); return a < 0 ? 0 : Math.max(0, bruto(l) - a); };
export function define(l, v) { l.valor = Math.max(0, v); l.base = Math.max(0, automatico(l)); salvarProgresso(); }
function ligarConquistas() {
  for (const l of d.cem) {
    const c = conquistaDe(l);
    if (!c || c.valor <= 0) continue;
    if (c.valor > bruto(l)) { l.valor = c.valor; l.base = Math.max(0, automatico(l)); }
    c.valor = 0;
  }
}
export function faltam(l) {
  const r = [];
  for (const c of l.cats) for (let i = d.cats[c].ini; i < d.cats[c].fim; i++) if (!d.locais[i].achado && !(d.capitulo > 0 && d.locais[i].cap > d.capitulo)) r.push(i);
  return r;
}
export const faltamCem = () => [...new Set(d.cem.filter(l => valor(l) < l.meta).flatMap(faltam))].sort((a, b) => a - b);
export const doMaisPerto = l => d.pino ? l.sort((x, y) => doPino(d.locais[x]) - doPino(d.locais[y])) : l;
export const maisPerto = (l, n) => doMaisPerto([...l]).slice(0, n);
export const somaCem = () => d.cem.reduce((t, l) => t + l.peso * valor(l) / l.meta, 0);
/** O total que o proprio jogo registrou, se passar da soma das partes. */
export function porcento() { let t = somaCem(); for (const c of d.conquistas) if (c.id === 'cem') t = Math.max(t, c.feita ? 100 : c.valor); return t; }
export const feita = c => c.feita || (c.meta > 0 && c.conta !== '' && valorC(c) >= c.meta);
export function valorC(c) {
  if (c.feita) return c.meta;
  let v = c.valor;
  const k = linhaDe(c);
  if (k) return Math.min(c.meta, bruto(k));
  if (c.conta === 'cats') v = Math.max(v, soma(c.cats));
  else if (c.conta === 'conjuntos') v = Math.max(v, conjuntos());
  else if (c.conta === 'cem') v = Math.max(v, Math.floor(porcento()));
  else if (c.conta === 'outras') v = d.conquistas.filter(o => o !== c && feita(o)).length;
  return Math.min(v, c.meta);
}
/** O que falta de mais perto a partir de (x, y). */
export function perto(x, y, max, soCat) {
  const r = [];
  for (const m of d.locais) {
    if (m.achado || (soCat >= 0 ? m.cat !== soCat : !mostra(m))) continue;
    const c = d.cats[m.cat];
    if (soCat < 0 && !d.soCats && !d.soLocais && c.tipo === 'l' && !m.fav && !c.segredo) continue;
    r.push([Math.hypot(m.x - x, m.y - y), m.i]);
  }
  return r.sort((a, b) => a[0] - b[0]).slice(0, max).map(q => q[1]);
}
/** Ordem mais curta saindo de (sx, sy): vizinho mais perto e depois trocas de trecho. */
export function ordenarRota(sx, sy) {
  const n = d.rota.length, falta = [...d.rota], o = [];
  if (n < 2) return;
  let x = sx, y = sy;
  while (falta.length) {
    let b = 0, bd = 1e18;
    falta.forEach((i, k) => { const e = Math.hypot(d.locais[i].x - x, d.locais[i].y - y); if (e < bd) { bd = e; b = k; } });
    const i = falta.splice(b, 1)[0];
    o.push(i); x = d.locais[i].x; y = d.locais[i].y;
  }
  const p = k => k < 0 ? [sx, sy] : [d.locais[o[k]].x, d.locais[o[k]].y], dd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let v = 0, m = true; v < 40 && m; v++) {
    m = false;
    for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) {
      const a = dd(p(i - 1), p(i)) + (j + 1 < n ? dd(p(j), p(j + 1)) : 0), b = dd(p(i - 1), p(j)) + (j + 1 < n ? dd(p(i), p(j + 1)) : 0);
      if (b + 0.01 < a) { o.splice(i, j - i + 1, ...o.slice(i, j + 1).reverse()); m = true; }
    }
  }
  d.rota = o;
  salvarRota();
}
