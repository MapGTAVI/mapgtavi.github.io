// As telas: progresso, conquistas, guia, missoes secretas, busca, filtros, perto, rota.
import * as D from './dados.js';
import { d, num, metros } from './dados.js';
import { Pagina, h, item, secao, nota, grande, cartas, botao, botoes, par, barra, contador, conta, ficha, icone, imagem, FOTO } from './lista.js';
import { glifo } from './desenho.js';
import * as B from './busca.js';
import * as M from './mapa.js';

const ROSA = '#ff2e88', LARANJA = '#ff9a3c', CINZA = '#9c94b2', APAGADO = '#6e6588', VERDE = '#3bd16f';
const cat = i => d.cats[i], catId = s => cat(d.catIdx.get(s)), junta = (...s) => s.filter(Boolean).join('  ·  ');
const doTipo = cs => cs.flatMap(c => { const l = []; for (let i = cat(c).ini; i < cat(c).fim; i++) l.push(i); return l; });
const ateCap = l => l.filter(i => d.capitulo === 0 || d.locais[i].cap <= d.capitulo);
const porBairro = l => l.sort((x, y) => D.lugar(d.locais[x]).localeCompare(D.lugar(d.locais[y]), 'pt') || d.locais[x].nome.localeCompare(d.locais[y].nome, 'pt'));
const tresEmTres = v => { const r = []; for (let i = 0; i < v.length; i += 3) r.push(cartas(v.slice(i, i + 3))); return r; };
/** Marca que so vale se a categoria tem o que marcar. */
const marcaLocal = (a, i) => cat(d.locais[i].cat).tipo !== 'l' ? { marca: d.locais[i].achado, aoMarcar: () => a.marcar(i) } : {};

function local(a, i) {
  const l = d.locais[i], c = cat(l.cat), f = D.fotoJogo(i);
  return item(l.nome, { foto: f ? '#' + f : '', emPe: c.id.startsWith('card-'), icone: c.icone, sub: junta(D.lugar(l), D.longe(l)), apagada: l.achado, toque: () => a.irPara(i) });
}
const localMarca = (a, i, tipo) => ({ ...local(a, i), sub: junta(tipo ? D.tipoLugar(d.locais[i]) : D.lugar(d.locais[i]), D.longe(d.locais[i])), marca: d.locais[i].achado, aoMarcar: () => a.marcar(i) });
function categoria(a, c) {
  const ok = c.total > 0 && c.achados >= c.total;
  return item(c.nome, { icone: c.icone, seta: true, toque: () => a.abrir(new Locais(a, c.i)), ...(c.id.startsWith('card-') ? { foto: '#' + D.fotoJogo(c.ini), emPe: true } : {}),
    ...(c.tipo === 'l' ? { valor: num(c.total) } : { valor: num(c.achados) + ' / ' + num(c.total), barra: [c.achados / Math.max(1, c.total), ok], corValor: ok ? VERDE : null }) });
}
const pino = a => item(d.pino ? 'Distâncias a partir do seu pino' : 'Coloque seu pino no mapa', { sub: d.pino ? 'Toque para mudar o pino de lugar' : 'Marque onde você está e veja o que fica mais perto', glifo: ['pino', ROSA], seta: true, toque: () => a.colocarPino() });

// ================================================================== os 100%
const pct = v => (v > 0 && v < 1 ? 'menos de 1' : String(Math.round(v))) + '%';
export function falta(l, v) { if (l.un === '%') return 'Está em ' + v + '%'; const n = l.meta - v; return (n === 1 ? 'Falta ' : 'Faltam ') + conta(n, l.un) + ' de ' + conta(l.meta, l.un); }
const desfaz = (a, l) => { const v = l.valor, b = l.base; return () => { l.valor = v; l.base = b; D.salvarProgresso(); a.mudou(); }; };
const paginaDe = (a, l) => ['veiculos', 'armas', 'animais'].includes(l.id) ? new Colecao(a, l.id) : new Parte(a, l);
function somar(a, l) {
  const volta = desfaz(a, l);
  D.define(l, Math.min(l.meta, D.valor(l) + 1)); a.mudou();
  const v = D.valor(l);
  a.aviso(v >= l.meta ? 'Parte completa: ' + l.nome : l.nome + ': ' + conta(v, l.un) + ' de ' + conta(l.meta, l.un), 'Desfazer', volta);
}
function completa(a, l) {
  const volta = desfaz(a, l), m = Math.max(0, D.automatico(l)), ok = D.valor(l) >= l.meta;
  if (ok && m >= l.meta) { a.aviso('Esta parte está completa pelo que você marcou. Abra para desmarcar algum.'); return; }
  D.define(l, ok ? m : l.meta); a.mudou();
  a.aviso((ok ? 'Parte aberta de novo: ' : 'Parte completa: ') + l.nome, 'Desfazer', volta);
}
function rota10(a, l) {
  if (!d.pino) { a.colocarPino(() => rota10(a, l)); return; }
  d.rota = D.maisPerto(l, 10); D.ordenarRota(...d.pino); D.salvarRota(); a.abrir(new Rota(a));
}
function contagem(a, e, l) {
  const v = D.valor(l), ok = v >= l.meta;
  e.append(h('div', { c: 'numerao' + (ok ? ' ok' : '') }, ok ? 'Tudo feito' : falta(l, v)), barra(v / l.meta, ok));
  contador(e, v, l.meta, l.un, n => {
    const volta = desfaz(a, l);
    D.define(l, n); a.mudou();
    const m = D.automatico(l);
    if (n < m) a.aviso('Você já marcou ' + num(m) + ' um por um. Desmarque algum para baixar o número.');
    else if (n >= l.meta && !ok) a.aviso('Parte completa: ' + l.nome, 'Desfazer', volta);
  }, a.pedirNumero);
}

