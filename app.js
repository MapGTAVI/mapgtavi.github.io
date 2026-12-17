// Mapa GTA VI para celular (PWA). Mesma logica do app de PC:
// busca com acento/erro de digitacao/apelido/sinonimo, abas Mapa/Perto/Rota/Trofeus, sem spoiler por capitulo,
// modo noite, icones agrupados com numero, zoom suave. Nada sai do aparelho: estado so no localStorage.
'use strict';
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const LS = 'mapa6.';
const ld = (k, d) => { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
const sv = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (_) {} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();

// ======================================================================= busca (porta de main.cpp)
const fold = s => {  // sem acento e minusculo, 1 caractere -> 1 caractere (mantem as posicoes para destacar)
  let o = '';
  for (let i = 0; i < s.length; i++) { const d = s[i].normalize('NFD')[0], l = d.toLowerCase(); o += l.length === 1 ? l : d; }
  return o;
};
const ALNUM = /[\p{L}\p{N}]/u;
const phon = w => {  // forma "fonetica" (pt/en): bryan = brian, carro = caro
  let o = '';
  for (let i = 0; i < w.length; i++) {
    let c = w[i]; const n = w[i + 1] || '';
    if (c === 'p' && n === 'h') { o += 'f'; i++; continue; }
    if ((c === 's' || c === 'c') && n === 'h') { o += 'x'; i++; continue; }
    if (c === 'q' && n === 'u') { o += 'k'; i++; continue; }
    if (c === 'c') { o += (n === 'e' || n === 'i') ? 's' : 'k'; continue; }
    if (c === 'h') continue;
    if (c === 'y') c = 'i'; else if (c === 'w') c = 'v'; else if (c === 'z') c = 's'; else if (c === 'q') c = 'k';
    if (o && o[o.length - 1] === c) continue;
    o += c;
  }
  if (o.length > 3 && o.endsWith('s')) o = o.slice(0, -1);
  return o;
};
const phonTokens = text => {
  const r = []; let cur = '';
  const push = () => { if (cur.length >= 2) { const p = phon(cur); if (!r.includes(p)) r.push(p); } cur = ''; };
  for (const c of text) { if (ALNUM.test(c)) cur += c; else push(); }
  push();
  return r;
};
const editDist = (a, b, maxd) => {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > maxd) return maxd + 1;
  let prev = Array.from({length: m + 1}, (_, j) => j), cur = new Array(m + 1);
  for (let i = 1; i <= n; i++) {
    cur[0] = i; let best = i;
    for (let j = 1; j <= m; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > maxd) return maxd + 1;
    [prev, cur] = [cur, prev];
  }
  return prev[m];
};
const fuzzyIn = (pw, toks) => {
  if (pw.length < 3) return false;
  const maxd = pw.length >= 8 ? 2 : (pw.length >= 4 ? 1 : 0);
  for (const t of toks) {
    if (t.startsWith(pw)) return true;
    if (editDist(pw, t, maxd) <= maxd) return true;
    if (t.length > pw.length && pw.length >= 5 && editDist(pw, t.slice(0, pw.length), maxd) <= maxd) return true;
  }
  return false;
};
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'o', 'a', 'os', 'as', 'e', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'the', 'of',
  'para', 'pra', 'com', 'onde', 'fica', 'tem', 'meu', 'minha', 'ao']);
let syn = [], synIdx = new Map();
const wordTier = (w, pw, name, other, ph, catText, catPhon, desc) => {  // 0 melhor ... 5 so na descricao; -1 nao achou
  if (name.includes(w)) return 0;
  if (other.includes(w)) return 1;
  if (catText && catText.includes(w)) return 2;
  const gi = synIdx.get(w);
  if (gi !== undefined)
    for (const s of syn[gi]) {
      if (s === w || s.length < 3) continue;
      if (name.includes(s) || other.includes(s)) return 1;
      if (catText && catText.includes(s)) return 2;
    }
  if (fuzzyIn(pw, ph)) return 3;
  if (fuzzyIn(pw, catPhon)) return 4;
  if (desc != null && w.length >= 4 && desc.includes(w)) return 5;
  return -1;
};

// ======================================================================= dados e estado
let D, groups = [], cats = [], marks = [];
let T = {res0: 32, zMax: 6, origin: 16384, extW: -12032, extE: 5120, extS: -10112, extN: 12032, url: ''};
const st = {
  sel: -1, onlyFav: false, hideFound: false, chapter: 0, radius: 1, tab: 0, night: false, route: [],
  query: '', resCats: [], resMarks: [], resTotal: 0, soloPrev: null, spoil: 0, missDone: new Set(),
  // lojas e itens
  who: 'J', iq: '', ig: -1, it: -1, toTop: false, ic: -1, onlyLock: false, onlyWish: false, wish: new Set(), openItem: -1, openType: -1, storesAll: -1,
  pg: {itens: 0, busca: 0, segredos: 0, lojas: 0, gal: 0}, gal: '', big: '',
};
const ROWS = 50, GAL = 48;
let LJ = null, items = [], markIdx = new Map();
const RADIUS = [200, 500, 1000, 2000];
let view = {cx: -3000, cy: 1500, res: 16};

function loadState() {
  const fav = new Set(ld('favoritos', [])), found = new Set(ld('encontrados', [])), hidden = new Set(ld('ocultas', [])),
    extras = new Set(ld('extras', [])), closed = new Set(ld('fechados', []));
  for (const c of cats) { c.visible = c.hiddenDefault ? extras.has(c.id) : !hidden.has(c.id); c.found = 0; }
  for (const g of groups) g.collapsed = closed.has(g.id);
  for (const m of marks) { m.fav = fav.has(m.id); m.found = found.has(m.id); if (m.found) cats[m.cat].found++; }
  st.onlyFav = ld('soFavoritos', false); st.hideFound = ld('esconderAchados', false);
  st.chapter = clamp(ld('capitulo', 0) | 0, 0, 5); st.radius = clamp(ld('raio', 1) | 0, 0, 3);
  st.tab = clamp(ld('aba', 0) | 0, 0, 8); st.who = ld('quem', 'J'); st.wish = new Set(ld('quero', [])); st.night = ld('noite', false);
  const idx = new Map(marks.map((m, i) => [m.id, i]));
  st.route = ld('rota', []).map(id => idx.get(id)).filter(i => i !== undefined);
  st.soloPrev = ld('soloAntes', null);
  st.missDone = new Set(ld('perdiveis', []));
  const v = ld('vista', null);
  if (v && isFinite(v.cx) && isFinite(v.res)) view = {cx: v.cx, cy: v.cy, res: v.res}; else homeView();
  const s = ld('local', '');
  if (s && idx.has(s)) st.sel = idx.get(s);
}
const saveRoute = () => sv('rota', st.route.map(i => marks[i].id));
const saveMarks = () => { sv('favoritos', marks.filter(m => m.fav).map(m => m.id)); sv('encontrados', marks.filter(m => m.found).map(m => m.id)); };
const saveCats = () => {
  sv('ocultas', cats.filter(c => !c.hiddenDefault && !c.visible).map(c => c.id));
  sv('extras', cats.filter(c => c.hiddenDefault && c.visible).map(c => c.id));
  sv('fechados', groups.filter(g => g.collapsed).map(g => g.id));
  sv('soFavoritos', st.onlyFav); sv('esconderAchados', st.hideFound); sv('capitulo', st.chapter);
};
let saveViewT = 0;
const saveView = () => { clearTimeout(saveViewT); saveViewT = setTimeout(() => sv('vista', {cx: +view.cx.toFixed(1), cy: +view.cy.toFixed(1), res: +view.res.toFixed(4)}), 800); };

function loadData(d) {
  D = d;
  const t = d.tiles || {};
  T = {res0: t.resolucaoZ0 || 32, zMax: t.zMax || 6, origin: t.origem ? t.origem[1] : 16384, url: t.url,
    extW: t.extent.west, extE: t.extent.east, extS: t.extent.south, extN: t.extent.north};
  syn = d.sinonimos || []; synIdx = new Map();
  syn.forEach((g, i) => g.forEach(w => synIdx.set(w, i)));
  const gIdx = new Map(), cIdx = new Map();
  groups = d.grupos.map((g, i) => (gIdx.set(g.id, i), {id: g.id, name: g.nome, collapsed: false, iconCat: -1}));
  cats = d.categorias.map((c, i) => {
    cIdx.set(c.id, i);
    const k = {id: c.id, name: c.nome, icon: c.icone || '', fold: fold(c.nome), kw: (c.a || []).map(v => ' | ' + v).join(''),
      hiddenDefault: !!c.oculta, group: gIdx.has(c.grupo) ? gIdx.get(c.grupo) : 0, count: 0, found: 0, visible: true, img: null};
    k.hasIcon = !!k.icon;
    k.secret = (d.segredos || []).includes(c.id);  // abre em 3 niveis: destino, pista, resposta
    return k;
  });
  marks = [];
  for (const m of d.locais) {
    const ci = cIdx.get(m.c);
    if (ci === undefined) continue;
    const kw = (m.a || []).map(v => ' | ' + v).join('');
    const k = {id: m.id, name: m.n, en: m.en || '', desc: m.d || '', region: m.r || '', cat: ci, x: m.x, y: m.y, cap: m.cap || 0, fav: false, found: false};
    k.foldName = fold(k.name);
    k.fold = k.foldName + ' | ' + fold(k.en) + kw;
    k.foldDesc = fold(k.desc);
    k.phon = phonTokens(k.fold + ' ' + kw);
    cats[ci].count++;
    marks.push(k);
  }
  cats.forEach((c, i) => {
    if (c.hasIcon) {
      c.img = new Image();
      c.img.decoding = 'async';
      c.img.onload = () => { c.ready = true; dirty(); };
      c.img.onerror = () => { c.hasIcon = false; };
      c.img.src = 'dados/' + c.icon;
    }
    if (c.hasIcon && c.count && groups[c.group].iconCat < 0) groups[c.group].iconCat = i;
    c.phon = phonTokens(c.fold + ' ' + c.kw);
    c.kw = c.fold + ' | ' + c.kw;
  });
  markIdx = new Map(marks.map((m, i) => [m.id, i]));
  for (let i = 0; i < d.locais.length; i++) if (d.locais[i].f) { const k = markIdx.get(d.locais[i].id); if (k !== undefined) marks[k].foto = d.locais[i].f; }
  LJ = d.loja || null;
  items = LJ ? LJ.itens.map(v => ({id: v[0], name: v[1], cat: v[2], price: v[3], who: v[4] || 'A', mask: v[5], lock: v[6] || 0,
    mag: v[7] && markIdx.has(v[7]) ? markIdx.get(v[7]) : -1, fold: fold(v[1] + ' ' + (LJ.cats[v[2]] ? LJ.cats[v[2]][1] : ''))})) : [];
  if (LJ) for (const t of LJ.tipos) t.idx = (t.locais || []).map(id => markIdx.get(id)).filter(i => i !== undefined);
  loadState();
}

