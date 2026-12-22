// Junta tudo: mapa, ficha do local, abas, avisos e janelas.
import * as D from './dados.js';
import { d, num } from './dados.js';
import * as M from './mapa.js';
import { h, icone, ficha, botao, par, imagem, FOTO } from './lista.js';
import { glifo } from './desenho.js';
import * as P from './paginas.js';

const raiz = document.getElementById('app'), m = M.m;
const ABAS = [['Mapa', 'mapa'], ['Progresso', 'grafico'], ['Conquistas', 'trofeu'], ['Guia', 'livro']];
const a = { instalado: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, convite: null };
let aba = 0, pilha = [], raizes = [], escondidas = false, recorte = null, chip = -1, depoisDoPino = null, tampa = null, e = {};

// ================================================================== montagem
function montar() {
  const q = (g, nome, f, c) => icone(g, nome, f, 'vidro ' + (c || ''));
  e.filtro = q('filtro', 'Escolher o que aparece no mapa', () => a.abrir(new P.Filtros(a)));
  e.chips = h('div', { c: 'fileira' }, ...['★ Favoritos', ...d.grupos.map(g => g.nome)].map((s, k) => ficha(s, false, () => tocouChip(k))));
  e.volta = icone('volta', 'Voltar para a tela anterior', () => a.voltar());
  e.faixaTxt = h('span');
  e.faixa = h('div', { c: 'faixa vidro' }, e.volta, e.faixaTxt, icone('fechar', 'Mostrar tudo de novo', () => { m.marcando = false; depoisDoPino = null; limpar(); largar(); }));
  e.topo = h('div', { id: 'topo' }, h('div', { c: 'l1' }, h('button', { c: 'procura vidro', toque: () => a.buscar(0) }, glifo('buscar', null, 21), h('span', null, 'Buscar lugar, arma, carro, cheat…')), e.filtro), e.chips, e.faixa);
  e.noite = q('lua', 'Trocar dia e noite', () => { d.noite = !d.noite; D.salvarFiltros(); pintar(); M.redesenha(); });
  e.lados = h('div', { id: 'lados' }, e.noite, q('inteiro', 'Ver o mapa inteiro', () => { a.fecharFicha(); M.tudo(true); }),
    q('pino', 'Meu pino: onde eu estou', () => { if (!d.pino) a.colocarPino(); else { a.fecharFicha(); M.voar(d.pino[0], d.pino[1], Math.min(m.res, 2.2)); tocouPino(); } }), q('perto', 'O que falta perto de mim', perto));
  e.credito = h('a', { id: 'credito', href: 'https://github.com/fbritoferreira/gta6', target: '_blank', rel: 'noopener noreferrer' }, 'Mapa e locais: Open GTA 6 Map (fbritoferreira), CC BY 4.0, com alterações');
  e.rotaTxt = h('span');
  e.rota = h('div', { id: 'rota', c: 'vidro' }, h('button', { toque: () => a.abrir(new P.Rota(a)) }, glifo('rota', '#ff2e88', 20), e.rotaTxt), h('button', { c: 'prox', toque: proxima }, 'Próxima'));
  e.ficha = h('div', { id: 'ficha', hidden: true });
  e.telas = h('div', { id: 'telas', hidden: true });
  e.aba = ABAS.map(([n, g], k) => h('button', { toque: () => a.aba(k) }, glifo(g, null, 23), h('span', null, n)));
  e.nav = h('nav', null, ...e.aba);
  e.recado = h('div', { id: 'recado', hidden: true, role: 'status' });
  e.arquivo = h('input', { type: 'file', hidden: true, onchange: () => { const f = e.arquivo.files[0]; e.arquivo.value = ''; if (f && f.size < 2e7) f.text().then(a.trazer, () => a.aviso('Não deu para usar este arquivo')); } });
  raiz.append(e.credito, e.topo, e.lados, e.rota, e.ficha, e.telas, e.nav, e.recado, e.arquivo);
  puxar();
}
const emTela = () => !e.telas.hidden, fichaI = () => m.sel;