export class Progresso extends Pagina {
  constructor(a) { super(a, 'Progresso', false); this.f = 0; this.filtros(['O que falta', 'Já fiz', 'Fora dos 100%'], 0, i => { this.f = i; this.atualizar(); }); }
  encher() {
    const a = this.a, p = D.porcento(), s = D.somaCem(), prontas = d.cem.filter(l => D.valor(l) >= l.meta).length, L = this.filas;
    const col = d.cats.filter(c => c.tipo === 'c'), ach = col.reduce((t, c) => t + c.achados, 0), tot = col.reduce((t, c) => t + c.total, 0);
    const anel = h('div', { c: 'anel' }, h('b', null, (p >= 99.95 ? '100' : p.toFixed(1).replace('.0', '').replace('.', ',')) + '%'));
    anel.style.setProperty('--p', Math.min(100, p) + '%');
    this.antes.append(h('div', { c: 'resumo' }, anel, h('div', null, h('b', null, p >= 99.95 ? 'Jogo completo' : 'Faltam ' + pct(100 - p)), h('span', null, `${prontas} de ${d.cem.length} partes prontas`), h('span', null, `${num(ach)} de ${num(tot)} colecionáveis achados`))));
    this.fil[0].textContent = 'O que falta  ' + (d.cem.length - prontas); this.fil[1].textContent = 'Já fiz  ' + prontas;
    if (this.f === 2) { this.fora(); return; }
    const difere = p - s > 0.5, acertar = sub => item('Acertar com o jogo', { sub, glifo: ['certo', LARANJA], seta: true, toque: () => a.abrir(new Acertar(a)) });
    if (difere) L.push(acertar(`O jogo já registrou ${pct(p)}, mas as partes abaixo somam ${pct(s)}. Copie os números do jogo de uma vez.`));
    if (this.f === 0 && prontas < d.cem.length) {
      const l = D.faltamCem();
      L.push(secao(d.pino ? 'Mais perto do seu pino' : 'Por onde começar'));
      if (d.pino) L.push(...D.maisPerto(l, 3).map(i => localMarca(a, i, true))); else L.push(pino(a));
      if (l.length) {
        L.push(grande('Ver no mapa tudo que falta  (' + num(l.length) + ')', 'mapa', () => a.mostrarLocais('Faltam para os 100%', D.faltamCem())));
        if (d.pino) L.push(item('Rota com os 10 mais perto', { sub: 'Só do que ainda conta para os 100%', glifo: ['rota', ROSA], seta: true, toque: () => rota10(a, D.faltamCem()) }));
      }
    }
    let g = '';
    for (const l of d.cem) {
      const ok = D.valor(l) >= l.meta;
      if (this.f === (ok ? 0 : 1)) continue;
      if (l.grupo !== g) { g = l.grupo; const k = d.cem.filter(q => q.grupo === g); L.push(secao(g, k.filter(q => D.valor(q) >= q.meta).length + ' de ' + k.length + ' prontas')); }
      L.push(this.parte(l));
    }
    if (this.f === 1 && !prontas) L.push(nota('Nenhuma parte completa ainda. Em “O que falta”, toque na bolinha quando terminar uma.'));
    if (!difere) L.push(secao('Ajuste'), acertar('Copie os números de Pausa, Progresso, todos de uma vez'));
  }
  fora() {
    const L = this.filas;
    L.push(nota('O jogo não pede estes para os 100%. São só para quem quer achar tudo.'));
    for (const g of d.grupos) {
      const k = g.cats.map(cat).filter(c => c.tipo === 'c' && !c.cem);
      if (k.length) L.push(secao(g.nome, num(k.reduce((t, c) => t + c.achados, 0)) + ' / ' + num(k.reduce((t, c) => t + c.total, 0))), ...k.map(c => categoria(this.a, c)));
    }
  }
  parte(l) {
    const a = this.a, v = D.valor(l), ok = v >= l.meta, e = { veiculos: 'standout-vehicle', armas: 'unique-weapon', animais: 'unique-animal' }[l.id], c = e ? catId(e) : l.cats.length ? cat(l.cats[0]) : l.onde.length ? cat(l.onde[0]) : null;
    return item(l.nome, { sub: junta(ok ? 'Completa' : falta(l, v), 'vale ' + String(l.peso).replace('.', ',') + '%'), barra: [v / l.meta, ok], marca: ok, aoMarcar: () => completa(a, l), toque: () => a.abrir(paginaDe(a, l)),
      icone: c ? c.icone : '', glifo: c ? null : [{ historia: 'livro', desafios: 'trofeu' }[l.id] || 'alvo', ROSA], maisUm: !ok && !l.un && D.automatico(l) < 0 ? () => somar(a, l) : null });
  }
}

class Parte extends Pagina {
  constructor(a, l) { super(a, l.nome, true); this.l = l; this.f = 0; if (l.cats.length && l.id !== 'cartas') this.filtros(['Faltam', 'Já fiz', 'Todos'], 0, i => { this.f = i; this.atualizar(); }); }
  encher() {
    const a = this.a, l = this.l, L = this.filas, ok = D.valor(l) >= l.meta, solto = D.soltos(l), e = h('div', { c: 'bloco' });
    this.dir.textContent = ok ? 'Completa' : 'vale ' + String(l.peso).replace('.', ',') + '%'; this.dir.classList.toggle('ok', ok);
    contagem(a, e, l); par(e, l.fazer);
    if (D.automatico(l) >= 0 && solto > 0 && !ok) par(e, (solto === 1 ? '1 você contou' : num(solto) + ' você contou') + ' sem dizer quais. O que marcar na lista soma a esse número.', 'dim');
    this.antes.append(e);
    if (l.id === 'cartas') {
      L.push(grande('Ver no mapa as que faltam', 'mapa', () => a.mostrarLocais(l.nome, D.faltam(l))), secao('Conjuntos', 'o mais adiantado primeiro'));
      for (const c of l.cats.map(cat).sort((x, y) => y.achados / y.total - x.achados / x.total)) { const n = c.total - c.achados; L.push({ ...categoria(a, c), sub: n <= 0 ? 'Completo' : n === 1 ? 'Falta 1 carta' : `Faltam ${n} cartas` }); }
      return;
    }
    if (l.cats.length) { this.locais(); return; }
    if (l.id === 'listas') L.push(item('Alvos do Bret', { sub: 'Foto e onde vive cada animal das listas', icone: catId('unique-animal').icone, seta: true, toque: () => a.abrir(new Colecao(a, 'alvos')) }));
    if (l.onde.length) L.push(secao('Onde fazer'), ...l.onde.map(c => categoria(a, cat(c))), grande('Ver no mapa', 'mapa', () => a.soCategorias(l.nome, l.onde)));
  }
  locais() {
    const a = this.a, l = this.l, L = this.filas;
    if (!this.ordem || this.de !== d.pino) { this.de = d.pino; this.ordem = ateCap(doTipo(l.cats)); if (d.pino) D.doMaisPerto(this.ordem); else porBairro(this.ordem); }  // a ordem nao muda com a tela aberta
    const f = D.faltam(l);
    if (f.length) L.push(grande('Ver no mapa os que faltam  (' + num(f.length) + ')', 'mapa', () => a.mostrarLocais(l.nome, D.faltam(l))),
      item('Rota com os 10 mais perto', { sub: d.pino ? 'Sai do seu pino, na ordem mais curta' : 'Primeiro coloque seu pino no mapa', glifo: ['rota', ROSA], seta: true, toque: () => rota10(a, D.faltam(l)) }));
    L.push(pino(a));
    const v = this.ordem.filter(i => this.f === 2 || d.locais[i].achado === (this.f === 1));
    L.push(secao(['Marque o que já fez', 'Marcados', 'Todos'][this.f], junta(num(v.length), d.pino ? 'do mais perto' : 'por bairro')), ...v.map(i => localMarca(a, i, l.cats.length > 1)));
    if (!v.length) L.push(nota(this.f === 1 ? 'Nada marcado ainda.' : 'Tudo marcado.'));
  }
}

class Acertar extends Pagina {
  constructor(a) { super(a, 'Acertar com o jogo', true); }
  atualizar() {
    this.dir.textContent = pct(D.somaCem());
    if (this.montada) return;
    this.montada = true;
    const f = h('div', { c: 'form' }, h('p', { c: 'nota' }, 'No jogo, abra Pausa, Progresso e copie os números. Fica salvo na hora. Em branco conta como zero.'));
    let g = '';
    for (const l of d.cem) {
      if (l.grupo !== g) { g = l.grupo; f.append(h('div', { c: 'secao' }, h('h2', null, g))); }
      const v = D.valor(l);
      f.append(h('label', { c: 'campo' }, h('span', null, l.nome), h('input', { type: 'text', inputMode: 'numeric', maxLength: 7, placeholder: '0', value: v > 0 ? String(v) : '', autocomplete: 'off',
        onfocus: e => e.target.select(), oninput: e => { const q = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0; D.define(l, Math.min(l.meta, q)); this.dir.textContent = pct(D.somaCem()); } }), h('i', null, 'de ' + (l.un === '$' ? '$\u00a0' + l.meta / 1000 + '\u00a0mil' : conta(l.meta, l.un)))));
    }
    this.rolo.replaceChildren(f);
  }
}