function runSearch() {
  st.query = $('#q').value.trim();
  st.resCats = []; st.resMarks = []; st.resTotal = 0;
  if (st.query) {
    let q = fold(st.query).replace(/[^\p{L}\p{N}+&]/gu, ' ');
    let words = q.split(' ').filter(Boolean);
    if (words.length > 1) { const k = words.filter(w => !STOP.has(w)); if (k.length) words = k; }  // "carro do brian" -> carro, brian
    const qq = q.split(' ').filter(Boolean).join(' ');  // a frase inteira, para apelidos de varias palavras
    const pws = words.map(phon);
    cats.forEach((c, ci) => {
      if (!c.count) return;
      let ok = words.length > 0;
      for (let k = 0; k < words.length && ok; k++) if (wordTier(words[k], pws[k], c.fold, c.kw, c.phon, '', [], null) < 0) ok = false;
      if (qq.length >= 4 && c.kw.includes(qq)) ok = true;
      if (ok) st.resCats.push(ci);
    });
    const hits = [];
    marks.forEach((m, i) => {
      if (st.chapter > 0 && m.cap > st.chapter) return;
      const c = cats[m.cat];
      let score = 0;
      if (qq.length >= 4 && m.fold.includes(qq)) score = m.foldName.startsWith(qq) ? -4 : -3;
      else {
        let ok = words.length > 0;
        for (let k = 0; k < words.length && ok; k++) {
          const t = wordTier(words[k], pws[k], m.foldName, m.fold, m.phon, c.kw, c.phon, m.foldDesc);
          if (t < 0) ok = false; else score += t;
        }
        if (!ok) return;
        if (m.foldName.startsWith(words[0])) score -= 1;
      }
      if (c.hiddenDefault) score += 2;  // lugares genericos depois dos do jogo
      hits.push([score, i]);
    });
    hits.sort((a, b) => a[0] - b[0]);  // estavel
    st.resTotal = hits.length;
    st.resMarks = hits.map(h => h[1]); st.pg.busca = 0;
  }
  $('#limpar').hidden = !st.query;
  if (st.query) setSheet('full', true);
  renderPanel();
  dirty();
}

// ======================================================================= mapa (canvas)
const cv = $('#map'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, needDraw = true, frame = 0;
const isWide = () => innerWidth >= 900;
const mapLeft = () => isWide() ? 380 : 0;  // no PC o menu fica na esquerda
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  dirty();
}
const sx = wx => (wx - view.cx) / view.res + W / 2;
const sy = wy => (view.cy - wy) / view.res + H / 2;
const wxAt = x => view.cx + (x - W / 2) * view.res;
const wyAt = y => view.cy - (y - H / 2) * view.res;
function clampView() {
  view.res = clamp(view.res, 0.12, 48);
  view.cx = clamp(view.cx, T.extW, T.extE);
  view.cy = clamp(view.cy, T.extS, T.extN);
}
function homeView() {
  const L = mapLeft(), w = Math.max(1, (W || innerWidth) - L), h = (H || innerHeight) - (isWide() ? 0 : 170);
  view.res = Math.max((T.extE - T.extW) / w, (T.extN - T.extS) / Math.max(200, h)) * 1.02;
  view.cx = (T.extW + T.extE) / 2 - (L / 2) * view.res;
  view.cy = (T.extS + T.extN) / 2 - (isWide() ? 0 : 85 * view.res);
  clampView();
}
const markerShown = i => {
  const m = marks[i];
  if (i === st.sel) return true;
  if (!cats[m.cat].visible) return false;
  if (st.chapter > 0 && m.cap > st.chapter) return false;
  if (st.onlyFav && !m.fav) return false;
  if (st.hideFound && m.found) return false;
  return true;
};
const iconSize = () => view.res > 12 ? 19 : view.res > 6 ? 22 : view.res > 2.5 ? 26 : 30;

// ---- tiles: baixadas sob demanda; o service worker guarda para usar sem internet
const tiles = new Map();
const tileUrl = (z, x, y) => T.url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
function tile(z, x, y, want) {
  const k = z + '/' + x + '/' + y;
  let t = tiles.get(k);
  if (t && t.fail && want && now() - t.fail > 20000) { tiles.delete(k); t = null; }
  if (!t && want) {
    t = {img: new Image(), ok: false, used: frame, fail: 0};
    t.img.decoding = 'async';
    t.img.referrerPolicy = 'no-referrer';
    t.img.onload = () => { t.ok = true; dirty(); };
    t.img.onerror = () => { t.fail = now(); };
    t.img.src = tileUrl(z, x, y);
    tiles.set(k, t);
  }
  if (t) t.used = frame;
  return t && t.ok ? t : null;
}
function evictTiles() {
  if (tiles.size <= 260) return;
  const old = [...tiles].filter(([, t]) => t.used < frame - 2).sort((a, b) => a[1].used - b[1].used);
  for (let i = 0; i < old.length && tiles.size > 200; i++) { const t = old[i][1]; if (!t.ok) t.img.src = ''; tiles.delete(old[i][0]); }
}
function drawTiles() {
  const res = view.res, z = clamp(Math.ceil(Math.log2(T.res0 / res) - 0.15), 0, T.zMax), span = 256 * T.res0 / 2 ** z;
  const wl = view.cx - W / 2 * res, wr = view.cx + W / 2 * res, wt = view.cy + H / 2 * res, wb = view.cy - H / 2 * res;
  const x0 = Math.floor((Math.max(wl, T.extW) + T.origin) / span), x1 = Math.floor((Math.min(wr, T.extE) + T.origin - 1e-6) / span);
  const y0 = Math.floor((T.origin - Math.min(wt, T.extN)) / span), y1 = Math.floor((T.origin - Math.max(wb, T.extS) - 1e-6) / span);
  const need = [];
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      const l = Math.round(sx(-T.origin + tx * span)), t = Math.round(sy(T.origin - ty * span));
      const r = Math.round(sx(-T.origin + (tx + 1) * span)), b = Math.round(sy(T.origin - (ty + 1) * span));
      need.push([((l + r) / 2 - W / 2) ** 2 + ((t + b) / 2 - H / 2) ** 2, tx, ty, l, t, r, b]);
    }
  need.sort((a, b) => a[0] - b[0]);  // o meio da tela primeiro
  for (const [, tx, ty, l, t, r, b] of need) {
    const tl = tile(z, tx, ty, true);
    if (tl) { g.drawImage(tl.img, l, t, r - l, b - t); continue; }
    let drawn = false;
    for (let dz = 1; dz <= z; dz++) {  // enquanto carrega: o nivel menos detalhado que ja estiver na memoria
      const p = tile(z - dz, tx >> dz, ty >> dz, false);
      if (!p) continue;
      const cell = 256 / (1 << dz), m = (1 << dz) - 1;
      g.drawImage(p.img, (tx & m) * cell, (ty & m) * cell, cell, cell, l, t, r - l, b - t);
      drawn = true;
      break;
    }
    if (!drawn)
      for (let dz = 1; dz <= 2 && z + dz <= T.zMax; dz++) {  // ao afastar: os blocos mais detalhados ja baixados
        const n = 1 << dz, cw = (r - l) / n, ch = (b - t) / n;
        for (let yy = 0; yy < n; yy++)
          for (let xx = 0; xx < n; xx++) {
            const c = tile(z + dz, tx * n + xx, ty * n + yy, false);
            if (c) g.drawImage(c.img, l + xx * cw, t + yy * ch, cw, ch);
          }
      }
  }
}