function pintar() {
  const n = emTela() ? aba : 0;
  e.aba.forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-current', i === n ? 'page' : 'false'); });
  const volta = escondidas || m.marcando, tem = recorte != null || volta;
  e.faixa.hidden = !tem; e.chips.hidden = tem; e.volta.hidden = !volta;
  e.faixaTxt.textContent = m.marcando ? 'Toque no mapa onde você está' : recorte ?? 'Voltar para a lista';
  e.faixa.classList.toggle('sol', m.marcando);
  [...e.chips.children].forEach((b, i) => { b.classList.toggle('on', i === chip); b.setAttribute('aria-pressed', String(i === chip)); });
  e.filtro.classList.toggle('mexido', d.esconder || d.capitulo > 0 || d.cats.some(c => c.visivel === c.desl));
  e.noite.replaceChildren(glifo(d.noite ? 'sol' : 'lua'));
  const fez = d.rota.filter(i => d.locais[i].achado).length, r = d.rota.length;
  e.rota.hidden = !r || fichaI() >= 0;
  e.rotaTxt.textContent = 'Rota: ' + (fez ? fez + ' de ' + r : r + (r === 1 ? ' parada' : ' paradas'));
  e.credito.hidden = !e.rota.hidden;
}
function medirMapa() {
  m.topo = e.topo.offsetTop + 104;
  m.base = e.nav.offsetHeight + (fichaI() >= 0 && innerWidth < 900 ? e.ficha.offsetHeight : 0);
}
/** O teclado do iPhone cobre a pagina: a altura util e a da janela visivel. */
function arrumar() {
  const v = window.visualViewport, alto = v && v.scale === 1 ? v.height : innerHeight, tecla = innerHeight - alto > 120;
  raiz.style.height = tecla ? alto + 'px' : '';
  raiz.style.transform = tecla && v.offsetTop ? `translateY(${v.offsetTop}px)` : '';
  raiz.classList.toggle('tecla', tecla);
  if (!tecla) { if (scrollY) scrollTo(0, 0); M.medir(); medirMapa(); }
}

// ================================================================== abas e telas
const visivel = () => pilha.length ? pilha[pilha.length - 1] : aba > 0 ? raizes[aba] : null;
function mostrar() {
  escondidas = false;
  const v = visivel();
  e.telas.hidden = !v;
  for (const q of e.telas.children) q.hidden = q !== v?.el;
  if (v) v.atualizar();
  pintar();
}
const limparPilha = () => { for (const p of pilha) p.el.remove(); pilha = []; };
function largar() { limparPilha(); aba = 0; mostrar(); }
/** Vai ao mapa guardando as telas abertas: o Voltar traz de volta no mesmo ponto. */
function irAoMapa() { document.activeElement?.blur?.(); if (!emTela()) return; guardaRolo(); escondidas = true; e.telas.hidden = true; pintar(); }
function guardaRolo() { const v = visivel(); if (v) v.y = v.rolo.scrollTop; }
function restaurar() { a.fecharFicha(); limpar(); mostrar(); const v = visivel(); if (v && v.y) v.rolo.scrollTop = v.y; }