// ================================================================== conquistas
const CORES = { platina: '#b8d4ff', ouro: '#ffc83a', prata: '#c9ceda', bronze: '#d98f5c' }, GRAUS = Object.keys(CORES);
export class Conquistas extends Pagina {
  constructor(a) { super(a, 'Conquistas', false); this.busca = 5; this.f = 0; this.filtros(['Faltam', 'Quase lá', 'Feitas', 'Todas', ...d.conqGrupos.map(g => g[1])], 0, i => { this.f = i; this.atualizar(); }); }
  encher() {
    const a = this.a, L = this.filas, T = d.conquistas, F = T.filter(D.feita), n = F.length;
    this.antes.append(h('div', { c: 'bloco' }, h('div', { c: 'linhaum' }, h('div', { c: 'numerao' }, n + ' de ' + T.length), h('span', null, num(F.reduce((t, c) => t + c.pontos, 0)) + ' de 1.000 pontos no Xbox')), barra(n / T.length, n === T.length),
      h('div', { c: 'graus' }, ...GRAUS.map(g => h('span', null, glifo('trofeu', CORES[g], 18), F.filter(c => c.grau === g).length + '/' + T.filter(c => c.grau === g).length)))));
    this.fil[0].textContent = 'Faltam  ' + (T.length - n); this.fil[2].textContent = 'Feitas  ' + n;
    const passa = [c => !D.feita(c), c => !D.feita(c) && c.meta > 1 && D.valorC(c) * 2 >= c.meta, D.feita, () => true][this.f] || (c => c.grupo === d.conqGrupos[this.f - 4][0]);
    const l = T.filter(passa), longe = c => c.meta > 0 && c.conta ? 1 - D.valorC(c) / c.meta : c.oculta && !D.feita(c) ? 3 : 1.5;
    if (this.f < 2) l.sort((x, y) => longe(x) - longe(y));
    let g = '';
    for (const c of l) {
      if (this.f === 3 && c.grupo !== g) { g = c.grupo; const k = T.filter(q => q.grupo === g); L.push(secao(d.conqGrupos.find(q => q[0] === g)[1], k.filter(D.feita).length + ' / ' + k.length)); }
      L.push(conquista(a, c));
    }
    if (!l.length) L.push(nota(this.f === 1 ? 'Nenhuma passou da metade ainda. Veja em Faltam as que estão mais perto.' : this.f === 2 ? 'Nenhuma feita ainda.' : 'Tudo feito por aqui.'));
  }
}
function conquista(a, c) {
  const ok = D.feita(c), seg = c.oculta && !ok, v = D.valorC(c);
  return item(seg ? 'Conquista secreta' : c.nome, { sub: seg ? 'Faz parte da história. Toque para revelar.' : c.fazer, glifo: ['trofeu', ok ? CORES[c.grau] : APAGADO], marca: ok, aoMarcar: () => marcarConq(a, c), dado: c,
    ...(!ok && c.meta > 1 ? { barra: [v / c.meta, false], valor: num(v) + '/' + num(c.meta) } : {}),
    abre: m => {
      if (seg) { par(m, c.nome, 'forte'); par(m, c.fazer); }
      par(m, junta(B.NOMES_GRAU[c.grau], c.pontos > 0 ? c.pontos + ' pontos no Xbox' : '', c.en), 'dim');
      if (c.dica) par(m, c.dica);
      const k = D.linhaDe(c);
      if (c.meta > 1 && !ok && c.conta && c.conta !== 'outras' && c.conta !== 'cem') contador(m, v, c.meta, '', n => { if (k) D.define(k, n); else { c.valor = n; if (n >= c.meta) c.feita = true; D.salvarProgresso(); } a.mudou(); }, a.pedirNumero);
      const b = botao(ok ? 'Desmarcar' : 'Marcar como feita', ok ? null : 'certo', !ok && !c.cats.length && !k && c.conta !== 'cem', () => marcarConq(a, c));
      const q = !ok && k ? botao('O que falta', 'menu', true, () => a.abrir(paginaDe(a, k))) : !ok && c.conta === 'cem' ? botao('Ver os 100%', 'grafico', true, () => a.aba(1)) : c.cats.length ? botao('Ver no mapa', 'mapa', true, () => a.soCategorias(c.nome, c.cats)) : null;
      if (q) botoes(m, q, b); else botoes(m, b);
    } });
}
function marcarConq(a, c) {
  const ok = D.feita(c);
  if (ok && !c.feita) { a.aviso('Esta conta sozinha pelo que você marcou no mapa'); return; }
  c.feita = !ok;
  if (ok && c.valor >= c.meta) c.valor = 0;
  const k = D.linhaDe(c);
  if (ok && k && D.feita(c)) D.define(k, 0);
  D.salvarProgresso();
  if (!ok) a.aviso('Conquista feita: ' + c.nome);
  a.mudou();
}
class UmaConquista extends Pagina { constructor(a, c) { super(a, 'Conquista', true); this.c = this.aberta = c; } encher() { this.filas.push(conquista(this.a, this.c)); } }

// ================================================================== guia
export class Guia extends Pagina {
  constructor(a) { super(a, 'Guia', false); }
  encher() {
    const a = this.a, L = this.filas, de = k => D.tem(k) + ' / ' + d.guia[k].length;
    const li = (n, sub, c, valor, p) => L.push(item(n, { sub, icone: typeof c === 'string' ? catId(c).icone : cat(c).icone, valor, seta: true, toque: () => a.abrir(p()) }));
    const u = catId('unique-weapon'), e = catId('standout-vehicle');
    L.push(secao('Para completar'));
    li('Animais', 'Foto e onde vive cada um', 'hunting', de('animais'), () => new Colecao(a, 'animais'));
    li('Peixes', 'Foto e onde pescar', 'fishing', de('peixes'), () => new Colecao(a, 'peixes'));
    li('Alvos do Bret', 'O que caçar para cada lista dele', 'unique-animal', de('alvos'), () => new Colecao(a, 'alvos'));
    li('Todos os veículos', 'Os modelos do jogo: 200 para os 100%', 'concessionaria', de('veiculos'), () => new Colecao(a, 'veiculos'));
    li('Armas comuns', 'Os modelos do jogo: 50 para os 100%', 'ammu-nation-standard', de('armas'), () => new Colecao(a, 'armas'));
    li('Armas lendárias', 'Foto e onde pegar cada arma única', 'unique-weapon', u.achados + ' / ' + u.total, () => new Locais(a, u.i));
    li('Carros especiais', 'Foto e onde fica cada um', 'standout-vehicle', e.achados + ' / ' + e.total, () => new Locais(a, e.i));
    li('Cartas colecionáveis', 'Veja a imagem de cada carta e marque as que já tem', d.cartas[0], D.conjuntos() + ' / ' + d.cartas.length, () => new Categorias(a, 'Cartas colecionáveis', d.cartas));
    L.push(secao('Ajuda na hora'));
    li('Lojas e serviços', 'Diga o que quer fazer e veja onde fica', 'casual-street', '', () => new Lojas(a));
    li('O que dá para perder', 'O que fazer antes de cada ponto sem volta', 'missao-secundaria', '', () => new Perdiveis(a));
    li('Missões secretas passo a passo', 'O que fazer agora em cada uma, na ordem certa', 'portal', d.trilhas.filter(t => D.atual(t) < 0).length + ' / ' + d.trilhas.length, () => new Trilhas(a));
    li('Segredos e easter eggs', 'Primeiro a pista, a resposta só se você quiser', 'easter-egg', '', () => new Categorias(a, 'Segredos e easter eggs', d.cats.filter(c => d.grupos[c.grupo].id === 'segredos' && c.id !== 'random-event').map(c => c.i)));
    li('Cheats', 'Os códigos e como liberar cada um', 'arcade', '', () => new Cheats(a));
    L.push(secao('O app'));
    const lj = (n, sub, g, p) => L.push(item(n, { sub, glifo: [g, LARANJA], seta: true, toque: () => a.abrir(p()) }));
    if (!a.instalado) lj('Instalar no celular', 'Abre em tela cheia, funciona sem internet e guarda o que você marcou', 'baixar', () => new Instalar(a));
    lj('Usar sem internet', 'Baixar o mapa, as fotos e o zoom máximo', 'baixar', () => new SemInternet(a));
    lj('Cópia de segurança', 'Salvar ou trazer de volta o que você marcou', 'salvar', () => new Copias(a));
    lj('Sobre e créditos', 'De onde vem o mapa e os dados', 'livro', () => new Sobre(a));
  }
}
class Categorias extends Pagina {
  constructor(a, t, cs) { super(a, t, true); this.t = t; this.cs = cs; }
  encher() { this.filas.push(grande('Ver todos no mapa', 'mapa', () => this.a.soCategorias(this.t, this.cs)), ...this.cs.map(c => categoria(this.a, cat(c)))); }
}
const corDaCarta = n => { const p = n.lastIndexOf(' ('); return p > 0 && n.endsWith(')') ? [n.slice(0, p), n.slice(p + 2, -1)] : [n, '']; };
export class Locais extends Pagina {
  constructor(a, i) {
    super(a, cat(i).nome, true);
    this.c = cat(i); this.f = 0; this.album = this.c.id.startsWith('card-');
    if (this.c.tipo !== 'l') this.filtros(this.album ? ['Todas', 'Faltam', 'Já tenho'] : ['Todos', 'Faltam', 'Achados'], 0, k => { this.f = k; this.atualizar(); });
  }
  encher() {
    const a = this.a, c = this.c, L = this.filas, passa = i => this.f === 0 || d.locais[i].achado === (this.f === 2);
    if (this.album) {
      this.ordem ||= doTipo([c.i]).sort((x, y) => d.locais[x].nome.localeCompare(d.locais[y].nome, 'pt'));
      L.push(nota('Toque na bolinha das que você já tem. Toque na carta para ver onde ela está.'), grande('Ver no mapa as que faltam', 'mapa', () => { const f = this.ordem.filter(i => !d.locais[i].achado); if (f.length) a.mostrarLocais(c.nome, f); else a.aviso('Conjunto completo'); }),
        secao('Você tem ' + c.achados + ' de ' + c.total, c.achados >= c.total ? 'completo' : ''));
      const v = this.ordem.filter(passa).map(i => { const l = d.locais[i], [nome, cor] = corDaCarta(l.nome); return { foto: '#' + D.fotoJogo(i), nome, sub: junta(cor, D.longe(l)), tem: l.achado, toque: () => a.irPara(i), aoMarcar: () => a.marcar(i) }; });
      L.push(...tresEmTres(v));
      if (!v.length) L.push(nota(this.f === 1 ? 'Você tem todas.' : 'Nenhuma marcada ainda.'));
      return;
    }
    if (!this.ordem || this.de !== d.pino) { this.de = d.pino; this.ordem = ateCap(doTipo([c.i])); if (d.pino) D.doMaisPerto(this.ordem); else porBairro(this.ordem); }
    if (c.dica) L.push(nota(c.dica));
    const n = this.ordem.length;
    L.push(grande('Ver no mapa', 'mapa', () => a.soCategorias(c.nome, [c.i])), pino(a), secao(c.tipo === 'l' ? num(n) + (n === 1 ? ' local' : ' locais') : num(c.achados) + ' de ' + num(c.total) + ' achados', d.pino ? 'do mais perto ao mais longe' : 'por bairro'),
      ...this.ordem.filter(passa).map(i => ({ ...local(a, i), ...marcaLocal(a, i) })));
  }
}