// ---- marcadores
const textW = new Map();
const measure = (txt, font) => {
  const k = font + '|' + txt;
  let w = textW.get(k);
  if (w === undefined) { g.font = font; w = g.measureText(txt).width; if (textW.size > 5000) textW.clear(); textW.set(k, w); }
  return w;
};
const F_LABEL = '600 12px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
const F_CITY = '800 14px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
const F_BADGE = '700 10px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
function halo(txt, font, x, y, col, center) {
  g.font = font; g.textAlign = center ? 'center' : 'left'; g.textBaseline = 'top';
  g.lineJoin = 'round'; g.lineWidth = 3.2; g.strokeStyle = 'rgba(8,5,14,.85)';
  g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y);
}
let clusterN = new Int32Array(0);  // por local: quantos ele representa (0 = esta dentro de outro grupo)
let groupsOnMap = new Map();         // local "semente" -> grupo {n, cats, x0, y0, x1, y1} (para tocar e aproximar)
function sunset(x0, x1) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#ff2e88'); gr.addColorStop(1, '#ff9a3c'); return gr; }
function rrect(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function drawMarkers() {
  const isz = iconSize(), names = view.res <= 1.1;
  const used = [];
  const overlaps = r => { for (const u of used) if (r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]) return true; return false; };
  const onScreen = (x, y, m) => x >= -m && y >= -m && x <= W + m && y <= H + m;
  // 1) sempre icones normais, sem numero. So quando dois ficariam um em cima do outro (mais perto que o tamanho do
  //    icone), aparece um so (o da categoria que mais tem ali); tocar nele aproxima ate os de baixo aparecerem.
  const R = view.res > 2.5 ? isz + 3 : 0;
  const grid = new Map(), vis = [];
  if (clusterN.length !== marks.length) clusterN = new Int32Array(marks.length);
  clusterN.fill(0);
  groupsOnMap = new Map();
  for (let pass = 0; pass < 2; pass++)  // os que faltam pegar viram a "cara" do grupo; os achados entram depois
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      if (m.found !== (pass === 1) || i === st.sel || !cats[m.cat].ready || !markerShown(i)) continue;
      const x = sx(m.x), y = sy(m.y);
      if (!onScreen(x, y, isz)) continue;
      if (R > 0) {
        const gx = Math.floor(x / R), gy = Math.floor(y / R);
        let hit = null;
        for (let dx = -1; dx <= 1 && !hit; dx++)
          for (let dy = -1; dy <= 1 && !hit; dy++) {
            const list = grid.get((gx + dx) * 100003 + gy + dy);
            if (list) for (const c of list) if ((c.x - x) ** 2 + (c.y - y) ** 2 < R * R) { hit = c; break; }
          }
        if (hit) {
          hit.n++; clusterN[hit.i]++;
          hit.cats.set(m.cat, (hit.cats.get(m.cat) || 0) + 1);
          hit.x0 = Math.min(hit.x0, m.x); hit.x1 = Math.max(hit.x1, m.x); hit.y0 = Math.min(hit.y0, m.y); hit.y1 = Math.max(hit.y1, m.y);
          continue;
        }
        const c = {i, x, y, n: 1, cats: new Map([[m.cat, 1]]), x0: m.x, x1: m.x, y0: m.y, y1: m.y}, k = gx * 100003 + gy;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
        groupsOnMap.set(i, c);
      }
      clusterN[i] = 1;
      vis.push(i);
      used.push([x - isz / 2, y - isz / 2, x + isz / 2, y + isz / 2]);
    }
  const label = (txt, font, x, y, center, force, col) => {
    const w = measure(txt, font), l = center ? x - w / 2 : x, r = [l - 2, y, l + w + 2, y + 15];
    if (!force && overlaps(r)) return;
    used.push(r);
    halo(txt, font, x, y, col, center);
  };
  if (st.sel >= 0) { const m = marks[st.sel], s = isz * 1.3, x = sx(m.x), y = sy(m.y); used.push([x - s / 2, y - s / 2, x + s / 2, y + s / 2 + 18]); }
  for (let i = 0; i < marks.length; i++) {  // nomes das cidades primeiro
    const m = marks[i], c = cats[m.cat];
    if (c.hasIcon || c.id !== 'city-town' || !markerShown(i)) continue;
    const x = sx(m.x), y = sy(m.y);
    if (onScreen(x, y, 200)) label(m.name.toLocaleUpperCase('pt-BR'), F_CITY, x, y - 11, true, view.res > 6, '#fff');
  }
  const drawIcon = (i, emph) => {
    const m = marks[i], c = cats[m.cat], x = sx(m.x), y = sy(m.y), s = emph ? isz * 1.3 : isz;
    if (!onScreen(x, y, s)) return;
    if (emph) {
      g.fillStyle = 'rgba(255,46,136,.35)'; g.beginPath(); g.arc(x, y, s * 0.85, 0, 7); g.fill();
      g.strokeStyle = sunset(x - s, x + s); g.lineWidth = 3; g.beginPath(); g.arc(x, y, s * 0.66, 0, 7); g.stroke();
    }
    const grp = emph ? null : groupsOnMap.get(i);
    let img = c.img;
    if (grp && grp.n > 1) {  // o icone do grupo e o da categoria que mais aparece nele
      let best = m.cat, bn = 0;
      for (const [ci, n] of grp.cats) if (n > bn) { bn = n; best = ci; }
      if (cats[best].ready) img = cats[best].img;
    }
    if (m.fav) { g.strokeStyle = 'rgba(255,200,58,.95)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, s * 0.56, 0, 7); g.stroke(); }
    g.globalAlpha = m.found && !emph ? 0.4 : 1;
    g.drawImage(img, x - s / 2, y - s / 2, s, s);
    g.globalAlpha = 1;
    if (m.found) {
      const px = x + s * 0.4, py = y - s * 0.4, r = s * 0.18;
      g.fillStyle = '#3bd16f'; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px - r * 0.5, py); g.lineTo(px - r * 0.1, py + r * 0.4); g.lineTo(px + r * 0.5, py - r * 0.35); g.stroke();
    }
  };
  for (const i of vis) drawIcon(i, false);
  if (view.res <= 6)  // outros lugares (so texto), onde couber
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i], c = cats[m.cat];
      if (c.hasIcon || c.id === 'city-town' || i === st.sel || !markerShown(i)) continue;
      const x = sx(m.x), y = sy(m.y);
      if (!onScreen(x, y, 100)) continue;
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill();
      label(m.name, F_LABEL, x + 6, y - 8, false, false, '#f5f2e6');
    }
  if (names) for (const i of vis) { const m = marks[i]; label(m.name, F_LABEL, sx(m.x), sy(m.y) + isz / 2 + 1, true, false, '#fff'); }
  if (st.sel >= 0) {
    const m = marks[st.sel];
    if (cats[m.cat].ready) drawIcon(st.sel, true);
    halo(m.name, F_LABEL, sx(m.x), sy(m.y) + isz * 0.65 + 4, '#fff', true);
  }
}
function hitMarker(x, y) {  // devolve o local (ou a "semente" do grupo) sob o dedo
  const isz = iconSize();
  let best = -1, bd = 1e9;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    if (!cats[m.cat].hasIcon || !markerShown(i)) continue;
    if (i !== st.sel && clusterN[i] === 0 && view.res > 2.5) continue;  // escondido dentro de um grupo
    const r = Math.max(isz * 0.75, 22);
    const dx = sx(m.x) - x, dy = sy(m.y) - y, d = dx * dx + dy * dy;
    if (d <= r * r && d < bd) { bd = d; best = i; }
  }
  return best;
}
function openGroup(grp) {  // tocar num grupo: aproxima ate os locais dele se separarem
  const L = mapLeft(), w = W - L - 80, h = (isWide() ? H : Math.max(200, sheet.getBoundingClientRect().top)) - 140;
  const fit = Math.max((grp.x1 - grp.x0) / Math.max(100, w), (grp.y1 - grp.y0) / Math.max(100, h));
  const res = clamp(Math.min(view.res * 0.45, Math.max(fit * 1.15, 0.6)), 0.12, 48);
  const tx = L + (W - L) / 2, ty = (isWide() ? H : Math.max(200, sheet.getBoundingClientRect().top)) / 2;
  flyTo((grp.x0 + grp.x1) / 2 - (tx - W / 2) * res, (grp.y0 + grp.y1) / 2 + (ty - H / 2) * res, res);
}
function drawRoute(numbers) {  // a rota do dia: linha e numeros das paradas
  if (!st.route.length) return;
  const pts = st.route.map(i => [sx(marks[i].x), sy(marks[i].y)]);
  if (!numbers) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y));
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 7; g.stroke();
    g.strokeStyle = '#ff5a6e'; g.lineWidth = 3.5; g.stroke();
    return;
  }
  const isz = iconSize();
  st.route.forEach((mi, k) => {
    const [x, y] = pts[k];
    if (x < -50 || y < -50 || x > W + 50 || y > H + 50) return;
    const cx = x - isz * 0.55, cy = y - isz * 0.55;
    g.fillStyle = marks[mi].found ? '#3bd16f' : '#ff9a3c'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.stroke();
    g.font = F_BADGE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0d0816'; g.fillText(String(k + 1), cx, cy + 0.5);
  });
}
function drawNearRing() {  // aba Perto: o raio em volta do centro do mapa
  if (st.tab !== 1 || st.query) return;
  const [px, py] = nearCenter(), r = RADIUS[st.radius] / view.res;
  g.strokeStyle = 'rgba(255,154,60,.9)'; g.lineWidth = 2; g.setLineDash([6, 5]);
  g.beginPath(); g.arc(sx(px), sy(py), r, 0, 7); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#ff9a3c'; g.beginPath(); g.arc(sx(px), sy(py), 4, 0, 7); g.fill();
}

// ---- quadro
let lastDraw = 0, drawMs = 0;
function draw() {
  frame++;
  const t0 = now();
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#2b8db0'; g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (T.url) drawTiles();
  if (st.night) { g.fillStyle = 'rgba(7,11,38,.5)'; g.fillRect(0, 0, W, H); }
  drawNearRing();
  drawRoute(false);
  drawMarkers();
  drawRoute(true);
  evictTiles();
  drawMs = now() - t0;
  fpsTick(t0);
}
let rafOn = false;
const kick = () => { if (!rafOn) { rafOn = true; requestAnimationFrame(loop); } };
function dirty() { needDraw = true; kick(); }
function loop() {
  rafOn = false;
  const animating = stepAnim();
  if (needDraw || animating) { needDraw = false; draw(); }
  if (animating) kick();
}

// ---- movimento suave: zoom em volta de um ponto, voo ate um local, inercia ao soltar
let anim = null;
function zoomAt(factor, x, y) {
  const base = anim && anim.kind === 'zoom' ? anim.res : view.res;
  anim = {kind: 'zoom', res: clamp(base * factor, 0.12, 48), wx: wxAt(x), wy: wyAt(y), x, y, last: now()};
  saveView(); kick();
}
function flyTo(cx, cy, res) { anim = {kind: 'fly', cx, cy, res, last: now()}; saveView(); kick(); }
function stepAnim() {
  if (!anim) return false;
  const t = now(), dt = clamp(t - anim.last, 1, 50); anim.last = t;
  if (anim.kind === 'fling') {
    view.cx -= anim.vx * dt * view.res; view.cy += anim.vy * dt * view.res;
    const k = Math.exp(-dt / 280); anim.vx *= k; anim.vy *= k;
    clampView();
    if (Math.hypot(anim.vx, anim.vy) < 0.02) { anim = null; saveView(); return false; }
    return true;
  }
  const f = 1 - Math.exp(-dt / (anim.kind === 'fly' ? 90 : 70));
  const lr = Math.log(view.res), lt = Math.log(anim.res), nl = lr + (lt - lr) * f;
  let done = Math.abs(lt - nl) < 0.004;
  view.res = done ? anim.res : Math.exp(nl);
  if (anim.kind === 'zoom') { view.cx = anim.wx - (anim.x - W / 2) * view.res; view.cy = anim.wy + (anim.y - H / 2) * view.res; }
  else {
    view.cx += (anim.cx - view.cx) * f; view.cy += (anim.cy - view.cy) * f;
    if (Math.hypot(anim.cx - view.cx, anim.cy - view.cy) > view.res * 0.5) done = false;
    if (done) { view.cx = anim.cx; view.cy = anim.cy; }
  }
  clampView();
  if (done) { anim = null; if (st.tab === 1) renderPanelSoon(); }
  return !done;
}