a.aba = k => {
  sumir(); m.marcando = false; depoisDoPino = null;
  if (k === 0) { if (emTela()) largar(); else a.fecharFicha(); pintar(); return; }
  if (emTela() && aba === k && !pilha.length) { raizes[k].rolo.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  a.fecharFicha(); if (recorte != null) limpar(); limparPilha(); aba = k;
  if (!raizes[k]) { raizes[k] = new [null, P.Progresso, P.Conquistas, P.Guia][k](a); e.telas.append(raizes[k].el); }
  mostrar();
};
a.abrir = p => {
  sumir(); guardaRolo();
  if (!escondidas && !emTela()) aba = 0;
  if (fichaI() >= 0) a.fecharFicha();
  pilha.push(p); p.el.classList.add('entra'); e.telas.append(p.el); mostrar();
};
a.buscar = t => { const p = new P.Busca(a, t); a.abrir(p); p.campo.focus(); };
/** Devolve false quando nao ha mais nada para fechar. */
a.voltar = () => {
  sumir();
  if (tampa) { tampa.remove(); tampa = null; return true; }
  if (emTela()) { if (pilha.length) pilha.pop().el.remove(); else aba = 0; mostrar(); const v = visivel(); if (v && v.y) v.rolo.scrollTop = v.y; return true; }
  if (m.marcando) { m.marcando = false; depoisDoPino = null; if (escondidas) mostrar(); else pintar(); return true; }
  if (escondidas) { restaurar(); return true; }
  if (fichaI() >= 0) { a.fecharFicha(); return true; }
  if (recorte != null || chip >= 0) { limpar(); return true; }
  return false;
};
a.mudou = () => { M.redesenha(); if (fichaI() >= 0) desenharFicha(); if (emTela()) visivel()?.atualizar(); pintar(); };

// ================================================================== filtros passageiros
function aplicar(t, cats, locais, areas) { d.soCats = cats; d.soLocais = locais; d.soFav = false; m.areas = areas; recorte = t; chip = -1; M.filtrou(); pintar(); }
const limpar = () => { if (recorte != null || chip >= 0 || d.soFav) aplicar(null, null, null, null); };
function tocouChip(k) {
  const ligar = chip !== k;
  a.fecharFicha(); aplicar(null, null, null, null);
  if (ligar) { chip = k; if (k === 0) d.soFav = true; else d.soCats = new Set(d.grupos[k - 1].cats); M.filtrou(); if (k === 0 && !d.locais.some(l => l.fav)) a.aviso('Nenhum favorito ainda. Toque em um local e depois em Favorito.'); }
  pintar();
}
function enquadrar(l) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y, r] of l) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
  medirMapa(); if (x0 < 1e8) M.enquadrar(x0, y0, x1, y1, true);
}
const quantos = (t, n, um, mais) => t + '  ·  ' + num(n) + ' ' + (n === 1 ? um : mais);
const mostrados = () => enquadrar(d.locais.filter(D.mostra).map(l => [l.x, l.y, 0]));
a.soCategorias = (t, cs) => { a.fecharFicha(); irAoMapa(); aplicar(quantos(t, cs.reduce((n, c) => n + d.cats[c].total, 0), 'local', 'locais'), new Set(cs), null, null); mostrados(); };
a.mostrarLocais = (t, l) => {
  a.fecharFicha(); irAoMapa();
  const v = new Set(l);
  for (const i of l) { const q = d.locais[i].par; if (q >= 0 && (d.capitulo === 0 || d.locais[q].cap <= d.capitulo)) v.add(q); }
  aplicar(quantos(t, l.length, 'local', 'locais'), null, v, null); mostrados();
};
a.mostrarAreas = t => { a.fecharFicha(); irAoMapa(); const l = []; for (let i = 0; i + 2 < t.areas.length; i += 3) l.push(t.areas.slice(i, i + 3)); aplicar(quantos(t.nome, l.length, 'área', 'áreas'), null, new Set(), t.areas); enquadrar(l); };