const NOME_LISTA = { animais: 'Animais', peixes: 'Peixes', alvos: 'Alvos do Bret', veiculos: 'Todos os veículos', armas: 'Armas comuns' };
const DICA_LISTA = { animais: 'Marque cada animal que você já registrou. Toque em um para ver a foto grande e as áreas onde ele vive.', peixes: 'Marque cada peixe que você já pescou. Toque em um para ver onde ele fica.', alvos: 'Animais que o Bret pede. Toque em um para ver as áreas no mapa.',
  veiculos: 'Marque os que você já dirigiu ou escaneou. O número acima também pode ser ajustado para bater com o do jogo.', armas: 'Marque as que você já teve. As armas lendárias, com pintura própria, ficam em outra lista do Guia.' };
const ICONE_LISTA = { veiculos: 'standout-vehicle', armas: 'unique-weapon', peixes: 'fishing' };
class Colecao extends Pagina {
  constructor(a, k) { super(a, NOME_LISTA[k], true); this.k = k; this.f = 0; this.filtros(['Todos', 'Faltam', 'Já tenho'], 0, i => { this.f = i; this.atualizar(); }); }
  encher() {
    const a = this.a, k = this.k, v = d.guia[k], l = D.linha(k), L = this.filas;
    this.dir.textContent = D.tem(k) + ' / ' + v.length;
    if (l) { const e = h('div', { c: 'bloco' }); contagem(a, e, l); par(e, DICA_LISTA[k]); this.antes.append(e); } else L.push(nota(DICA_LISTA[k]));
    const tenho = t => { t.tem = !t.tem; D.salvarProgresso(); a.mudou(); };
    for (const t of v) {
      if (this.f && t.tem !== (this.f === 2)) continue;
      const n = t.areas.length / 3;
      L.push(item(t.nome, { sub: t.texto || t.tipo || (n ? (n === 1 ? '1 área no mapa' : n + ' áreas no mapa') : t.en === t.nome ? '' : t.en), foto: t.foto ? '#' + t.foto : '', icone: catId(ICONE_LISTA[k] || 'hunting').icone, marca: t.tem, aoMarcar: () => tenho(t), dado: t,
        abre: m => {
          if (t.foto) m.append(h('button', { c: 'fotona', nome: 'Ampliar a foto', toque: () => a.ampliar('#' + t.foto) }, imagem(FOTO('#' + t.foto), '')));
          if (t.en && t.en !== t.nome) par(m, 'No jogo em inglês: ' + t.en, 'dim');
          const q = botao(t.tem ? 'Tirar da lista' : 'Já tenho', t.tem ? null : 'certo', !n && !t.tem, () => tenho(t));
          if (n) botoes(m, botao('Ver no mapa', 'mapa', true, () => a.mostrarAreas(t)), q); else botoes(m, q);
        } }));
    }
  }
}
class Lojas extends Pagina {
  constructor(a) { super(a, 'Lojas e serviços', true); }
  encher() {
    const a = this.a, L = this.filas;
    L.push(pino(a));
    for (const g of d.lojas) {
      L.push(secao(g.nome));
      for (const l of g.l) {
        const t = doTipo(l.cats);
        if (!t.length) continue;
        const p = d.pino ? D.maisPerto(t, 1)[0] : -1;
        L.push(item(l.nome, { sub: l.faz, icone: cat(l.cats[0]).icone, valor: num(t.length), dado: l, abre: m => {
          if (p >= 0) { const o = d.locais[p]; par(m, 'Mais perto do seu pino: ' + o.nome + ', ' + D.longe(o) + (D.lugar(o) ? ', em ' + D.lugar(o) : '') + '.'); }
          botoes(m, botao('Ver no mapa', 'mapa', true, () => a.soCategorias(l.nome, l.cats)), botao('Ir ao mais perto', 'perto', false, () => { if (p < 0) a.colocarPino(); else a.irPara(p); }));
        } }));
      }
    }
  }
}
class Perdiveis extends Pagina {
  constructor(a) { super(a, 'O que dá para perder', true); }
  encher() {
    const a = this.a, L = this.filas;
    for (const c of d.perdiveis) {
      if (d.capitulo > 0 && c.cap > d.capitulo) { L.push(secao('Capítulo ' + c.cap, 'escondido: sem spoiler')); continue; }
      L.push(secao(c.titulo, c.l.filter(p => d.perdFeitos.has(p.chave)).length + ' / ' + c.l.length));
      const s = (c.semVolta ? 'Ponto sem volta: ' + c.semVolta + '.\n' : '') + (c.antes ? (c.semVolta ? 'Antes dele: ' : '') + c.antes : '');
      if (s) L.push(nota(s));
      for (const p of c.l) { const ok = d.perdFeitos.has(p.chave); L.push(item(p.nome, { sub: p.quando, apagada: ok, marca: ok, aoMarcar: () => { D.perdivel(p.chave); a.mudou(); }, dado: p.chave, abre: m => { par(m, p.como); if (p.onde) par(m, 'Onde: ' + p.onde); } })); }
    }
  }
}
const cheat = c => item(c.nome, { sub: c.faz, dado: c, abre: m => { m.append(h('div', { c: 'codigo' }, c.codigo)); par(m, 'Para liberar: ' + c.libera); } });
class Cheats extends Pagina { constructor(a) { super(a, 'Cheats', true); } encher() { this.filas.push(nota(d.cheatComo)); for (const g of d.cheats) this.filas.push(secao(g.nome), ...g.l.map(cheat)); } }