// ---- toque: arrastar, pinca, toque e toque duplo
const ptrs = new Map();
let pinch = null, pan = null, tap = null, lastTap = null;
cv.addEventListener('pointerdown', e => {
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (anim && anim.kind !== 'zoom') anim = null;
  if (ptrs.size === 1) {
    pan = {x: e.clientX, y: e.clientY, hist: [[now(), e.clientX, e.clientY]]};
    tap = {x: e.clientX, y: e.clientY, t: now()};
  } else if (ptrs.size === 2) {
    anim = null; tap = null; pan = null;
    const [a, b] = [...ptrs.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    pinch = {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, res: view.res, wx: wxAt(mx), wy: wyAt(my)};
  }
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    view.res = clamp(pinch.res * pinch.d / d, 0.12, 48);
    view.cx = pinch.wx - (mx - W / 2) * view.res; view.cy = pinch.wy + (my - H / 2) * view.res;
    clampView(); dirty();
  } else if (pan) {
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap = null;
    if (tap) return;
    pan.x = e.clientX; pan.y = e.clientY;
    pan.hist.push([now(), e.clientX, e.clientY]); if (pan.hist.length > 6) pan.hist.shift();
    view.cx -= dx * view.res; view.cy += dy * view.res;
    clampView(); dirty();
  }
});
const endPtr = e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (pinch) {
    if (ptrs.size < 2) { pinch = null; saveView(); if (st.tab === 1) renderPanelSoon(); }
    if (ptrs.size === 1) { const [q] = [...ptrs.values()]; pan = {x: q.x, y: q.y, hist: [[now(), q.x, q.y]]}; }
    return;
  }
  if (tap && e.type === 'pointerup') {
    const x = e.clientX, y = e.clientY, t = now();
    if (lastTap && t - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30) { lastTap = null; zoomAt(0.5, x, y); }
    else {
      lastTap = {x, y, t};
      const hit = hitMarker(x, y), grp = hit >= 0 ? groupsOnMap.get(hit) : null;
      if (grp && grp.n > 1) openGroup(grp);
      else if (hit >= 0) select(hit, false); else if (st.sel >= 0) select(-1);
    }
  } else if (pan && e.type === 'pointerup') {
    const h = pan.hist, a = h[0], b = h[h.length - 1], dt = b[0] - a[0];
    if (dt > 0 && now() - b[0] < 60) {
      const vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt;
      if (Math.hypot(vx, vy) > 0.3) { anim = {kind: 'fling', vx, vy, last: now()}; kick(); }
    }
    saveView();
    if (st.tab === 1) renderPanelSoon();
  }
  pan = null; tap = null;
};
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(clamp(e.deltaY, -120, 120) * 0.004), e.clientX, e.clientY); }, {passive: false});
document.addEventListener('gesturestart', e => e.preventDefault());  // Safari: sem zoom da pagina inteira

// ======================================================================= painel (abas, listas, cartao)
const sheet = $('#sheet');
let sheetState = 'peek';
function sheetH(s) {
  const h = innerHeight;
  return s === 'peek' ? 118 : s === 'half' ? Math.round(h * 0.48) : h;
}
function setSheet(s, keep) {
  if (isWide()) return;
  sheetState = s;
  sheet.classList.toggle('peek', s === 'peek');
  sheet.style.setProperty('--h', sheetH(s) + 'px');
  if (!keep && s === 'peek') $('#q').blur();
}
{  // arrastar a alca da folha
  const grab = $('#grab');
  let d = null;
  grab.addEventListener('pointerdown', e => { grab.setPointerCapture(e.pointerId); d = {y: e.clientY, h: sheet.getBoundingClientRect().height, moved: false}; sheet.classList.add('drag'); });
  grab.addEventListener('pointermove', e => {
    if (!d) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 4) d.moved = true;
    sheet.style.setProperty('--h', clamp(d.h - dy, 90, innerHeight) + 'px');
    sheet.classList.remove('peek');
  });
  const up = e => {
    if (!d) return;
    sheet.classList.remove('drag');
    const h = sheet.getBoundingClientRect().height;
    if (!d.moved) setSheet(sheetState === 'peek' ? 'half' : sheetState === 'half' ? 'full' : 'peek');
    else { const opts = ['peek', 'half', 'full']; setSheet(opts.reduce((a, b) => Math.abs(sheetH(b) - h) < Math.abs(sheetH(a) - h) ? b : a)); }
    d = null;
  };
  grab.addEventListener('pointerup', up);
  grab.addEventListener('pointercancel', up);
}

const dist = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
const nearCenter = () => {  // sem o jogo: o centro da parte visivel do mapa
  const L = mapLeft(), visH = isWide() || sheet.hidden ? H : Math.max(120, sheet.getBoundingClientRect().top);
  return [wxAt(L + (W - L) / 2), wyAt(visH / 2)];
};
const icon = ci => cats[ci].hasIcon ? `<img src="dados/${esc(cats[ci].icon)}" alt="" loading="lazy">` : '<img alt="">';
function hiName(name, fn) {  // destaca as palavras buscadas
  const on = new Array(name.length).fill(false);
  for (const w of fold(st.query).split(' ').filter(Boolean)) { const p = fn.indexOf(w); if (p >= 0 && p + w.length <= name.length) for (let k = p; k < p + w.length; k++) on[k] = true; }
  let o = '', cur = false;
  for (let k = 0; k < name.length; k++) { if (on[k] !== cur) { o += on[k] ? '<mark>' : '</mark>'; cur = on[k]; } o += esc(name[k]); }
  return o + (cur ? '</mark>' : '');
}
const tracked = c => {  // entra no checklist (colecionaveis, atividades...), nao lojas e servicos
  const gid = groups[c.group].id;
  if (['style', 'food-drink', 'local-places', 'gtadb'].includes(gid) || !c.hasIcon) return false;
  if (['gas-station', 'car-wash', 'ev-charger', 'bus-stop', 'train-station', 'ferry-terminal', 'airport', 'helipad', 'vehicle-rental', 'pay-n-spray',
    'vehicle-mod-shop', 'ammu-nation-standard', 'ammu-nation-high-end', 'ammu-nation-hunting', 'ammu-nation-pawn', 'safehouse', 'hunting', 'garage', 'atm'].includes(c.id)) return false;
  return c.count > 0;
};
const trophy = (f, t) => !t || f * 4 < t ? '' : f >= t ? 'g' : f * 2 >= t ? 's' : 'b';  // bronze 25%, prata 50%, ouro 100%
const locRow = (mi, extra, cls = '') => {
  const m = marks[mi];
  return `<button class="loc ${mi === st.sel ? 'sel' : ''} ${m.found ? 'feito' : ''} ${cls}" data-act="loc" data-i="${mi}">${icon(m.cat)}<span class="t">${extra}</span>` +
    `${m.fav ? '<span class="st">★</span>' : ''}${m.found ? '<span class="ok">✓</span>' : ''}</button>`;
};