// ================================================================== ficha do local
const vistos = new Set(), revelados = new Set();
a.irPara = i => { irAoMapa(); abrirFicha(i, true); };
function abrirFicha(i, centrar) {
  sumir();
  if (fichaI() < 0) { vistos.clear(); e.ficha.classList.remove('grande'); }
  vistos.add(i); m.sel = i; e.ficha.hidden = false; e.ficha.style.transform = '';
  desenharFicha(); e.corpo.scrollTop = 0; pintar(); medirMapa();
  if (centrar) M.centrar(i, true); else M.garantirVisivel(i);
  M.redesenha();
}
a.fecharFicha = () => { if (fichaI() < 0) return; m.sel = -1; e.ficha.hidden = true; e.ficha.classList.remove('grande'); medirMapa(); M.redesenha(); pintar(); };
const corpoDe = (c, s, k) => { if (s) par(c, s.replace(/\\n/g, '\n'), k); };
function foto(c, f, k) {
  const i = imagem(FOTO(f), ''), b = h('button', { c: 'fotona ' + (k || ''), nome: 'Ampliar a foto', toque: () => a.ampliar(f) }, i);
  i.onerror = () => { if (f[0] === '#') b.remove(); else b.replaceWith(h('p', { c: 'dim' }, 'A foto deste local aparece quando houver internet.')); };
  c.append(b);
}
function desenharFicha() {
  const i = fichaI(), l = d.locais[i], c = d.cats[l.cat], tipo = D.tipoDe(c), igual = tipo.toLowerCase() === l.nome.toLowerCase(), lugar = D.lugar(l), y = e.corpo ? e.corpo.scrollTop : 0;
  const acao = (n, g, cor, f) => { const b = h('button', { toque: f }, glifo(g, cor, 22), h('span', null, n)); return b; };
  const naRota = d.rota.includes(i), corpo = e.corpo = h('div', { c: 'corpo' });
  e.ficha.replaceChildren(h('div', { c: 'alca' }), h('div', { c: 'fcab' }, h('img', { src: c.icone, alt: '' }), h('div', { c: 'txt' }, h('b', null, l.nome), h('span', null, [igual ? '' : tipo, lugar].filter(Boolean).join('  ·  '))), icone('fechar', 'Fechar', () => a.fecharFicha())),
    h('div', { c: 'acoes' }, c.tipo !== 'l' ? acao(l.achado ? (c.tipo === 'c' ? 'Achado' : 'Visitado') : c.tipo === 'c' ? 'Encontrei' : 'Visitei', 'certo', l.achado ? '#3bd16f' : null, () => a.marcar(i)) : null,
      acao('Favorito', l.fav ? 'cheia' : 'estrela', l.fav ? '#ffc83a' : null, () => { l.fav = !l.fav; D.salvarMarcas(); a.mudou(); }), acao(naRota ? 'Na rota' : 'Rota', 'rota', naRota ? '#ff2e88' : null, () => porNaRota(i)), acao('Próximo', 'perto', null, () => proximo(i))), corpo);
  const et = D.etapaDe(i);
  if (et) { const q = et.de.p.indexOf(et); corpo.append(botao(`Etapa ${q + 1} de ${et.de.p.length}: ${et.de.nome}`, 'direita', false, () => a.abrir(new P.UmaTrilha(a, et.de, q)))); }
  if (c.segredo && c.id !== 'curiosity' && !l.achado && !et && !revelados.has(i)) {
    par(corpo, 'Fica ' + (lugar ? 'em ' + lugar : 'neste ponto do mapa') + '. Vá até lá e procure, ou veja a resposta.');
    corpo.append(botao('Mostrar a resposta', 'olho', true, () => { revelados.add(i); desenharFicha(); medirMapa(); }));
    return;
  }
  if (l.codigo) corpo.append(h('div', { c: 'segredo' + (l.codigo.length > 12 ? ' longo' : '') }, h('span', null, 'Código'), h('b', null, l.codigo)));
  const carta = c.id.startsWith('card-');
  corpoDe(corpo, l.texto || c.dica);
  if (carta && l.fj) foto(corpo, '#' + l.fj, 'empe');
  if (l.par >= 0) corpo.append(botao('Ver o outro lugar: ' + D.lugar(d.locais[l.par]), 'mapa', false, () => a.irPara(l.par)));
  if (l.fatos) for (const f of l.fatos.split('\x02')) { const [k, v] = f.split('\x01'); if (k) par(corpo, k + ': ' + (v || ''), 'sub'); }
  if (l.ult) par(corpo, 'Só na edição Ultimate do jogo.', 'laranja');
  if (l.cap > 1) par(corpo, 'Disponível a partir do capítulo ' + l.cap + '.', 'sub');
  if (!carta && l.fj) foto(corpo, '#' + l.fj);
  if (l.foto) foto(corpo, l.foto, 'larga');
  if (l.en && l.en !== l.nome) par(corpo, 'No jogo em inglês: ' + l.en, 'dim');
  corpo.append(botao('Ver todos: ' + c.nome + (c.tipo === 'l' ? '' : '  ' + c.achados + '/' + c.total), null, false, () => a.abrir(new P.Locais(a, c.i))));
  corpo.scrollTop = y;
}
/** Puxar a ficha para baixo fecha; tocar no cabecalho aumenta. */
function puxar() {
  const f = e.ficha; let y0 = null, x0 = 0, dy = 0, vai = false;
  f.addEventListener('touchstart', t => { if (t.touches.length > 1) return; const c = t.target.closest('.corpo'); y0 = c && c.scrollTop > 0 ? null : t.touches[0].clientY; x0 = t.touches[0].clientX; dy = 0; vai = false; }, { passive: true });
  f.addEventListener('touchmove', t => {
    if (y0 == null) return;
    dy = t.touches[0].clientY - y0;
    if (!vai) { if (dy < -6 || Math.abs(t.touches[0].clientX - x0) > 14) { if (dy < -30 && !t.target.closest('.corpo')) f.classList.add('grande'); y0 = null; return; } if (dy < 8) return; vai = true; f.classList.add('puxa'); }
    if (t.cancelable) t.preventDefault();
    f.style.transform = `translateY(${Math.max(0, dy)}px)`;
  }, { passive: false });
  const fim = () => { f.classList.remove('puxa'); if (vai && dy > 70) a.fecharFicha(); f.style.transform = ''; y0 = null; vai = false; };
  f.addEventListener('touchend', fim); f.addEventListener('touchcancel', fim);
  f.addEventListener('click', t => { if (t.target.closest('.fcab') && !t.target.closest('button')) { f.classList.toggle('grande'); medirMapa(); } });
}
function proximo(i) {
  const l = d.locais[i], n = D.perto(l.x, l.y, 60, d.soLocais ? -1 : l.cat).find(j => !vistos.has(j));
  if (n === undefined) a.aviso('Não falta nenhum outro por aqui'); else a.irPara(n);
}
/** Marca ou desmarca um local, diz quanto falta e deixa desfazer. */
a.marcar = i => {
  const l = d.locais[i], c = d.cats[l.cat], v = !l.achado, et = D.etapaDe(i);
  if (et && (et.um || et.l.length === 1)) { P.marcarEtapa(a, et, v); return; }
  D.achou(i, v); a.mudou();
  const volta = () => { D.achou(i, !v); a.mudou(); };
  if (et && v) { const q = Math.max(0, et.quer - D.achados(et)); a.aviso(q > 0 ? (q === 1 ? 'Falta 1 para a próxima etapa' : `Faltam ${q} para a próxima etapa`) : P.agora(et), 'Desfazer', volta); return; }
  const k = D.linha(c.cem), f = c.total - c.achados;
  a.aviso(!v ? 'Desmarcado' : k && D.automatico(k) >= 0 && c.cem !== 'cartas' ? (D.valor(k) >= k.meta ? k.nome + ': completo para os 100%' : `${k.nome}: ${num(D.valor(k))} de ${num(k.meta)}`) : f <= 0 ? c.nome + ': completo!' : `${c.nome}: ${f === 1 ? 'falta 1' : 'faltam ' + num(f)}`, 'Desfazer', volta);
};
function porNaRota(i) {
  if (d.rota.includes(i)) { d.rota = d.rota.filter(q => q !== i); a.aviso('Saiu da rota'); } else { d.rota.push(i); a.aviso(d.rota.length === 1 ? 'Rota começada. Ponha mais locais e veja a ordem mais curta.' : 'Entrou na rota: ' + d.rota.length + ' paradas'); }
  D.salvarRota(); a.mudou();
}
function proxima() { const i = d.rota.find(q => !d.locais[q].achado); if (i === undefined) a.aviso('Todas as paradas da rota já foram marcadas'); else a.irPara(i); }