// ================================================================== missoes secretas passo a passo
const iconeTrilha = t => { for (let k = t.p.length - 1; k >= 0; k--) if (t.p[k].l.length) return cat(d.locais[t.p[k].l[0]].cat).icone; return ''; };
function trilha(a, t) {
  const k = D.atual(t), n = D.feitas(t), T = t.p.length, ok = n === T;
  return item(t.nome, { sub: ok ? 'Terminada' : n > 0 ? `Etapa ${k + 1} de ${T}: ${t.p[k].t}` : junta(t.premio, d.capitulo > 0 && t.cap > d.capitulo ? 'a partir do capítulo ' + t.cap : ''), icone: iconeTrilha(t), apagada: ok, seta: true, barra: n > 0 ? [n / T, ok] : null, toque: () => a.abrir(new UmaTrilha(a, t)) });
}
class Trilhas extends Pagina {
  constructor(a) { super(a, 'Missões secretas', true); }
  encher() {
    const g = [[], [], []];
    for (const t of d.trilhas) { const n = D.feitas(t); g[n === t.p.length ? 2 : n > 0 ? 0 : 1].push(t); }
    this.dir.textContent = g[2].length + ' / ' + d.trilhas.length;
    this.filas.push(nota('Missões com várias etapas que o jogo quase não explica. Toque em uma e siga na ordem.'));
    ['Em andamento', 'Para começar', 'Terminadas'].forEach((s, i) => { if (g[i].length) this.filas.push(secao(s, String(g[i].length)), ...g[i].map(t => trilha(this.a, t))); });
  }
}
export function marcarEtapa(a, e, v) {
  if (!v && !D.podeDesmarcar(e)) { a.aviso('Esta etapa está pronta pelo que você marcou nela. Desmarque um por um na lista.'); return; }
  const m = D.etapa(e, v);
  a.mudou();
  a.aviso(v ? agora(e) : 'Etapa desmarcada', 'Desfazer', () => { D.desfazEtapa(e, !v, m); a.mudou(); });
}
export const agora = e => { const k = D.atual(e.de); return k < 0 ? 'Missão terminada: ' + e.de.nome : 'Agora: ' + e.de.p[k].t; };
export class UmaTrilha extends Pagina {
  constructor(a, t, k) { super(a, t.nome, true); this.t = t; this.ab = -1; this.at = -2; if (k != null) { this.ab = k; this.at = D.atual(t); } }
  encher() {
    const a = this.a, t = this.t, L = this.filas, k = D.atual(t), n = D.feitas(t);
    if (k !== this.at) this.at = this.ab = k;    // terminou uma etapa: abre a proxima
    this.dir.textContent = k < 0 ? 'Terminada' : n + ' de ' + t.p.length; this.dir.classList.toggle('ok', k < 0);
    L.push(nota(t.premio + (t.cap > 0 ? '\nA partir do capítulo ' + t.cap : '')));
    t.p.forEach((e, i) => this.etapa(e, i));
    L.push(secao(''));
    if (k >= 0) L.push(item('Já fiz esta missão inteira', { glifo: ['certo', VERDE], toque: () => this.toda(true) }));
    if (n > 0) L.push(item('Começar de novo', { sub: 'Desmarca todas as etapas', glifo: ['fechar', CINZA], toque: () => this.toda(false) }));
    if (t.en) L.push(nota('No jogo em inglês: ' + t.en));
  }
  toda(v) { const g = D.guardaTrilha(this.t); D.trilhaToda(this.t, v); this.a.mudou(); this.a.aviso(v ? 'Missão terminada: ' + this.t.nome : 'Missão desmarcada', 'Desfazer', () => { D.voltaTrilha(g); this.a.mudou(); }); }
  etapa(e, i) {
    const a = this.a, L = this.filas, ok = D.pronta(e), ag = i === this.at, ab = i === this.ab;
    L.push(item(e.t, { sub: ok ? '' : e.l.length > 1 && !e.um ? `Faltam ${Math.max(0, e.quer - D.achados(e))} de ${e.quer}` : ag ? 'Faça agora' : '', numero: [i + 1, ag], apagada: ok && !ab, marca: ok, aoMarcar: () => marcarEtapa(a, e, !ok), dado: e, toque: () => { this.ab = ab ? -1 : i; this.atualizar(); } }));
    if (!ab) return;
    if (e.d) L.push(nota(e.d));
    if (!e.l.length) return;
    if (e.l.length === 1) { L.push(grande('Ver no mapa', 'mapa', () => a.irPara(e.l[0]))); return; }
    const l = e.l.filter(q => e.um || !d.locais[q].achado);
    if (e.um) {
      if (d.pino) { const p = D.maisPerto(l, 1)[0]; L.push(grande('Ir ao mais perto  (' + D.longe(d.locais[p]) + ')', 'perto', () => a.irPara(p))); }
      L.push(grande('Ver todos no mapa', 'mapa', () => a.mostrarLocais(e.t, l)));
      return;
    }
    if (l.length) L.push(grande('Ver no mapa as que faltam', 'mapa', () => a.mostrarLocais(e.t, l)));
    L.push(...e.l.map(q => localMarca(a, q, false)));
  }
}