// frases de uma descricao (passo a passo numerado e pista); nao corta em abreviacoes curtas (Sta., Dr., St.)
function sentences(d) {
  const out = []; let cur = '';
  for (let i = 0; i < d.length; i++) {
    cur += d[i];
    if ('.!?'.includes(d[i]) && i + 2 < d.length && d[i + 1] === ' ' && /[\p{Lu}\p{N}]/u.test(d[i + 2])) {
      const sp = cur.lastIndexOf(' ', cur.length - 2), last = cur.slice(sp + 1);
      if (last.length <= 4 && /\p{Lu}/u.test(last[0])) continue;
      out.push(cur.trim()); cur = '';
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function secretText(m, level) {  // 0 destino, 1 pista, 2 resposta
  const s = sentences(m.desc);
  if (level === 0) {
    let t = `Destino: ${m.region || 'o ponto marcado no mapa'}.\nO lugar exato está marcado no mapa.`;
    if (m.cap === 9) t += '\nVale depois da história principal.';
    else if (m.cap > 0) t += `\nA partir do capítulo ${m.cap}.`;
    return t + '\n\nToque em “Pista” para uma dica ou em “Resposta” para o passo a passo.';
  }
  if (!s.length) return 'Sem descrição para este local.';
  if (level === 1) return 'Pista: ' + s[0] + (s.length > 1 ? '\n\nToque em “Resposta” para o passo a passo completo.' : '');
  return s.length === 1 ? s[0] : s.map((x, k) => `${k + 1}. ${x}`).join('\n');
}
function timedRoute(minutes) {  // rota do tamanho do seu tempo: o que falta pegar perto do centro do mapa
  const [px, py] = nearCenter(), speed = 18, perStop = 75, budget = minutes * 60;  // ~65 km/h e pouco mais de 1 min por parada
  const taken = new Uint8Array(marks.length), out = [];
  let used = 0, cx = px, cy = py;
  for (const i of st.route) taken[i] = 1;
  while (out.length < 30) {
    let best = -1, bd = 1e18;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i], c = cats[m.cat];
      if (taken[i] || m.found || !markerShown(i) || !(tracked(c) || c.secret || m.fav)) continue;
      const d = Math.hypot(m.x - cx, m.y - cy);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0 || used + bd / speed + perStop > budget) break;
    used += bd / speed + perStop; taken[best] = 1; out.push(best); cx = marks[best].x; cy = marks[best].y;
  }
  st.route = out;
  optimizeRoute();
}
const para = (t, cls = '') => `<p class="${cls}">${esc(t)}</p>`;
let panelT = 0;
const renderPanelSoon = () => { clearTimeout(panelT); panelT = setTimeout(renderPanel, 150); };
function renderPanel() {
  const tabNames = ['Mapa', 'Perto', st.route.length ? 'Rota ' + st.route.length : 'Rota', 'Troféus'];
  tabNames.push('Segredos', 'Perdíveis', 'Cheats');
  if (LJ) tabNames.push('Lojas', 'Itens');
  $('#abas').innerHTML = tabNames.map((t, k) => `<button class="chip ${k >= 7 ? 'l3' : k >= 4 ? 'l2' : ''} ${st.tab === k && !st.query ? 'on' : ''}" data-act="tab" data-i="${k}">${t}</button>`).join('');
  const capsRow = `<div class="lbl">SEM SPOILER: MOSTRAR ATÉ O CAPÍTULO</div>
      <div class="caps">${['Tudo', 1, 2, 3, 4, 5].map((t, k) => `<button class="chip ${st.chapter === k ? 'on' : ''}" data-act="cap" data-i="${k}">${t}</button>`).join('')}</div>`;
  let ctl = '', h = '';
  if (st.query) {
    ctl = '';
    if (st.resCats.length) {
      h += '<div class="hdr">CATEGORIAS</div>';
      h += st.resCats.map(ci => `<div class="cat">${icon(ci)}<span class="n">${hiName(cats[ci].name, cats[ci].fold)}</span><button class="so sun" data-act="solo" data-i="${ci}" data-limpa="1">Mostrar só</button></div>`).join('');
    }
    h += `<div class="hdr">LOCAIS (${st.resTotal})</div>`;
    if (!st.resMarks.length) h += '<div class="msg">Nada encontrado.</div>';
    h += paged('busca', st.resMarks, mi => locRow(mi, `<b>${hiName(marks[mi].name, marks[mi].foldName)}</b><small>${esc(cats[marks[mi].cat].name)}</small>`));
  } else if (st.tab === 0) {
    const nf = marks.filter(m => m.fav).length, nd = marks.filter(m => m.found).length;
    ctl = `<div class="row2"><button class="chip" data-act="all">Mostrar tudo</button><button class="chip" data-act="none">Ocultar tudo</button></div>
      <div class="row2"><button class="chip ${st.onlyFav ? 'on' : ''}" data-act="fav">★ Só favoritos (${nf})</button><button class="chip ${st.hideFound ? 'on' : ''}" data-act="achados">✓ Ocultar achados (${nd})</button></div>
      ${capsRow}`;
    const allClosed = groups.every(g => g.collapsed);
    h += `<div class="hdr">CATEGORIAS<button data-act="recolher">${allClosed ? 'Abrir tudo' : 'Recolher tudo'}</button></div>`;
    groups.forEach((gr, gi) => {
      const list = cats.map((c, ci) => [c, ci]).filter(([c]) => c.group === gi && c.count);
      if (!list.length) return;
      const any = list.some(([c]) => c.visible);
      h += `<div class="grp ${gr.collapsed ? 'fechado' : ''}"><button class="nome" data-act="grupo" data-i="${gi}"><span class="seta">▾</span>${esc(gr.name)}</button>` +
        `<button class="olho ${any ? '' : 'off'}" data-act="olho" data-i="${gi}" aria-label="Mostrar ou ocultar o grupo">${any ? '◉' : '○'}</button></div>`;
      if (!gr.collapsed)
        h += list.map(([c, ci]) => `<div class="cat ${c.visible ? '' : 'off'}" data-act="cat" data-i="${ci}">${icon(ci)}<span class="n">${esc(c.name)}</span>` +
          `<span class="c">${c.found ? c.found + '/' + c.count : c.count}</span><button class="so" data-act="solo" data-i="${ci}">Só</button></div>`).join('');
    });
    h += `<button class="off-btn" data-act="offline">Salvar o mapa para usar sem internet</button>`;
  } else if (st.tab === 1) {
    ctl = `<div class="row4">${['200 m', '500 m', '1 km', '2 km'].map((t, k) => `<button class="chip ${st.radius === k ? 'on' : ''}" data-act="raio" data-i="${k}">${t}</button>`).join('')}</div>`;
    const [px, py] = nearCenter(), rad = RADIUS[st.radius], by = new Map();
    let total = 0;
    marks.forEach((m, i) => {
      const c = cats[m.cat];
      if (!c.hasIcon || (c.hiddenDefault && !c.visible) || (st.chapter > 0 && m.cap > st.chapter) || (st.hideFound && m.found)) return;
      const d = Math.hypot(m.x - px, m.y - py);
      if (d <= rad) { if (!by.has(m.cat)) by.set(m.cat, []); by.get(m.cat).push([d, i]); total++; }
    });
    const order = [...by.keys()];
    by.forEach(v => v.sort((a, b) => a[0] - b[0]));
    order.sort((a, b) => by.get(b).length - by.get(a).length || by.get(a)[0][0] - by.get(b)[0][0]);
    h += `<div class="msg">Perto do centro do mapa (círculo laranja) • ${total} locais</div>`;
    if (!order.length) h += '<div class="msg">Nada neste raio. Aumente o raio ou arraste o mapa.</div>';
    for (const ci of order) {
      const v = by.get(ci);
      h += `<div class="cat" data-act="solo" data-i="${ci}">${icon(ci)}<span class="n">${esc(cats[ci].name)}</span><span class="num">${v.length}</span></div><div class="sub">`;
      h += v.slice(0, 4).map(([d, mi]) => locRow(mi, `<b>${esc(marks[mi].name)}</b>`, '').replace('</span><', `</span><span class="d">${dist(d)}</span><`)).join('');
      h += '</div>';
      if (v.length > 4) h += `<div class="mais">+${v.length - 4} mais: toque na categoria para ver só ela</div>`;
    }
  } else if (st.tab === 2) {
    ctl = `<div class="tempo"><span class="lbl">MONTAR ROTA PARA:</span>${[20, 40, 90].map(n => `<button class="chip" data-act="rotatempo" data-i="${n}">${n} min</button>`).join('')}</div>
      <div class="row2"><button class="chip" data-act="organizar">Organizar</button><button class="chip" data-act="limparrota">Limpar a rota</button></div>`;
    if (!st.route.length) h += '<div class="msg">Monte aqui a lista do que vai pegar hoje.<br><br>Abra um local no mapa e toque em “Rota”. Depois toque em “Organizar”: o app põe as paradas na ordem do caminho mais curto, saindo do centro do mapa, e desenha a linha no mapa.</div>';
    else {
      let [lx, ly] = nearCenter(), tot = 0, done = 0;
      for (const i of st.route) { tot += Math.hypot(marks[i].x - lx, marks[i].y - ly); lx = marks[i].x; ly = marks[i].y; done += marks[i].found ? 1 : 0; }
      h += `<div class="msg">${st.route.length} paradas • ${dist(tot)} • ${done} pegos</div>`;
      [lx, ly] = nearCenter();
      st.route.forEach((mi, k) => {
        const m = marks[mi], d = Math.hypot(m.x - lx, m.y - ly); lx = m.x; ly = m.y;
        h += `<div class="loc ${mi === st.sel ? 'sel' : ''} ${m.found ? 'feito' : ''}" data-act="loc" data-i="${mi}"><span class="num ${m.found ? 'ok' : ''}">${m.found ? '✓' : k + 1}</span>${icon(m.cat)}` +
          `<span class="t"><b>${esc(m.name)}</b><small class="km">${k === 0 ? 'do centro do mapa' : 'da anterior'}: ${dist(d)}</small></span>` +
          `<button class="del" data-act="tirarota" data-i="${k}" aria-label="Tirar da rota">✕</button></div>`;
      });
    }
  } else if (st.tab === 4) {  // segredos: so o lugar; pista e resposta no cartao
    ctl = capsRow;
    const list = []; let found = 0;
    marks.forEach((m, i) => {
      if (!cats[m.cat].secret || (st.chapter > 0 && m.cap > st.chapter)) return;
      if (m.found) found++;
      if (st.hideFound && m.found) return;
      list.push(i);
    });
    list.sort((a, b) => marks[a].found !== marks[b].found ? (marks[a].found ? 1 : -1) : marks[a].name.localeCompare(marks[b].name, 'pt-BR'));
    h += `<div class="msg">${list.length + (st.hideFound ? found : 0)} segredos • ${found} achados</div>` +
      para('Toque num segredo: o cartão abre em “Destino” (só o lugar). Você escolhe se quer a pista ou a resposta.', 'nota');
    h += paged('segredos', list, mi => locRow(mi, `<b>${esc(marks[mi].name)}</b><small>${esc(marks[mi].region || cats[marks[mi].cat].name)}</small>`));
  } else if (st.tab === 5) {  // perdiveis: o que some quando o capitulo acaba
    ctl = capsRow;
    const P = D.perdiveis || {capitulos: []};
    h += para('O que some para sempre quando o capítulo acaba, o momento em que fecha e como pegar antes. Marque o que já fez.', 'nota');
    for (const ch of P.capitulos) {
      if (st.chapter > 0 && ch.cap !== 0 && ch.cap !== st.chapter) continue;
      const done = ch.itens.filter((_, k) => st.missDone.has(ch.cap * 100 + k)).length;
      h += `<div class="hdr">${esc(ch.titulo.toLocaleUpperCase('pt-BR'))}<span>${done}/${ch.itens.length}</span></div>`;
      if (ch.sem_volta) h += `<div class="semvolta">${para('⚠ Ponto sem volta: ' + ch.sem_volta, 'lj')}${para('Antes dele: ' + ch.antes)}</div>`;
      else if (ch.antes) h += para(ch.antes, 'nota');
      ch.itens.forEach((it, k) => {
        const key = ch.cap * 100 + k, ok = st.missDone.has(key);
        h += `<button class="miss ${ok ? 'ok' : ''}" data-act="perdivel" data-i="${key}"><span class="cx">${ok ? '✓' : ''}</span><span class="t">` +
          `<b>${esc(it[0])}</b>${para('Fecha: ' + it[1], 'lj')}` +
          (ok ? '' : para(it[2]) + (it[3] ? para('Onde: ' + it[3], 'dim') : '') + (it[4] ? para('A confirmar: ' + it[4], 'lil') : '')) + '</span></button>';
      });
    }
    h += para(P.fonte || '', 'nota');
  } else if (st.tab === 7) { [ctl, h] = shopsPanel();
  } else if (st.tab === 8) { [ctl, h] = itemsPanel();
  } else if (st.tab === 6) {  // cheats
    const C = D.cheats || {grupos: []};
    h += para(C.como || '', 'nota');
    for (const gr of C.grupos) {
      h += `<div class="hdr">${esc(gr.nome.toLocaleUpperCase('pt-BR'))}</div>`;
      h += gr.cheats.map(c => `<div class="cheat"><b>${esc(c[0])}</b><div class="cod">${esc(c[1])}</div>${para(c[3])}${para('Libera: ' + c[2], 'dim')}${c[4] ? para('A confirmar: ' + c[4], 'lil') : ''}</div>`).join('');
    }
    h += para(C.fonte || '', 'nota');
  } else {
    let tf = 0, tt = 0; const n = {g: 0, s: 0, b: 0};
    for (const c of cats) if (tracked(c)) { tf += c.found; tt += c.count; const t = trophy(c.found, c.count); if (t) n[t]++; }
    h += `<div class="total"><small>Encontrados no total</small><div class="big">${tf} de ${tt} (${tt ? Math.floor(tf * 100 / tt) : 0}%)</div>` +
      `<div class="bar"><i data-w="${tt ? tf / tt : 0}"></i></div><small>Troféus: ${n.g} ouro • ${n.s} prata • ${n.b} bronze</small></div>`;
    groups.forEach((gr, gi) => {
      const list = cats.map((c, ci) => [c, ci]).filter(([c]) => c.group === gi && tracked(c));
      if (!list.length) return;
      const gf = list.reduce((a, [c]) => a + c.found, 0), gt = list.reduce((a, [c]) => a + c.count, 0);
      h += `<div class="hdr">${esc(gr.name.toLocaleUpperCase('pt-BR'))}<span>${Math.floor(gf * 100 / gt)}%</span></div>`;
      h += list.map(([c, ci]) => `<button class="tro" data-act="progcat" data-i="${ci}">${icon(ci)}<span class="t"><div>${esc(c.name)}<span>${c.found}/${c.count}</span></div>` +
        `<div class="bar ${c.found >= c.count ? 'gold' : ''}"><i data-w="${c.count ? c.found / c.count : 0}"></i></div></span><span class="copa ${trophy(c.found, c.count)}">🏆︎</span></button>`).join('');
    });
  }
  h += `<div class="rodape">Locais: gta6map.io e <a href="https://gtadb.org" target="_blank" rel="noopener noreferrer">gtadb.org</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>). Mapa, jogo e fotos de carros, armas e cabelos: Rockstar Games. Projeto de fã, sem ligação com a Rockstar.<br>` +
    `Privacidade: este app não coleta nada. Favoritos, achados e rota ficam só neste aparelho. Dados de ${esc(fmtDate(D.atualizado))}.</div>`;
  const ctlEl = $('#ctl');
  if (ctlEl.innerHTML !== ctl) ctlEl.innerHTML = ctl;
  const lista = $('#lista');
  const keep = lista.dataset.k === String(st.tab) + '|' + st.query && !st.toTop ? lista.scrollTop : 0;
  st.toTop = false;
  lista.innerHTML = h;
  lista.dataset.k = String(st.tab) + '|' + st.query;
  lista.scrollTop = keep;
  const iq = $('#iq');
  if (iq && document.activeElement !== iq) iq.value = st.iq;
  for (const el of lista.querySelectorAll('[data-w]')) el.style.width = Math.max(0, Math.min(1, +el.dataset.w)) * 100 + '%';
  renderSolo();
}
// ---- paginas: nenhuma lista longa sem fim (50 por pagina)
function pager(id, total, per = ROWS) {
  const pages = Math.ceil(total / per);
  if (pages <= 1) return '';
  const p = st.pg[id];
  return `<div class="pager"><button class="chip" data-act="pg" data-id="${id}" data-i="${p - 1}" ${p > 0 ? '' : 'disabled'}>‹ Anterior</button>` +
    `<span>Página ${p + 1} de ${pages}</span><button class="chip" data-act="pg" data-id="${id}" data-i="${p + 1}" ${p + 1 < pages ? '' : 'disabled'}>Próxima ›</button></div>`;
}
function paged(id, list, row, per = ROWS) {
  const pages = Math.max(1, Math.ceil(list.length / per));
  st.pg[id] = clamp(st.pg[id] || 0, 0, pages - 1);
  const a = st.pg[id] * per, pg = pager(id, list.length, per);
  return pg + list.slice(a, a + per).map(row).join('') + pg;
}
// ---- lojas e itens (catalogo do proprio jogo, pelo Kerosene)
const money = n => '$' + n.toLocaleString('pt-BR');
const itemFor = it => it.who === 'A' || it.who === st.who;
const LOCK = ['', 'desbloqueia na história', 'desbloqueio especial', 'escaneie uma revista'];
function nearestStores(t) {
  const [px, py] = nearCenter();
  return t.idx.map(i => [Math.hypot(marks[i].x - px, marks[i].y - py), i]).sort((a, b) => a[0] - b[0]);
}
const storeRow = ([d, mi]) => locRow(mi, `<b>${esc(marks[mi].name)}</b><small>${esc(marks[mi].region || cats[marks[mi].cat].name)}</small>`).replace('</span><', `</span><span class="d">${dist(d)}</span><`);
const whoChips = () => `<div class="row2"><button class="chip ${st.who === 'J' ? 'on' : ''}" data-act="quem" data-id="J">Jason</button><button class="chip ${st.who === 'L' ? 'on' : ''}" data-act="quem" data-id="L">Lucia</button></div>`;
function gallery(kind, title) {  // fotos do jogo; toque numa para ver grande
  const F = LJ.fotos, keys = F[kind] || [];
  if (!keys.length) return '';
  const wide = kind === 'armas', all = st.gal === kind;
  let h = `<div class="hdr">${esc(title.toLocaleUpperCase('pt-BR'))} <span>${keys.length}</span></div>`;
  if (st.big && keys.includes(st.big)) h += `<button class="big ${wide ? 'w' : ''}" data-act="big" data-id=""><img src="dados/fotos/${esc(st.big)}.webp" alt="">` +
    (F.armas_nome[st.big] ? `<b>${esc(F.armas_nome[st.big])}</b>` : '') + '</button>';
  let shown = keys.slice(0, 16), pg = '';
  if (all) {
    const pages = Math.ceil(keys.length / GAL);
    st.pg.gal = clamp(st.pg.gal, 0, pages - 1);
    shown = keys.slice(st.pg.gal * GAL, st.pg.gal * GAL + GAL);
    pg = pager('gal', keys.length, GAL);
  }
  h += pg + `<div class="gal ${wide ? 'w' : ''}">` + shown.map(k => `<button data-act="big" data-id="${esc(k)}" class="${k === st.big ? 'on' : ''}"><img src="dados/fotos/${esc(k)}.webp" alt="${esc(F.armas_nome[k] || '')}" loading="lazy"></button>`).join('') + '</div>' + pg;
  if (all) h += `<button class="chip larga" data-act="galmais" data-id="">Mostrar menos</button>`;
  else if (keys.length > 16) h += `<button class="chip larga" data-act="galmais" data-id="${kind}">Ver todas (${keys.length})</button>`;
  return h;
}
function shopsPanel() {
  let h = para(`O que cada tipo de loja vende para ${st.who === 'J' ? 'o Jason' : 'a Lucia'}, com preço, direto do catálogo do jogo. Toque numa loja para ver as categorias e as lojas mais perto.`, 'nota');
  LJ.tipos.forEach((t, ti) => {
    let n = 0, lo = 1e12, hi = 0; const per = new Map();
    for (const it of items) if (itemFor(it) && (it.mask >> ti & 1)) { n++; per.set(it.cat, (per.get(it.cat) || 0) + 1); if (it.price) { lo = Math.min(lo, it.price); hi = Math.max(hi, it.price); } }
    if (!n) return;
    const open = st.openType === ti;
    h += `<button class="tipo ${open ? 'on' : ''}" data-act="tipo" data-i="${ti}"><span class="ic">${esc(t.icone)}</span><span class="t"><b>${esc(t.nome)}</b>` +
      `<small>${t.idx.length ? t.idx.length + (t.idx.length === 1 ? ' loja' : ' lojas') : 'fora do mapa'} • ${n} itens${hi ? ' • ' + money(lo) + ' a ' + money(hi) : ''}</small></span></button>`;
    if (!open) return;
    h += `<button class="chip larga sun2" data-act="veritens" data-i="${ti}" data-id="-1">Ver os ${n} itens</button><div class="chips">` +
      [...per.keys()].sort((a, b) => a - b).map(c => `<button class="chip" data-act="veritens" data-i="${ti}" data-id="${c}">${esc(LJ.cats[c][1])} (${per.get(c)})</button>`).join('') + '</div>';
    if (t.id === 'barbearia') h += gallery('cabelo', 'Cortes de cabelo (fotos do jogo)') + gallery('barba', 'Barbas (fotos do jogo)');
    h += '<div class="hdr">LOJAS MAIS PERTO DO CENTRO DO MAPA</div>';
    const nst = nearestStores(t);
    if (!nst.length) h += para('Este tipo de loja ainda não está marcado no mapa.', 'nota');
    else if (st.storesAll === ti) h += paged('lojas', nst, storeRow) + `<button class="chip larga" data-act="lojastodas" data-i="-1">Mostrar menos</button>`;
    else { h += nst.slice(0, 6).map(storeRow).join(''); if (nst.length > 6) h += `<button class="chip larga" data-act="lojastodas" data-i="${ti}">Mostrar todas (${nst.length})</button>`; }
  });
  return [whoChips(), h + para(LJ.fonte, 'nota')];
}
function itemList() {
  const words = fold(st.iq).split(/\s+/).filter(Boolean), out = [];
  items.forEach((it, i) => {
    if (!itemFor(it)) return;
    if (st.onlyWish && !st.wish.has(it.id)) return;
    if (st.onlyLock && !it.lock) return;
    if (!words.length) {
      if (st.ig >= 0 && LJ.cats[it.cat][2] !== st.ig) return;
      if (st.ic >= 0 && it.cat !== st.ic) return;
      if (st.it >= 0 && !(it.mask >> st.it & 1)) return;
    } else if (!words.every(w => it.fold.includes(w))) return;
    out.push(i);
  });
  return out.sort((a, b) => items[a].name.localeCompare(items[b].name, 'pt-BR'));
}
function itemRow(ii) {
  const it = items[ii], open = st.openItem === ii, wish = st.wish.has(it.id), cat = LJ.cats[it.cat][1];
  let h = `<div class="item ${open ? 'on' : ''}"><button class="ir" data-act="item" data-i="${ii}"><span class="t"><b>${esc(it.name)}</b>` +
    `<small>${esc(cat)}${it.lock ? ' • <em>' + LOCK[it.lock] + '</em>' : ''}</small></span><span class="pr">${it.price ? money(it.price) : 'grátis'}</span></button>` +
    `<button class="wish ${wish ? 'on' : ''}" data-act="quero" data-i="${ii}" aria-label="Quero">${wish ? '★' : '☆'}</button></div>`;
  if (!open) return h;
  h += '<div class="det">' + para(`${cat} • ${it.who === 'A' ? 'Jason e Lucia' : it.who === 'J' ? 'Jason' : 'Lucia'} • ${it.price ? money(it.price) : 'grátis'}`);
  if (it.lock === 1) h += para('Bloqueado no começo: o jogo libera esta peça na loja quando você avança na história. Depois disso fica à venda normalmente.', 'lj');
  else if (it.lock === 2) h += para('Bloqueado: só aparece na loja depois de um desbloqueio especial (um prêmio do jogo, como desafio, coleção ou missão paralela). O jogo não diz qual em texto.', 'lj');
  else if (it.lock === 3) {
    h += para('COMO PEGAR: escaneie a revista de estilo com o WAiNK. Depois disso fica à venda ' + (LJ.cats[it.cat][2] === 4 ? 'no estúdio de tatuagem.' : 'na barbearia/salão.'), 'lj');
    if (it.mag >= 0) {
      const mm = marks[it.mag]; let d = mm.desc; const cut = d.indexOf('Escaneie a revista');
      if (cut >= 0) d = d.slice(0, cut).trim();
      if (/^(Estilos|Tatuagens) de revista/.test(d)) { const nl = d.indexOf('\n'); d = nl < 0 ? '' : d.slice(nl + 1).trim(); }
      if (d) h += para('Onde: ' + d, 'dim');
      const [px, py] = nearCenter();
      h += storeRow([Math.hypot(mm.x - px, mm.y - py), it.mag]);
    }
  }
  h += '<div class="hdr">ONDE COMPRAR</div><div class="chips">';
  let first = -1;
  LJ.tipos.forEach((t, ti) => { if (it.mask >> ti & 1) { h += `<button class="chip" data-act="ondecompra" data-i="${ti}">${esc(t.icone + ' ' + t.nome)}</button>`; if (first < 0 && t.idx.length) first = ti; } });
  h += '</div>';
  if (first >= 0) { const n = nearestStores(LJ.tipos[first]); if (n.length) h += para('Mais perto:', 'dim') + storeRow(n[0]); }
  return h + '</div>';
}
function itemsPanel() {
  let ctl = whoChips() + `<div class="ibusca"><input id="iq" type="search" placeholder="Buscar itens: boné, tatuagem, corte…" autocomplete="off" enterkeyhint="search"></div>`;
  let h = '';
  const nw = items.filter(it => itemFor(it) && st.wish.has(it.id)).length;
  const groupChips = ['Tudo', ...LJ.grupos.map(g => g[1])].map((t, k) => `<button class="chip ${st.ig === k - 1 && !st.onlyWish ? 'on' : ''}" data-act="igrupo" data-i="${k - 1}">${esc(t)}</button>`).join('') +
    (LJ.fotos.armas.length ? `<button class="chip ${st.ig === 99 ? 'on' : ''}" data-act="igrupo" data-i="99">Armas</button>` : '') +
    `<button class="chip ${st.onlyWish ? 'on' : ''}" data-act="sowish">★ Quero (${nw})</button>`;
  h += `<div class="chips">${groupChips}</div>`;
  if (st.ig === 99) {
    h += para('Fotos tiradas do próprio jogo: as 130 armas únicas e algumas comuns. Toque numa para ver grande com o nome. Cada arma única também mostra a foto no cartão do mapa (categoria Armas únicas).', 'nota');
    return [ctl, h + gallery('armas', 'Armas (fotos do jogo)')];
  }
  if (st.ig >= 0 && !st.iq) h += '<div class="chips">' + LJ.cats.map((c, ci) => [c, ci]).filter(([c]) => c[2] === st.ig).map(([c, ci]) =>
    `<button class="chip ${st.ic === ci ? 'on' : ''}" data-act="icat" data-i="${ci}">${esc(c[1])}</button>`).join('') + '</div>';
  const nLock = items.filter(it => itemFor(it) && it.lock).length;
  h += `<button class="chip larga ${st.onlyLock ? 'on' : ''}" data-act="solock">Só os que precisam desbloquear (${nLock})</button>`;
  if (st.ig === 3 && !st.iq && !st.onlyLock) h += para('Fotos tiradas do próprio jogo (as miniaturas do barbeiro e do salão), do Jason e da Lucia. A lista com nome e preço vem logo abaixo.', 'nota') +
    gallery('cabelo', 'Cortes de cabelo') + gallery('barba', 'Barbas');
  const list = itemList();
  h += `<div class="msg">${list.length} ${list.length === 1 ? 'item' : 'itens'}${st.iq ? ' com “' + esc(st.iq) + '”' : ''}${st.it >= 0 ? ' em ' + esc(LJ.tipos[st.it].nome) + ' <button class="lnk" data-act="semtipo">(tirar)</button>' : ''}</div>`;
  if (!list.length) h += para(st.onlyWish && !nw ? 'Sua lista “Quero” está vazia: toque na estrela de um item para guardar.' : 'Nada encontrado. Tente outra palavra ou tire um filtro.', 'nota');
  h += paged('itens', list, itemRow);
  return [ctl, h + para(LJ.fonte, 'nota')];
}
const fmtDate = s => s && s.length >= 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
function renderSolo() {  // "mostrando so: X" em cima do mapa, com volta ao que estava antes
  const vis = cats.filter(c => c.visible && c.count);
  const el = $('#solo');
  if (vis.length === 1 && st.soloPrev) { el.innerHTML = `Mostrando só: ${esc(vis[0].name)} <button data-act="soloback" aria-label="Voltar">✕</button>`; el.hidden = false; }
  else el.hidden = true;
}

function renderCard() {
  const card = $('#card');
  if (st.sel < 0) { card.hidden = true; sheet.hidden = false; return; }
  const m = marks[st.sel], c = cats[m.cat], inRoute = st.route.includes(st.sel);
  card.innerHTML = `<div class="ch">${icon(m.cat)}<h2>${esc(m.name)}</h2>` +
    `<button data-act="centro" aria-label="Centralizar"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button>` +
    `<button data-act="fechar" aria-label="Fechar">✕</button></div>` +
    `<div class="meta"><b>${esc(c.name)}</b>${esc(groups[c.group].name)}${m.cap ? ' • capítulo ' + m.cap : ''}</div>` +
    (m.foto ? `<img class="foto" src="dados/fotos/${esc(m.foto)}.webp" alt="">` : '') +
    (m.region ? `<div class="en">${esc(m.region)}</div>` : '') +
    (m.en ? `<div class="en">No jogo (inglês): ${esc(m.en)}</div>` : '') +
    `<div class="acoes"><button class="chip ${m.fav ? 'on' : ''}" data-act="cfav">${m.fav ? '★ Favorito' : '☆ Favoritar'}</button>` +
    `<button class="chip ${m.found ? 'on' : ''}" data-act="cachei">✓ ${m.found ? 'Achado' : 'Encontrei'}</button>` +
    `<button class="chip ${inRoute ? 'on' : ''}" data-act="crota">${inRoute ? 'Na rota' : '+ Rota'}</button></div>` +
    (c.secret ? `<div class="niveis">${['Destino', 'Pista', 'Resposta'].map((t, k) => `<button class="chip ${st.spoil === k ? 'on' : ''}" data-act="spoil" data-i="${k}">${t}</button>`).join('')}</div>` : '') +
    `<div class="desc">${esc(c.secret ? secretText(m, st.spoil) : (m.desc || 'Sem descrição para este local.'))}</div>`;
  card.hidden = false;
  if (!isWide()) sheet.hidden = true;
}

function select(i, center = true) {
  if (i !== st.sel) st.spoil = 0;  // cada segredo abre sem spoiler
  st.sel = i;
  sv('local', i >= 0 ? marks[i].id : '');
  if (i >= 0 && center) {
    const m = marks[i], res = view.res > 2 ? 1 : view.res;
    // o cartao cobre a parte de baixo (celular) ou a esquerda (PC): o local fica na parte livre
    const tx = isWide() ? (Math.min(W, 810) + W) / 2 : W / 2, ty = isWide() ? H / 2 : H * 0.26;
    flyTo(m.x - (tx - W / 2) * res, m.y + (ty - H / 2) * res, res);
  }
  renderCard();
  if (st.tab === 2 || st.query) renderPanel();
  dirty();
}
function solo(ci) {
  if (!st.soloPrev) { st.soloPrev = cats.map(c => c.visible); sv('soloAntes', st.soloPrev); }
  cats.forEach((c, k) => c.visible = k === ci);
  saveCats();
}
function optimizeRoute() {  // vizinho mais proximo + 2-opt: o caminho mais curto a partir do centro do mapa
  if (st.route.length < 2) return;
  const [sx0, sy0] = nearCenter();
  let left = [...st.route], out = [], cx = sx0, cy = sy0;
  while (left.length) {
    let b = 0, bd = 1e18;
    left.forEach((mi, k) => { const d = Math.hypot(marks[mi].x - cx, marks[mi].y - cy); if (d < bd) { bd = d; b = k; } });
    out.push(left[b]); cx = marks[left[b]].x; cy = marks[left[b]].y; left.splice(b, 1);
  }
  const P = k => k < 0 ? [sx0, sy0] : [marks[out[k]].x, marks[out[k]].y];
  const Dd = (a, b) => { const p = P(a), q = P(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  const n = out.length;
  for (let pass = 0; pass < 30; pass++) {
    let better = false;
    for (let i = 0; i < n - 1; i++)
      for (let j = i + 1; j < n; j++) {
        const before = Dd(i - 1, i) + (j + 1 < n ? Dd(j, j + 1) : 0), after = Dd(i - 1, j) + (j + 1 < n ? Dd(i, j + 1) : 0);
        if (after + 0.01 < before) { out = [...out.slice(0, i), ...out.slice(i, j + 1).reverse(), ...out.slice(j + 1)]; better = true; }
      }
    if (!better) break;
  }
  st.route = out;
}

let offlineBusy = false;
async function saveOffline(btn) {  // baixa as imagens dos niveis de zoom 0 a 4 (o mapa inteiro, sem o zoom mais perto)
  if (offlineBusy) return;
  if (!navigator.serviceWorker || !navigator.serviceWorker.controller) { toast('Abra o app de novo uma vez e tente outra vez.'); return; }
  offlineBusy = true;
  const list = [];
  for (let z = 0; z <= Math.min(4, T.zMax); z++) {
    const span = 256 * T.res0 / 2 ** z;
    for (let x = Math.floor((T.extW + T.origin) / span); x <= Math.floor((T.extE + T.origin - 1e-6) / span); x++)
      for (let y = Math.floor((T.origin - T.extN) / span); y <= Math.floor((T.origin - T.extS - 1e-6) / span); y++) list.push(tileUrl(z, x, y));
  }
  let done = 0, fail = 0, i = 0;
  const worker = async () => {
    while (i < list.length) {
      const u = list[i++];
      try { await fetch(u, {mode: 'no-cors', referrerPolicy: 'no-referrer'}); } catch (_) { fail++; }
      done++;
      if (done % 20 === 0 || done === list.length) btn.textContent = `Salvando o mapa… ${done} de ${list.length}`;
    }
  };
  await Promise.all(Array.from({length: 6}, worker));
  offlineBusy = false;
  let guardadas = 0, semGuardar = false;
  try { semGuardar = !!(await (await caches.open('flags')).match('./sem-guardar-tiles')); guardadas = (await (await caches.open('tiles-v1')).keys()).length; } catch (_) {}
  btn.textContent = semGuardar ? 'Este navegador não deixa guardar o mapa; ficou só no cache normal dele'
    : fail ? `${guardadas} imagens salvas, ${fail} falharam: toque para tentar de novo` : `Mapa salvo para usar sem internet ✓ (${guardadas} imagens)`;
}
let toastT = 0;
function toast(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => a.hidden = true, 3500); }

function act(el, e) {
  const a = el.dataset.act, i = +el.dataset.i;
  switch (a) {
    case 'tab':
      if (st.query) { $('#q').value = ''; runSearch(); }
      st.tab = i; sv('aba', i); $('#lista').scrollTop = 0;
      if (i >= 7) setSheet('full', true); else if (sheetState === 'peek') setSheet('half');
      break;
    case 'cat': cats[i].visible = !cats[i].visible; saveCats(); break;
    case 'solo':
      solo(i);
      if (el.dataset.limpa) { $('#q').value = ''; runSearch(); }
      setSheet('peek');
      break;
    case 'soloback':
      if (st.soloPrev) cats.forEach((c, k) => c.visible = st.soloPrev[k] !== undefined ? st.soloPrev[k] : !c.hiddenDefault);
      st.soloPrev = null; sv('soloAntes', null); saveCats();
      break;
    case 'grupo': groups[i].collapsed = !groups[i].collapsed; saveCats(); break;
    case 'olho': { const any = cats.some(c => c.group === i && c.count && c.visible); cats.forEach(c => { if (c.group === i) c.visible = !any; }); saveCats(); break; }
    case 'recolher': { const all = groups.every(g => g.collapsed); groups.forEach(g => g.collapsed = !all); saveCats(); break; }
    case 'all': cats.forEach(c => c.visible = true); st.soloPrev = null; sv('soloAntes', null); saveCats(); break;
    case 'none': cats.forEach(c => c.visible = false); st.soloPrev = null; sv('soloAntes', null); saveCats(); break;
    case 'fav': st.onlyFav = !st.onlyFav; saveCats(); break;
    case 'achados': st.hideFound = !st.hideFound; saveCats(); break;
    case 'cap': st.chapter = i; saveCats(); if (st.query) runSearch(); break;
    case 'raio': st.radius = i; sv('raio', i); break;
    case 'loc': select(i, true); if (!isWide()) setSheet('peek'); return;
    case 'organizar': optimizeRoute(); saveRoute(); break;
    case 'limparrota': st.route = []; saveRoute(); break;
    case 'rotatempo': timedRoute(i); saveRoute(); $('#lista').scrollTop = 0; break;
    case 'spoil': st.spoil = i; renderCard(); $('#card .desc').scrollTop = 0; return;
    case 'perdivel': if (!st.missDone.delete(i)) st.missDone.add(i); sv('perdiveis', [...st.missDone]); break;
    case 'tirarota': e.stopPropagation(); st.route.splice(i, 1); saveRoute(); break;
    case 'progcat': solo(i); st.hideFound = true; saveCats(); setSheet('peek'); break;
    case 'offline': saveOffline(el); return;
    case 'fechar': select(-1); return;
    case 'centro': select(st.sel, true); return;
    case 'cfav': marks[st.sel].fav = !marks[st.sel].fav; saveMarks(); renderCard(); break;
    case 'cachei': { const m = marks[st.sel]; m.found = !m.found; cats[m.cat].found += m.found ? 1 : -1; saveMarks(); renderCard(); break; }
    case 'crota': { const k = st.route.indexOf(st.sel); if (k >= 0) st.route.splice(k, 1); else st.route.push(st.sel); saveRoute(); renderCard(); break; }
    case 'zin': zoomAt(0.6, mapLeft() + (W - mapLeft()) / 2, H / 2); return;
    case 'zout': zoomAt(1 / 0.6, mapLeft() + (W - mapLeft()) / 2, H / 2); return;
    case 'home': anim = null; homeView(); saveView(); break;
    case 'pg': st.pg[el.dataset.id] = i; st.big = ''; st.toTop = true; break;
    case 'quem': st.who = el.dataset.id; sv('quem', st.who); st.pg.itens = 0; st.openItem = -1; break;
    case 'tipo': st.openType = st.openType === i ? -1 : i; st.storesAll = -1; st.gal = ''; st.big = ''; break;
    case 'lojastodas': st.storesAll = i; st.pg.lojas = 0; break;
    case 'veritens': st.tab = 8; setSheet('full', true); sv('aba', 8); st.it = i; st.ic = +el.dataset.id; st.ig = st.ic >= 0 ? LJ.cats[st.ic][2] : -1; st.iq = ''; st.onlyWish = false; st.pg.itens = 0; st.openItem = -1; st.toTop = true; break;
    case 'ondecompra': st.tab = 7; setSheet('full', true); sv('aba', 7); st.openType = i; st.storesAll = -1; st.toTop = true; break;
    case 'igrupo': st.ig = i; st.ic = -1; st.it = -1; st.onlyWish = false; st.iq = ''; st.pg.itens = 0; st.openItem = -1; st.gal = ''; st.big = ''; break;
    case 'icat': st.ic = st.ic === i ? -1 : i; st.pg.itens = 0; st.openItem = -1; break;
    case 'semtipo': st.it = -1; st.pg.itens = 0; break;
    case 'solock': st.onlyLock = !st.onlyLock; st.pg.itens = 0; st.openItem = -1; break;
    case 'sowish': st.onlyWish = !st.onlyWish; st.pg.itens = 0; st.openItem = -1; break;
    case 'item': st.openItem = st.openItem === i ? -1 : i; break;
    case 'quero': { const id = items[i].id; if (!st.wish.delete(id)) st.wish.add(id); sv('quero', [...st.wish]); break; }
    case 'big': st.big = el.dataset.id === st.big ? '' : el.dataset.id; break;
    case 'galmais': st.gal = el.dataset.id; st.pg.gal = 0; st.big = ''; break;
    case 'noite': st.night = !st.night; sv('noite', st.night); $('#bnoite').classList.toggle('on', st.night); break;
  }
  renderPanel();
  dirty();
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && !el.closest('#map')) act(el, e);
});