// ================================================================== pino
a.colocarPino = f => { depoisDoPino = f || null; a.fecharFicha(); irAoMapa(); m.marcando = true; pintar(); };
function perto() { if (d.pino) a.abrir(new P.Perto(a)); else a.colocarPino(() => a.abrir(new P.Perto(a))); }
function tocouPino() { a.fecharFicha(); a.aviso('Este é o seu pino. Para mudar, segure o dedo em outro lugar.', 'Tirar', () => { D.porPino(null); M.redesenha(); }); }
let guarda = 0;
m.ouvinte = {
  marcou(x, y) {
    const pedido = m.marcando, r = depoisDoPino;
    m.marcando = false; depoisDoPino = null;
    D.porPino([+x.toFixed(1), +y.toFixed(1)]); M.redesenha();
    if (pedido && r) { pintar(); r(); return; }
    if (pedido && escondidas) { mostrar(); a.aviso('Pino colocado: as distâncias partem dele'); return; }
    pintar(); a.aviso('Pino colocado: as distâncias partem dele', 'O que falta perto', perto);
  },
  tocouPino, tocouLocal: i => abrirFicha(i, false), tocouGrupo: l => a.abrir(new P.Aqui(a, l)), tocouNada: () => a.fecharFicha(),
  moveu() { clearTimeout(guarda); guarda = setTimeout(vista, 1200); }
};
const vista = () => D.grava('vista', { cx: +m.cx.toFixed(1), cy: +m.cy.toFixed(1), res: +m.res.toFixed(4) });