// ================================================================== filtros, perto, rota, varios no mesmo ponto
export class Filtros extends Pagina {
  constructor(a) { super(a, 'O que aparece no mapa', true); }
  encher() {
    const a = this.a, L = this.filas, troca = () => { D.salvarFiltros(); M.filtrou(); a.mudou(); };
    this.dir.textContent = num(d.locais.filter(m => cat(m.cat).visivel && !(d.esconder && m.achado) && (d.capitulo === 0 || m.cap <= d.capitulo)).length) + ' locais';
    const esc = () => { d.esconder = !d.esconder; troca(); };
    L.push(item('Esconder o que já achei', { sub: 'O mapa mostra só o que ainda falta', glifo: ['semolho', ROSA], marca: d.esconder, aoMarcar: esc, toque: esc }));
    L.push(item('Sem spoiler da história', { sub: d.capitulo === 0 ? 'Desligado: mostra a história toda' : 'Mostrando até o capítulo ' + d.capitulo, glifo: ['relogio', ROSA], dado: 'cap', abre: m => {
      par(m, 'Escolha o capítulo em que você está. O mapa, a busca e o guia escondem o que vem depois.');
      m.append(h('div', { c: 'fluxo' }, ...[0, 1, 2, 3, 4, 5].map(i => ficha(i ? 'Capítulo ' + i : 'História toda', d.capitulo === i, () => { d.capitulo = i; troca(); }))));
    } }));
    L.push(item('Ligar de uma vez', { sub: 'Padrão, só colecionáveis, tudo ou nada', glifo: ['camadas', ROSA], dado: 'todos', abre: m => m.append(h('div', { c: 'fluxo' }, ...[['Padrão', c => !c.desl], ['Só colecionáveis', c => c.tipo === 'c'], ['Tudo', () => true], ['Nada', () => false]].map(([n, f]) => ficha(n, false, () => { for (const c of d.cats) c.visivel = f(c); troca(); })))) }));
    L.push(secao('Tipos de local', 'toque para escolher'));
    for (const g of d.grupos) {
      const on = g.cats.filter(c => cat(c).visivel).length, tudo = on === g.cats.length;
      L.push(item(g.nome, { sub: !on ? 'Nenhum ligado' : tudo ? 'Todos ligados' : on + ' de ' + g.cats.length + ' ligados', icone: cat(g.cats[0]).icone, apagada: !on, dado: g, marca: tudo, aoMarcar: () => { for (const c of g.cats) cat(c).visivel = !tudo; troca(); },
        abre: m => m.append(h('div', { c: 'fluxo' }, ...g.cats.map(cat).map(c => h('button', { c: 'tipo' + (c.visivel ? ' on' : ''), 'aria-pressed': String(c.visivel), toque: () => { c.visivel = !c.visivel; troca(); } }, imagem(c.icone, ''), h('span', null, c.nome))))) }));
    }
  }
}
export class Perto extends Pagina {
  constructor(a) {
    super(a, 'O que falta perto', true);
    this.g = [-1, ...d.grupos.map((_, i) => i).filter(i => d.grupos[i].cats.some(c => cat(c).tipo !== 'l'))]; this.f = -1;
    this.filtros(this.g.map(i => i < 0 ? 'Tudo' : d.grupos[i].nome), 0, i => { this.f = this.g[i]; this.ordem = null; this.atualizar(); });
  }
  encher() {
    const a = this.a, L = this.filas;
    L.push(pino(a));
    if (!d.pino) return;
    if (!this.ordem || this.de !== d.pino) {
      this.de = d.pino;
      this.ordem = D.doMaisPerto(ateCap(d.locais.filter(m => { const c = cat(m.cat); return !m.achado && c.tipo !== 'l' && (this.f < 0 ? c.visivel : c.grupo === this.f); }).map(m => m.i))).slice(0, 100);
    }
    if (!this.ordem.length) { L.push(nota('Não falta nada deste tipo.')); return; }
    L.push(grande('Fazer uma rota com os 10 mais perto', 'rota', () => rota10(a, this.ordem.filter(i => !d.locais[i].achado))));
    for (const i of this.ordem) L.push({ ...local(a, i), valor: D.longe(d.locais[i]), sub: D.tipoLugar(d.locais[i]), ...marcaLocal(a, i) });
  }
}
export class Rota extends Pagina {
  constructor(a) { super(a, 'Rota', true); }
  encher() {
    const a = this.a, L = this.filas, n = d.rota.length;
    this.dir.textContent = n ? n + (n === 1 ? ' parada' : ' paradas') : '';
    if (!n) { L.push(nota('Nenhuma parada ainda. Toque em um local do mapa e depois em Rota, ou use “O que falta perto” para montar uma rota pronta.')); return; }
    const p0 = d.locais[d.rota[0]]; let [x, y] = d.pino || [p0.x, p0.y], t = 0;
    const tr = d.rota.map(i => { const m = d.locais[i], e = Math.hypot(m.x - x, m.y - y); x = m.x; y = m.y; t += e; return e; });
    L.push(grande('Ver a rota no mapa', 'mapa', () => a.mostrarLocais('Rota', [...d.rota])));
    if (n > 1) L.push(item('Pôr na ordem mais curta', { sub: d.pino ? 'Começa no seu pino' : 'Começa na primeira parada', glifo: ['rota', ROSA], toque: () => { D.ordenarRota(...(d.pino || [p0.x, p0.y])); a.aviso('Rota na ordem mais curta'); a.mudou(); } }));
    L.push(secao('Paradas', metros(t) + ' em linha reta'));
    const salva = () => { D.salvarRota(); a.mudou(); }, mover = (k, p) => { const j = k + p; if (j < 0 || j >= n) return; [d.rota[k], d.rota[j]] = [d.rota[j], d.rota[k]]; salva(); };
    d.rota.forEach((i, k) => {
      const m = d.locais[i];
      L.push(item(k + 1 + '.  ' + m.nome, { sub: junta(D.lugar(m), tr[k] > 0 ? (k ? 'mais ' : 'a ') + metros(tr[k]) : ''), icone: cat(m.cat).icone, apagada: m.achado, dado: i, ...marcaLocal(a, i), abre: e => {
        botoes(e, botao('Ver no mapa', 'mapa', true, () => a.irPara(i)), botao('Tirar', 'fechar', false, () => { d.rota = d.rota.filter(q => q !== i); salva(); }));
        botoes(e, botao('Subir', 'cima', false, () => mover(k, -1)), botao('Descer', 'baixo', false, () => mover(k, 1)));
      } }));
    });
    if (d.rota.some(i => d.locais[i].achado)) L.push(item('Tirar as que já achei', { glifo: ['certo', VERDE], toque: () => { d.rota = d.rota.filter(i => !d.locais[i].achado); salva(); } }));
    L.push(item('Apagar a rota', { glifo: ['fechar', CINZA], toque: () => { const r = d.rota; d.rota = []; salva(); a.aviso('Rota apagada', 'Desfazer', () => { d.rota = r; salva(); }); } }));
  }
}
export class Aqui extends Pagina { constructor(a, l) { super(a, l.length + ' locais neste ponto', true); this.l = l; } encher() { this.filas.push(...this.l.map(i => ({ ...local(this.a, i), sub: D.tipoLugar(d.locais[i]), ...marcaLocal(this.a, i) }))); } }

// ================================================================== busca
const TIPOS = ['Tudo', 'No mapa', 'Categorias', 'Lojas e serviços', 'Listas', 'Conquistas', 'História', 'Cheats', 'Missões secretas'];
const CAMPO = ['', 'locais', 'cats', 'lojas', 'itens', 'conquistas', 'historia', 'cheats', 'trilhas'];
const ATALHOS = [['safe', 'Cofres'], ['unique-weapon', 'Armas únicas'], ['unique-clothing', 'Roupas'], ['veiculo-raro', 'Carros'], ['casual-street', 'Comprar roupa', 'casual-street', 'sportswear', 'formal', 'souvenir-swimwear', 'thrift', 'footwear'], ['haircut', 'Cabelo'],
  ['ammu-nation-standard', 'Ammu-Nation', 'ammu-nation-standard', 'ammu-nation-high-end', 'ammu-nation-hunting', 'ammu-nation-pawn'], ['gas-station', 'Postos']];