$('#q').addEventListener('input', () => runSearch());
let iqT = 0;
document.addEventListener('input', e => {  // busca dos itens (aba Itens)
  if (e.target.id !== 'iq') return;
  clearTimeout(iqT);
  iqT = setTimeout(() => { st.iq = e.target.value.trim(); st.pg.itens = 0; st.openItem = -1; if (st.iq) { st.ig = -1; st.ic = -1; st.it = -1; } renderPanel(); }, 200);
});
$('#q').addEventListener('focus', () => setSheet('full', true));
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { $('#q').blur(); if (st.resMarks.length === 1) select(st.resMarks[0], true); } });
$('#limpar').addEventListener('click', () => { $('#q').value = ''; runSearch(); setSheet('half'); });
addEventListener('resize', () => { resize(); setSheet(sheetState, true); });

// ---- medir fluidez: abra com ?fps no fim do link
const fpsOn = /[?&]fps\b/.test(location.search);
let fr = [], fpsLast = 0;
function fpsTick(t) {
  if (!fpsOn) return;
  if (lastDraw) fr.push([t - lastDraw, drawMs]);
  lastDraw = t;
  if (fr.length > 120) fr.shift();
  if (t - fpsLast > 250 && fr.length > 5) {
    fpsLast = t;
    const recent = fr.slice(-60), avg = recent.reduce((a, b) => a + b[0], 0) / recent.length, dm = recent.reduce((a, b) => a + b[1], 0) / recent.length;
    const el = $('#fps'); el.hidden = false;
    el.textContent = `${Math.round(1000 / avg)} fps  (desenho ${dm.toFixed(1)} ms)\nzoom ${view.res.toFixed(2)} m/px  tiles ${tiles.size}`;
  }
}
if (fpsOn) window.mapaTeste = {
  // zoom continuo como uma pinca (entra e sai) por "ms" milissegundos; devolve fps e tempo de desenho
  async zoom(ms = 4000) {
    const res0 = view.res, out = [];
    let t0 = now(), prev = t0;
    await new Promise(done => {
      const step = () => {
        const t = now(), k = (t - t0) / ms;
        out.push([t - prev, drawMs]); prev = t;
        view.res = clamp(res0 * Math.exp(Math.sin(k * Math.PI * 2) * 2.2), 0.12, 48);
        clampView(); draw();
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    view.res = res0; dirty();
    const fs = out.slice(2).map(a => a[0]).sort((a, b) => a - b), ds = out.slice(2).map(a => a[1]).sort((a, b) => a - b);
    const p = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))];
    return {quadros: fs.length, fpsMedio: +(1000 / (fs.reduce((a, b) => a + b, 0) / fs.length)).toFixed(1),
      quadroP95ms: +p(fs, 0.95).toFixed(1), desenhoMedioMs: +(ds.reduce((a, b) => a + b, 0) / ds.length).toFixed(2), desenhoP95ms: +p(ds, 0.95).toFixed(2)};
  },
  get view() { return view; }, select: i => select(i, true), marks: () => marks,
  // pinca de verdade: dois dedos (eventos de toque do navegador) afastando e juntando
  async pinca(ms = 3000) {
    const cx = W / 2, cy = H * 0.35, t0 = now(), out = [];
    let prev = t0;
    const ev = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, {pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch', isPrimary: id === 1}));
    ev('pointerdown', 1, cx - 40, cy); ev('pointerdown', 2, cx + 40, cy);
    await new Promise(done => {
      const step = () => {
        const t = now(), k = (t - t0) / ms, d = 40 * Math.exp(Math.sin(k * Math.PI * 2) * 1.6);
        out.push([t - prev, drawMs]); prev = t;
        ev('pointermove', 1, cx - d, cy); ev('pointermove', 2, cx + d, cy);
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    ev('pointerup', 1, cx, cy); ev('pointerup', 2, cx, cy);
    const fs = out.slice(2).map(a => a[0]), ds = out.slice(2).map(a => a[1]);
    return {quadros: fs.length, fpsMedio: +(1000 / (fs.reduce((a, b) => a + b, 0) / fs.length)).toFixed(1), quadroMaxMs: +Math.max(...fs).toFixed(1),
      desenhoMedioMs: +(ds.reduce((a, b) => a + b, 0) / ds.length).toFixed(2), desenhoMaxMs: +Math.max(...ds).toFixed(2), zoomFinal: +view.res.toFixed(2)};
  },
};

// ======================================================================= inicio
resize();
fetch('dados/locais.json').then(r => r.json()).then(d => {
  loadData(d);
  resize();
  if (!ld('vista', null)) homeView();
  $('#bnoite').classList.toggle('on', st.night);
  renderPanel();
  setSheet(isWide() ? 'full' : 'peek');
  if (st.sel >= 0) renderCard();
  $('#carregando').remove();
  dirty();
}).catch(() => { $('#carregando').textContent = 'Não consegui abrir os dados do mapa. Abra de novo com internet.'; });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('App atualizado. Feche e abra de novo para usar a versão nova.'); had = true; });
}
}