// ================================================================== recados e janelas
let some = 0;
function sumir() { clearTimeout(some); e.recado.hidden = true; }
a.aviso = (s, acao, f) => {
  sumir();
  const solto = !emTela() && fichaI() < 0;
  e.recado.replaceChildren(h('span', null, s), acao ? h('button', { toque: () => { sumir(); f(); } }, acao) : '');
  e.recado.style.bottom = e.nav.offsetHeight + 14 + (!emTela() && fichaI() >= 0 && innerWidth < 900 ? e.ficha.offsetHeight : 0) + (solto && d.rota.length ? 56 : 0) + 'px';
  e.recado.classList.toggle('solto', solto);
  e.recado.hidden = false;
  some = setTimeout(sumir, acao ? 4500 : 2600);
};
function janela(...f) { tampa?.remove(); tampa = h('div', { c: 'tampa', toque: t => { if (t.target === tampa) fecha(); } }, h('div', { c: 'janela', role: 'dialog' }, ...f)); raiz.append(tampa); }
const fecha = () => { tampa?.remove(); tampa = null; };
a.perguntar = (t, s, sim, f) => janela(h('b', null, t), h('p', null, s), h('div', { c: 'dupla' }, botao('Cancelar', null, false, fecha), botao(sim, null, true, () => { fecha(); f(); })));
a.pedirNumero = (v, meta, novo) => {
  const c = h('input', { type: 'text', inputMode: 'numeric', value: v > 0 ? String(v) : '', placeholder: '0 a ' + num(meta), maxLength: 9, 'aria-label': 'Quanto você já fez' });
  const ok = () => { fecha(); novo(Math.min(meta, parseInt(c.value.replace(/\D/g, ''), 10) || 0)); };
  c.addEventListener('keydown', k => { if (k.key === 'Enter') ok(); });
  janela(h('b', null, 'Quanto você já fez?'), c, h('div', { c: 'dupla' }, botao('Cancelar', null, false, fecha), botao('Salvar', null, true, ok)));
  c.focus(); c.select();
};
a.ampliar = f => {
  const i = h('img', { src: FOTO(f), alt: '', draggable: false }), t = tampa = h('div', { c: 'lupa' }, i, icone('fechar', 'Fechar', fecha));
  const p = new Map(); let s = 1, x = 0, y = 0, ant = null, mexeu = false;
  const poe = () => { i.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
  const est = () => { const v = [...p.values()]; return v.length > 1 ? { x: (v[0][0] + v[1][0]) / 2, y: (v[0][1] + v[1][1]) / 2, d: Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]) } : { x: v[0][0], y: v[0][1], d: 0 }; };
  t.addEventListener('pointerdown', q => { if (q.target.closest('button')) return; p.set(q.pointerId, [q.clientX, q.clientY]); ant = est(); if (p.size === 1) mexeu = false; });
  t.addEventListener('pointermove', q => { if (!p.has(q.pointerId)) return; p.set(q.pointerId, [q.clientX, q.clientY]); const n = est(); if (Math.hypot(n.x - ant.x, n.y - ant.y) > 3 || n.d !== ant.d) mexeu = true; if (n.d && ant.d) { const k = Math.max(1, Math.min(6, s * n.d / ant.d)) / s, cx = innerWidth / 2, cy = innerHeight / 2; x = n.x - cx - (ant.x - cx - x) * k; y = n.y - cy - (ant.y - cy - y) * k; s *= k; } else if (s > 1) { x += n.x - ant.x; y += n.y - ant.y; } if (s <= 1) x = y = 0; ant = n; poe(); });
  const fim = q => { p.delete(q.pointerId); if (p.size) ant = est(); else if (!mexeu && q.type === 'pointerup' && q.target !== i) fecha(); };
  t.addEventListener('pointerup', fim); t.addEventListener('pointercancel', fim);
  t.addEventListener('dblclick', () => { s = s > 1 ? 1 : 2.5; x = y = 0; poe(); });
  t.addEventListener('wheel', q => { q.preventDefault(); s = Math.max(1, Math.min(6, s * Math.exp(-q.deltaY * 0.002))); if (s === 1) x = y = 0; poe(); }, { passive: false });
  raiz.append(t);
};