export class Busca extends Pagina {
  constructor(a, tipo) {
    super(a, '', true);
    this.t0 = this.t = tipo || 0; this.reg = -1; this.lim = 80; this.perto = this.falta = false; this.r = null;
    this.campo = h('input', { type: 'search', placeholder: tipo === 5 ? 'Buscar conquista…' : 'O que você procura?', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'search', 'aria-label': 'Buscar', autocorrect: 'off' });
    this.limpa = icone('fechar', 'Limpar a busca', () => { this.campo.value = ''; this.campo.focus(); this.procurar(); }, 'menor'); this.limpa.hidden = true;
    this.tit.replaceWith(h('div', { c: 'busca' }, this.campo, this.limpa)); this.dir.remove();
    this.f1 = h('div', { c: 'fileira' }); this.f2 = h('div', { c: 'fileira' }); this.topo.append(this.f1, this.f2);
    let e = 0;
    this.campo.addEventListener('input', () => { this.limpa.hidden = !this.campo.value; clearTimeout(e); e = setTimeout(() => this.procurar(), 110); });
    this.campo.addEventListener('keydown', k => { if (k.key === 'Enter') { D.lembrar(this.campo.value); this.campo.blur(); } });
    this.rolo.addEventListener('touchmove', () => this.campo.blur(), { passive: true });
  }
  procurar() {
    const q = this.campo.value;
    this.t = this.t0; this.reg = -1; this.lim = 80;
    this.r = q.trim().length < 2 ? null : B.procurar(q, ...(d.pino || M.centro()));
    this.n = 60; this.aberta = null; this.atualizar(); this.rolo.scrollTop = 0;
  }
  usou() { D.lembrar(this.campo.value); }
  locais() {
    const r = this.r, f = this.falta || r.falta, l = r.locais.filter(i => { const m = d.locais[i]; return !(f && (m.achado || cat(m.cat).tipo === 'l')) && (this.reg < 0 || m.g === this.reg); });
    return this.maisPerto() ? D.doMaisPerto(l) : l;
  }
  maisPerto() { return !!d.pino && (this.perto || this.r.perto); }
  encher() {
    const a = this.a, r = this.r, L = this.filas;
    this.f1.hidden = this.f2.hidden = true;
    if (!r) {
      if (!this.t0) {
        this.antes.append(h('div', { c: 'atalhos' }, ...ATALHOS.map(s => h('button', { toque: () => a.soCategorias(s[1], (s.length > 2 ? s.slice(2) : [s[0]]).map(q => d.catIdx.get(q))) }, imagem(catId(s[0]).icone, ''), h('span', null, s[1])))));
        L.push(nota('Escreva do seu jeito, mesmo com erro: “cofre vice beach”, “posto perto”, “cortar cabelo”, “armas que faltam”.'));
      }
      const l = D.recentes();
      if (l.length) L.push(secao('Buscas recentes'), ...l.map(s => item(s, { glifo: ['relogio', CINZA], toque: () => { this.campo.value = s; this.limpa.hidden = false; this.procurar(); } })), item('Apagar as buscas recentes', { apagada: true, glifo: ['fechar', CINZA], toque: () => { D.esquecerBuscas(); this.atualizar(); } }));
      return;
    }
    if (B.vazio(r)) { L.push(nota(`Nada com “${r.q}”. Tente uma palavra só, o nome do bairro ou o nome em inglês.`)); return; }
    const l = this.locais(), n = CAMPO.map(k => k ? r[k].length : 0);
    if (this.t && !n[this.t]) this.t = 0;
    this.pintar(n);
    if (r.parecido) L.push(nota(`Nada igual a “${r.q}”. O mais parecido:`));
    if (this.t) { this.parte(this.t, l, 1e9); return; }
    const o = [8, 2, 3, 1, 4, 5, 6, 7].filter(k => n[k] > 0).map(k => [k, this.notaDe(k, l)]).sort((x, y) => x[1] - y[1]);
    for (const [k] of o) this.parte(k, l, k === 1 ? (o.length === 1 ? 40 : 8) : 3);
  }
  notaDe(k, l) {
    const r = this.r, q = s => B.nota(s, r);
    if (k === 1) return l.length ? q(d.locais[l[0]].nome) : 9;
    if (k === 2) return Math.max(0, q(cat(r.cats[0]).nome) - 1);
    if (k === 8) return Math.min(1, q(r.trilhas[0].nome));
    if (k === 4) return q(r.itens[0][0].nome);
    return q(r[CAMPO[k]][0].nome) + (k === 6 ? 1 : 0);
  }
  pintar(n) {
    const r = this.r, tem = n.filter(q => q > 0).length, x = this.f2.scrollLeft;
    this.f1.hidden = tem < 2;
    this.f1.replaceChildren(...TIPOS.map((s, k) => k && !n[k] ? null : ficha(k ? s + '  ' + num(n[k]) : s, k === this.t, () => { this.t = k; this.lim = 80; this.atualizar(); this.rolo.scrollTop = 0; })).filter(Boolean));
    if (n[1] < 3 || this.t > 1) return;
    this.f2.hidden = false;
    const liga = (s, on, f) => ficha(s, on, () => { f(); this.atualizar(); }, 'fina'), c = new Map();
    for (const i of r.locais) { const g = d.locais[i].g; if (g >= 0) c.set(g, (c.get(g) || 0) + 1); }
    const g = [...c].sort((p, q) => q[1] - p[1]);
    this.f2.replaceChildren(liga('Mais perto', this.maisPerto(), () => { if (!d.pino) { this.perto = true; this.a.colocarPino(); return; } const v = !this.maisPerto(); r.perto = false; this.perto = v; }),
      liga('Só o que falta', this.falta || r.falta, () => { if (r.falta) r.falta = this.falta = false; else this.falta = !this.falta; }), ...(g.length > 1 ? g.map(([i, q]) => liga(d.regioes[i] + '  ' + num(q), this.reg === i, () => { this.reg = this.reg === i ? -1 : i; })) : []));
    this.f2.scrollLeft = x;
  }
  parte(k, l, max) {
    const a = this.a, r = this.r, L = this.filas, v = k === 1 ? l : r[CAMPO[k]], T = v.length, so = this.t > 0;
    if (!so || k === 1) L.push(secao(TIPOS[k], k === 1 ? (this.maisPerto() ? 'do mais perto ao mais longe' : num(T)) : T > max ? String(T) : ''));
    if (k === 1) {
      if (!T) { L.push(nota(this.falta || r.falta ? 'Aqui não falta nenhum.' : 'Nenhum neste bairro.')); return; }
      if (r.perto && !d.pino) L.push(pino(a));
      if (T > 1) L.push(grande(`Mostrar os ${num(T)} no mapa`, 'mapa', () => { this.usou(); a.mostrarLocais('“' + r.q + '”', l); }));
    }
    const n = Math.min(T, so ? this.lim : max);
    for (let i = 0; i < n; i++) L.push(this.uma(k, v[i]));
    if (n < T) L.push(item(so ? 'Mostrar mais' : 'Ver todos: ' + num(T), { glifo: [so ? 'baixo' : 'buscar', ROSA], toque: () => { if (so) this.lim += 200; else this.t = k; this.n = Math.max(this.n, this.lim); this.atualizar(); if (!so) this.rolo.scrollTop = 0; } }));
  }
  uma(k, o) {
    const a = this.a, r = this.r, z = s => B.destaca(s, r), ir = f => () => { this.usou(); f(); };
    if (k === 1) {
      const m = d.locais[o], c = cat(m.cat), t = D.tipoDe(c), lg = D.lugar(m), s = [];
      for (const q of [t.toLowerCase() !== m.nome.toLowerCase() ? z(t) : null, lg ? z(lg) : null, d.pino ? [D.longe(m)] : null]) if (q) { if (s.length) s.push('  ·  '); s.push(...q); }
      return { ...local(a, o), titulo: z(m.nome), sub: s, extra: B.trecho(o, r), toque: ir(() => a.irPara(o)), ...marcaLocal(a, o) };
    }
    if (k === 2) { const f = categoria(a, cat(o)); return { ...f, titulo: z(cat(o).nome), toque: ir(f.toque) }; }
    if (k === 3) return item(z(o.nome), { sub: z(o.faz), icone: cat(o.cats[0]).icone, seta: true, toque: ir(() => a.soCategorias(o.nome, o.cats)) });
    if (k === 4) { const [t, q] = o; return item(z(t.nome), { sub: junta(NOME_LISTA[q], t.tipo), foto: t.foto ? '#' + t.foto : '', glifo: ['livro', ROSA], marca: t.tem, aoMarcar: () => { t.tem = !t.tem; D.salvarProgresso(); a.mudou(); }, toque: ir(() => { const p = new Colecao(a, q); a.abrir(p); p.mostrar(t); }) }); }
    if (k === 5) { const ok = D.feita(o); return item(z(o.nome), { sub: o.oculta && !ok ? 'Conquista secreta. Toque para ver.' : z(o.fazer), glifo: ['trofeu', ok ? CORES[o.grau] : APAGADO], valor: ok ? 'Feita' : o.meta > 1 ? num(D.valorC(o)) + '/' + num(o.meta) : '', seta: true, toque: ir(() => a.abrir(new UmaConquista(a, o))) }); }
    if (k === 6) return item(z(o.nome), { sub: o.quando, glifo: ['relogio', LARANJA], seta: true, toque: ir(() => { const p = new Perdiveis(a); a.abrir(p); p.mostrar(o.chave); }) });
    if (k === 8) { const f = trilha(a, o); return { ...f, titulo: z(o.nome), toque: ir(f.toque) }; }
    return { ...cheat(o), titulo: z(o.nome) };
  }
}

