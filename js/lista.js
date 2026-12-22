// Pecas de tela: linhas, secoes, botoes, contador e paginas.
import { d, num } from './dados.js';
import { glifo } from './desenho.js';

/** Cria um elemento. Texto entra sempre como texto, nunca como html. */
export function h(tag, p, ...f) {
  const e = document.createElement(tag);
  if (p) for (const k in p) {
    const v = p[k];
    if (v == null || v === false) continue;
    if (k === 'c') e.className = v; else if (k === 'toque') e.addEventListener('click', v); else if (k === 'nome') e.setAttribute('aria-label', v);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...f.filter(x => x != null));
  return e;
}
/** Texto simples ou com partes em destaque: 'abc' ou ['ab', ['c']]. */
const texto = (e, s) => { if (Array.isArray(s)) for (const q of s) e.append(Array.isArray(q) ? h('mark', null, q[0]) : q); else e.append(s ?? ''); return e; };
const cheio = s => Array.isArray(s) ? s.length > 0 : !!s;

export const FOTO = f => f ? (f[0] === '#' ? `fotos/${f.slice(1)}.webp` : d.urlFotos + f) : '';
let velhas = new Map();                         // imagens da lista anterior: reaproveitadas, a tela nao pisca
export function imagem(src, c, alt) {
  const v = velhas.get(src);
  if (v && v.length) { const i = v.pop(); i.className = c; return i; }
  return h('img', { src, className: c, alt: alt || '', decoding: 'async', draggable: false });
}

export const botao = (s, g, forte, f) => h('button', { c: 'bot' + (forte ? ' forte' : ''), toque: f }, g ? glifo(g, null, 18) : null, h('span', null, s));
export const icone = (g, nome, f, c) => h('button', { c: 'ico ' + (c || ''), nome, toque: f }, glifo(g));
export const ficha = (s, on, f, c) => h('button', { c: 'chip' + (on ? ' on' : '') + (c ? ' ' + c : ''), toque: f, 'aria-pressed': on ? 'true' : 'false' }, s);
export const par = (l, s, c) => { l.append(h('p', { c: c || '' }, s)); };
export const botoes = (l, ...b) => { l.append(h('div', { c: 'dupla' }, ...b)); };
export const barra = (f, ok) => { const i = h('i'); i.style.width = Math.max(0, Math.min(100, f * 100)) + '%'; return h('div', { c: 'barra' + (ok ? ' ok' : '') }, i); };
const marca = (on, nome, f) => h('button', { c: 'marca' + (on ? ' on' : ''), nome, toque: e => { e.stopPropagation(); f(); } }, h('i', null, on ? glifo('certo', null, 18) : null));

export const item = (titulo, o) => ({ tipo: 0, titulo, ...o });
export const secao = (titulo, valor) => ({ tipo: 1, titulo, valor });
export const nota = titulo => ({ tipo: 2, titulo });
export const grande = (titulo, glifo, toque) => ({ tipo: 3, titulo, glifo, toque });
export const cartas = l => ({ tipo: 4, l });

export const conta = (v, un) => (un === '$' ? '$ ' : '') + num(v) + (un === '%' ? '%' : '');
/** Tirar um, digitar o numero, por mais um. */
export function contador(l, valor, meta, un, novo, pedir) {
  const um = meta >= 100000 ? 5000 : 1;
  l.append(h('div', { c: 'conta' }, h('button', { c: 'passo', nome: um > 1 ? 'Tirar 5.000' : 'Tirar um', toque: () => novo(Math.max(0, valor - um)) }, glifo('menos', null, 20)),
    h('button', { c: 'num', nome: 'Digitar o número', toque: () => pedir(valor, meta, novo) }, conta(valor, un) + '  de  ' + conta(meta, un)),
    h('button', { c: 'passo', nome: um > 1 ? 'Mais 5.000' : 'Mais um', toque: () => novo(Math.min(meta, valor + um)) }, glifo('mais', null, 20))));
}