// ================================================================== copia, tela acesa
a.salvarCopia = async () => {
  const n = 'mapa-gta-vi-' + new Date().toISOString().slice(0, 10) + '.json', f = new File([D.copia()], n, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [f] }); a.aviso('Cópia pronta'); } catch (q) { if (q.name !== 'AbortError') a.aviso('Não deu para salvar a cópia'); } return; }
  const u = URL.createObjectURL(f), l = h('a', { href: u, download: n });
  raiz.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); a.aviso('Cópia salva');
};
a.escolherCopia = () => e.arquivo.click();
a.trazer = s => { const n = D.restaurar(s); a.aviso(n < 0 ? 'Este arquivo não é uma cópia do mapa' : 'Cópia trazida: ' + num(n) + ' locais achados'); M.filtrou(); if (n >= 0) { const r = document.getElementById('recado').hidden; a.mudou(); if (r) sumir(); } };
let trava = null;
a.acordado = async v => { try { if (v && !trava) trava = await navigator.wakeLock?.request('screen'); else if (!v && trava) { trava.release(); trava = null; } } catch (_) { trava = null; } };

// ================================================================== partida
async function comecar() {
  try { await D.carregar(); } catch (q) {
    document.getElementById('entrada').replaceChildren(h('b', null, 'Sem internet'), h('p', null, 'Na primeira vez o mapa precisa de internet para baixar os dados.'), botao('Tentar de novo', null, true, () => location.reload()));
    console.error(q); return;
  }
  montar(); M.carregarIcones();
  const v = D.ler('vista', null);
  if (v && [v.cx, v.cy, v.res].every(Number.isFinite)) { m.cx = v.cx; m.cy = v.cy; m.res = Math.max(0.12, Math.min(80, v.res)); m.temVista = true; }
  pintar(); medirMapa(); arrumar();
  addEventListener('resize', arrumar); visualViewport?.addEventListener('resize', arrumar); visualViewport?.addEventListener('scroll', arrumar);
  addEventListener('pagehide', vista);
  document.addEventListener('gesturestart', q => q.preventDefault());
  addEventListener('keydown', q => { if (q.key === 'Escape') a.voltar(); else if (q.key === '/' && !/INPUT/.test(document.activeElement.tagName)) { q.preventDefault(); a.buscar(0); } });
  history.replaceState({ b: 0 }, ''); history.pushState({ b: 1 }, '');  // o gesto de voltar fecha a tela aberta
  addEventListener('popstate', q => { if (q.state && q.state.b === 1) return; if (a.voltar()) history.pushState({ b: 1 }, ''); else history.back(); });
  addEventListener('beforeinstallprompt', q => { q.preventDefault(); a.convite = q; });
  const t = document.getElementById('entrada'); t.classList.add('some'); setTimeout(() => t.remove(), 260);
  if ('serviceWorker' in navigator) {
    let tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => { });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) a.aviso('O mapa foi atualizado', 'Abrir a versão nova', () => location.reload()); tinha = true; });
  }
}
comecar();