// ================================================================== instalar, sem internet, copias, sobre
class Instalar extends Pagina {
  constructor(a) { super(a, 'Instalar no celular', true); }
  encher() {
    const L = this.filas, a = this.a;
    if (a.convite) L.push(grande('Instalar agora', 'baixar', () => a.convite.prompt()));
    L.push(secao('No iPhone'), item('Abra este site no Safari', { numero: [1] }), item('Toque no botão Compartilhar', { sub: 'O quadrado com a seta para cima', numero: [2] }), item('Escolha “Adicionar à Tela de Início”', { sub: 'Depois abra pelo ícone novo', numero: [3] }),
      secao('No Android'), item('Abra este site no Chrome', { numero: [1] }), item('Toque nos três pontinhos e em “Instalar app”', { numero: [2] }),
      nota('O app instalado guarda as marcas separado do navegador. Se você já marcou coisas por aqui, salve uma cópia de segurança e traga no app instalado.'));
  }
}
const CACHE_MAPA = 'mapa-v1', MEGA = [['base', 'Mapa e fotos do jogo', 92, 'mapa'], ['day', 'Zoom máximo, de dia', 64, 'sol'], ['night', 'Zoom máximo, à noite', 55, 'lua'], ['fotos', 'Fotos dos locais', 93, 'olho']];
const baixas = MEGA.map(([id, nome, mb, g]) => ({ id, nome, mb, g, feitos: -1, total: 0, rodando: false, erro: '' }));
function enderecos(b) {
  if (b.id === 'fotos') return [...new Set(d.locais.map(m => m.foto).filter(Boolean))].map(f => d.urlFotos + f);
  if (b.id !== 'base') return M.quadrados(5).map(([x, y]) => M.endereco(b.id === 'night' ? 1 : 0, 5, x, y));
  const l = new Set();
  for (const t of [0, 1]) for (let z = 0; z <= 4; z++) for (const [x, y] of M.quadrados(z)) l.add(M.endereco(t, z, x, y));
  for (const m of d.locais) if (m.fj) l.add(FOTO('#' + m.fj));
  for (const k in d.guia) for (const t of d.guia[k]) if (t.foto) l.add(FOTO('#' + t.foto));
  return [...l];
}
const inteiro = u => new URL(u, location.href).href;
async function contar(b) {
  const c = await caches.open(CACHE_MAPA), tem = new Set((await c.keys()).map(q => q.url)), l = enderecos(b);
  b.total = l.length; b.faltam = l.filter(u => !tem.has(inteiro(u))); b.feitos = b.total - b.faltam.length;
}
async function baixar(b, mudou) {
  if (b.rodando) return;
  b.rodando = true; b.erro = ''; mudou();
  await contar(b);
  navigator.storage?.persist?.();
  let i = 0, falhas = 0;
  const c = await caches.open(CACHE_MAPA), um = async () => {
    while (b.rodando && falhas < 12 && i < b.faltam.length) {
      const u = inteiro(b.faltam[i++]);
      try {
        const r = await fetch(u, { mode: 'cors', credentials: 'omit' });
        if (!r.ok && r.status !== 404) throw 0;
        await c.put(u, r.ok ? r : new Response('', { status: 200 }));  // vazio = mar
        falhas = 0; b.feitos++;
      } catch (e) { if (e && e.name === 'QuotaExceededError') { b.erro = 'Falta espaço no celular.'; falhas = 99; } else { falhas++; await new Promise(q => setTimeout(q, 400)); } }
    }
  };
  const t = setInterval(mudou, 700);
  await Promise.all(Array.from({ length: 6 }, um));
  clearInterval(t);
  if (falhas >= 12 && !b.erro) b.erro = 'A internet caiu. Toque em Continuar quando ela voltar.';
  b.rodando = false; mudou();
}
class SemInternet extends Pagina {
  constructor(a) { super(a, 'Usar sem internet', true); }
  encher() {
    const a = this.a, L = this.filas, mudou = () => { a.acordado(baixas.some(b => b.rodando)); if (this.el.isConnected) this.atualizar(); };
    if (!window.caches) { L.push(nota('Este navegador não deixa guardar arquivos. Abra no Safari ou no Chrome, pelo endereço normal do site.')); return; }
    if (!this.contou) { this.contou = true; Promise.all(baixas.map(b => b.rodando || contar(b))).then(mudou, () => { }); }
    L.push(nota('A busca, as listas e o guia já funcionam sem internet. O mapa e as fotos que você abre ficam guardados. Para ter tudo antes de sair de casa, baixe aqui.'));
    for (const b of baixas) {
      const tudo = b.total > 0 && b.feitos >= b.total, f = b.total ? Math.max(0, b.feitos) / b.total : 0;
      L.push(item(b.nome, { sub: b.erro || (tudo ? 'Tudo guardado no celular' : b.rodando ? 'Baixando. Deixe o app aberto.' : b.mb + ' MB no total'), valor: b.feitos < 0 ? '' : tudo ? 'Pronto' : Math.floor(f * 100) + '%', corValor: tudo ? VERDE : null, glifo: [b.g, LARANJA], barra: [f, tudo], sempre: true, dado: b,
        abre: m => {
          const v = botao(b.rodando ? 'Parar' : b.feitos > 0 && !tudo ? 'Continuar' : 'Baixar', b.rodando ? 'fechar' : 'baixar', true, () => { if (b.rodando) { b.rodando = false; mudou(); } else baixar(b, mudou); });
          const x = botao('Apagar', null, false, () => a.perguntar('Apagar ' + b.nome.toLowerCase() + '?', 'Os arquivos saem do celular. Dá para baixar de novo depois.', 'Apagar', async () => { const c = await caches.open(CACHE_MAPA); await Promise.all(enderecos(b).map(u => c.delete(inteiro(u)))); await contar(b); mudou(); }));
          if (tudo) botoes(m, x); else if (b.feitos > 0 && !b.rodando) botoes(m, v, x); else botoes(m, v);
        } }));
    }
  }
}
class Copias extends Pagina {
  constructor(a) { super(a, 'Cópia de segurança', true); }
  encher() {
    const a = this.a, L = this.filas, l = D.copias();
    L.push(nota('Guarda o que você achou, favoritos, conquistas, listas e itens da história em um arquivo. Trazer uma cópia só soma: nada do que está marcado aqui é apagado.'), grande('Salvar uma cópia', 'baixar', () => a.salvarCopia()),
      item('Trazer de um arquivo', { sub: 'Do app do PC, do Android ou de outro celular', glifo: ['salvar', LARANJA], seta: true, toque: () => a.escolherCopia() }));
    if (l.length) L.push(secao('Cópias automáticas', 'uma por dia, as 7 últimas'), ...l.map(n => { const q = n.split('-').reverse().join('/'); return item(q, { sub: 'Toque para trazer', glifo: ['relogio', CINZA], toque: () => a.perguntar('Trazer a cópia de ' + q + '?', 'O que estava marcado naquele dia volta a ficar marcado. O resto continua como está.', 'Trazer', () => a.trazer(D.lerCopia(n))) }); }));
  }
}
class Sobre extends Pagina {
  constructor(a) { super(a, 'Sobre e créditos', true); }
  encher() {
    this.filas.push(nota(`Mapa GTA VI 3.0\nDados de ${d.atualizado}: ${num(d.locais.length)} locais em ${d.cats.length} tipos, ${d.conquistas.length} conquistas.\nFeito por fãs, sem ligação com a Rockstar Games.`),
      nota('Sem cadastro, sem anúncios e sem coleta de dados. O que você marca fica só neste aparelho.'), secao('De onde vêm o mapa e os dados'),
      ...d.creditos.map(c => item(c[0], { sub: c[1], inteiro: true, glifo: [c[2] ? 'link' : 'livro', LARANJA], toque: c[2] ? () => window.open(c[2], '_blank', 'noopener,noreferrer') : null })));
  }
}