export class Pagina {
  constructor(app, titulo, sub) {
    this.a = app; this.filas = []; this.n = 60; this.aberta = null;
    this.dir = h('span', { c: 'dir' });
    this.tit = h('h1', null, titulo);
    this.cab = h('header', { c: 'cab' + (sub ? ' sub' : '') }, sub ? icone('volta', 'Voltar', () => app.voltar()) : null, this.tit, this.dir, sub ? null : icone('buscar', 'Buscar', () => app.buscar(this.busca || 0)));
    this.topo = h('div', { c: 'ptopo' }, this.cab);
    this.antes = h('div', { c: 'antes' });
    this.corpo = h('div', { c: 'linhas' });
    this.fim = h('div', { c: 'fim' });
    this.rolo = h('div', { c: 'rolo' }, this.antes, this.corpo, this.fim);
    this.el = h('section', { c: 'pagina' }, this.topo, this.rolo);
    new IntersectionObserver(e => { if (e[0].isIntersecting) this.mais(); }, { root: this.rolo, rootMargin: '900px' }).observe(this.fim);
  }
  /** Botoes logo abaixo do titulo: um ligado por vez. */
  filtros(nomes, on, f) {
    const l = h('div', { c: 'fileira' });
    this.fil = nomes.map((n, i) => { const b = ficha(n, i === on, () => { this.liga(i); f(i); this.rolo.scrollTop = 0; }); l.append(b); return b; });
    this.topo.append(l);
    return this.fil;
  }
  liga(i) { this.fil.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); }); }
  atualizar() {
    const y = this.rolo.scrollTop, x = this.topo.lastElementChild?.scrollLeft;
    this.filas = [];
    this.antes.replaceChildren();
    this.encher();
    velhas = new Map();
    for (const i of this.corpo.querySelectorAll('img')) { const k = i.getAttribute('src'); if (i.complete) { if (velhas.has(k)) velhas.get(k).push(i); else velhas.set(k, [i]); } }
    const q = this.filas.slice(0, this.n).map(f => this.linha(f));
    velhas = new Map();
    this.corpo.replaceChildren(...q);
    this.feitas = q.length;
    this.rolo.scrollTop = y;
    if (x) this.topo.lastElementChild.scrollLeft = x;
  }
  mais() {
    if (!(this.feitas < this.filas.length)) return;
    const q = this.filas.slice(this.feitas, this.feitas + 80);
    this.corpo.append(...q.map(f => this.linha(f)));
    this.feitas += q.length; this.n = this.feitas;
  }
  /** Abre a lista ja nesta linha (vindo da busca). */
  mostrar(dado) {
    const i = this.filas.findIndex(f => f.dado === dado);
    if (i < 0) return;
    this.aberta = dado; this.n = Math.max(this.n, i + 20);
    this.atualizar();
    this.corpo.children[i].scrollIntoView({ block: 'start' });
    this.rolo.scrollTop -= 20;
  }
  alternar(f) {
    this.aberta = this.aberta === f.dado ? null : f.dado;
    this.atualizar();
    if (this.aberta != null) { const i = this.filas.findIndex(q => q.dado === f.dado); this.corpo.children[i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  linha(f) {
    if (f.tipo === 1) return h('div', { c: 'secao' }, h('h2', null, f.titulo), f.valor ? h('span', null, f.valor) : null);
    if (f.tipo === 2) return h('p', { c: 'nota' }, f.titulo);
    if (f.tipo === 3) return h('button', { c: 'bot forte largo', toque: f.toque }, f.glifo ? glifo(f.glifo, null, 20) : null, h('span', null, f.titulo));
    if (f.tipo === 4) return h('div', { c: 'cartas' }, ...f.l.map(k => h('div', { c: 'carta' + (k.tem ? ' tem' : '') }, h('div', { c: 'quadro' }, h('button', { c: 'cfoto', nome: k.nome + ', ' + k.sub, toque: k.toque }, imagem(FOTO(k.foto), '')), marca(k.tem, k.tem ? 'Você tem. Toque para desmarcar' : 'Marcar que você tem', k.aoMarcar)), h('b', null, k.nome), h('span', null, k.sub))));
    const abre = !!f.abre, on = abre && (f.sempre || this.aberta === f.dado);
    const e = h('div', { c: 'item' + (on ? ' aberto' : '') + (f.apagada ? ' apagada' : '') });
    const vis = f.foto ? imagem(FOTO(f.foto), 'foto' + (f.emPe ? ' empe' : '')) : f.icone ? imagem(f.icone, 'icone') : f.numero ? h('span', { c: 'numero' + (f.numero[1] ? ' agora' : '') }, String(f.numero[0])) : f.glifo ? h('span', { c: 'glifo' }, glifo(f.glifo[0], f.glifo[1], 24)) : null;
    const t = h('div', { c: 'txt' }, texto(h('b'), f.titulo), cheio(f.sub) ? texto(h('span', { c: f.inteiro ? 'inteiro' : '' }), f.sub) : null, f.extra ? texto(h('span', { c: 'extra' }), f.extra) : null, f.barra ? barra(...f.barra) : null);
    const v = f.valor ? h('span', { c: 'valor' }, f.valor) : null;
    if (v && f.corValor) v.style.color = f.corValor;
    const age = abre ? () => { if (!f.sempre) this.alternar(f); } : f.toque;
    const p = h(age && !f.sempre ? 'button' : 'div', { c: 'toque', toque: age, 'aria-expanded': abre && !f.sempre ? String(on) : null }, vis, t, v, f.seta ? h('span', { c: 'seta' }, glifo('direita', null, 18)) : null);
    const cima = h('div', { c: 'cima' }, p, f.maisUm ? h('button', { c: 'um', nome: 'Mais um', toque: f.maisUm }, '+1') : null, f.aoMarcar ? marca(!!f.marca, f.marca ? 'Feito. Toque para desmarcar' : 'Marcar como feito', f.aoMarcar) : null);
    e.append(cima);
    if (on) { const m = h('div', { c: 'maisinfo' }); f.abre(m); e.append(m); }
    return e;
  }
}
