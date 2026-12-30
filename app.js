import { store, onlyDigits, validCpf, maskCpfEnd } from './store.js';
import * as C from './calc.js';
import * as L from './live.js';
import * as K from './caixa.js';
import * as V from './clips.js';
L.setPublisher(l => { store.saveLive(l)?.catch?.(() => {}); });
// qualquer master controla a partida: o estado ao vivo vem do banco quando ele é mais novo
L.setRemote(() => store.isMaster && (store.mode !== 'cloud' || store.liveAt !== undefined) ? { live: store.live, at: store.liveAt || 0 } : null);

// ================= utilidades =================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');
const sheetRoot = $('#sheet');
const now = () => new Date();
const thisY = () => now().getFullYear();
const thisM = () => now().getMonth() + 1;

const I = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  trophy: '<svg class="ico" viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  ball: '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5 17 19M9.5 14.5 7 19M8 10 3.5 8.5"/></svg>',
  pass: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 17c4-8 10-10 16-10"/><path d="M16 4l4 3-3 4"/><circle cx="5" cy="18" r="2"/></svg>',
  star: '<svg class="ico" viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>',
  glove: '<svg class="ico" viewBox="0 0 24 24"><path d="M7 21v-5l-3-4V8a1.5 1.5 0 0 1 3 0v3M7 8V4.5a1.5 1.5 0 0 1 3 0V10M10 4a1.5 1.5 0 0 1 3 0v6M13 5a1.5 1.5 0 0 1 3 0v6l1-1.5a1.6 1.6 0 0 1 2.7 1.7L17 16v5"/></svg>',
  share: '<svg class="ico" viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  edit: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/></svg>',
  person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 22c1-5 4.5-7.5 8.5-7.5s7.5 2.5 8.5 7.5z"/></svg>',
  shuffle: '<svg class="ico" viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  whats: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-1-.4-1.9-1.3-2.3-2.3l.8-1-1-2z"/></svg>'
};

const STAT_L = [
  { k: 'pts', l: 'Pontos' }, { k: 'g', l: 'Gols' }, { k: 'a', l: 'Assistências' }, { k: 'p', l: 'Presenças' },
  { k: 'w', l: 'Vitórias' }, { k: 'd', l: 'Empates' }, { k: 'l', l: 'Derrotas' }, { k: 't', l: 'Títulos' },
  { k: 'wr', l: 'Aproveitamento' }, { k: 'art', l: 'Artilheiro da noite' }, { k: 'gar', l: 'Garçom da noite' }, { k: 'cards', l: 'Cartões' }
];
const STAT_G = [
  { k: 'best', l: 'Melhor goleiro' }, { k: 'gc', l: 'Gols sofridos' }, { k: 'cs', l: 'Sem sofrer gol' }, { k: 'mj', l: 'Partidas no gol' }, { k: 'pts', l: 'Pontos' }, { k: 'p', l: 'Presenças' }, { k: 'g', l: 'Gols' }, { k: 'a', l: 'Assistências' }
];
const TEAM_COLORS = ['#d63050', '#8fb3d9', '#f2ece0', '#3c8ea6', '#6cc070'];
const TEAM_NAMES = ['Time A', 'Time B', 'Time C', 'Time D', 'Time E'];
// times de cor clara usam texto escuro
const lightTeam = i => [1, 2, 4].includes(i % TEAM_COLORS.length);
const TEAM_EMOJI = ['🔴', '🔵', '⚪', '🟢'];

function statVal(t, k) {
  if (!t) return 0;
  if (k === 'wr') return C.winRate(t) ?? -1;
  if (k === 'cards') return t.y + (t.b || 0) + t.r * 2;
  return t[k] || 0;
}
function statShow(t, k) {
  if (k === 'wr') { const v = C.winRate(t); return v == null ? '–' : `${v}<small>%</small>`; }
  if (k === 'cards') return `<span class="card-y"></span>${t.y} ${t.b ? `<span class="card-b"></span>${t.b} ` : ''}<span class="card-r"></span>${t.r}`;
  if (k === 'best') return `${t.gc || 0}<small> GS</small>`;
  return String(t[k] || 0);
}

const playerById = id => store.players.find(p => p.id === id);
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const searchKey = p => fold(`${p.name || ''} ${p.nick || ''}`);
const matchQ = (p, q) => !fold(q) || searchKey(p).includes(fold(q));
const dn = p => p ? (p.nick || p.name) : 'Atleta removido';
const initials = p => {
  const n = dn(p).trim().split(/\s+/);
  return ((n[0]?.[0] || '?') + (n.length > 1 ? n[n.length - 1][0] : '')).toUpperCase();
};
const colorClass = id => 'c' + ((String(id).split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 4) + 1);

function avatar(p, size = '') {
  if (!p) return `<span class="av ${size} c1">?</span>`;
  if (p.photo) return `<span class="av ${size}"><img src="${p.photo}" alt="" loading="lazy"></span>`;
  return `<span class="av ${size} ${colorClass(p.id)}">${esc(initials(p))}</span>`;
}

// Vínculo do atleta com a pelada
const TIPOS = { M: 'Mensalista', DG: 'Diarista do Grupo', DN: 'Diarista' };
const tipoOf = p => (p && TIPOS[p.tipo]) ? p.tipo : 'M';
const flag = (p, cls = '') => p ? `<span class="flag t-${tipoOf(p)} ${cls}">${TIPOS[tipoOf(p)]}</span>` : '';

function figurinha(p, opts = {}) {
  const t = opts.totals;
  const tag = p.pos === 'G' ? 'Goleiro' : 'Linha';
  const photo = p.photo
    ? `<img src="${p.photo}" alt="Foto de ${esc(dn(p))}" loading="lazy">`
    : `<span class="ini">${I.person}</span>`;
  const stats = t ? (p.pos === 'G'
    ? `<span><b>${t.cs}</b> sem sofrer</span><span><b>${t.p}</b> jogos</span>`
    : `<span><b>${t.g}</b> gols</span><span><b>${t.a}</b> assist.</span>`) : '';
  const inner = `
    <div class="ph">${photo}${p.num ? `<span class="shirt">${esc(p.num)}</span>` : ''}<span class="tag">${tag}</span>${flag(p, 'on-photo')}</div>
    <div class="band"><div class="n">${esc(dn(p))}</div>${stats ? `<div class="s">${stats}</div>` : (p.nick && opts.full ? `<div class="s">${esc(p.name)}</div>` : '')}</div>`;
  if (opts.link === false) return `<div class="fig ${p.active === false ? 'off' : ''}">${inner}</div>`;
  return `<a class="fig ${p.active === false ? 'off' : ''}" href="#/atleta/${esc(p.id)}">${inner}</a>`;
}

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast' + (err ? ' err' : ''); }, err ? 4200 : 2600);
}
window.addEventListener('capelota:error', e => toast(e.detail, true));

// ================= estado =================
function loadLS(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }
const drawSaved = loadLS('capelota:draw', {});
const state = {
  pers: {
    dash: { type: 'month', y: thisY(), m: thisM(), date: null },
    rank: { type: 'month', y: thisY(), m: thisM(), date: null },
    prof: { type: 'year', y: thisY(), m: thisM(), date: null }
  },
  rankGroup: 'L', rankStat: 'pts',
  albumFilter: 'all', search: '',
  awards: null,
  draw: { at: drawSaved.at || 0, sel: new Set(drawSaved.sel || []), n: drawSaved.n || 4, mode: drawSaved.mode || 'equilibrado', result: drawSaved.result || null, out: drawSaved.out || [], manual: !!drawSaved.manual, animate: false, names: drawSaved.names || [], caps: drawSaved.caps || {}, week: drawSaved.week || null },
  drawSearch: '',
  editor: null,
  installPrompt: null,
  firstDataRender: false
};
// O rascunho do sorteio (quem vai jogar, times montados, nomes, capitães) fica no banco, na área só da comissão:
// qualquer master, em qualquer aparelho, vê e continua o mesmo sorteio.
const DRAW_DOC = '_sorteio';
function drawPayload() { const d = state.draw; return { sel: [...d.sel], n: d.n, mode: d.mode, names: d.names || [], result: d.result || null, out: d.out || [], manual: !!d.manual, caps: d.caps || {}, week: d.result ? (d.week || (d.week = officialRoundDate())) : null }; }
let drawSyncTimer = null;
function saveDraw() {
  const data = drawPayload();
  state.draw.at = Date.now();
  try { localStorage.setItem('capelota:draw', JSON.stringify({ ...data, at: state.draw.at })); } catch (e) {}
  if (!store.isMaster) return;
  clearTimeout(drawSyncTimer);
  const at = state.draw.at;
  drawSyncTimer = setTimeout(() => { store.saveFinance(DRAW_DOC, { json: JSON.stringify(data), at })?.catch?.(() => {}); }, 400);
}
// Recebe o sorteio salvo por outro master (ou outro aparelho) e aplica aqui
function applyCloudDraw() {
  const doc = store.finance?.[DRAW_DOC];
  if (!doc?.json || !(doc.at > (state.draw.at || 0))) return false;
  if (!sheetRoot.hidden && document.getElementById('mtBody')) return false; // não atropela quem está montando os times agora
  let x; try { x = JSON.parse(doc.json); } catch (e) { return false; }
  const d = state.draw;
  d.sel = new Set(x.sel || []); d.n = x.n || 4; d.mode = x.mode || d.mode; d.names = x.names || []; d.result = x.result || null;
  d.out = x.out || []; d.manual = !!x.manual; d.caps = x.caps || {}; d.week = x.week || null; d.at = doc.at; d.animate = false;
  try { localStorage.setItem('capelota:draw', JSON.stringify({ ...x, at: doc.at })); } catch (e) {}
  return true;
}
// nome do time no sorteio (editável pela comissão)
const PER_TEAM = 5; // 5 na linha por time; goleiros ficam soltos
const dName = i => (state.draw.names?.[i] || '').trim() || TEAM_NAMES[i];
// capitão de cada time do sorteio (índice do time -> id do atleta)
const dCap = i => { const c = state.draw.caps?.[i]; return c && (state.draw.result?.[i] || []).includes(c) ? c : null; };
const drawTeamsList = () => state.draw.result.map((ids, i) => ({ name: dName(i), ids, cap: dCap(i) })).filter(t => t.ids.length);
// selo "C" do capitão
const capBadge = (t, id) => t && t.cap && t.cap === id ? '<span class="cap" title="Capitão">C</span>' : '';

// Data oficial da rodada: a terça da pelada, não o dia em que alguém lança ou publica.
// Terça antes do meio-dia ainda é a pelada da semana anterior (quem fecha a noite de madrugada não troca a data).
function officialRoundDate(n = now()) {
  const d = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  if (d.getDay() === 2 && n.getHours() < 12) d.setDate(d.getDate() - 1);
  return C.isoDate(C.lastTuesday(d));
}

// ================= roteador =================
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = h.split('/');
  return { name: name || 'inicio', arg: rest.join('/') ? decodeURIComponent(rest.join('/')) : null };
}

// Torcedor (sem login): só times sorteados, ranking e craque/time ideal. Masters veem tudo.
const PUBLIC_ROUTES = ['sorteio', 'ranking', 'premios', 'ajustes', 'atleta', 'rodada', 'videos'];
const TABS_MASTER = [['inicio', 'Início', 'home'], ['ranking', 'Ranking', 'rank'], ['atletas', 'Atletas', 'cards'], ['sorteio', 'Sorteio', 'shuffle'], ['premios', 'Prêmios', 'trophy'], ['videos', 'Vídeos', 'play'], ['caixa', 'Caixa', 'cash']];
const TABS_PUBLIC = [['sorteio', 'Times', 'shirt'], ['ranking', 'Ranking', 'rank'], ['premios', 'Craque do mês', 'trophy'], ['videos', 'Vídeos', 'play']];
const TAB_ICONS = {
  play: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
  cash: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.6"/><path d="M6 9.5v.01M18 15.5v.01M5 6l9-3 2 3"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  rank: '<path d="M4 21V11M10 21V4M16 21v-7M22 21H2"/>',
  cards: '<rect x="4" y="3" width="11" height="15" rx="1.5"/><path d="M9 21h10a1 1 0 0 0 1-1V7"/><circle cx="9.5" cy="9" r="2.3"/><path d="M6.5 15c.6-1.8 1.7-2.6 3-2.6s2.4.8 3 2.6"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  shirt: '<path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3c-.5 1.7-2 3-4 3s-3.5-1.3-4-3Z"/>'
};
let tabsFor = null;
function drawTabs() {
  const M = store.isMaster;
  if (tabsFor === M) return;
  tabsFor = M;
  const tabs = M ? TABS_MASTER : TABS_PUBLIC;
  const nav = $('.tabbar');
  nav.style.gridTemplateColumns = `repeat(${tabs.length}, 1fr)`;
  nav.innerHTML = tabs.map(([k, l, ic]) => `<a href="#/${k}" data-tab="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[ic]}</svg><span>${l}</span></a>`).join('');
  $('.brand').setAttribute('href', M ? '#/inicio' : '#/sorteio');
}

function render() {
  let r = route();
  drawTabs();
  if (!store.isMaster && !PUBLIC_ROUTES.includes(r.name)) {
    // espera saber se é master antes de mandar para a tela pública
    if (!store.authReady) { view.innerHTML = `<div class="boot"><img src="icons/logo-256.png" alt="" width="120"><p>Carregando a resenha…</p></div>`; return; }
    history.replaceState(null, '', '#/sorteio'); r = route();
  }
  const tab = { caixa: 'caixa', partida: 'inicio', inicio: 'inicio', rodada: 'inicio', lancar: 'inicio', ranking: 'ranking', atletas: 'atletas', atleta: store.isMaster ? 'atletas' : 'ranking', sorteio: 'sorteio', premios: 'premios', videos: 'videos' }[r.name];
  $$('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  const chip = $('#masterChip');
  chip.hidden = !store.isMaster;
  $('#entrarChip').hidden = store.isMaster || !store.authReady;
  if (store.isMaster && store.user?.name) window.abertura?.master(store.user.name);
  chip.textContent = store.isMaster ? `Master${store.user?.name ? ': ' + store.user.name : ''}` : '';

  if (!store.ready) {
    view.innerHTML = `<div class="boot"><img src="icons/logo-256.png" alt="" width="120"><p>Carregando a resenha…</p></div>`;
    return;
  }
  view.classList.remove('has-savebar');
  const views = { inicio: vInicio, ranking: vRanking, atletas: vAtletas, atleta: vAtleta, sorteio: vSorteio, premios: vPremios, ajustes: vAjustes, rodada: vRodada, lancar: vLancar, partida: vPartida, caixa: vCaixa, videos: vVideos };
  const fn = views[r.name] || vInicio;
  // guarda a rolagem lateral das fileiras de abas/filtros para não voltar ao começo a cada toque
  const sameRoute = state.lastRendered === location.hash;
  const sx = sameRoute ? [...view.querySelectorAll('.chips, .seg')].map(e => e.scrollLeft) : [];
  view.classList.toggle('troca', !sameRoute);   // cartões só nascem ao trocar de tela, não a cada atualização do banco
  view.innerHTML = fn(r.arg);
  setTimeout(loadThumbs, 0);
  state.lastRendered = location.hash;
  const rows = [...view.querySelectorAll('.chips, .seg')];
  rows.forEach((e, i) => {
    if (sx[i]) e.scrollLeft = sx[i];
    // se o item escolhido ficou fora da tela, traz ele para perto
    const on = e.querySelector('.on');
    if (on && e.scrollWidth > e.clientWidth) {
      const l = on.getBoundingClientRect().left - e.getBoundingClientRect().left + e.scrollLeft, rgt = l + on.offsetWidth;
      if (l < e.scrollLeft || rgt > e.scrollLeft + e.clientWidth) e.scrollLeft = Math.max(0, l - 16);
    }
  });
}

let lastRoute = '';
window.addEventListener('hashchange', () => {
  const r = location.hash;
  if (!r.startsWith('#/lancar')) state.editor = null;
  render();
  if (r !== lastRoute) { window.scrollTo(0, 0); lastRoute = r; }
});

// na primeira carga: se o mês atual ainda não tem rodada, abre o painel no mês da última rodada
function firstData() {
  if (state.firstDataRender || !store.ready) return;
  state.firstDataRender = true;
  const last = C.sortedRounds(store.rounds)[0];
  if (last && !store.rounds.some(r => C.inPeriod(r.date, { type: 'month', y: thisY(), m: thisM() }))) {
    const y = +last.date.slice(0, 4), m = +last.date.slice(5, 7);
    Object.assign(state.pers.dash, { y, m }); Object.assign(state.pers.rank, { y, m });
  }
}

// Celular que conta: aplica correções de partidas pedidas por outro master e republica a noite
function applyLiveFixes() {
  const l = L.loadLive(), f = store.liveFix;
  if (!l || !f || f.night !== l.id || !store.isMaster) return;
  const done = new Set(l.fixesApplied || []);
  const todo = f.list.filter(x => !done.has(x.id));
  if (!todo.length) return;
  todo.forEach(x => {
    const h = l.history[x.k];
    if (h && h.n === x.n && x.a !== x.b && l.teams[x.a] && l.teams[x.b]) { fixLiveMatch(l, x.k, x.a, x.b); toast(`${x.by || 'Comissão'} corrigiu a ${h.n}ª partida`); }
    done.add(x.id);
  });
  l.fixesApplied = [...done];
  L.saveLive(l);
}

store.subscribe(() => {
  firstData();
  applyLiveFixes();
  // sorteio montado neste aparelho antes da sincronização: sobe para o banco uma vez
  // (times montados nesta semana numa versão antiga têm prioridade sobre o que estiver no banco)
  if (store.isMaster && (store.mode !== 'cloud' || store.financeLoaded) && !state.drawPushed) {
    const legacy = !state.draw.at && state.draw.result && (!state.draw.week || state.draw.week >= officialRoundDate());
    if (legacy || (!store.finance?.[DRAW_DOC] && (state.draw.result || state.draw.sel.size))) { state.drawPushed = true; saveDraw(); }
  }
  if (store.isMaster && applyCloudDraw() && route().name === 'sorteio') toast(`Sorteio atualizado${store.finance[DRAW_DOC]?.updatedBy ? ' por ' + store.finance[DRAW_DOC].updatedBy : ''}`);
  const r = route();
  // não redesenha o editor enquanto alguém está lançando a rodada
  if (r.name === 'lancar' && state.editor) {
    const chip = $('#masterChip'); chip.hidden = !store.isMaster;
    return;
  }
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
  refreshLiveViewer();
  livePopup();
  debtReminder();
});

// Rodada ao vivo: abre a janela grande uma vez por noite para quem não está contando
const liveOn = () => store.live && !store.live.finishedAt ? store.live : null;
// rodada encerrada: só aparece se a rodada ainda existe (se a comissão apagar, some para todo mundo)
const liveDone = () => {
  const l = store.live;
  if (!l?.finishedAt || Date.now() - l.finishedAt >= 12 * 3600 * 1000) return null;
  return store.rounds.some(r => r.date === l.date && !r.summary) ? l : null;
};
function livePopup() {
  const l = liveOn() || liveDone();
  if (!l || L.loadLive() || !sheetRoot.hidden) return;
  if (l.finishedAt && !store.rounds.some(r => r.date === l.date && !r.summary)) return;
  if (state.liveShownFor === l.id) return;
  state.liveShownFor = l.id;
  openLiveViewer();
}

// Lembrete de inadimplentes: a mensalidade vence no dia da primeira pelada do mês.
// A partir desse dia, quem ainda não pagou aparece num aviso toda vez que o app é aberto (só para a comissão).
function debtReminder() {
  if (!store.isMaster || !store.ready) return;
  if (store.mode === 'cloud' && !store.financeLoaded) return;
  if (!sheetRoot.hidden) return;
  if (state.debtShown) return;
  const today = C.isoDate(now());
  const list = K.overdue(store.players, store.rounds, store.finance, today);
  if (!list.length) return;
  state.debtShown = true;
  const y = +today.slice(0, 4), m = +today.slice(5, 7);
  const total = list.reduce((a, f) => a + f.amount, 0);
  const pix = store.finance[K.monthKey(y, m)]?.pix || [...list].reverse().map(f => store.finance[K.monthKey(f.y, f.m)]?.pix).find(Boolean);
  const months = [...new Set(list.map(f => K.monthKey(f.y, f.m)))];
  const due1 = K.dueDate(list[0].y, list[0].m);
  openSheet(`<h2>⚠️ Mensalidade em atraso</h2>
    <p class="muted">A mensalidade vence no dia da primeira pelada do mês${months.length === 1 ? ` (${C.MONTHS[list[0].m - 1].toLowerCase()} venceu ${today === due1 ? '<b>hoje</b>' : 'em ' + fmtD(due1)})` : ''}. ${list.length === 1 ? 'Falta cobrar 1 mensalidade' : `Faltam cobrar ${list.length} mensalidades`}:</p>
    <div class="sheet-table" style="margin-top:10px">${list.map(f => `<div class="st-row">${avatar(f.p, 's')}<span class="nm">${esc(dn(f.p))}<small>${C.MONTHS[f.m - 1]} em aberto</small></span><span class="line"><b>${K.brl(f.amount)}</b>${pill(false, '', 'Inadimplente')}</span></div>`).join('')}</div>
    <p class="hint" style="margin-top:10px">Total a receber: <b>${K.brl(total)}</b>${pix ? ` · PIX: <b>${esc(pix)}</b>` : ''}</p>
    <div class="btn-row" style="margin-top:12px"><button class="btn primary" data-act="cx-debt">Abrir o caixa</button><button class="btn ghost" data-act="sheet-close">Fechar</button></div>`);
}

// ================= período =================
function roundDates() { return C.sortedRounds(store.rounds.filter(r => !r.summary)).map(r => r.date); }
const realRounds = () => store.rounds.filter(r => !r.summary);
const roundById = id => store.rounds.find(r => r.id === id) || store.rounds.find(r => r.date === id && !r.summary);
const roundLabel = r => r.summary ? `${C.MONTHS[+r.date.slice(5, 7) - 1]} (resumo)` : C.fmtDate(r.date, { year: false });

function periodBar(key, types = ['round', 'month', 'year', 'all']) {
  const per = state.pers[key];
  const names = { round: 'Rodada', month: 'Mês', year: 'Ano', all: 'Geral' };
  const seg = `<div class="seg" role="tablist">${types.map(t => `<button role="tab" aria-selected="${per.type === t}" class="${per.type === t ? 'on' : ''}" data-act="per-type" data-key="${key}" data-type="${t}">${names[t]}</button>`).join('')}</div>`;
  let prevOff = false, nextOff = false;
  if (per.type === 'round') {
    const ds = roundDates(); const i = ds.indexOf(per.date);
    prevOff = i < 0 || i >= ds.length - 1; nextOff = i <= 0;
  } else if (per.type === 'month') {
    nextOff = per.y > thisY() || (per.y === thisY() && per.m >= thisM());
  } else if (per.type === 'year') {
    nextOff = per.y >= thisY();
  }
  const nav = per.type === 'all' ? '' : `
    <div class="stepnav">
      <button aria-label="Anterior" data-act="per-step" data-key="${key}" data-d="-1" ${prevOff ? 'disabled' : ''}>${I.prev}</button>
      <div class="lbl">${esc(C.periodLabel(per).replace('Rodada de ', ''))}</div>
      <button aria-label="Próximo" data-act="per-step" data-key="${key}" data-d="1" ${nextOff ? 'disabled' : ''}>${I.next}</button>
    </div>`;
  return `<div class="period">${seg}${nav}</div>`;
}

function setPerType(key, type) {
  const per = state.pers[key];
  per.type = type;
  if (type === 'round' && (!per.date || !store.rounds.some(r => r.date === per.date))) per.date = roundDates()[0] || null;
  if (type === 'month' && per.date) { per.y = +per.date.slice(0, 4); per.m = +per.date.slice(5, 7); }
}
function stepPer(key, d) {
  const per = state.pers[key];
  if (per.type === 'round') {
    const ds = roundDates(); const i = ds.indexOf(per.date);
    const j = i - d; if (ds[j]) per.date = ds[j];
  } else if (per.type === 'month') {
    let m = per.m + d, y = per.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
    per.m = m; per.y = y;
  } else if (per.type === 'year') per.y += d;
}

// ================= INÍCIO =================
function heroHTML() {
  const n = now(), ng = C.nextGame(n);
  const isTue = n.getDay() === 2;
  let when, count, live = false;
  if (isTue && n.getHours() >= 19 && n.getHours() < 22) {
    when = 'Bola rolando'; count = 'Terça de Capelota, agora'; live = true;
  } else if (isTue && n.getHours() < 19) {
    const mins = Math.round((ng - n) / 60000);
    when = 'Hoje tem Capelota'; count = `Começa em ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`;
  } else {
    const days = Math.ceil((new Date(ng.getFullYear(), ng.getMonth(), ng.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
    when = `Terça, ${String(ng.getDate()).padStart(2, '0')}/${String(ng.getMonth() + 1).padStart(2, '0')}`;
    count = days === 1 ? 'É amanhã' : `Faltam ${days} dias`;
  }
  return `<section class="hero ${live ? 'live' : ''}" aria-label="Próxima pelada">
    <div class="hero-grid">
      <div><div class="when">${when}<small>${live ? 'Até as 22h' : '19h, como sempre'}</small></div>
      <span class="count" id="heroCount"><i></i>${count}</span></div>
      <img src="icons/logo-256.png" alt="Logo da Capelota">
    </div>
  </section>`;
}

function hlCard(label, icon, players, value, unit, extra = '') {
  if (!players || !players.length) {
    return `<div class="hl empty ${extra}"><div class="lbl">${icon}${label}</div><div class="who">Ninguém ainda</div></div>`;
  }
  const list = players.slice(0, 3);
  const names = players.length > 2 ? `${esc(dn(players[0]))} e mais ${players.length - 1}` : players.map(p => esc(dn(p))).join(' e ');
  const href = players.length === 1 ? `href="#/atleta/${esc(players[0].id)}"` : '';
  const tag = href ? 'a' : 'div';
  return `<${tag} class="hl ${extra}" ${href}>
    <div class="lbl">${icon}${label}</div>
    <div class="val">${value}<small>${unit}</small></div>
    <div class="who"><span class="stack">${list.map(p => avatar(p, 's')).join('')}</span><span class="nm">${names}</span></div>
  </${tag}>`;
}

function leaders(T, key, filter = () => true) {
  const ps = store.players.filter(p => T[p.id] && filter(p));
  if (!ps.length) return { list: [], v: 0 };
  const max = Math.max(...ps.map(p => statVal(T[p.id], key)));
  if (max <= 0) return { list: [], v: 0 };
  return { list: ps.filter(p => statVal(T[p.id], key) === max), v: max };
}

function vInicio() {
  const per = state.pers.dash;
  if (per.type === 'round' && !per.date) per.date = roundDates()[0] || null;
  const { totals: T, rounds, nRounds: nR } = C.aggregate(store.rounds, store.players, per, store.settings);
  const sum = k => Object.values(T).reduce((s, t) => s + t[k], 0);
  const presAvg = nR ? Math.round(sum('p') / nR) : 0;
  const fab = !store.isMaster ? '' : L.loadLive() ? `<a class="fab" href="#/partida" style="background:var(--faixa)">🔴 Controlar partida ao vivo</a>` : `<a class="fab" href="#/lancar">${I.plus}Lançar rodada</a>`;

  if (!store.players.length && !store.rounds.length) {
    return heroHTML() + `<div class="empty"><img src="icons/logo-256.png" alt=""><h3>Bem-vindo à Capelota</h3>
      <p>${store.isMaster ? 'Comece cadastrando os atletas. Depois é só lançar a rodada de cada terça.' : 'Assim que um master cadastrar os atletas e lançar a primeira rodada, as estatísticas aparecem aqui.'}</p>
      ${store.isMaster ? `<a class="btn primary" href="#/atletas">Cadastrar atletas</a>` : `<a class="btn" href="#/ajustes">Entrar como master</a>`}</div>`;
  }

  let hl;
  if (per.type === 'round') {
    const r = rounds[0];
    if (r) {
      const aw = C.nightAwards(r);
      const champs = Object.entries(r.entries || {}).filter(([, e]) => e.p && e.t).map(([id]) => playerById(id)).filter(Boolean);
      const mvp = leaders(T, 'pts');
      hl = `<div class="highlights">
        ${hlCard('Artilheiro da noite', I.ball, aw.art.map(playerById).filter(Boolean), aw.maxG, aw.maxG === 1 ? 'gol' : 'gols')}
        ${hlCard('Garçom da noite', I.pass, aw.gar.map(playerById).filter(Boolean), aw.maxA, aw.maxA === 1 ? 'assist.' : 'assist.')}
        ${hlCard('Craque da noite', I.star, mvp.list, mvp.v, 'pts', 'mvp')}
        ${hlCard('Campeões', I.trophy, champs, champs.length, champs.length === 1 ? 'atleta' : 'atletas')}
      </div>`;
    }
  } else {
    const art = leaders(T, 'g'), gar = leaders(T, 'a'), mvp = leaders(T, 'pts'), par = leaders(T, 'cs', p => p.pos === 'G');
    hl = `<div class="highlights">
      ${hlCard('Artilheiro', I.ball, art.list, art.v, art.v === 1 ? 'gol' : 'gols')}
      ${hlCard('Garçom', I.pass, gar.list, gar.v, 'assist.')}
      ${hlCard('Craque', I.star, mvp.list, mvp.v, 'pts', 'mvp')}
      ${(() => { const bg = C.rankGoalkeepers(store.players.filter(p => p.pos === 'G' && T[p.id]?.p), T)[0]; return bg && T[bg.id].mj ? hlCard('Melhor goleiro', I.glove, [bg], T[bg.id].gc, T[bg.id].gc === 1 ? 'sofrido' : 'sofridos') : hlCard('Paredão', I.glove, par.list, par.v, 'sem sofrer'); })()}
    </div>`;
  }

  let bottom = '';
  if (per.type === 'round') {
    const r = rounds[0];
    bottom = r ? `<section class="sec"><div class="sec-head"><h2>Súmula</h2><a href="#/rodada/${r.id}">Abrir rodada</a></div>${roundSheet(r)}</section>` : '';
  } else {
    const top = store.players.filter(p => T[p.id]).sort((a, b) => T[b.id].pts - T[a.id].pts || T[b.id].g - T[a.id].g).slice(0, 5);
    bottom = `
      <section class="sec"><div class="sec-head"><h2>Top 5 em pontos</h2><a href="#/ranking">Ranking completo</a></div>
        ${top.length ? `<div class="board">${top.map((p, i) => `
          <a class="row ${i < 3 ? 'top' + (i + 1) : ''}" href="#/atleta/${esc(p.id)}">
            <span class="pos">${i + 1}</span>${avatar(p)}
            <span><span class="nm">${esc(dn(p))}</span><br><span class="sub">${T[p.id].pts} pontos</span></span>
            <span class="mini-cols">${p.pos === 'G'
              ? `<span><b>${T[p.id].cs}</b><em>SG</em></span><span><b>${T[p.id].g}</b><em>Gols</em></span><span><b>${T[p.id].p}</b><em>Pres.</em></span>`
              : `<span><b>${T[p.id].g}</b><em>Gols</em></span><span><b>${T[p.id].a}</b><em>Assist.</em></span><span><b>${T[p.id].p}</b><em>Pres.</em></span>`}</span>
          </a>`).join('')}</div>` : `<div class="empty"><p>Nenhuma rodada nesse período.</p></div>`}
      </section>
      <section class="sec"><div class="sec-head"><h2>Rodadas</h2><span class="muted small">${nR} no período</span></div>
        ${nR ? `<div class="rounds">${rounds.slice(0, 10).map(roundItem).join('')}</div>` : `<div class="empty"><p>Sem rodadas lançadas em ${esc(C.periodLabel(per))}.</p>${store.isMaster ? `<a class="btn primary" href="#/lancar">Lançar rodada</a>` : ''}</div>`}
      </section>`;
  }

  return `${heroHTML()}${liveBannerHTML()}
    ${periodBar('dash')}
    ${store.isMaster && per.type === 'month' ? `<button class="btn sm block" style="margin:-6px 0 14px" data-act="edit-month" data-y="${per.y}" data-m="${per.m}">${I.edit}Editar estatísticas de ${C.MONTHS[per.m - 1].toLowerCase()}</button>` : ''}
    <div class="kpis">
      <div class="kpi"><span>Gols</span><b>${sum('g')}</b>${nR > 1 ? `<small>${(sum('g') / nR).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por rodada</small>` : ''}</div>
      <div class="kpi"><span>${nR === 1 ? 'Rodada' : 'Rodadas'}</span><b>${nR}</b></div>
      <div class="kpi"><span>Assistências</span><b>${sum('a')}</b></div>
      <div class="kpi"><span>${per.type === 'round' ? 'Presentes' : 'Média de presentes'}</span><b>${presAvg}</b></div>
    </div>
    <section class="sec">${hl || `<div class="empty"><p>Nenhuma rodada lançada ainda.</p></div>`}</section>
    ${bottom}
    ${fab}`;
}

function roundItem(r) {
  const d = C.parseDate(r.date);
  const es = Object.entries(r.entries || {}).filter(([, e]) => e.p);
  const goals = es.reduce((s, [, e]) => s + (e.g || 0), 0);
  const aw = C.nightAwards(r);
  const art = aw.art.map(playerById).filter(Boolean);
  if (r.summary) {
    const top = es.slice().sort((x, y) => (y[1].g || 0) - (x[1].g || 0))[0];
    return `<a class="rd" href="#/rodada/${r.id}">
    <span class="day"><b style="font-size:22px">${C.MONTHS_SHORT[d.getMonth()]}</b><span>resumo</span></span>
    <span class="info"><strong>${r.rounds} rodadas, ${goals} gols</strong><br>${top && top[1].g ? `Artilheiro: ${esc(dn(playerById(top[0])))} (${top[1].g})` : 'Resumo da planilha'}</span>
    <span class="ico" style="color:var(--texto-3)">${I.next.replace('<svg', '<svg style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2"')}</span>
  </a>`;
  }
  return `<a class="rd" href="#/rodada/${r.id}">
    <span class="day"><b>${String(d.getDate()).padStart(2, '0')}</b><span>${C.MONTHS_SHORT[d.getMonth()]}</span></span>
    <span class="info"><strong>${es.length} presentes, ${goals} gols</strong><br>${art.length ? `Artilheiro: ${art.map(p => esc(dn(p))).join(', ')} (${aw.maxG})` : 'Sem gols registrados'}</span>
    <span class="ico" style="color:var(--texto-3)">${I.next.replace('<svg', '<svg style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2"')}</span>
  </a>`;
}

// ================= SÚMULA DA RODADA =================
function roundSheet(r) {
  const aw = C.nightAwards(r);
  const present = Object.entries(r.entries || {}).filter(([, e]) => e.p);
  const rowFor = ([pid, e], team) => {
    const p = playerById(pid);
    const badges = [
      e.t ? `<span class="badge cream">${e.t > 1 ? e.t + ' títulos' : 'Campeão'}</span>` : '',
      aw.art.includes(pid) ? '<span class="badge">Artilheiro</span>' : '',
      aw.gar.includes(pid) ? '<span class="badge blue">Garçom</span>' : ''
    ].join('');
    const isG = p?.pos === 'G';
    const line = isG
      ? `<span><b>${e.g || 0}</b> G</span><span><b>${e.a || 0}</b> A</span><span><b>${e.cs || 0}</b> SG</span>`
      : `${r.summary ? `<span><b>${e.p}</b> pres.</span>` : ''}<span><b>${e.g || 0}</b> G</span><span><b>${e.a || 0}</b> A</span><span><b>${e.w || 0}</b>V <b>${e.d || 0}</b>E <b>${e.l || 0}</b>D</span>${e.y ? `<span><span class="card-y"></span>${e.y}</span>` : ''}${e.r ? `<span><span class="card-r"></span>${e.r}</span>` : ''}`;
    return `<a class="st-row" href="${p ? '#/atleta/' + esc(pid) : '#/rodada/' + r.id}">${avatar(p, 's')}
      <span class="nm">${esc(dn(p))}${capBadge(team, pid)}${isG ? '<small>Goleiro</small>' : ''}</span>
      <span class="line">${badges}${line}</span></a>`;
  };
  if (!present.length) return `<div class="empty"><p>Ninguém marcado como presente.</p></div>`;
  const sortFn = (a, b) => (r.summary ? ((b[1].p || 0) - (a[1].p || 0)) : 0) || ((b[1].g || 0) - (a[1].g || 0)) || ((b[1].a || 0) - (a[1].a || 0)) || dn(playerById(a[0])).localeCompare(dn(playerById(b[0])));
  if (r.teams && r.teams.length) {
    const inTeam = new Set(r.teams.flatMap(t => t.ids || []));
    let html = r.teams.map((t, i) => {
      const rows = present.filter(([pid]) => (t.ids || []).includes(pid)).sort(sortFn);
      if (!rows.length) return '';
      return `<div class="group-title" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${TEAM_COLORS[i % TEAM_COLORS.length]}"></span>${esc(t.name || TEAM_NAMES[i])}</div><div class="sheet-table">${rows.map(x => rowFor(x, t)).join('')}</div>`;
    }).join('');
    const rest = present.filter(([pid]) => !inTeam.has(pid)).sort(sortFn);
    if (rest.length) html += `<div class="group-title">Fora dos times</div><div class="sheet-table">${rest.map(x => rowFor(x)).join('')}</div>`;
    return html;
  }
  const gk = present.filter(([pid]) => playerById(pid)?.pos === 'G').sort(sortFn);
  const ln = present.filter(([pid]) => playerById(pid)?.pos !== 'G').sort(sortFn);
  return (ln.length ? `<div class="group-title">Linha</div><div class="sheet-table">${ln.map(x => rowFor(x)).join('')}</div>` : '')
    + (gk.length ? `<div class="group-title">Goleiros</div><div class="sheet-table">${gk.map(x => rowFor(x)).join('')}</div>` : '');
}

function vRodada(id) {
  const r = roundById(id);
  if (!r) return `<a class="back" href="#/inicio">${I.back}Início</a><div class="empty"><h3>Rodada não encontrada</h3><p>Ela pode ter sido apagada.</p></div>`;
  const es = Object.values(r.entries || {}).filter(e => e.p);
  const goals = es.reduce((s, e) => s + (e.g || 0), 0);
  const d = C.parseDate(r.date);
  if (r.summary) {
    return `<a class="back" href="#/inicio">${I.back}Início</a>
    <div class="page-head"><div><h1>${C.MONTHS[d.getMonth()]} ${d.getFullYear()}</h1><p>Resumo do mês importado da planilha: os números de cada atleta somados nas ${r.rounds} rodadas.</p></div></div>
    <div class="kpis"><div class="kpi"><b>${r.rounds}</b><span>Rodadas</span></div><div class="kpi"><b>${es.length}</b><span>Atletas</span></div>
      <div class="kpi"><b>${goals}</b><span>Gols</span></div><div class="kpi"><b>${es.reduce((s, e) => s + (e.a || 0), 0)}</b><span>Assist.</span></div></div>
    <section class="sec">${roundSheet(r)}</section>
    ${store.isMaster ? `<div class="btn-row sec"><a class="btn primary" href="#/lancar/${r.id}">${I.edit}Editar números do mês</a><button class="btn danger" data-act="round-del" data-date="${r.id}">Apagar resumo</button></div>` : ''}`;
  }
  return `<a class="back" href="#/inicio">${I.back}Início</a>
    <div class="page-head"><div><h1>Rodada de ${C.fmtDate(r.date, { year: false })}</h1>
    <p>${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][d.getDay()]}, ${d.getDate()} de ${C.MONTHS[d.getMonth()].toLowerCase()} de ${d.getFullYear()}</p></div></div>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
      <div class="kpi"><b>${es.length}</b><span>Presentes</span></div>
      <div class="kpi"><b>${goals}</b><span>Gols</span></div>
      <div class="kpi"><b>${es.reduce((s, e) => s + (e.a || 0), 0)}</b><span>Assist.</span></div>
    </div>
    ${r.note ? `<p class="sec muted" style="margin-top:14px">${esc(r.note)}</p>` : ''}
    ${roundBestHTML(r)}
    ${store.clips.some(c => c.date === r.date) ? `<section class="sec"><div class="sec-head"><h2>Gols e lances em vídeo</h2><a class="muted small" href="#/videos">ver todos</a></div>${clipsListHTML(store.clips.filter(c => c.date === r.date), '')}</section>` : ''}
    ${roundMatchesHTML(r)}
    <section class="sec">${roundSheet(r)}</section>
    ${store.isMaster ? `<div class="btn-row sec"><a class="btn primary" href="#/lancar/${r.date}">${I.edit}Editar rodada</a><button class="btn danger" data-act="round-del" data-date="${r.date}">Apagar rodada</button></div>
    ${r.updatedBy ? `<p class="hint" style="margin-top:10px">Última edição por ${esc(r.updatedBy)}.</p>` : ''}` : ''}`;
}

// Campinho em HTML (reaproveitado)
function pitchHTML(line, gk, bdg, sub, label) {
  const rows = FORMATION[line.length] || [line.length];
  let k = 0;
  const spot = (p, isGk) => `<a href="#/atleta/${esc(p.id)}" class="spot ${isGk ? 'gk' : ''}"><span class="spot-av">${avatar(p)}${(bdg[p.id] || []).map((x, i) => `<span class="award a${i}" title="${AWARD_LABEL[x]}">${AWARD_SVG[x]}</span>`).join('')}</span><span class="nm">${esc(dn(p))}</span><span class="pt">${esc(sub(p))}</span></a>`;
  return `<div class="pitch" role="img" aria-label="${esc(label)}">
    ${rows.map(n => `<div class="line">${line.slice(k, k += n).map(p => spot(p)).join('')}</div>`).join('')}
    ${gk ? `<div class="line">${spot(gk, true)}</div>` : ''}</div>`;
}

// Fim da rodada: time campeão + time ideal no campinho, com artilheiro, garçom e goleiro menos vazado
function roundBestHTML(r) {
  const A = C.roundAwards(store.rounds, store.players, r.date, store.settings);
  const T = A.totals, line = A.time.line;
  if (!line.length) return '';
  const bdg = roundBadges(A);
  const ch = roundChampion(r);
  const gk = A.goleiro, tg = gk ? T[gk.id] : null;
  const legend = `<p class="legend-awards"><span>${AWARD_SVG.crown}Craque da noite</span><span>${AWARD_SVG.boot}Artilheiro</span><span>${AWARD_SVG.hat}Garçom</span><span>${AWARD_SVG.wall}Menos vazado</span></p>`;
  const champ = ch && ch.line.length ? `<section class="sec"><div class="sec-head"><h2>🏆 Campeão: ${esc(ch.name)}</h2></div>
    ${ch.st ? `<div class="champ-stats"><span><b>${ch.st.pts}</b>pontos</span><span><b>${ch.st.j}</b>jogos</span><span><b>${ch.st.v}-${ch.st.e}-${ch.st.d}</b>V-E-D</span><span><b>${ch.st.gf}</b>GF</span><span><b>${ch.st.gs}</b>GS</span><span><b>${ch.st.sg > 0 ? '+' : ''}${ch.st.sg}</b>SG</span></div>` : ''}
    ${pitchHTML(ch.line, ch.gk, bdg, p => nightLine(T, p), 'Time campeão da noite')}${legend}</section>` : '';
  return `${champ}
    <section class="sec"><div class="sec-head"><h2>Time ideal da rodada</h2><span class="muted small">5 com mais pontos${gk ? ' + goleiro menos vazado' : ''}</span></div>
    ${pitchHTML(line, gk, bdg, p => p.pos === 'G' ? nightLine(T, p) : `${T[p.id].pts} pts`, 'Time ideal da rodada')}
    ${legend}
    <div class="highlights" style="margin-top:12px">
      ${hlCard('Craque da noite', I.star, A.mvp ? [A.mvp] : [], A.mvp ? T[A.mvp.id].pts : 0, 'pts', 'mvp')}
      ${hlCard('Artilheiro da noite', I.ball, A.artilheiro, A.artilheiro.length ? T[A.artilheiro[0].id].g : 0, A.artilheiro.length && T[A.artilheiro[0].id].g === 1 ? 'gol' : 'gols')}
      ${hlCard('Garçom da noite', I.pass, A.garcom, A.garcom.length ? T[A.garcom[0].id].a : 0, 'assist.')}
      ${gk && tg.mj ? hlCard('Goleiro menos vazado', I.glove, [gk], tg.gc || 0, `${(tg.gc || 0) === 1 ? 'sofrido' : 'sofridos'} em ${tg.mj} ${tg.mj === 1 ? 'jogo' : 'jogos'}`) : r.bestGk && gk ? hlCard('Goleiro menos vazado', I.glove, [gk], '🧱', 'apontado pela comissão') : hlCard('Goleiro menos vazado', I.glove, gk ? [gk] : [], gk ? tg.cs : 0, 'sem sofrer')}
    </div>
    ${store.isMaster ? `<div class="btn-row sec"><button class="btn primary" data-act="share-round" data-id="${esc(r.id)}">${I.share}Compartilhar no Instagram</button></div>
    <p class="hint" style="margin-top:8px">Gera duas imagens, no feed ou no story: o time campeão e o time ideal da rodada.</p>` : ''}</section>`;
}

// ================= RANKING =================
function vRanking() {
  const per = state.pers.rank;
  if (per.type === 'round' && !per.date) per.date = roundDates()[0] || null;
  const { totals: T } = C.aggregate(store.rounds, store.players, per, store.settings);
  const g = state.rankGroup;
  const stats = g === 'G' ? STAT_G : STAT_L;
  if (!stats.some(s => s.k === state.rankStat)) state.rankStat = 'pts';
  const k = state.rankStat;
  let list = store.players.filter(p => T[p.id] && (g === 'G' ? p.pos === 'G' : p.pos !== 'G'));
  if (k === 'wr') list = list.filter(p => C.games(T[p.id]) > 0);
  if (k === 'best') list = C.rankGoalkeepers(list, T);
  else if (k === 'gc') list = list.filter(p => T[p.id].mj > 0).sort((a, b) => (T[a.id].gc - T[b.id].gc) || (T[b.id].mj - T[a.id].mj) || dn(a).localeCompare(dn(b)));
  else list.sort((a, b) => (statVal(T[b.id], k) - statVal(T[a.id], k)) || (T[b.id].pts - T[a.id].pts) || dn(a).localeCompare(dn(b)));
  // posição com empate
  let lastV = null, lastPos = 0;
  const rows = list.map((p, i) => {
    const v = k === 'best' ? i : statVal(T[p.id], k);
    const pos = v === lastV ? lastPos : i + 1; lastV = v; lastPos = pos;
    const t = T[p.id];
    const sub = g === 'G' ? (t.mj ? `${t.mj} ${t.mj === 1 ? 'partida' : 'partidas'} no gol, ${t.gc} sofridos, ${t.cs} sem sofrer` : `${t.p} presenças, ${t.pts} pts`) : (k === 'pts' ? `${t.g} gols, ${t.a} assist., ${t.p} pres.` : `${t.p} presenças, ${t.pts} pts`);
    const tag = `a href="#/atleta/${esc(p.id)}"`;
    return `<${tag} class="row ${pos <= 3 ? 'top' + pos : ''}">
      <span class="pos">${pos}</span>${avatar(p)}
      <span><span class="nm">${esc(dn(p))}</span><br><span class="sub">${sub}</span></span>
      <span class="v" style="${k === 'cards' ? 'font-size:18px' : ''}">${statShow(t, k)}</span></a>`;
  }).join('');
  return `<div class="page-head"><div><h1>Ranking</h1><p>Toque num atleta para ver o perfil e as estatísticas.</p></div></div>
    ${periodBar('rank')}
    ${store.isMaster && per.type === 'month' ? `<button class="btn sm block" style="margin:-6px 0 14px" data-act="edit-month" data-y="${per.y}" data-m="${per.m}">${I.edit}Editar estatísticas de ${C.MONTHS[per.m - 1].toLowerCase()}</button>` : ''}
    ${store.isMaster && per.type === 'round' && per.date ? `<a class="btn sm block" style="margin:-6px 0 14px" href="#/lancar/${per.date}">${I.edit}Editar esta rodada</a>` : ''}
    <div class="seg" style="margin-bottom:12px">
      <button class="${g === 'L' ? 'on' : ''}" data-act="rank-group" data-g="L">Linha</button>
      <button class="${g === 'G' ? 'on' : ''}" data-act="rank-group" data-g="G">Goleiros</button>
    </div>
    <div class="chips" role="tablist">${stats.map(s => `<button class="chip ${s.k === k ? 'on' : ''}" data-act="rank-stat" data-k="${s.k}">${s.l}</button>`).join('')}</div>
    ${rows ? `<div class="board">${rows}</div>` : `<div class="empty"><p>Ninguém pontuou em ${esc(C.periodLabel(per).toLowerCase())}.</p></div>`}
    ${k === 'pts' ? `<p class="hint" style="margin-top:12px">${pointsHint()}</p>` : ''}`;
}

function pointsHint() {
  const w = store.settings.weights;
  if ((store.settings.scoring || 'capelota') === 'capelota') return 'Pontos da planilha da Capelota: gols × 1100 ÷ artilheiro do período, assistências × 850 ÷ maior garçom, aproveitamento × 1250 ÷ melhor aproveitamento, mais 250 por título e 100 por presença.';
  return `Pontos da linha: gol ${w.goal}, assistência ${w.assist}, vitória ${w.win}, empate ${w.draw}, título ${w.title}, presença ${w.presence}, amarelo ${w.yellow}, vermelho ${w.red}. Goleiro: jogo sem sofrer gol ${w.cleanSheet}, mais gols, assistências e presença.`;
}

// ================= ATLETAS (álbum) =================
const albumMatch = (p, f) => f === 'all' || (f === 'G' ? p.pos === 'G' : f === 'L' ? p.pos !== 'G' : tipoOf(p) === f);

function vAtletas() {
  const { totals: T } = C.aggregate(store.rounds, store.players, { type: 'year', y: thisY() }, store.settings);
  const q = state.search.trim().toLowerCase();
  const f = state.albumFilter;
  const list = store.players
    .filter(p => albumMatch(p, f))
    .filter(p => !q || (p.name + ' ' + (p.nick || '')).toLowerCase().includes(q))
    .sort((a, b) => dn(a).localeCompare(dn(b)));
  const act = list.filter(p => p.active !== false), off = list.filter(p => p.active === false);
  const card = p => figurinha(p, { totals: T[p.id] || C.zero() });
  return `<div class="page-head"><div><h1>Atletas</h1><p>${store.players.filter(p => p.active !== false).length} no elenco. Números de ${thisY()}.</p></div>
      ${store.isMaster ? `<button class="btn primary sm" data-act="player-new">${I.plus.replace('<svg', '<svg style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round"')}Novo atleta</button>` : ''}</div>
    ${store.players.length ? `<input class="search" type="search" placeholder="Buscar atleta" value="${esc(state.search)}" data-input="search" aria-label="Buscar atleta">
    <div class="chips" style="margin-top:10px">
      <button class="chip ${f === 'all' ? 'on' : ''}" data-act="album-filter" data-f="all">Todos</button>
      <button class="chip ${f === 'L' ? 'on' : ''}" data-act="album-filter" data-f="L">Linha</button>
      <button class="chip ${f === 'G' ? 'on' : ''}" data-act="album-filter" data-f="G">Goleiros</button>
      <button class="chip ${f === 'M' ? 'on' : ''}" data-act="album-filter" data-f="M">Mensalistas</button>
      <button class="chip ${f === 'DG' ? 'on' : ''}" data-act="album-filter" data-f="DG">Diaristas do Grupo</button>
      <button class="chip ${f === 'DN' ? 'on' : ''}" data-act="album-filter" data-f="DN">Diaristas</button>
    </div>` : ''}
    <div id="albumBody">${albumBody(act, off, card)}</div>`;
}
function albumBody(act, off, card) {
  if (!store.players.length) return `<div class="empty"><img src="icons/logo-256.png" alt=""><h3>O álbum está vazio</h3><p>${store.isMaster ? 'Cadastre cada atleta com nome, apelido, posição e foto.' : 'Um master precisa cadastrar os atletas.'}</p>${store.isMaster ? `<button class="btn primary" data-act="player-new">Cadastrar primeiro atleta</button>` : ''}</div>`;
  if (!act.length && !off.length) return `<div class="empty"><p>Ninguém com esse nome.</p></div>`;
  return `<div class="album">${act.map(card).join('')}</div>${off.length ? `<div class="group-title" style="margin-top:24px">Fora do elenco</div><div class="album">${off.map(card).join('')}</div>` : ''}`;
}

// ================= PERFIL =================
function vAtleta(id) {
  const p = playerById(id);
  if (!p) return `<a class="back" href="#/atletas">${I.back}Atletas</a><div class="empty"><h3>Atleta não encontrado</h3></div>`;
  const per = state.pers.prof;
  const w = store.settings;
  const { totals: T } = C.aggregate(store.rounds, store.players, per, w);
  const t = T[p.id] || C.zero();
  const { totals: TA } = C.aggregate(store.rounds, store.players, { type: 'all' }, w);
  const ta = TA[p.id] || C.zero();
  const isG = p.pos === 'G';
  const tiles = isG
    ? [['p', 'Presenças'], ['cs', 'Sem sofrer gol', 1], ['gc', 'Gols sofridos', 1], ['mj', 'Partidas no gol'], ['g', 'Gols'], ['a', 'Assist.'], ['pts', 'Pontos'], ['art', 'Artilheiro da noite'], ['gar', 'Garçom da noite'], ['cards', 'Cartões']]
    : [['p', 'Presenças'], ['g', 'Gols', 1], ['a', 'Assist.', 1], ['pts', 'Pontos'], ['w', 'Vitórias'], ['d', 'Empates'], ['l', 'Derrotas'], ['t', 'Títulos'], ['wr', 'Aproveit.'], ['art', 'Artilheiro da noite'], ['gar', 'Garçom da noite'], ['cards', 'Cartões']];
  const tr = C.playerTrophies(store.rounds, store.players, p.id, store.settings);
  const trophies = [
    [tr.mvp, 'Craque do mês'], [tr.art, 'Artilheiro do mês'], [tr.gar, 'Garçom do mês'], [tr.sel, 'Seleção do mês'],
    ...(isG ? [[tr.paredao, 'Melhor goleiro do mês']] : []), [ta.t, 'Títulos'], [ta.art, 'Artilheiro da noite'], [ta.gar, 'Garçom da noite']
  ].filter(([n]) => n > 0);

  // evolução por mês no ano escolhido
  const yr = per.type === 'all' ? thisY() : (per.y || thisY());
  const months = Array.from({ length: 12 }, (_, i) => {
    const { totals } = C.aggregate(store.rounds, store.players, { type: 'month', y: yr, m: i + 1 }, w);
    const x = totals[p.id] || C.zero();
    return isG ? [x.cs, x.g] : [x.g, x.a];
  });
  const maxV = Math.max(1, ...months.flat());
  const s1 = isG ? 'Sem sofrer gol' : 'Gols', s2 = isG ? 'Gols' : 'Assistências';
  const chart = `<div class="chart" role="img" aria-label="${s1} e ${s2} por mês em ${yr}">
    <div class="legend"><span><i style="background:var(--sombrero)"></i>${s1}</span><span><i style="background:var(--braco-claro)"></i>${s2}</span></div>
    <div class="bars">${months.map(([a, b], i) => `<div class="m"><div class="pair">
      <div class="b g" style="height:${(a / maxV) * 100}%">${a ? `<em>${a}</em>` : ''}</div>
      <div class="b a" style="height:${(b / maxV) * 100}%">${b ? `<em>${b}</em>` : ''}</div></div>
      <span class="ml">${C.MONTHS_SHORT[i][0].toUpperCase()}</span></div>`).join('')}</div></div>`;

  const hist = C.sortedRounds(store.rounds).filter(r => r.entries?.[p.id]?.p).slice(0, 8);
  const level = p.level || 3;
  const M = store.isMaster;
  return `<a class="back" href="${M ? '#/atletas' : '#/ranking'}">${I.back}${M ? 'Atletas' : 'Ranking'}</a>
    <div class="profile">
      ${figurinha(p, { link: false, full: true })}
      <div class="meta">
        <h1>${esc(dn(p))}</h1>
        ${p.nick ? `<p class="nick">${esc(p.name)}</p>` : ''}
        <div class="facts">
          <span class="pill ${isG ? '' : 'red'}">${isG ? 'Goleiro' : 'Linha'}</span>
          <span class="pill flag-pill t-${tipoOf(p)}">${TIPOS[tipoOf(p)]}</span>
          ${p.num ? `<span class="pill">Camisa ${esc(p.num)}</span>` : ''}
          ${store.isPlayerMaster(p.id) ? `<span class="pill red">${store.commission.some(m => m.playerId === p.id && m.founder) ? 'Fundador do site' : 'Membro da comissão'}</span>` : ''}
          <span class="pill">${ta.p} ${ta.p === 1 ? 'presença' : 'presenças'}</span>
          ${store.isMaster ? `<span class="pill" title="Nível para o sorteio (só masters veem)"><span class="stars">${'★'.repeat(level)}</span>${'☆'.repeat(5 - level)}</span>` : ''}
          ${p.active === false ? `<span class="pill">Fora do elenco</span>` : ''}
        </div>
      </div>
    </div>
    ${M ? `<div class="btn-row sec" style="margin-top:22px">
      <button class="btn" data-act="share-player" data-id="${esc(p.id)}">${I.share}Compartilhar figurinha</button>
      <button class="btn" data-act="player-edit" data-id="${esc(p.id)}">${I.edit}Editar</button>
    </div>` : ''}
    <section class="sec">${periodBar('prof', ['month', 'year', 'all'])}
      <div class="stats">${tiles.map(([k, l, hot]) => `<div class="stat ${hot ? 'hot' : ''}"><b>${statShow(t, k)}</b><span>${l}</span></div>`).join('')}</div>
    </section>
    <section class="sec"><div class="sec-head"><h2>Conquistas</h2><span class="muted small">Desde o começo</span></div>
      ${trophies.length ? `<div class="trophies">${trophies.map(([n, l]) => `<div class="tro"><b>${n}</b><span>${l}</span></div>`).join('')}</div>` : `<div class="empty"><p>Ainda sem troféus. A próxima terça é a chance.</p></div>`}
    </section>
    <section class="sec"><div class="sec-head"><h2>Mês a mês</h2><span class="muted small">${yr}</span></div>${chart}</section>
    <section class="sec"><div class="sec-head"><h2>Últimas rodadas</h2></div>
      ${hist.length ? `<div class="sheet-table">${hist.map(r => {
        const e = r.entries[p.id]; const aw = C.nightAwards(r);
        return `<${M ? `a href="#/rodada/${r.id}"` : 'div'} class="st-row hist"><span class="num" style="font-size:${r.summary ? 17 : 20}px">${r.summary ? C.MONTHS_SHORT[+r.date.slice(5, 7) - 1] : C.fmtDate(r.date, { year: false })}</span>
          <span class="nm">${r.summary ? `<span class="badge blue">${e.p} pres.</span> ` : ''}${e.t ? `<span class="badge cream">${e.t > 1 ? e.t + ' títulos' : 'Campeão'}</span> ` : ''}${aw.art.includes(p.id) ? '<span class="badge">Artilheiro</span> ' : ''}${aw.gar.includes(p.id) ? '<span class="badge blue">Garçom</span>' : ''}</span>
          <span class="line">${isG ? `<span><b>${e.cs || 0}</b> SG</span>` : `<span><b>${e.w || 0}</b>V <b>${e.d || 0}</b>E <b>${e.l || 0}</b>D</span>`}<span><b>${e.g || 0}</b> G</span><span><b>${e.a || 0}</b> A</span></span></${M ? 'a' : 'div'}>`;
      }).join('')}</div>` : `<div class="empty"><p>Nenhuma rodada ainda.</p></div>`}
    </section>`;
}

// ================= SORTEIO =================
// Sorteio publicado ainda vale? Sai de cena quando a rodada daquele dia já foi lançada
// ou quando ele é de uma terça que já passou.
function pubStale(pub = store.draw) {
  if (!pub?.teams?.length) return true;
  if (!pub.date) return false;
  return pub.date < officialRoundDate() || store.rounds.some(r => !r.summary && r.date >= pub.date);
}
const pubDraw = () => pubStale() ? null : store.draw;
// Times montados neste celular para uma pelada que já passou: limpa (os marcados continuam)
function dropOldDraft() {
  const d = state.draw; if (!d.result) return;
  const old = d.week ? d.week < officialRoundDate() : pubStale();
  if (!old) return;
  d.result = null; d.out = []; d.caps = {}; d.names = []; d.manual = false; d.week = null; saveDraw();
}
function publishedTeams(compact) {
  const pub = store.draw;
  if (!pub || !pub.teams?.length) return '';
  const when = pub.date ? C.fmtDate(pub.date, { year: false }) : '';
  return `<div class="teams">${pub.teams.map((t, i) => `
      <div class="team"><div class="team-h"><span class="dot" style="background:${TEAM_COLORS[i % TEAM_COLORS.length]}"></span><h3>${esc(t.name || TEAM_NAMES[i])}</h3><span class="str">${t.ids.length} atletas</span></div>
        <ul>${t.ids.map(id => { const p = playerById(id); return `<li>${avatar(p, 's')}<span class="li-nm">${esc(dn(p))}${flag(p)}</span>${capBadge(t, id)}${p?.pos === 'G' ? '<span class="gk">GOL</span>' : ''}</li>`; }).join('')}</ul></div>`).join('')}</div>
    ${(pub.gks || []).length ? `<div class="gk-loose"><span class="lab">🧤 Goleiros</span>${pub.gks.map(id => { const p = playerById(id); return `<span class="gk-chip">${avatar(p, 's')}${esc(dn(p))}</span>`; }).join('')}</div>` : ''}
    ${compact ? '' : `<p class="hint" style="margin-top:10px">Sorteio de ${when}${pub.by ? `, publicado por ${esc(pub.by)}` : ''}.</p>`}`;
}

// Depois que a rodada do sorteio foi lançada, os times saem da tela e entra o resultado parcial do mês
function partialHTML() {
  const n = now(); const y = n.getFullYear(), m = n.getMonth() + 1;
  const A = C.monthAwards(store.rounds, store.players, y, m, store.settings);
  if (!A.nRounds) return '';
  const T = A.totals;
  const top = store.players.filter(p => T[p.id]?.p > 0 && p.pos !== 'G').sort((a, b) => T[b.id].pts - T[a.id].pts).slice(0, 5);
  return `<section class="sec"><div class="sec-head"><h2>Resultado parcial de ${C.MONTHS[m - 1].toLowerCase()}</h2><span class="muted small">${A.nRounds} ${A.nRounds === 1 ? 'rodada' : 'rodadas'}</span></div>
    <div class="highlights">
      ${hlCard('Craque até agora', I.star, A.mvp ? [A.mvp] : [], A.mvp ? T[A.mvp.id].pts : 0, 'pts', 'mvp')}
      ${hlCard('Artilheiro', I.ball, A.artilheiro, A.artilheiro.length ? T[A.artilheiro[0].id].g : 0, 'gols')}
      ${hlCard('Garçom', I.pass, A.garcom, A.garcom.length ? T[A.garcom[0].id].a : 0, 'assist.')}
      ${hlCard('Melhor goleiro', I.glove, A.paredao ? [A.paredao] : [], A.paredao ? (T[A.paredao.id].mj ? T[A.paredao.id].gc : T[A.paredao.id].p) : 0, A.paredao && T[A.paredao.id].mj ? 'sofridos' : 'presenças')}
    </div>
    <div class="lbl-sm" style="margin-top:16px">Top 5 do mês</div>
    <div class="sheet-table">${top.map((p, i) => `<a class="st-row top5" href="#/atleta/${esc(p.id)}"><span class="num">${i + 1}</span>${avatar(p, 's')}<span class="nm">${esc(dn(p))}<small>${T[p.id].g} gols · ${T[p.id].a} assist. · ${T[p.id].p} ${T[p.id].p === 1 ? 'presença' : 'presenças'}</small></span><span class="line"><b>${T[p.id].pts}</b> pts</span></a>`).join('')}</div>
    <div class="btn-row" style="margin-top:12px"><a class="btn" href="#/ranking">Ranking completo</a><a class="btn" href="#/premios">Craque do mês</a></div></section>`;
}

function vTimesPublic() {
  const pub0 = store.draw;
  // a rodada daquele sorteio já foi lançada (ou a terça já passou): os times saem da primeira tela
  const done = pub0?.teams?.length && pubStale(pub0);
  if (done) return heroHTML() + liveBannerHTML() + `<div class="page-head"><div><h1>Capelota</h1><p>A última rodada já foi lançada. Os times da próxima aparecem aqui quando a comissão publicar.</p></div></div>${partialHTML()}`;
  const pub = pub0;
  const when = pub?.date ? C.parseDate(pub.date) : null;
  return heroHTML() + liveBannerHTML() + `<div class="page-head"><div><h1>Times</h1><p>${pub ? `Sorteio para ${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][when.getDay()]}, ${C.fmtDate(pub.date, { year: false })}. Ache seu nome e veja seu time.` : 'Os times aparecem aqui assim que a comissão fizer o sorteio.'}</p></div></div>
    ${pub ? `<input class="search" type="search" placeholder="Ache seu nome" data-input="team-search" aria-label="Ache seu nome" style="margin-bottom:12px">` : ''}
    <div id="pubTeams">${pub ? publishedTeams() : `<div class="empty"><img src="icons/logo-256.png" alt=""><h3>Sorteio ainda não saiu</h3><p>Volte mais perto das 19h de terça.</p></div>`}</div>`;
}

function vSorteio() {
  if (!store.isMaster) return vTimesPublic();
  dropOldDraft();
  const d = state.draw;
  const active = store.players.filter(p => p.active !== false).sort((a, b) => (a.pos === 'G' ? -1 : 0) - (b.pos === 'G' ? -1 : 0) || dn(a).localeCompare(dn(b)));
  [...d.sel].forEach(id => { if (!active.some(p => p.id === id)) d.sel.delete(id); });
  const sel = active.filter(p => d.sel.has(p.id));
  const nG = sel.filter(p => p.pos === 'G').length, nL = sel.length - nG;
  const per = d.n ? Math.floor(nL / d.n) : 0, extra = d.n ? nL % d.n : 0;
  if (!active.length) return `<div class="page-head"><div><h1>Sorteio</h1></div></div><div class="empty"><h3>Sem atletas para sortear</h3><p>Cadastre os atletas primeiro.</p><a class="btn primary" href="#/atletas">Ir para Atletas</a></div>`;

  let result = '';
  if (d.result) {
    const lastSum = t => t.reduce((s, id) => s + (playerById(id)?.level || 3), 0);
    const gkSel = sel.filter(p => p.pos === 'G');
    result = `<section class="sec" id="drawResult"><div class="sec-head"><h2>${d.manual ? 'Times montados' : 'Times sorteados'}</h2><span class="muted small">${C.fmtDate(C.isoDate(now()), { year: false })}</span></div>
      <div class="teams ${d.animate ? 'reveal' : ''}">${d.result.map((t, i) => `
        <div class="team"><div class="team-h"><span class="dot" style="background:${TEAM_COLORS[i]}"></span><h3><button class="team-rename" data-act="draw-rename" data-i="${i}" title="Mudar o nome do time">${esc(dName(i))} ✎</button></h3>
          <span class="str">${t.length} atletas${store.isMaster ? `, força ${lastSum(t)}` : ''}</span></div>
          <ul>${t.map((id, j) => { const p = playerById(id); return `<li style="animation-delay:${(j * d.result.length + i) * 70}ms">${avatar(p, 's')}<span class="li-nm">${esc(dn(p))}${flag(p)}</span>${capBadge({ cap: dCap(i) }, id)}${p?.pos === 'G' ? '<span class="gk">GOL</span>' : ''}</li>`; }).join('')}</ul>
          ${t.length ? `<button class="btn sm block team-share" data-act="share-team" data-i="${i}">${I.share}Story deste time</button>` : ''}
        </div>`).join('')}</div>
      ${(d.out || []).length ? `<div class="gk-loose"><span class="lab">🪑 Ficaram de fora (times fechados com ${PER_TEAM})</span>${d.out.map(id => { const p = playerById(id); return p ? `<span class="gk-chip">${avatar(p, 's')}${esc(dn(p))}</span>` : ''; }).join('')}<small>Dá para trocar em "Ajustar times à mão".</small></div>` : ''}
      ${gkSel.length ? `<div class="gk-loose"><span class="lab">🧤 Goleiros soltos</span>${gkSel.map(p => `<span class="gk-chip">${avatar(p, 's')}${esc(dn(p))}</span>`).join('')}<small>Na partida ao vivo você escolhe quem está no gol de cada time.</small></div>` : ''}
      <button class="btn block" style="margin-top:12px" data-act="share-team" data-i="all">${I.share}Story de todos os times (uma imagem por time)</button>
      <button class="btn block" style="margin-top:10px" data-act="draw-manual">✋ Ajustar times e capitães à mão</button>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn" data-act="draw-share">${I.whats}Mandar no grupo</button>
        <button class="btn" data-act="draw-go">${I.shuffle}Sortear de novo</button>
      </div>
      <button class="btn primary block" style="margin-top:10px" data-act="draw-publish">${pubDraw() ? 'Publicar para a galera (atualiza o que já foi publicado)' : 'Publicar para a galera'}</button>
      <button class="btn primary block" style="margin-top:10px;background:var(--faixa);border-color:var(--faixa)" data-act="live-start">🔴 Começar rodada ao vivo com esses times</button>
      <button class="btn block" style="margin-top:10px" data-act="draw-to-round">Lançar rodada com esses times</button>
    </section>`;
  }

  const liveBanner = L.loadLive() ? `<a class="live-banner" href="#/partida"><i></i><span><b>Rodada ao vivo em andamento</b><br>Toque para voltar à partida</span></a>` : '';
  const pubBlock = pubDraw() ? `<details class="panel" style="margin-bottom:18px"><summary style="cursor:pointer;font-weight:700">Times publicados para a galera (${C.fmtDate(store.draw.date, { year: false })})</summary><div style="margin-top:12px">${publishedTeams()}</div>
    <button class="btn block" style="margin-top:12px" data-act="draw-load-pub">✏ Editar os times publicados</button></details>` : '';
  return `<div class="page-head"><div><h1>Sorteio</h1><p>Marque quem chegou. Sorteie os times ou monte à mão (draft do WhatsApp). Depois publique para a galera ver.</p></div></div>
    ${liveBanner}${pubBlock}
    <div class="sec-head"><h3>Quem vai jogar</h3><span class="muted small"><b class="num" style="font-size:20px;color:var(--texto)">${sel.length}</b> marcados</span></div>
    <div class="chips" style="margin-bottom:10px">
      <button class="chip" data-act="draw-all">Marcar todos</button>
      <button class="chip" data-act="draw-mens">Marcar mensalistas</button>
      <button class="chip" data-act="draw-last">Mesmos da última rodada</button>
      <button class="chip" data-act="draw-none">Limpar</button>
    </div>
    <input class="search" type="search" id="drawSearch" placeholder="Buscar atleta" aria-label="Buscar atleta" data-input="draw-search" value="${esc(state.drawSearch)}" autocomplete="off" style="margin-bottom:10px">
    <div class="pick" id="drawPick">${active.map(p => `<button class="pk ${d.sel.has(p.id) ? 'on' : ''}" data-act="draw-toggle" data-id="${esc(p.id)}" data-q="${esc(searchKey(p))}" aria-pressed="${d.sel.has(p.id)}" ${matchQ(p, state.drawSearch) ? '' : 'hidden'}>
      ${p.pos === 'G' ? '<span class="gk">GOL</span>' : ''}${avatar(p)}<span class="nm">${esc(dn(p))}</span>${flag(p)}</button>`).join('')}</div>
    <p class="hint" id="drawNoHit" ${active.some(p => matchQ(p, state.drawSearch)) ? 'hidden' : ''}>Ninguém com esse nome no elenco ativo.</p>

    <section class="sec">
      <div class="field"><span class="lab">Quantos times</span>
        <div class="seg">${[2, 3, 4, 5].map(n => `<button class="${d.n === n ? 'on' : ''}" data-act="draw-n" data-n="${n}">${n} times</button>`).join('')}</div></div>
      <div class="field"><span class="lab">Como sortear</span>
        <div class="seg">
          <button class="${d.mode === 'equilibrado' ? 'on' : ''}" data-act="draw-mode" data-m="equilibrado">Equilibrado</button>
          <button class="${d.mode === 'aleatorio' ? 'on' : ''}" data-act="draw-mode" data-m="aleatorio">Na sorte</button>
        </div>
        <span class="hint">${d.mode === 'equilibrado' ? 'Usa o nível de cada atleta (definido pelos masters) para deixar os times parelhos.' : 'Totalmente aleatório.'} Goleiros ficam soltos, fora dos times.</span>
      </div>
      <p class="hint" style="margin-bottom:12px">${d.n} times de ${PER_TEAM} na linha = ${d.n * PER_TEAM} atletas. Marcados: ${nL} na linha${nL > d.n * PER_TEAM ? ` (sobram ${nL - d.n * PER_TEAM}: ficam de fora primeiro os diaristas)` : nL < d.n * PER_TEAM ? ` (faltam ${d.n * PER_TEAM - nL}: ${per} por time${extra ? `, ${extra} com 1 a mais` : ''})` : ''} e ${nG} ${nG === 1 ? 'goleiro solto' : 'goleiros soltos'}.</p>
      <button class="btn primary block" data-act="draw-go" ${nL < d.n ? 'disabled' : ''}>${I.shuffle}Sortear times</button>
      <button class="btn block" style="margin-top:10px" data-act="draw-manual-new">✋ Montar times à mão (draft)</button>
    </section>
    ${result}`;
}

// ================= CAIXA (só masters) =================
state.cx = { y: thisY(), m: thisM(), tab: 'mens', filter: 'all' };
// o caixa começa em novembro/2026: antes disso abre direto no primeiro mês do caixa
if (K.monthKey(thisY(), thisM()) < K.FINANCE_START) Object.assign(state.cx, { y: +K.FINANCE_START.slice(0, 4), m: +K.FINANCE_START.slice(5, 7) });
const cxCfg = () => K.getConfig(store.finance);
const cxView = () => K.monthView(store.players, store.rounds, state.cx.y, state.cx.m, store.finance[K.monthKey(state.cx.y, state.cx.m)], cxCfg());
async function cxSave(view, msg) {
  try { const r = await store.saveFinance(view.key, K.toDoc(view)); if (msg) toast(r === 'queued' ? msg + ' (sincroniza quando a internet voltar)' : msg); }
  catch (e) { toast(e.message, true); }
}
const pill = (ok, okTxt, badTxt) => `<span class="cx-pill ${ok ? 'ok' : 'bad'}">${ok ? okTxt : badTxt}</span>`;
const fmtD = s => s ? C.fmtDate(s, { year: false }) : '';

function vCaixa() {
  const v = cxView(), T = v.totals, s = state.cx;
  const nav = s.tab === 'total' ? `<div class="stepnav" style="margin:0 0 14px"><div class="lbl">Todos os meses</div></div>` : `<div class="stepnav" style="margin:0 0 14px">
      <button aria-label="Mês anterior" data-act="cx-step" data-d="-1">${I.prev}</button>
      <div class="lbl">${C.MONTHS[s.m - 1]} ${s.y}</div>
      <button aria-label="Próximo mês" data-act="cx-step" data-d="1">${I.next}</button></div>`;
  const seg = `<div class="seg cx-seg" style="margin-bottom:14px">${[['mens', 'Mensalidades'], ['dia', 'Diárias'], ['rec', 'Receitas'], ['desp', 'Despesas'], ['caixa', 'Caixa do mês'], ['total', 'Caixa total']].map(([k, l]) => `<button class="${s.tab === k ? 'on' : ''}" data-act="cx-tab" data-t="${k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (s.tab === 'mens') {
    const reg = v.fees.filter(f => f.paid), inad = v.fees.filter(f => !f.paid);
    const list = s.filter === 'reg' ? reg : s.filter === 'inad' ? inad : v.fees;
    body = `<div class="cx-cards">
        <div class="cx-card ok"><span>Regulares</span><b>${reg.length}</b><small>${K.brl(T.feePaid)}</small></div>
        <div class="cx-card bad"><span>Inadimplentes</span><b>${inad.length}</b><small>${K.brl(T.feeDue)} a receber</small></div>
        <div class="cx-card"><span>Mensalidade</span><b>${K.brl(v.doc.prices.mensal)}</b><small>${v.fees.length} mensalistas</small></div>
      </div>
      <div class="chips" style="margin-top:12px">${[['all', 'Todos'], ['reg', 'Regulares'], ['inad', 'Inadimplentes']].map(([k, l]) => `<button class="chip ${s.filter === k ? 'on' : ''}" data-act="cx-filter" data-f="${k}">${l}</button>`).join('')}</div>
      ${list.length ? `<div class="sheet-table">${list.map(f => `<button class="st-row cx-row" data-act="cx-fee" data-id="${esc(f.id)}">${avatar(f.p, 's')}
        <span class="nm">${esc(dn(f.p))}<small>${f.paid ? `Pago${f.paidAt ? ' em ' + fmtD(f.paidAt) : ''}${f.method ? ' · ' + f.method : ''}${f.receiptId ? ' · 📎 comprovante' : ''}` : 'Mensalidade em aberto'}</small></span>
        <span class="line"><b>${K.brl(f.amount)}</b>${pill(f.paid, 'Regular', 'Inadimplente')}</span></button>`).join('')}</div>` : `<div class="empty"><p>Ninguém nesta lista.</p></div>`}
      <button class="btn sm" style="margin-top:10px" data-act="cx-addfee">＋ Adicionar mensalista neste mês</button>
      ${v.doc.pix ? `<p class="hint" style="margin-top:10px">PIX para pagamento: <b>${esc(v.doc.pix)}</b></p>` : ''}
      <p class="hint" style="margin-top:10px">A lista do mês começa com os atletas marcados como Mensalista e no elenco. Toque em um para registrar o pagamento, anexar o comprovante ou tirar da lista deste mês.</p>`;
  } else if (s.tab === 'dia') {
    body = `<div class="cx-cards">
        <div class="cx-card ok"><span>Recebido</span><b>${K.brl(T.dayPaid)}</b><small>${v.daily.filter(d => d.paid).reduce((x, d) => x + d.count, 0)} diárias</small></div>
        <div class="cx-card bad"><span>Pendente</span><b>${K.brl(T.dayDue)}</b><small>${v.daily.filter(d => !d.paid).length} atletas</small></div>
        <div class="cx-card"><span>Diária</span><b>${K.brl(v.doc.prices.diaria)}</b><small>por presença</small></div>
      </div>
      ${v.daily.length ? `<div class="sheet-table" style="margin-top:12px">${v.daily.map(d => `<button class="st-row cx-row" data-act="cx-day" data-id="${esc(d.id)}">${avatar(d.p, 's')}
        <span class="nm">${esc(dn(d.p))}<small>${TIPOS[tipoOf(d.p)]} · ${d.count} ${d.count === 1 ? 'presença' : 'presenças'}${d.receiptId ? ' · 📎' : ''}</small></span>
        <span class="line"><b>${K.brl(d.amount)}</b>${pill(d.paid, 'Pago', 'Pendente')}</span></button>`).join('')}</div>` : `<div class="empty"><p>Nenhum diarista jogou neste mês.</p></div>`}
      <p class="hint" style="margin-top:10px">As diárias saem das presenças nas rodadas do mês (${K.brl(v.doc.prices.diaria)} cada) e entram como pagas. Toque para marcar como pendente.</p>`;
  } else if (s.tab === 'rec' || s.tab === 'desp') {
    const isExp = s.tab === 'desp', kind = isExp ? 'exp' : 'inc';
    const list = ((isExp ? v.doc.expenses : v.doc.income) || []).slice().sort((x, y) => (y.date || '').localeCompare(x.date || ''));
    const fixed = isExp ? v.fixedExp : v.fixedInc;
    const cats = isExp ? v.expByCat : v.incByCat;
    const word = isExp ? 'despesa' : 'receita';
    const ico = isExp ? '<span class="cx-ico out">−</span>' : '<span class="cx-ico in">＋</span>';
    body = `<div class="cx-result ${isExp ? 'bad' : 'ok'}"><span>${isExp ? 'Despesas' : 'Receitas'} de ${C.MONTHS[s.m - 1].toLowerCase()}</span><b>${K.brl(isExp ? T.saidas : T.entradas)}</b>
        <small>${isExp ? 'tudo que saiu do caixa' : 'tudo que entrou no caixa'} · ${v.nPel} ${v.nPel === 1 ? 'pelada' : 'peladas'} no mês</small></div>
      ${isExp ? '' : `<div class="sheet-table" style="margin-top:12px">
        <button class="st-row cx-row" data-act="cx-tab" data-t="mens">${ico}<span class="nm">Mensalidades<small>${v.fees.filter(f => f.paid).length} de ${v.fees.length} pagas</small></span><span class="line"><b>${K.brl(T.feePaid)}</b></span></button>
        <button class="st-row cx-row" data-act="cx-tab" data-t="dia">${ico}<span class="nm">Diárias<small>${v.daily.filter(d => d.paid).reduce((x, d) => x + d.count, 0)} diárias recebidas</small></span><span class="line"><b>${K.brl(T.dayPaid)}</b></span></button></div>`}
      <div class="cx-cards two" style="margin-top:10px">${cats.filter(c => c.typed).map(c => `<button class="cx-card ${isExp ? 'out' : 'in'}" data-act="cx-${kind}" data-cat="${esc(c.name)}"><span>${esc(c.name)}</span><b>${K.brl(c.amount)}</b><small>＋ lançar</small></button>`).join('')}</div>
      ${fixed.length ? `<div class="sec-head" style="margin-top:20px"><h2>Fixas do mês</h2><span class="muted small">entram sozinhas</span></div>
      <div class="sheet-table">${fixed.map(f => `<button class="st-row cx-row" data-act="cx-fixed" data-k="${kind}" data-n="${esc(f.name)}">${ico}<span class="nm">${esc(f.name)}<small>${f.custom ? 'valor ajustado neste mês' : f.freq === 'mes' ? 'todo mês' : f.freq === 'goleiro' ? `${K.brl(f.unit)} × ${f.n} ${f.n === 1 ? 'presença de goleiro' : 'presenças de goleiro'}` : `${K.brl(f.unit)} × ${f.n} ${f.n === 1 ? 'pelada' : 'peladas'}`}</small></span><span class="line"><b>${K.brl(f.amount)}</b></span></button>`).join('')}</div>` : ''}
      <div class="sec-head" style="margin-top:20px"><h2>Lançadas</h2></div>
      ${list.length ? `<div class="sheet-table">${list.map(x => `<button class="st-row cx-row" data-act="cx-${kind}" data-id="${esc(x.id)}">${ico}
        <span class="nm">${esc(K.entryLabel(x))}<small>${x.qty > 1 ? `${x.qty} × ${K.brl(x.unit)} · ` : ''}${fmtD(x.date)}${x.receiptId ? ' · 📎 comprovante' : ''}</small></span><span class="line"><b>${K.brl(x.amount)}</b></span></button>`).join('')}</div>` : `<div class="empty" style="padding:18px"><p>Nenhuma ${word} lançada à mão neste mês.</p></div>`}
      <div class="btn-row" style="margin-top:12px"><button class="btn primary" data-act="cx-${kind}">＋ Lançar ${word}</button><button class="btn" data-act="cx-type" data-k="${kind}">＋ Cadastrar outra ${word}</button></div>
      <button class="btn sm ghost" style="margin-top:8px" data-act="cx-types" data-k="${kind}">⚙ Tipos de ${word} e valores fixos</button>`;
  } else if (s.tab === 'total') {
    const cur = K.monthKey(thisY(), thisM()) < K.FINANCE_START ? K.FINANCE_START : K.monthKey(thisY(), thisM());
    const tv = K.totalView(store.players, store.rounds, store.finance, +cur.slice(0, 4), +cur.slice(5, 7));
    const ini = tv.first ? `${C.MONTHS[+tv.first.slice(5) - 1].toLowerCase()}/${tv.first.slice(0, 4)}` : '';
    const row = (ico, n, val) => `<div class="st-row"><span class="cx-ico ${ico}">${ico === 'in' ? '＋' : '−'}</span><span class="nm">${esc(n)}</span><span class="line"><b>${K.brl(val)}</b></span></div>`;
    body = `<div class="cx-result ${tv.saldo >= 0 ? 'ok' : 'bad'}"><span>Saldo em caixa</span><b>${K.brl(tv.saldo)}</b>
        <small>todos os meses desde ${ini}, com pagamentos adiantados</small></div>
      <div class="cx-cards" style="margin-top:10px">
        <div class="cx-card ok"><span>Receitas</span><b>${K.brl(tv.entradas)}</b><small>total</small></div>
        <div class="cx-card bad"><span>Despesas</span><b>${K.brl(tv.saidas)}</b><small>total</small></div>
        <div class="cx-card"><span>A receber</span><b>${K.brl(tv.aReceber)}</b><small>em aberto</small></div>
      </div>
      <div class="sec-head" style="margin-top:22px"><h2>Receitas</h2><b class="cx-in">${K.brl(tv.entradas)}</b></div>
      <div class="sheet-table">${row('in', 'Mensalidades', tv.feePaid)}${row('in', 'Diárias', tv.dayPaid)}${tv.incByCat.map(c => row('in', c.name, c.amount)).join('')}</div>
      <div class="sec-head" style="margin-top:22px"><h2>Despesas</h2><b class="cx-out">${K.brl(tv.saidas)}</b></div>
      ${tv.expByCat.length ? `<div class="sheet-table">${tv.expByCat.map(c => row('out', c.name, c.amount)).join('')}</div>` : `<div class="empty" style="padding:18px"><p>Nenhuma despesa.</p></div>`}
      <div class="sec-head" style="margin-top:22px"><h2>Mês a mês</h2></div>
      <div class="sheet-table">${tv.months.slice().reverse().map(x => `<button class="st-row cx-row" data-act="cx-goto" data-y="${x.y}" data-m="${x.m}"><span class="nm">${C.MONTHS[x.m - 1]} ${x.y}<small>${x.future ? `Adiantado: ${K.brl(x.entradas)}${x.saidas ? ' · Despesas ' + K.brl(x.saidas) : ''}` : `Receitas ${K.brl(x.entradas)} · Despesas ${K.brl(x.saidas)}`}</small></span><span class="line"><b class="${x.resultado >= 0 ? 'cx-in' : 'cx-out'}">${x.resultado >= 0 ? '+' : ''}${K.brl(x.resultado)}</b></span></button>`).join('')}</div>
      <p class="hint" style="margin-top:10px">Toque num mês para abrir o caixa dele.</p>`;
  } else {
    const acc = K.saldoAcumulado(store.players, store.rounds, store.finance, s.y, s.m);
    const outCats = v.expByCat.filter(c => c.amount), inCats = v.incByCat.filter(c => c.amount);
    body = `<div class="cx-result ${T.resultado >= 0 ? 'ok' : 'bad'}"><span>Resultado de ${C.MONTHS[s.m - 1].toLowerCase()}</span><b>${K.brl(T.resultado)}</b>
        <small>Entradas ${K.brl(T.entradas)} − Saídas ${K.brl(T.saidas)}</small></div>
      <div class="cx-cards" style="margin-top:10px">
        <div class="cx-card"><span>Saldo acumulado</span><b>${K.brl(acc)}</b><small>todos os meses até aqui</small></div>
        <div class="cx-card bad"><span>A receber</span><b>${K.brl(T.aReceber)}</b><small>inadimplentes e pendentes</small></div>
        <div class="cx-card"><span>Peladas</span><b>${v.nPel}</b><small>no mês</small></div>
      </div>
      <div class="sec-head" style="margin-top:22px"><h2>Entradas</h2><b class="cx-in">${K.brl(T.entradas)}</b></div>
      <div class="sheet-table">
        <div class="st-row"><span class="cx-ico in">＋</span><span class="nm">Mensalidades</span><span class="line"><b>${K.brl(T.feePaid)}</b></span></div>
        <div class="st-row"><span class="cx-ico in">＋</span><span class="nm">Diárias</span><span class="line"><b>${K.brl(T.dayPaid)}</b></span></div>
        ${inCats.map(c => `<div class="st-row"><span class="cx-ico in">＋</span><span class="nm">${esc(c.name)}</span><span class="line"><b>${K.brl(c.amount)}</b></span></div>`).join('')}
      </div>
      <div class="sec-head" style="margin-top:22px"><h2>Saídas</h2><b class="cx-out">${K.brl(T.saidas)}</b></div>
      ${outCats.length ? `<div class="sheet-table">${outCats.map(c => `<div class="st-row"><span class="cx-ico out">−</span><span class="nm">${esc(c.name)}</span><span class="line"><b>${K.brl(c.amount)}</b></span></div>`).join('')}</div>` : `<div class="empty" style="padding:18px"><p>Nenhuma despesa no mês.</p></div>`}
      <div class="btn-row" style="margin-top:14px"><button class="btn sm" data-act="cx-tab" data-t="rec">Ver receitas</button><button class="btn sm" data-act="cx-tab" data-t="desp">Ver despesas</button></div>
      <button class="btn sm" style="margin-top:10px" data-act="cx-prices">Valores: mensalidade ${K.brl(v.doc.prices.mensal)} · diária ${K.brl(v.doc.prices.diaria)}</button>`;
  }
  if (s.tab !== 'total' && K.monthKey(s.y, s.m) < K.FINANCE_START) {
    const ini = `${C.MONTHS[+K.FINANCE_START.slice(5) - 1].toLowerCase()}/${K.FINANCE_START.slice(0, 4)}`;
    body = `<div class="empty" style="padding:26px 18px"><p><b>O caixa começa em ${ini}.</b></p><p class="muted" style="margin-top:6px">Os meses anteriores não entram nas contas: estão todos quitados.</p>
      <button class="btn primary" style="margin-top:14px" data-act="cx-goto2">Ir para ${ini}</button></div>`;
  }
  return `<div class="page-head"><div><h1>Caixa</h1><p>Só a comissão vê esta área.</p></div></div>${nav}${seg}${body}`;
}

function pickFile(accept) {
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.style.display = 'none';
    inp.onchange = () => { res(inp.files[0] || null); inp.remove(); };
    document.body.appendChild(inp); inp.click();
  });
}
async function attachReceipt() {
  const f = await pickFile('image/*,application/pdf');
  if (!f) return null;
  toast('Enviando comprovante…');
  const r = await K.readReceipt(f);
  const id = await store.saveReceipt(r);
  return { receiptId: id, receiptName: r.name };
}
async function openReceipt(id) {
  try {
    const r = await store.getReceipt(id);
    if (!r) { toast('Comprovante não encontrado', true); return; }
    if (r.type === 'pdf') {
      // o celular bloqueia abrir janela depois de carregar; mostra o PDF numa janela com botão para abrir/baixar
      const bin = atob(r.data.split(',')[1]); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' }));
      const nm = (r.name || 'comprovante.pdf').replace(/[^\w.\- ]/g, '_');
      openSheet(`<h2>Comprovante</h2>
        <iframe src="${url}" title="Comprovante em PDF" style="width:100%;height:60dvh;border:1px solid var(--risca);border-radius:12px;background:#fff"></iframe>
        <p class="hint" style="margin-top:8px">${esc(r.name || '')}${r.by ? ' · enviado por ' + esc(r.by) : ''}</p>
        <div class="btn-row" style="margin-top:10px"><a class="btn primary" href="${url}" target="_blank" rel="noopener">Abrir PDF</a><a class="btn" href="${url}" download="${esc(nm)}">Baixar</a></div>`);
      setTimeout(() => URL.revokeObjectURL(url), 10 * 60000);
    } else {
      openSheet(`<h2>Comprovante</h2><img src="${r.data}" alt="Comprovante" style="width:100%;border-radius:12px"><p class="hint" style="margin-top:8px">${esc(r.name || '')}${r.by ? ' · enviado por ' + esc(r.by) : ''}</p><button class="btn block" style="margin-top:10px" data-act="sheet-close">Fechar</button>`);
    }
  } catch (e) { toast(e.message, true); }
}

function feeSheet(id) {
  const v = cxView(); const f = v.fees.find(x => x.id === id); if (!f) return;
  const today = C.isoDate(now());
  let rec = f.receiptId ? { receiptId: f.receiptId, receiptName: f.receiptName } : null;
  const draw = s => {
    s.querySelector('#cxRec').innerHTML = rec ? `📎 ${esc(rec.receiptName || 'comprovante')} <button class="link" data-x="view">Ver</button> · <button class="link" data-x="att">Trocar</button>` : `<button class="btn sm" data-x="att">📎 Anexar comprovante (foto ou PDF)</button>`;
  };
  openSheet(`<h2>${esc(dn(f.p))}</h2>
    <p class="muted" style="margin:-6px 0 14px">Mensalidade de ${C.MONTHS[state.cx.m - 1].toLowerCase()} · ${pill(f.paid, 'Regular', 'Inadimplente')}</p>
    <div class="field"><label for="cxVal">Valor</label><input class="input" id="cxVal" inputmode="decimal" value="${String(f.amount).replace('.', ',')}"></div>
    <div class="field"><label for="cxDate">Data do pagamento</label><input class="input" type="date" id="cxDate" value="${f.paidAt || today}"></div>
    <div class="field"><span class="lab">Forma</span><div class="seg" id="cxMet">${K.METHODS.map(mt => `<button type="button" class="${(f.method || 'PIX') === mt ? 'on' : ''}" data-x="met" data-v="${mt}">${mt}</button>`).join('')}</div></div>
    <div class="field"><span class="lab">Comprovante</span><div id="cxRec"></div></div>
    <button class="btn primary block" data-x="pay">${f.paid ? 'Salvar pagamento' : 'Registrar pagamento (Regular)'}</button>
    ${f.paid ? '<button class="btn danger block" style="margin-top:8px" data-x="unpay">Marcar como inadimplente</button>' : ''}
    <button class="btn ghost block" style="margin-top:8px" data-x="out">Não é mensalista neste mês</button>`, s => {
    let method = f.method || 'PIX';
    draw(s);
    s.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-x]'); if (!b) return;
      const x = b.dataset.x;
      if (x === 'met') { method = b.dataset.v; s.querySelectorAll('#cxMet button').forEach(e => e.classList.toggle('on', e === b)); }
      if (x === 'view') openReceipt(rec.receiptId);
      if (x === 'att') { try { const r = await attachReceipt(); if (r) { rec = r; draw(s); toast('Comprovante anexado'); } } catch (e) { toast(e.message, true); } }
      if (x === 'out') {
        const v2 = cxView(); v2.doc.fees = { ...(v2.doc.fees || {}), [id]: { excluded: true } };
        closeSheet(); await cxSave(v2, `${dn(f.p)} saiu da lista de ${C.MONTHS[state.cx.m - 1].toLowerCase()}`); return;
      }
      if (x === 'pay' || x === 'unpay') {
        const v2 = cxView(); v2.doc.fees = { ...(v2.doc.fees || {}) };
        const amount = parseFloat(String(s.querySelector('#cxVal').value).replace(/\./g, '').replace(',', '.')) || v2.doc.prices.mensal;
        v2.doc.fees[id] = x === 'pay'
          ? { paid: true, amount, paidAt: s.querySelector('#cxDate').value || today, method, ...(rec || {}) }
          : { paid: false, amount, ...(rec || {}) };
        closeSheet(); await cxSave(v2, x === 'pay' ? `${dn(f.p)}: Regular` : `${dn(f.p)}: Inadimplente`);
      }
    });
  });
}

function daySheet(id) {
  const v = cxView(); const d = v.daily.find(x => x.id === id); if (!d) return;
  openSheet(`<h2>${esc(dn(d.p))}</h2><p class="muted" style="margin:-6px 0 14px">${d.count} ${d.count === 1 ? 'diária' : 'diárias'} em ${C.MONTHS[state.cx.m - 1].toLowerCase()} · ${K.brl(d.amount)} · ${pill(d.paid, 'Pago', 'Pendente')}</p>
    <div class="btn-row">${d.receiptId ? '<button class="btn" data-x="view">Ver comprovante</button>' : ''}<button class="btn" data-x="att">📎 ${d.receiptId ? 'Trocar' : 'Anexar'} comprovante</button></div>
    <button class="btn ${d.paid ? 'danger' : 'primary'} block" style="margin-top:10px" data-x="toggle">${d.paid ? 'Marcar como pendente' : 'Marcar como pago'}</button>`, s => {
    s.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-x]'); if (!b) return;
      const v2 = cxView(); v2.doc.daily = { ...(v2.doc.daily || {}) }; const cur = v2.doc.daily[id] || {};
      if (b.dataset.x === 'view') return openReceipt(d.receiptId);
      if (b.dataset.x === 'att') { try { const r = await attachReceipt(); if (!r) return; v2.doc.daily[id] = { ...cur, ...r, paid: true }; closeSheet(); await cxSave(v2, 'Comprovante anexado'); } catch (e) { toast(e.message, true); } }
      if (b.dataset.x === 'toggle') { v2.doc.daily[id] = { ...cur, paid: !d.paid }; closeSheet(); await cxSave(v2, d.paid ? 'Diária pendente' : 'Diária paga'); }
    });
  });
}

function entrySheet(kind, id, cat) {
  // kind: 'exp' (despesa) | 'inc' (outra receita)
  const v = cxView(); const listKey = kind === 'exp' ? 'expenses' : 'income';
  const cur = id ? (v.doc[listKey] || []).find(x => x.id === id) : null;
  const today = C.isoDate(now());
  let rec = cur?.receiptId ? { receiptId: cur.receiptId, receiptName: cur.receiptName } : null;
  const catList = (kind === 'exp' ? cxCfg().exp : cxCfg().inc).map(t => t.name);
  let c = (cur?.cat && cur.cat !== 'Outros') ? cur.cat : (cat || '');
  if (c && !catList.includes(c)) catList.push(c);
  const unitOf = name => { const t = (kind === 'exp' ? cxCfg().exp : cxCfg().inc).find(t => t.name === name && +t.amount > 0); return t ? fmtNum(t.amount) : ''; };
  openSheet(`<h2>${cur ? 'Editar' : 'Nova'} ${kind === 'exp' ? 'despesa' : 'receita'}</h2>
    <div class="field"><label for="exDesc">Descrição</label><input class="input" id="exDesc" maxlength="60" value="${esc(cur?.desc || '')}" placeholder="${kind === 'exp' ? 'Ex.: Bola nova' : 'Ex.: Venda de camisas'}" ${cur || cat ? '' : 'autofocus'}></div>
    ${catList.length ? `<div class="field"><span class="lab">Tipo cadastrado <span class="muted small">(opcional)</span></span><div class="chips" id="exCat" style="margin:0">${catList.map(x => `<button type="button" class="chip ${x === c ? 'on' : ''}" data-x="cat" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>` : ''}
    <div class="qty-row">
      <div class="field"><label for="exQty">Quantidade</label><div class="qty"><button type="button" class="btn sm" data-x="q-">−</button><input class="input" id="exQty" inputmode="numeric" value="${cur?.qty || 1}"><button type="button" class="btn sm" data-x="q+">＋</button></div></div>
      <div class="field"><label for="exVal">Valor unitário</label><input class="input" id="exVal" inputmode="decimal" placeholder="0,00" value="${cur ? fmtNum(cur.unit ?? cur.amount) : unitOf(c)}"></div>
    </div>
    <p class="cx-total-line">Total: <b id="exTot"></b></p>
    <div class="field"><label for="exDate">Data</label><input class="input" type="date" id="exDate" value="${cur?.date || today}"></div>
    <div class="field"><span class="lab">Comprovante</span><div id="exRec"></div></div>
    <button class="btn primary block" data-x="save">Salvar</button>
    ${cur ? '<button class="btn danger block" style="margin-top:8px" data-x="del">Apagar</button>' : ''}`, s => {
    const qEl = s.querySelector('#exQty'), vEl = s.querySelector('#exVal');
    const qty = () => Math.max(1, parseInt(qEl.value, 10) || 1);
    const upd = () => { s.querySelector('#exTot').textContent = K.brl(qty() * (parseBRL(vEl.value) || 0)); };
    qEl.addEventListener('input', upd); vEl.addEventListener('input', upd); upd();
    const drawRec = () => { s.querySelector('#exRec').innerHTML = rec ? `📎 ${esc(rec.receiptName || 'comprovante')} <button class="link" data-x="view">Ver</button> · <button class="link" data-x="att">Trocar</button>` : `<button class="btn sm" data-x="att">📎 Anexar comprovante (foto ou PDF)</button>`; };
    drawRec();
    s.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-x]'); if (!b) return;
      const x = b.dataset.x;
      if (x === 'cat') { c = c === b.dataset.v ? '' : b.dataset.v; s.querySelectorAll('#exCat .chip').forEach(e => e.classList.toggle('on', e.dataset.v === c)); if (c && unitOf(c)) { vEl.value = unitOf(c); upd(); } }
      if (x === 'q-' || x === 'q+') { qEl.value = Math.max(1, qty() + (x === 'q+' ? 1 : -1)); upd(); return; }
      if (x === 'view') openReceipt(rec.receiptId);
      if (x === 'att') { try { const r = await attachReceipt(); if (r) { rec = r; drawRec(); toast('Comprovante anexado'); } } catch (e) { toast(e.message, true); } }
      if (x === 'save' || x === 'del') {
        const unit = parseBRL(vEl.value), q = qty(), amount = Math.round(q * unit * 100) / 100;
        if (x === 'save' && !c && !s.querySelector('#exDesc').value.trim()) { toast('Coloque a descrição', true); return; }
        if (x === 'save' && !(amount > 0)) { toast('Coloque o valor', true); return; }
        const v2 = cxView(); let list = [...(v2.doc[listKey] || [])];
        if (x === 'del') list = list.filter(e => e.id !== id);
        else {
          const item = { id: id || ('e-' + store.newId()), desc: s.querySelector('#exDesc').value.trim(), amount, qty: q, unit, date: s.querySelector('#exDate').value || today, cat: c, ...(rec || {}) };
          list = id ? list.map(e => e.id === id ? item : e) : [...list, item];
        }
        v2.doc[listKey] = list; closeSheet();
        await cxSave(v2, x === 'del' ? 'Lançamento apagado' : (kind === 'exp' ? 'Despesa lançada' : 'Receita lançada'));
      }
    });
  });
}

const parseBRL = v => parseFloat(String(v).replace(/\./g, '').replace(',', '.'));
const fmtNum = n => String(n).replace('.', ',');

// Ajusta (ou tira) uma fixa só neste mês
function fixedSheet(kind, name) {
  const v = cxView(); const f = (kind === 'exp' ? v.fixedExp : v.fixedInc).find(x => x.name === name); if (!f) return;
  const base = f.freq === 'mes' ? f.unit : f.unit * f.n;
  openSheet(`<h2>${esc(name)} · ${C.MONTHS[state.cx.m - 1].toLowerCase()}</h2>
    <p class="muted">Valor fixo: ${K.brl(f.unit)} ${f.freq === 'mes' ? 'por mês' : f.freq === 'goleiro' ? `por goleiro em cada pelada × ${f.n} presenças = ${K.brl(base)}` : `por pelada × ${f.n} = ${K.brl(base)}`}.</p>
    <div class="field" style="margin-top:12px"><label for="fxVal">Valor neste mês</label><input class="input" id="fxVal" inputmode="decimal" value="${fmtNum(f.amount)}"></div>
    <button class="btn primary block" data-x="save">Salvar valor do mês</button>
    ${f.custom ? '<button class="btn block" style="margin-top:8px" data-x="reset">Voltar ao valor fixo</button>' : ''}
    <button class="btn danger block" style="margin-top:8px" data-x="off">Não teve neste mês</button>`, s => {
    s.addEventListener('click', async ev => {
      const x = ev.target.closest('[data-x]')?.dataset.x; if (!x) return;
      const v2 = cxView(); const fx = { ...(v2.doc.fixed[kind] || {}) };
      if (x === 'save') { const a = parseBRL(s.querySelector('#fxVal').value); if (!(a >= 0)) { toast('Valor inválido', true); return; } fx[name] = a === base ? undefined : { amount: a }; }
      if (x === 'reset') delete fx[name];
      if (x === 'off') fx[name] = { off: true };
      Object.keys(fx).forEach(k => fx[k] === undefined && delete fx[k]);
      v2.doc.fixed = { ...v2.doc.fixed, [kind]: fx }; closeSheet();
      await cxSave(v2, x === 'off' ? `${name} tirada deste mês` : 'Valor do mês salvo');
    });
  });
}

async function saveCfg(cfg, msg) {
  try { const r = await store.saveFinance(K.CONFIG_ID, cfg); toast(r === 'queued' ? msg + ' (sincroniza quando a internet voltar)' : msg); }
  catch (e) { toast(e.message, true); }
}

// Lista de tipos de despesa/receita
function typesSheet(kind) {
  const cfg = cxCfg(); const word = kind === 'exp' ? 'despesa' : 'receita';
  openSheet(`<h2>Tipos de ${word}</h2>
    <p class="muted">Os de “todo mês” e “toda pelada” entram sozinhos no caixa. Os avulsos você lança quando acontecem.</p>
    <div class="sheet-table" style="margin-top:10px">${cfg[kind].map((t, i) => `<button class="st-row cx-row" data-x="ed" data-i="${i}"><span class="nm">${esc(t.name)}<small>${K.FREQS[t.freq] || 'Avulsa'}</small></span><span class="line"><b>${+t.amount ? K.brl(t.amount) : '—'}</b></span></button>`).join('')}</div>
    <button class="btn primary block" style="margin-top:12px" data-x="new">＋ Cadastrar outra ${word}</button>`, s => {
    s.addEventListener('click', ev => {
      const b = ev.target.closest('[data-x]'); if (!b) return;
      if (b.dataset.x === 'new') typeSheet(kind);
      if (b.dataset.x === 'ed') typeSheet(kind, +b.dataset.i);
    });
  });
}

// Cadastra/edita um tipo
function typeSheet(kind, idx) {
  const cfg = cxCfg(); const list = [...cfg[kind]]; const cur = idx != null ? list[idx] : null;
  const word = kind === 'exp' ? 'despesa' : 'receita';
  let freq = cur?.freq || 'avulsa';
  openSheet(`<h2>${cur ? 'Editar' : 'Cadastrar'} ${word}</h2>
    <div class="field"><label for="tpName">Nome</label><input class="input" id="tpName" maxlength="30" value="${esc(cur?.name || '')}" placeholder="${kind === 'exp' ? 'Ex.: Bola, Coletes, Arbitragem' : 'Ex.: Patrocínio, Uniforme, Multa'}" ${cur ? '' : 'autofocus'}></div>
    <div class="field"><span class="lab">Quando acontece</span><div class="chips" id="tpFreq" style="margin:0">${Object.entries(K.FREQS).map(([k, l]) => `<button type="button" class="chip ${k === freq ? 'on' : ''}" data-x="fq" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="field"><label for="tpVal">Valor <span class="muted small">(${kind === 'exp' ? 'por mês, por pelada ou sugestão para o avulso' : 'por mês, por pelada ou sugestão para o avulso'})</span></label><input class="input" id="tpVal" inputmode="decimal" placeholder="0,00" value="${cur && +cur.amount ? fmtNum(cur.amount) : ''}"></div>
    <p class="hint" style="margin-bottom:12px">Mudar o valor vale para todos os meses que não foram ajustados à mão.</p>
    <button class="btn primary block" data-x="save">Salvar</button>
    ${cur ? '<button class="btn danger block" style="margin-top:8px" data-x="del">Apagar tipo</button>' : ''}`, s => {
    s.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-x]'); if (!b) return;
      const x = b.dataset.x;
      if (x === 'fq') { freq = b.dataset.v; s.querySelectorAll('#tpFreq .chip').forEach(e => e.classList.toggle('on', e === b)); return; }
      if (x === 'del') {
        if (!(await confirmSheet('Apagar tipo', `Apagar “${esc(cur.name)}”? Os lançamentos já feitos continuam no caixa.`, 'Apagar'))) return;
        list.splice(idx, 1);
      }
      if (x === 'save') {
        const name = s.querySelector('#tpName').value.trim();
        const amount = parseBRL(s.querySelector('#tpVal').value) || 0;
        if (!name) { toast('Coloque o nome', true); return; }
        if (list.some((t, i) => i !== idx && t.name.toLowerCase() === name.toLowerCase())) { toast('Já existe um tipo com esse nome', true); return; }
        if (freq !== 'avulsa' && !(amount > 0)) { toast('Coloque o valor fixo', true); return; }
        const item = { name, amount, freq };
        if (cur) list[idx] = item; else list.push(item);
      }
      closeSheet();
      await saveCfg({ ...cfg, [kind]: list }, x === 'del' ? 'Tipo apagado' : `${word[0].toUpperCase() + word.slice(1)} salva`);
    });
  });
}

function pricesSheet() {
  const v = cxView();
  openSheet(`<h2>Valores de ${C.MONTHS[state.cx.m - 1].toLowerCase()}</h2>
    <div class="field"><label for="prM">Mensalidade</label><input class="input" id="prM" inputmode="decimal" value="${String(v.doc.prices.mensal).replace('.', ',')}"></div>
    <div class="field"><label for="prD">Diária</label><input class="input" id="prD" inputmode="decimal" value="${String(v.doc.prices.diaria).replace('.', ',')}"></div>
    <p class="hint" style="margin-bottom:12px">Vale para este mês. Mensalidades já registradas mantêm o valor que foi pago.</p>
    <button class="btn primary block" id="prOk">Salvar valores</button>`, s => {
    s.querySelector('#prOk').onclick = async () => {
      const num = el => parseFloat(String(s.querySelector(el).value).replace(/\./g, '').replace(',', '.'));
      const v2 = cxView(); v2.doc.prices = { mensal: num('#prM') || 50, diaria: num('#prD') || 17 };
      // diárias sem valor fixo recalculam
      closeSheet(); await cxSave(v2, 'Valores salvos');
    };
  });
}

// ================= PARTIDA AO VIVO =================
const tName = (l, i) => esc(l.teams[i]?.name || TEAM_NAMES[i]);
const tDot = i => `<span class="dot" style="background:${TEAM_COLORS[i % TEAM_COLORS.length]}"></span>`;
let liveTimer = null;
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener?.('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}

// ---------- placar compartilhado (comissão e torcida) ----------
function liveEvIcon(t) { return t === 'g' ? '⚽' : t === 'y' ? '<span class="card-y"></span>' : t === 'b' ? '<span class="card-b"></span>' : '<span class="card-r"></span>'; }
const SUSP_TXT = { b: '2 min', c: 'expulso no jogo anterior' };
function gkName(id) { const p = id ? playerById(id) : null; return p ? esc(dn(p)) : '—'; }
function liveSuspHTML(m) {
  const out = L.suspended(m);
  if (!out.length) return '';
  return `<div class="lv-susp">${out.map(x => `<span class="${x.kind === 'c' ? 'b' : x.kind}">${liveEvIcon(x.kind === 'c' ? 'r' : x.kind)} ${esc(dn(playerById(x.pid)))} ${x.kind !== 'r' ? `<small>${SUSP_TXT[x.kind]}</small> <b class="lv-susp-t" data-left="${Math.round(x.left)}">${L.fmtClock(x.left)}</b>` : '<b>fora da partida</b>'}</span>`).join('')}</div>
    ${out.some(x => x.kind !== 'r') ? '<p class="hint" style="text-align:center;margin:-4px 0 8px">Se o time desfalcado levar gol, quem está fora volta na hora.</p>' : ''}`;
}
function liveEventsHTML(l, m) {
  return m.events.slice().reverse().map(e => {
    const p = playerById(e.pid), as = e.ast ? playerById(e.ast) : null;
    const min = Math.floor((e.at || 0) / 60000) + 1;
    return `<div class="ev"><span class="m">${min}'</span>${liveEvIcon(e.type)}<b>${esc(dn(p))}</b>${e.type === 'g' ? `<span style="color:var(--t2)">${as ? 'assist. ' + esc(dn(as)) : 'sem assist.'}</span>` : e.type === 'b' ? '<span style="color:var(--t2)">2 min fora</span>' : ''}<span class="x">${tName(l, e.team)}</span></div>`;
  }).join('');
}
// ---------- torneio: tabela dos grupos, jogos e chaveamento ----------
const isTour = l => !!(l?.tour || (l?.history || []).some(h => h.stage));
const asTour = l => l.tour ? l : { ...l, tour: { order: 'fixa' } };
function tourHTML(l0, opts = {}) {
  const l = asTour(l0), T = L.tourInfo(l);
  const pen = h => h.pen != null ? ` <small>(${tName(l, h.pen)} nos pênaltis)</small>` : '';
  const row = (t, k) => `<tr class="${T.groupDone ? (k < (T.hasSemis ? 4 : 2) ? 'lead' : 'out') : ''}"><td class="t"><span class="pos">${k + 1}</span>${tDot(t.i)}${tName(l, t.i)}</td><td>${t.j}</td><td class="pts">${t.pts}</td><td>${t.v}</td><td>${t.e}</td><td>${t.d}</td><td>${t.gf}</td><td>${t.gs}</td><td class="${t.sg > 0 ? 'pos-sg' : t.sg < 0 ? 'neg-sg' : ''}">${t.sg > 0 ? '+' : ''}${t.sg}</td></tr>`;
  const table = `<div class="lbl-sm">Fase de grupos · ${T.G.length} de ${T.totalG} jogos</div>
    <table class="lv-class tour"><thead><tr><th class="t">Time</th><th>J</th><th>P</th><th>V</th><th>E</th><th>D</th><th>GF</th><th>GS</th><th>SG</th></tr></thead><tbody>${T.table.map(row).join('')}</tbody></table>
    <p class="hint" style="margin-top:6px">${T.hasSemis ? 'Os 4 primeiros vão para a semifinal: 1º × 4º e 2º × 3º.' : 'Os 2 primeiros fazem a final.'} Desempate: pontos, saldo, gols feitos.</p>`;
  // jogos da fase de grupos na ordem
  const order = l.tour.order === 'fixa' ? L.groupOrder(T.n) : null;
  const gList = order && opts.games !== false ? `<details class="tour-games" ${T.groupDone ? '' : 'open'}><summary class="lbl-sm">Jogos da fase de grupos</summary><div class="tour-list">${order.map(([a, b], k) => {
      const h = T.G.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
      const nx = T.next?.stage === 'g' && T.next.pair && ((T.next.pair[0] === a && T.next.pair[1] === b) || (T.next.pair[0] === b && T.next.pair[1] === a));
      const sc = h ? (h.a === a ? `${h.ga} × ${h.gb}` : `${h.gb} × ${h.ga}`) : '×';
      return `<div class="tg ${h ? 'done' : ''} ${nx ? 'next' : ''}"><span class="n">${k + 1}</span>${tDot(a)}<span class="tt">${tName(l, a)}</span><b>${sc}</b><span class="tt r">${tName(l, b)}</span>${tDot(b)}${nx ? '<em>próximo</em>' : ''}</div>`;
    }).join('')}</div></details>` : '';
  // chaveamento
  const ko = (label, pair, h) => {
    const nm = i => i == null ? '<span class="muted">a definir</span>' : `${tDot(i)}${tName(l, i)}`;
    const a = h ? h.a : pair?.[0], b = h ? h.b : pair?.[1];
    const w = h ? L.winnerOf(h) : null;
    return `<div class="ko ${h ? 'done' : ''} ${T.next?.stage && label === L.STAGE_NAME[T.next.stage] ? 'next' : ''}"><div class="ko-l">${label}</div>
      <div class="ko-t ${w === a && h ? 'win' : ''}">${nm(a)}<b>${h ? h.ga : ''}</b></div><div class="ko-t ${w === b && h ? 'win' : ''}">${nm(b)}<b>${h ? h.gb : ''}</b></div>${h ? pen(h) : ''}</div>`;
  };
  const seed = k => T.groupDone ? T.table[k]?.i : null;
  const bracket = `<div class="lbl-sm" style="margin-top:14px">Mata-mata</div><div class="ko-grid">
    ${T.hasSemis ? ko(L.STAGE_NAME.s1, T.semis?.[0] || [seed(0), seed(3)], T.S1) + ko(L.STAGE_NAME.s2, T.semis?.[1] || [seed(1), seed(2)], T.S2) : ''}
    ${ko(L.STAGE_NAME.f, T.final, T.F)}</div>
    ${T.champion != null ? `<div class="champ">🏆 <span>Campeão</span><b>${tDot(T.champion)}${tName(l, T.champion)}</b></div>` : ''}
    ${T.out.length ? `<p class="hint">Fora do mata-mata: ${T.out.map(i => tName(l, i)).join(', ')}.</p>` : ''}`;
  return `<div class="tour-box">${table}${gList}${bracket}</div>`;
}
function liveTableHTML(l) {
  if (isTour(l)) return tourHTML(l);
  const st = L.standings(l);
  return `<table class="lv-class"><thead><tr><th class="t">Time</th><th title="Jogos">J</th><th title="Pontos">P</th><th title="Vitórias">V</th><th title="Empates">E</th><th title="Derrotas">D</th><th title="Gols feitos">GF</th><th title="Gols sofridos">GS</th><th title="Saldo de gols">SG</th></tr></thead>
    <tbody>${st.map((t, k) => `<tr class="${k === 0 && t.pts > 0 ? 'lead' : ''}"><td class="t"><span class="pos">${k + 1}</span>${tDot(t.i)}${tName(l, t.i)}</td><td>${t.j}</td><td class="pts">${t.pts}</td><td>${t.v}</td><td>${t.e}</td><td>${t.d}</td><td>${t.gf}</td><td>${t.gs}</td><td class="${t.sg > 0 ? 'pos-sg' : t.sg < 0 ? 'neg-sg' : ''}">${t.sg > 0 ? '+' : ''}${t.sg}</td></tr>`).join('')}</tbody></table>
    <p class="hint" style="margin-top:6px">Vitória 3 pontos, empate 1. Empate em pontos: vale o saldo de gols, depois gols feitos.</p>`;
}
// Partidas já jogadas na noite. editable: só na tela de quem controla a contagem.
function liveHistHTML(l, editable = false) {
  const gols = h => { const c = {}; (h.events || []).filter(e => e.type === 'g' && e.pid).forEach(e => { c[e.pid] = (c[e.pid] || 0) + 1; }); return Object.entries(c).map(([id, n]) => esc(dn(playerById(id))) + (n > 1 ? ' ' + n : '')).join(', '); };
  return l.history.map((h, k) => [h, k]).reverse().map(([h, k]) => { const g = gols(h); return `<div class="ev"><span class="m">${h.n}ª</span>${tDot(h.a)}<b>${h.ga} × ${h.gb}</b>${tDot(h.b)}<span style="color:var(--t2);flex:1">${h.stage ? `<small class="stg">${L.STAGE_NAME[h.stage]}</small><br>` : ''}${tName(l, h.a)} × ${tName(l, h.b)} · ${h.winner != null ? tName(l, h.winner) + ' venceu' : h.pen != null ? `empate, ${tName(l, h.pen)} nos pênaltis` : 'empate'}${g ? `<br><small>⚽ ${g}</small>` : ''}</span>${editable ? `<button class="btn sm ghost" data-act="live-match-fix" data-k="${k}">Corrigir</button>` : ''}</div>`; }).join('');
}

// Destaques ao vivo: chuteira no artilheiro, cartola no garçom, parede com luva no goleiro menos vazado
function liveLeadersHTML(l) {
  const ld = L.liveLeaders(l);
  const card = (k, label, ids, val) => {
    const ps = ids.map(playerById).filter(Boolean);
    return `<div class="lv-lead ${ps.length ? '' : 'empty'}"><div class="lv-lead-k">${label}</div>
      <div class="lv-lead-av">${ps.slice(0, 3).map(p => `<a class="spot-av" href="#/atleta/${esc(p.id)}" data-act="sheet-close-go">${avatar(p)}<span class="award a0" title="${AWARD_LABEL[k]}">${AWARD_SVG[k]}</span></a>`).join('') || '<span class="muted small">Ninguém ainda</span>'}</div>
      <div class="lv-lead-n">${ps.length ? (ps.length > 2 ? `${esc(dn(ps[0]))} e mais ${ps.length - 1}` : ps.map(p => esc(dn(p))).join(' e ')) : ''}</div>
      <div class="lv-lead-v">${val}</div></div>`;
  };
  return `<div class="lbl-sm" style="margin-top:14px">Destaques da noite <span class="live" style="margin-left:6px;font-size:10px;padding:2px 8px"><i></i>ao vivo</span></div>
    <div class="lv-leads">
      ${card('boot', 'Artilheiro', ld.art.ids, ld.art.v ? `${ld.art.v} ${ld.art.v === 1 ? 'gol' : 'gols'}` : '')}
      ${card('hat', 'Garçom', ld.gar.ids, ld.gar.v ? `${ld.gar.v} ${ld.gar.v === 1 ? 'assist.' : 'assists.'}` : '')}
      ${card('wall', 'Menos vazado', ld.gk.ids, ld.gk.ids.length ? `${ld.gk.gc} ${ld.gk.gc === 1 ? 'sofrido' : 'sofridos'} · ${ld.gk.mj} ${ld.gk.mj === 1 ? 'jogo' : 'jogos'}` : '')}
    </div>`;
}

// Tela de quem acompanha (todos os usuários)
function liveViewHTML(l) {
  const m = l.match;
  let top;
  if (m) {
    const [ga, gb] = L.score(m); const running = !!m.runningSince;
    top = `<div class="lv-head"><b>Partida ${m.n}${m.stage ? ` · ${L.STAGE_NAME[m.stage]}` : ''}</b>${running ? '<span class="live"><i></i>AO VIVO</span>' : '<span class="live paused">PAUSADO</span>'}</div>
      <div class="lv-score">
        <div class="tm">${tDot(m.a)}<div class="n">${tName(l, m.a)}</div><div class="gk">🧤 ${gkName(m.gkA)}</div></div>
        <div class="big"><span>${ga}</span><small>×</small><span>${gb}</span></div>
        <div class="tm">${tDot(m.b)}<div class="n">${tName(l, m.b)}</div><div class="gk">🧤 ${gkName(m.gkB)}</div></div>
      </div>
      <div class="lv-clock"><b class="lvClockView">${L.fmtClock(L.remaining(m))}</b><span>${L.remaining(m) === 0 ? 'Tempo esgotado' : `8 min · ${goalRule(l)}`}</span></div>
      ${liveSuspHTML(m)}
      ${m.events.length ? `<div class="lbl-sm">Lances</div>${liveEventsHTML(l, m)}` : ''}`;
  } else {
    const [a, b] = L.nextPair(l);
    const last = l.history[l.history.length - 1];
    top = `<div class="lv-head"><b>Intervalo</b><span class="live paused">ENTRE PARTIDAS</span></div>
      <p class="muted" style="text-align:center;margin:10px 0">${last ? `Última: ${tName(l, last.a)} ${last.ga} × ${last.gb} ${tName(l, last.b)}.` : ''} ${a != null && b != null ? `Próxima${l.tour ? ` (${L.STAGE_NAME[L.tourInfo(l).next.stage].toLowerCase()})` : ''}: <b>${tName(l, a)}</b> × <b>${tName(l, b)}</b>` : l.tour && L.tourInfo(l).champion != null ? `🏆 <b>${tName(l, L.tourInfo(l).champion)}</b> campeão do torneio` : ''}</p>`;
  }
  return `${top}
    ${liveLeadersHTML(l)}
    ${store.clips.some(c => c.night === l.id) ? `<div class="lbl-sm" style="margin-top:14px">Lances em vídeo</div>${clipsListHTML(store.clips.filter(c => c.night === l.id).slice(0, 4), '')}` : ''}
    <div class="lbl-sm" style="margin-top:14px">${l.tour ? 'Torneio' : 'Classificação da noite'}</div>${liveTableHTML(l)}
    ${l.history.length ? `<div class="lbl-sm" style="margin-top:12px">Partidas</div>${liveHistHTML(l, store.isMaster)}` : ''}
    <div class="lbl-sm" style="margin-top:12px">Times</div>
    <div class="lv-rosters">${l.teams.map((t, i) => `<div><b>${tDot(i)}${tName(l, i)}</b><small>${t.ids.map(id => esc(dn(playerById(id))) + (t.cap === id ? ' (C)' : '')).join(', ')}</small></div>`).join('')}
      ${(l.gks || []).length ? `<div><b>🧤 Goleiros</b><small>${l.gks.map(id => esc(dn(playerById(id)))).join(', ')}</small></div>` : ''}</div>`;
}
function openLiveViewer() {
  const done = liveDone();
  if (done && !liveOn()) {
    const r = store.rounds.find(x => x.date === done.date && !x.summary);
    openSheet(`<div id="lvDone"></div><div class="lv-viewer-top"><span class="live paused">RODADA ENCERRADA</span><span class="muted small">${C.fmtDate(done.date, { year: false })}</span></div>
      <div class="lbl-sm">Classificação final</div>${(rw => liveTableHTML(rw?.matches?.length && rw.teams?.length ? { teams: rw.teams, history: rw.matches } : done))(roundWithMatches(r))}
      ${roundWithMatches(r)?.matches?.length ? roundMatchesHTML(r) : done.history?.length ? `<div class="lbl-sm" style="margin-top:12px">Partidas da noite</div>${liveHistHTML(done)}` : ''}
      ${r ? roundBestHTML(r) : ''}
      ${r ? `<a class="btn primary block" style="margin-top:14px" href="#/rodada/${esc(r.id)}" data-act="sheet-close-go">Ver a rodada completa</a>` : ''}`);
    sheetRoot.querySelector('.sheet')?.classList.add('lv-sheet');
    return;
  }
  const l = liveOn(); if (!l) return;
  openSheet(`<div class="lv-viewer-top"><span class="live"><i></i>RODADA AO VIVO</span><span class="muted small">${C.fmtDate(l.date, { year: false })}</span></div>
    <div id="lvViewer">${liveViewHTML(l)}</div>
    ${store.isMaster ? `<a class="btn primary block" style="margin-top:14px" href="#/partida" data-act="sheet-close-go">Controlar a partida</a>` : ''}`);
  sheetRoot.querySelector('.sheet')?.classList.add('lv-sheet');
}
function refreshLiveViewer() {
  if (document.getElementById('lvDone') && !liveDone()) { closeSheet(); return; }
  const box = document.getElementById('lvViewer');
  if (!box) return;
  if (!liveOn()) { closeSheet(); return; }
  box.innerHTML = liveViewHTML(liveOn()); loadThumbs();
}
function liveBannerHTML() {
  const d = !liveOn() && liveDone();
  if (d) return `<button class="live-banner big done" data-act="live-view"><span><b>RODADA ENCERRADA</b><br>Veja o melhor time, o artilheiro, o garçom e o goleiro menos vazado</span><em>Ver ›</em></button>`;
  const l = liveOn(); if (!l) return '';
  const m = l.match; const sc = m ? L.score(m) : null;
  return `<button class="live-banner big" data-act="live-view"><i></i><span><b>RODADA AO VIVO</b><br>${m ? `${tName(l, m.a)} <b>${sc[0]} × ${sc[1]}</b> ${tName(l, m.b)} · <span class="lvClockView">${L.fmtClock(L.remaining(m))}</span>` : 'Intervalo entre partidas'}</span><em>Acompanhar ›</em></button>`;
}

// Tela de controle (comissão, no celular que está contando)
function vPartida() {
  if (!store.isMaster) { location.hash = '#/sorteio'; return ''; }
  const l = L.loadLive();
  if (!l) {
    if (liveOn()) return `<a class="back" href="#/inicio">${I.back}Início</a><div class="empty"><h3>Rodada ao vivo</h3><p>${store.live._by ? esc(store.live._by) + ' está' : 'Alguém da comissão está'} contando a partida. Se precisar, você pode assumir a contagem neste celular.</p>
      <button class="btn" data-act="live-view">Acompanhar</button> <button class="btn primary" data-act="live-takeover">Assumir a contagem aqui</button></div>`;
    return `<a class="back" href="#/inicio">${I.back}Início</a><div class="empty"><h3>Nenhuma rodada ao vivo</h3><p>No Sorteio, sorteie ou monte os times e toque em "Começar rodada ao vivo".</p><a class="btn primary" href="#/sorteio">Ir para o sorteio</a></div>`;
  }
  const table = liveTableHTML(l);
  const hist = liveHistHTML(l, true);
  const testBar = l.test ? `<div class="test-bar">🧪 <span><b>Rodada de teste</b> de ${C.fmtDate(l.date, { year: false })}. Fica só neste celular e não vai para as estatísticas.</span></div>` : '';

  if (!l.match) {
    const pc = L.playedCount(l);
    const sug = L.nextPair(l);
    const pick = (state.livePick && state.livePick.h === l.history.length && state.livePick.id === l.id) ? state.livePick.sel : sug.filter(x => x != null);
    const last = l.history[l.history.length - 1];
    let head = last ? (last.winner != null ? `${tName(l, last.winner)} venceu` : last.pen != null ? `${tName(l, last.pen)} nos pênaltis` : 'Empate') : 'Primeira partida';
    let sub = last ? `${tName(l, last.a)} ${last.ga} × ${last.gb} ${tName(l, last.b)}. Escolha os dois times da próxima partida.` : 'Escolha os dois times que começam. Se um time estiver incompleto, coloque outro que já está completo.';
    const T = l.tour ? L.tourInfo(l) : null;
    if (T) {
      if (T.next) { head = `🏆 ${L.STAGE_NAME[T.next.stage]}`; sub = `${last ? `Última: ${tName(l, last.a)} ${last.ga} × ${last.gb} ${tName(l, last.b)}. ` : ''}Próximo jogo${T.next.stage === 'g' ? (l.tour.order === 'fixa' ? ' da tabela' : ' sugerido') : ''}: <b>${tName(l, T.next.pair[0])}</b> × <b>${tName(l, T.next.pair[1])}</b>.${T.next.stage === 'g' && l.tour.order !== 'fixa' ? ' Pode trocar por qualquer confronto que ainda não aconteceu.' : ''}`; }
      else if (T.champion != null) { head = `🏆 ${tName(l, T.champion)} campeão`; sub = 'Torneio encerrado. Toque em "Encerrar a noite" para lançar a rodada (dá para jogar amistosos antes).'; }
    }
    const ready = pick.length === 2;
    return `<a class="back" href="#/inicio">${I.back}Início</a>${testBar}<div class="page-head"><div><h1>${head}</h1><p>${sub}</p></div></div>
      ${T?.next?.choose ? (() => {
        const lider = T.table[0].i, joga = T.next.stage === 's1';
        return `<div class="semi-pick"><div class="lbl-sm">🏅 ${tName(l, lider)} terminou em 1º e escolhe quando joga a semifinal</div>
          <div class="seg"><button type="button" class="${joga ? 'on' : ''}" data-act="tour-semi-first" data-s="s1">Jogar a 1ª semifinal<small>${tName(l, T.semis[0][0])} × ${tName(l, T.semis[0][1])} agora</small></button><button type="button" class="${!joga ? 'on' : ''}" data-act="tour-semi-first" data-s="s2">Jogar a 2ª semifinal<small>${tName(l, T.semis[1][0])} × ${tName(l, T.semis[1][1])} primeiro</small></button></div></div>`;
      })() : ''}
      <div class="lbl-sm">Toque em dois times</div>
      <div class="lv-next">${l.teams.map((t, ti) => { const on = pick.includes(ti); const abs = (t.absent || []).length; return `<button class="lv-team ${on ? 'on' : ''}" data-act="live-pick" data-t="${ti}">${tDot(ti)}<b>${tName(l, ti)}</b><span>${pc[ti]} ${pc[ti] === 1 ? 'partida' : 'partidas'}${last && last.winner === ti ? ' · venceu' : ''}${t.confirmed ? ' · ✅ confirmado' : ''}${abs ? ` · ⚠ ${abs} ${abs === 1 ? 'faltando' : 'faltando'}` : ''}</span><small>${L.defaultLineup(l, ti).map(id => esc(dn(playerById(id))) + (t.cap === id ? ' (C)' : '')).join(', ')}</small></button>`; }).join('')}</div>
      <button class="btn primary block" style="margin-top:12px;min-height:56px;font-size:17px" data-act="live-start-match" ${ready ? '' : 'disabled'}>${ready ? `▶ ${tName(l, pick[0])} × ${tName(l, pick[1])}` : 'Escolha dois times'}</button>
      ${liveLeadersHTML(l)}
      <section class="sec">${table}<div class="lbl-sm" style="margin-top:12px">Partidas da noite</div>${hist || '<p class="hint">Nenhuma ainda.</p>'}</section>
      <div class="btn-row sec"><button class="btn" data-act="live-edit-teams">Ajustar times e nomes</button><button class="btn danger" data-act="live-finish">${l.test ? 'Encerrar o teste' : 'Encerrar a noite'}</button></div>
      <button class="btn ghost block" style="margin-top:8px" data-act="live-discard">Descartar a noite sem lançar</button>`;
  }

  const m = l.match;
  const [ga, gb] = L.score(m);
  const running = !!m.runningSince;
  const ev = liveEventsHTML(l, m);
  const txt = i => lightTeam(i) ? 'color:var(--noite)' : '';
  return `${testBar}<div class="lv-head"><b>Partida ${m.n}${m.stage ? ` · ${L.STAGE_NAME[m.stage]}` : ''}</b>${running ? '<span class="live"><i></i>AO VIVO</span>' : '<span class="live paused">PAUSADO</span>'}</div>
    <div class="lv-score">
      <div class="tm">${tDot(m.a)}<div class="n">${tName(l, m.a)}</div><button class="gk-btn" data-act="live-gk" data-side="A">🧤 ${gkName(m.gkA)}</button><button class="gk-btn" data-act="live-lineup" data-t="${m.a}">👥 ${L.lineupOf(l, m.a).length} ✎</button></div>
      <div class="big"><span id="lvGa">${ga}</span><small>×</small><span id="lvGb">${gb}</span></div>
      <div class="tm">${tDot(m.b)}<div class="n">${tName(l, m.b)}</div><button class="gk-btn" data-act="live-gk" data-side="B">🧤 ${gkName(m.gkB)}</button><button class="gk-btn" data-act="live-lineup" data-t="${m.b}">👥 ${L.lineupOf(l, m.b).length} ✎</button></div>
    </div>
    ${[m.a, m.b].filter(ti => !l.teams[ti].confirmed).map(ti => `<div class="lv-confirm">${tDot(ti)}<span><b>${tName(l, ti)}</b> está completo? <small>${L.lineupOf(l, ti).map(id => esc(dn(playerById(id)))).join(', ')}</small></span>
      <button class="btn sm primary" data-act="live-confirm" data-t="${ti}">✅ Completo</button><button class="btn sm" data-act="live-lineup" data-t="${ti}">✏ Ajustar</button></div>`).join('')}
    <div class="lv-clock"><b id="lvClock">${L.fmtClock(L.remaining(m))}</b><span>${L.remaining(m) === 0 ? 'Tempo esgotado' : `restam de 08:00 · ${goalRule(l)}`}</span></div>
    <button class="btn block lv-pause ${running ? '' : 'go'}" data-act="live-clock">${running ? '⏸ Parar cronômetro' : (L.elapsed(m) ? '▶ Continuar' : '▶ Começar partida')}</button>
    <div id="lvSusp">${liveSuspHTML(m)}</div>
    <div class="lv-acts">
      <button class="lv-act g" style="background:${TEAM_COLORS[m.a % TEAM_COLORS.length]};${txt(m.a)}" data-act="live-goal" data-team="${m.a}">⚽<br>Gol ${tName(l, m.a)}</button>
      <button class="lv-act g" style="background:${TEAM_COLORS[m.b % TEAM_COLORS.length]};${txt(m.b)}" data-act="live-goal" data-team="${m.b}">⚽<br>Gol ${tName(l, m.b)}</button>
    </div>
    <div class="lv-acts three">
      <button class="lv-act" data-act="live-card" data-c="y"><span class="card-y" style="width:14px;height:20px"></span><br>Amarelo</button>
      <button class="lv-act" data-act="live-card" data-c="b"><span class="card-b" style="width:14px;height:20px"></span><br>Azul (2 min)</button>
      <button class="lv-act" data-act="live-card" data-c="r"><span class="card-r" style="width:14px;height:20px"></span><br>Vermelho</button>
    </div>
    <div class="lbl-sm">Lances desta partida</div>
    ${ev || '<p class="hint">Nenhum lance ainda.</p>'}
    <button class="btn block cam-open-btn" style="margin-top:12px" data-act="cam-open">🎥 Filmar a partida (gols e lances em vídeo)</button>
    <div class="btn-row sec"><button class="btn" data-act="live-undo" ${m.events.length ? '' : 'disabled'}>Desfazer último</button><button class="btn primary" data-act="live-end">Encerrar partida</button></div>
    <button class="btn ghost block" style="margin-top:8px" data-act="live-swap">🔄 Trocar os times desta partida</button>
    ${liveLeadersHTML(l)}
    <section class="sec">${table}</section>`;
}
const GOAL_RULE = '2 gols vence';
const goalRule = l => l?.tour ? 'sem limite de gols' : GOAL_RULE;

function liveTick() {
  // relógios da tela de quem acompanha
  const lv = liveOn();
  if (lv?.match) document.querySelectorAll('.lvClockView').forEach(el => { el.textContent = L.fmtClock(L.remaining(lv.match)); });
  if (lv?.match && document.getElementById('lvViewer')) {
    const sus = L.suspended(lv.match);
    document.querySelectorAll('#lvViewer .lv-susp-t').forEach((el, i) => { const x = sus.filter(s => s.kind !== 'r')[i]; if (x) el.textContent = L.fmtClock(x.left); });
  }
  if (route().name !== 'partida') return;
  const el = document.getElementById('lvClock');
  const l = L.loadLive();
  if (!el || !l || !l.match) return;
  const rem = L.remaining(l.match);
  el.textContent = L.fmtClock(rem);
  // azul: atualiza a contagem e some quando acabam os 2 minutos
  const box = document.getElementById('lvSusp');
  if (box) { const h = liveSuspHTML(l.match); if (box.dataset.n !== String(L.suspended(l.match).length)) { box.innerHTML = h; box.dataset.n = String(L.suspended(l.match).length); } else box.querySelectorAll('.lv-susp-t').forEach((t, i) => { const x = L.suspended(l.match).filter(s => s.kind !== 'r')[i]; if (x) t.textContent = L.fmtClock(x.left); }); }
  if (rem === 0 && l.match.runningSince) {
    L.pause(l); L.saveLive(l);
    try { navigator.vibrate?.([400, 150, 400, 150, 600]); } catch (e) {}
    beep();
    render();
    liveEndFlow('Tempo esgotado');
  }
}
function beep() {
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.value = .25; o.start(); setTimeout(() => { o.stop(); ctx.close(); }, 700); } catch (e) {}
}
setInterval(liveTick, 250);

function pickPlayerSheet(title, ids, opts = {}) {
  return new Promise(res => {
    const list = ids.map(playerById).filter(Boolean);
    openSheet(`<h2>${esc(title)}</h2>${opts.sub ? `<p class="muted" style="margin:-6px 0 12px">${opts.sub}</p>` : ''}
      <div class="pick">${list.map(p => `<button class="pk" data-pick="${esc(p.id)}">${p.pos === 'G' ? '<span class="gk">GOL</span>' : ''}${avatar(p)}<span class="nm">${esc(dn(p))}</span></button>`).join('') || '<p class="hint">Ninguém disponível.</p>'}</div>
      ${opts.none ? `<button class="btn block" style="margin-top:12px" data-pick="">${esc(opts.none)}</button>` : ''}
      <button class="btn ghost block" style="margin-top:8px" data-pick="__cancel">Cancelar</button>`, s => {
      s.addEventListener('click', ev => {
        const b = ev.target.closest('[data-pick]'); if (!b) return;
        closeSheet(); res(b.dataset.pick === '__cancel' ? undefined : b.dataset.pick);
      });
    });
  });
}

// quem está em campo por um time (sem os suspensos), com o goleiro
function onField(l, team) {
  const m = l.match; const out = new Set(L.suspended(m).map(x => x.pid));
  const gk = team === m.a ? m.gkA : m.gkB;
  return [...L.lineupOf(l, team).filter(id => !out.has(id)), ...(gk && !out.has(gk) ? [gk] : [])];
}


// ================= VÍDEOS DOS LANCES =================
// Modo câmera: filma a partida com o placar por cima; Gol/Lance guarda os últimos segundos e manda para o banco.
const cam = { f: null, el: null, queue: Promise.resolve(), pending: 0 };
function clipOverlay() {
  const l = L.loadLive(); const m = l?.match;
  if (!m) return { a: l ? 'Intervalo' : 'Capelota', b: '', ga: '', gb: '', clock: '' };
  const [ga, gb] = L.score(m);
  return { a: l.teams[m.a].name, b: l.teams[m.b].name, ga, gb, clock: `${m.n}ª partida · ${L.fmtClock(L.remaining(m))}`, colorA: TEAM_COLORS[m.a % TEAM_COLORS.length], colorB: TEAM_COLORS[m.b % TEAM_COLORS.length] };
}
function camButtons() {
  const l = L.loadLive(); const m = l?.match;
  const box = cam.el?.querySelector('.cam-acts'); if (!box) return;
  const t = i => lightTeam(i) ? 'color:var(--noite)' : '';
  box.innerHTML = m ? `
    <button class="cam-b g" style="background:${TEAM_COLORS[m.a % TEAM_COLORS.length]};${t(m.a)}" data-cam="goal" data-team="${m.a}">⚽<b>Gol</b><small>${esc(l.teams[m.a].name)}</small></button>
    <button class="cam-b lance" data-cam="lance">🎬<b>Lance</b><small>guardar replay</small></button>
    <button class="cam-b g" style="background:${TEAM_COLORS[m.b % TEAM_COLORS.length]};${t(m.b)}" data-cam="goal" data-team="${m.b}">⚽<b>Gol</b><small>${esc(l.teams[m.b].name)}</small></button>`
    : `<button class="cam-b lance" style="grid-column:1/-1" data-cam="lance">🎬<b>Lance</b><small>guardar replay</small></button>`;
  const run = cam.el.querySelector('[data-cam="clock"]');
  if (run) run.textContent = m ? (m.runningSince ? '⏸ Parar relógio' : '▶ Relógio') : '—';
  cam.el.querySelector('.cam-q').textContent = cam.pending ? `Enviando ${cam.pending} ${cam.pending === 1 ? 'clipe' : 'clipes'}…` : '';
}
async function openCamera() {
  if (!V.supported()) { toast('Este navegador não consegue filmar. Use o Safari (iPhone) ou o Chrome (Android).', true); return; }
  if (cam.f) return;
  const el = document.createElement('div');
  el.className = 'cam';
  el.innerHTML = `<video class="cam-src" playsinline muted></video><canvas class="cam-view"></canvas>
    <div class="cam-top"><span class="live"><i></i>FILMANDO</span><span class="cam-q"></span><button class="cam-x" data-cam="close" aria-label="Fechar câmera">✕</button></div>
    <div class="cam-bottom"><div class="cam-acts"></div>
      <div class="cam-row"><button class="btn sm" data-cam="clock">▶ Relógio</button><button class="btn sm" data-cam="end">Encerrar partida</button></div>
      <p class="cam-hint">Toque em Gol ou Lance logo depois do lance: o app guarda os ${Math.round(V.PRE_MS / 1000)} segundos anteriores e mais ${Math.round(V.POST_MS / 1000)}.</p></div>`;
  document.body.appendChild(el); cam.el = el;
  el.addEventListener('click', camClick);
  cam.f = new V.Filmadora();
  try { await cam.f.start(el.querySelector('.cam-src'), el.querySelector('.cam-view'), clipOverlay); }
  catch (e) { closeCamera(); toast(e?.name === 'NotAllowedError' ? 'Permita o uso da câmera e do microfone para filmar.' : 'Não consegui abrir a câmera: ' + (e.message || e), true); return; }
  keepAwake(true);
  camButtons();
  cam.tick = setInterval(camButtons, 1000);
}
function closeCamera() {
  clearInterval(cam.tick);
  cam.f?.stop(); cam.f = null;
  cam.el?.remove(); cam.el = null;
}
async function camClick(ev) {
  const b = ev.target.closest('[data-cam]'); if (!b) return;
  const x = b.dataset.cam;
  if (x === 'close') { if (cam.pending) toast('Os clipes que faltam continuam subindo.'); closeCamera(); return; }
  if (x === 'clock') { actions['live-clock']?.(b); camButtons(); return; }
  if (x === 'end') { liveEndFlow('Encerrar partida'); return; }
  if (x === 'lance' || x === 'goal') {
    const l = L.loadLive(); const m = l?.match;
    const ctx = { date: l?.date || C.isoDate(now()), night: l?.id || null, n: m?.n || null, a: m ? l.teams[m.a].name : '', b: m ? l.teams[m.b].name : '', clock: m ? L.fmtClock(L.elapsed(m)) : '' };
    b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 500);
    try { navigator.vibrate?.(60); } catch (e) {}
    const clipP = cam.f.mark().catch(e => { toast(e.message, true); return null; });
    let info = { type: 'lance' };
    if (x === 'goal') {
      const team = +b.dataset.team;
      const g = await liveGoal(team);
      info = { type: 'g', team: l.teams[team].name, pid: g?.pid || null, ast: g?.ast || null };
    }
    const l2 = L.loadLive(); const m2 = l2?.match;
    if (m2) { const [ga, gb] = L.score(m2); ctx.score = `${ga} × ${gb}`; }
    else if (l2?.history?.length) { const h = l2.history[l2.history.length - 1]; ctx.score = `${h.ga} × ${h.gb}`; }
    uploadClip(clipP, { ...ctx, ...info });
    camButtons();
  }
}
function uploadClip(clipP, meta) {
  cam.pending++; camButtons();
  cam.queue = cam.queue.then(async () => {
    try {
      const c = await clipP; if (!c) return;
      if (c.blob.size > V.MAX_BYTES) { toast('Clipe grande demais, não foi enviado.', true); return; }
      const b64 = await V.blobToB64(c.blob);
      const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const r = await store.saveClip({ ...meta, id, mime: c.mime, ms: c.ms, size: c.blob.size }, b64, c.thumb);
      toast(r === 'queued' ? 'Clipe salvo; sobe quando a internet voltar' : (meta.type === 'g' ? '⚽ Gol salvo em vídeo' : '🎬 Lance salvo em vídeo'));
    } catch (e) { toast('Não consegui enviar o clipe: ' + (e.message || e), true); }
    finally { cam.pending--; camButtons(); }
  });
}

function clipTitle(c) {
  const p = c.pid ? playerById(c.pid) : null, a = c.ast ? playerById(c.ast) : null;
  if (c.type === 'g') return `⚽ Gol${p ? ' de ' + dn(p) : ''}${c.team ? ` (${c.team})` : ''}${a ? ` · assist. ${dn(a)}` : ''}`;
  return `🎬 Lance${c.title ? ': ' + c.title : ''}`;
}
function clipCardHTML(c) {
  return `<button class="clip-card" data-act="clip-play" data-id="${esc(c.id)}"><span class="clip-th" data-thumb="${esc(c.id)}"><i>▶</i></span>
    <span class="clip-tx"><b>${esc(clipTitle(c))}</b><small>${c.a ? `${esc(c.a)} ${esc(c.score || '')} ${esc(c.b)}` : ''}${c.n ? ` · ${c.n}ª partida` : ''}${c.clock ? ` · ${esc(c.clock)}` : ''}</small><small>${C.fmtDate(c.date, { year: false })}${c.by ? ' · por ' + esc(c.by) : ''}</small></span></button>`;
}
// miniaturas sob demanda
const thumbCache = {};
function loadThumbs() {
  document.querySelectorAll('[data-thumb]').forEach(async el => {
    const id = el.dataset.thumb; if (el.dataset.done) return; el.dataset.done = '1';
    try { const d = thumbCache[id] ?? (thumbCache[id] = await store.getClipThumb(id)); if (d) el.style.backgroundImage = `url(${d})`; } catch (e) {}
  });
}
function clipsListHTML(list, empty) {
  return list.length ? `<div class="clip-grid">${list.map(clipCardHTML).join('')}</div>` : `<div class="empty" style="padding:22px"><p>${empty}</p></div>`;
}
function vVideos() {
  const all = store.clips;
  const dates = [...new Set(all.map(c => c.date))].sort().reverse();
  return `<div class="page-head"><div><h1>Vídeos</h1><p>Gols e lances filmados durante a pelada. Toque para assistir e compartilhar.</p></div></div>
    ${store.isMaster ? `<button class="btn primary block" style="margin-bottom:16px" data-act="cam-open">🎥 Filmar lances ${L.loadLive()?.match ? 'da partida' : ''}</button>` : ''}
    ${dates.length ? dates.map(d => `<section class="sec"><div class="sec-head"><h2>${C.fmtDate(d, { year: false })}</h2><span class="muted small">${all.filter(c => c.date === d).length} vídeos</span></div>${clipsListHTML(all.filter(c => c.date === d), '')}</section>`).join('') : `<div class="empty"><h3>Nenhum vídeo ainda</h3><p>Durante a pelada, a comissão filma pelo app e cada gol ou lance marcado aparece aqui.</p></div>`}`;
}
async function playClip(id) {
  const c = store.clips.find(x => x.id === id); if (!c) return;
  openSheet(`<h2 style="font-size:20px">${esc(clipTitle(c))}</h2><div class="clip-player"><p class="muted">Carregando o vídeo…</p></div>`);
  sheetRoot.querySelector('.sheet')?.classList.add('lv-sheet');
  try {
    const parts = await store.getClipParts(c);
    if (!parts.length || parts.some(p => !p)) throw new Error('vídeo incompleto');
    const blob = V.b64ToBlob(parts, c.mime || 'video/mp4');
    const url = URL.createObjectURL(blob);
    const ext = (c.mime || '').includes('mp4') ? 'mp4' : 'webm';
    const fname = `capelota-${c.date}-${c.type === 'g' ? 'gol' : 'lance'}-${c.id}.${ext}`;
    const box = sheetRoot.querySelector('.clip-player'); if (!box) return;
    box.innerHTML = `<video src="${url}" controls playsinline autoplay style="width:100%;border-radius:14px;background:#000"></video>
      <p class="muted small" style="margin-top:6px">${c.a ? `${esc(c.a)} ${esc(c.score || '')} ${esc(c.b)} · ` : ''}${C.fmtDate(c.date, { year: false })}${c.by ? ' · filmado por ' + esc(c.by) : ''}</p>
      <div class="btn-row" style="margin-top:10px">${store.isMaster || true ? `<button class="btn primary" data-clipx="share">Compartilhar</button>` : ''}<a class="btn" href="${url}" download="${fname}">Baixar</a></div>
      ${store.isMaster ? `<div class="btn-row" style="margin-top:8px"><button class="btn sm" data-clipx="title">Dar nome ao lance</button><button class="btn sm danger" data-clipx="del">Apagar vídeo</button></div>` : ''}`;
    box.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-clipx]'); if (!b) return;
      const x = b.dataset.clipx;
      if (x === 'share') {
        const file = new File([blob], fname, { type: blob.type });
        try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: clipTitle(c) }); else { const a = document.createElement('a'); a.href = url; a.download = fname; a.click(); } } catch (e) {}
      }
      if (x === 'del') { if (await confirmSheet('Apagar vídeo?', 'O vídeo some para todo mundo.', 'Apagar')) { await store.deleteClip(c); toast('Vídeo apagado'); } }
      if (x === 'title') {
        openSheet(`<h2>Nome do lance</h2><div class="field"><input class="input" id="clipT" maxlength="40" value="${esc(c.title || '')}" placeholder="Ex.: Defesaça do Sandro"></div><button class="btn primary block" id="clipOk">Salvar</button>`, s => {
          s.querySelector('#clipOk').onclick = async () => { await store.updateClip(c, { title: s.querySelector('#clipT').value.trim() }); closeSheet(); toast('Nome salvo'); };
        });
      }
    });
  } catch (e) {
    const box = sheetRoot.querySelector('.clip-player'); if (box) box.innerHTML = `<p class="muted">Não consegui carregar o vídeo (${esc(e.message || e)}).</p>`;
  }
}

async function liveGoal(team) {
  const l = L.loadLive(); if (!l?.match) return;
  const ids = onField(l, team);
  const pid = await pickPlayerSheet(`Gol do ${l.teams[team].name}: quem fez?`, ids);
  if (pid === undefined) return;
  const ast = await pickPlayerSheet('Quem deu a assistência?', ids.filter(i => i !== pid), { none: 'Sem assistência' });
  if (ast === undefined) return;
  const l2 = L.loadLive(); if (!l2?.match) return;
  L.addEvent(l2, { type: 'g', team, pid, ast: ast || null });
  L.saveLive(l2);
  const res = { pid, ast: ast || null };
  const [ga, gb] = L.score(l2.match);
  render();
  // no torneio é só tempo: 8 minutos corridos, sem limite de gols
  if (!l2.tour && (ga >= L.GOALS_TO_WIN || gb >= L.GOALS_TO_WIN)) {
    L.pause(l2); L.saveLive(l2); render();
    try { navigator.vibrate?.([300, 120, 300]); } catch (e) {}
    beep();
    liveEndFlow(`${l2.teams[ga > gb ? l2.match.a : l2.match.b].name} fez 2 gols`);
  }
  return res;
}

async function liveCard(kind) {
  const l = L.loadLive(); if (!l?.match) return;
  const m = l.match;
  const ids = [...onField(l, m.a), ...onField(l, m.b)];
  const title = { y: 'Cartão amarelo para quem?', b: 'Cartão azul (2 min fora) para quem?', r: 'Cartão vermelho para quem?' }[kind];
  const sub = { y: 'Continua na partida.', b: 'Fica 2 minutos fora. Se o time dele levar gol, volta na hora.', r: 'Sai da partida e ainda desfalca o time nos 2 primeiros minutos do próximo jogo dele (volta antes se o time levar gol).' }[kind];
  const pid = await pickPlayerSheet(title, ids, { sub });
  if (!pid) return;
  const l2 = L.loadLive(); if (!l2?.match) return;
  const mm = l2.match;
  const team = (L.lineupOf(l2, mm.a).includes(pid) || mm.gkA === pid) ? mm.a : mm.b;
  L.addEvent(l2, { type: kind, team, pid });
  L.saveLive(l2); render();
}

// Escalação de um time na partida: quem faltou sai, e entra alguém de um time que está de fora
function liveLineupSheet(ti) {
  const l = L.loadLive(); if (!l?.match) return;
  const m = l.match; const t = l.teams[ti];
  const other = ti === m.a ? m.b : m.a;
  let line = [...L.lineupOf(l, ti)];
  let absent = [...(t.absent || [])];
  const otherLine = new Set(L.lineupOf(l, other));
  const draw = s => {
    const members = t.ids;
    const subs = line.filter(id => !members.includes(id));
    $('#luBody', s).innerHTML = `<div class="lbl-sm">Elenco do ${esc(t.name)} (toque para marcar quem faltou)</div>
      <div class="pick">${members.map(id => { const p = playerById(id); const on = line.includes(id); return `<button type="button" class="pk ${on ? 'on' : 'off'}" data-lu="tg" data-id="${esc(id)}">${avatar(p, 's')}<span class="nm">${esc(dn(p))}</span><span class="small">${on ? '✅ em campo' : '❌ faltou'}</span></button>`; }).join('')}</div>
      <div class="lbl-sm" style="margin-top:12px">Substitutos nesta partida</div>
      <div class="pick">${subs.map(id => { const p = playerById(id); return `<button type="button" class="pk on" data-lu="rm" data-id="${esc(id)}">${avatar(p, 's')}<span class="nm">${esc(dn(p))}</span><span class="small">tirar</span></button>`; }).join('') || '<span class="hint">Nenhum.</span>'}</div>
      <button type="button" class="btn block" style="margin-top:8px" data-lu="add">＋ Pôr jogador de um time de fora</button>
      <p class="hint" style="margin-top:8px">Em campo: ${line.length}. Gols e assistências contam para quem fizer, em qualquer time.</p>`;
  };
  const open = () => openSheet(`<h2>Escalação: ${esc(t.name)}</h2><div id="luBody"></div>
    <button class="btn primary block" style="margin-top:14px" data-lu="save">Salvar e confirmar time</button>`, s => {
    draw(s);
    s.addEventListener('click', ev => { const b = ev.target.closest('[data-lu]'); if (b) handle(b, s); });
  });
  const handle = async (b, s) => {
    const x = b.dataset.lu, id = b.dataset.id;
    if (x === 'tg') { if (line.includes(id)) { line = line.filter(i => i !== id); if (!absent.includes(id)) absent.push(id); } else { line.push(id); absent = absent.filter(i => i !== id); } draw(s); }
    if (x === 'rm') { line = line.filter(i => i !== id); draw(s); }
    if (x === 'add') {
      // primeiro quem está nos times de fora, depois o resto do elenco
      const busy = new Set([...line, ...otherLine, m.gkA, m.gkB].filter(Boolean));
      const outTeams = l.teams.map((tt, k) => k).filter(k => k !== m.a && k !== m.b).flatMap(k => l.teams[k].ids);
      const rest = store.players.filter(p => p.active !== false && p.pos !== 'G').map(p => p.id).filter(i => !l.teams.some(tt => tt.ids.includes(i)));
      const cands = [...outTeams, ...rest].filter(i => !busy.has(i));
      closeSheet();
      const pid = await pickPlayerSheet(`Quem entra no ${t.name}?`, cands, { sub: 'Primeiro aparecem os jogadores dos times que estão de fora.' });
      if (pid) line.push(pid);
      open();
    }
    if (x === 'save') save();
  };
  const save = () => {
    const l2 = L.loadLive(); if (!l2?.match) return;
    l2.match.lineups = { ...(l2.match.lineups || {}), [ti]: line };
    l2.teams[ti].absent = absent; l2.teams[ti].confirmed = true;
    L.saveLive(l2); closeSheet(); render(); toast('Escalação salva');
  };
  open();
}

// Escolhe o goleiro de um lado
async function liveGk(side) {
  const l = L.loadLive(); if (!l?.match) return;
  const all = [...new Set([...(l.gks || []), ...store.players.filter(p => p.pos === 'G' && p.active !== false).map(p => p.id)])];
  const other = side === 'A' ? l.match.gkB : l.match.gkA;
  const team = side === 'A' ? l.match.a : l.match.b;
  const pid = await pickPlayerSheet(`Quem está no gol do ${l.teams[team].name}?`, all.filter(id => id !== other), { sub: 'Os gols sofridos e os jogos sem sofrer gol vão para ele.', none: 'Sem goleiro fixo' });
  if (pid === undefined) return;
  const l2 = L.loadLive(); if (!l2?.match) return;
  if (side === 'A') l2.match.gkA = pid || null; else l2.match.gkB = pid || null;
  if (pid && !(l2.gks || []).includes(pid)) l2.gks = [...(l2.gks || []), pid];
  L.saveLive(l2); render();
}

function liveEndFlow(reason) {
  const l = L.loadLive(); if (!l?.match) return;
  if (!sheetRoot.hidden && sheetRoot.querySelector('[data-end]')) return; // já está aberto
  const m = l.match; const [ga, gb] = L.score(m); const nOpen = m.n;
  const tie = ga === gb;
  const ko = m.stage && m.stage !== 'g';
  const txt = i => lightTeam(i) ? 'color:var(--noite)' : 'color:#fff';
  openSheet(`<h2>${esc(reason || 'Encerrar partida')}</h2>
    <p class="muted" style="margin-bottom:14px">${tName(l, m.a)} ${ga} × ${gb} ${tName(l, m.b)}. ${tie ? (ko ? `Empate na ${L.STAGE_NAME[m.stage].toLowerCase()}: quem venceu nos pênaltis?` : l.tour ? 'Empate: 1 ponto para cada.' : 'Empate: as duas equipes saem.') : `${tName(l, ga > gb ? m.a : m.b)} venceu${l.tour ? '' : ' e fica'}.`}</p>
    ${tie && ko ? `<div class="mt-teams">${[m.a, m.b].map(t => `<button class="mt-team" style="background:${TEAM_COLORS[t % TEAM_COLORS.length]};${txt(t)}" data-end="pen" data-t="${t}"><b>${tName(l, t)}</b><small>venceu nos pênaltis</small></button>`).join('')}</div>`
      : '<button class="btn primary block" data-end="ok">Confirmar resultado</button>'}
    <button class="btn ghost block" style="margin-top:8px" data-end="__back">Voltar para a partida</button>`, s => {
    s.addEventListener('click', ev => {
      const b = ev.target.closest('[data-end]'); if (!b) return;
      closeSheet();
      if (b.dataset.end === '__back') return;
      const l2 = L.loadLive(); if (!l2?.match) return;
      // outro master já encerrou essa partida
      if (l2.match.n !== nOpen) { toast('Essa partida já foi encerrada por outro master'); render(); return; }
      L.endMatch(l2, b.dataset.end === 'pen' ? { pen: +b.dataset.t } : {});
      L.saveLive(l2); render(); window.scrollTo(0, 0);
    });
  });
}

// Campo "Data oficial da rodada": a data em que a pelada aconteceu, independente de quando se lança
function dateFieldHTML(id, value) {
  const d = value ? C.parseDate(value) : null;
  const wd = d ? ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d.getDay()] : '';
  return `<div class="field"><label for="${id}">Data oficial da rodada</label><input class="input" type="date" id="${id}" value="${value || ''}" max="${C.isoDate(now())}">
    <span class="hint" id="${id}Hint">${d ? `Cai numa ${wd}.${d.getDay() !== 2 ? ' <b style="color:var(--amarelo)">A pelada é na terça: confira a data.</b>' : ''} ` : ''}É o dia em que a pelada aconteceu, não o dia em que você lança.</span></div>`;
}
function bindDateHint(s, id) {
  const inp = $('#' + id, s); if (!inp) return;
  inp.addEventListener('change', () => { const h = $('#' + id + 'Hint', s); const tmp = document.createElement('div'); tmp.innerHTML = dateFieldHTML(id, inp.value); h.innerHTML = $('.hint', tmp).innerHTML; });
}

// Começar a noite ao vivo: data oficial e modo teste
function liveStartSheet(nTeams = 4, gks = []) {
  return new Promise(res => {
    const gkOpt = sel => gks.map(id => `<option value="${esc(id)}" ${id === sel ? 'selected' : ''}>${esc(dn(playerById(id)))}</option>`).join('') + '<option value="">Escolher a cada jogo</option>';
    openSheet(`<h2>🔴 Começar rodada ao vivo</h2>
      ${dateFieldHTML('lsDate', officialRoundDate())}
      <div class="field"><label>Formato</label><div class="seg" id="lsFmt"><button type="button" class="on" data-f="normal">Rodada normal</button><button type="button" data-f="tour" ${nTeams < 3 ? 'disabled' : ''}>🏆 Torneio</button></div></div>
      <div id="lsTour" hidden>
        <p class="hint" style="margin:-4px 0 10px">Fase de grupos (todos contra todos, ${nTeams * (nTeams - 1) / 2} jogos). ${nTeams >= 4 ? 'Os 4 primeiros vão para a semifinal (1º × 4º, 2º × 3º)' : 'Os 2 primeiros fazem a final'}, depois a final. Partidas de 8 minutos corridos, sem limite de gols. Empate no mata-mata: pênaltis.</p>
        <div class="field"><label>Ordem dos jogos dos grupos</label><div class="seg" id="lsOrd"><button type="button" class="on" data-o="fixa">Tabela pronta</button><button type="button" data-o="hora">Na hora</button></div></div>
        ${gks.length ? `<div class="field"><label>Goleiro fixo de cada lado</label><div class="gk-side"><span>Primeiro time do jogo</span><select class="input" id="lsGkL">${gkOpt(gks[0])}</select><span>Segundo time do jogo</span><select class="input" id="lsGkR">${gkOpt(gks[1] || '')}</select></div><span class="hint">Como na tabela: um goleiro sempre com o time da esquerda e o outro com o da direita. Dá para trocar em cada partida.</span></div>` : ''}
      </div>
      <label class="check-row"><input type="checkbox" id="lsTest"><span><b>Rodada de teste</b><small>Fica só neste celular: não aparece para a galera, não troca a rodada que já está lançada e não vai para as estatísticas.</small></span></label>
      <button class="btn primary block" style="margin-top:14px" id="lsGo">Começar</button>
      <button class="btn ghost block" style="margin-top:8px" id="lsNo">Cancelar</button>`, s => {
      bindDateHint(s, 'lsDate');
      s.addEventListener('click', ev => {
        const f = ev.target.closest('#lsFmt [data-f]'), o = ev.target.closest('#lsOrd [data-o]');
        if (f && !f.disabled) { $$('#lsFmt button', s).forEach(b => b.classList.toggle('on', b === f)); $('#lsTour', s).hidden = f.dataset.f !== 'tour'; }
        if (o) $$('#lsOrd button', s).forEach(b => b.classList.toggle('on', b === o));
      });
      $('#lsGo', s).onclick = () => {
        const date = $('#lsDate', s).value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Escolha a data da rodada', true); return; }
        const test = $('#lsTest', s).checked;
        const tour = $('#lsFmt .on', s)?.dataset.f === 'tour' ? { order: $('#lsOrd .on', s)?.dataset.o || 'fixa', gkL: $('#lsGkL', s)?.value || null, gkR: $('#lsGkR', s)?.value || null } : null;
        if (tour?.gkL && tour.gkL === tour.gkR) { toast('Escolha goleiros diferentes para cada lado', true); return; }
        closeSheet(); res({ date, test, tour });
      };
      $('#lsNo', s).onclick = () => { closeSheet(); res(null); };
      $('.sheet-x', sheetRoot).addEventListener('click', () => res(null), { once: true });
      $('.sheet-bg', sheetRoot).addEventListener('click', () => res(null), { once: true });
    });
  });
}

async function liveFinish() {
  const l = L.loadLive(); if (!l) return;
  if (l.match && (l.match.events.length || L.elapsed(l.match) > 0)) { toast('Encerre a partida em andamento primeiro', true); return; }
  if (!l.history.length) {
    const ok = await confirmSheet('Encerrar sem partidas?', 'Nenhuma partida foi jogada. A noite será descartada sem lançar rodada.', 'Descartar noite');
    if (ok) { L.saveLive(null); keepAwake(false); location.hash = '#/inicio'; }
    return;
  }
  const posOf = pid => playerById(pid)?.pos || 'L';
  const { entries } = L.nightEntries(l, posOf);
  const st = L.standings(l), top = st[0];
  const TI = l.tour ? L.tourInfo(l) : null;
  const champs = TI ? (TI.champion != null ? l.teams[TI.champion].name : '') : top && top.pts > 0 ? st.filter(t => t.pts === top.pts && t.sg === top.sg && t.gf === top.gf).map(t => l.teams[t.i].name).join(' e ') : '';
  // rodada de teste: mostra o resultado e descarta, sem tocar no banco
  if (l.test) {
    const ok = await confirmSheet('Encerrar o teste?', `${l.history.length} ${l.history.length === 1 ? 'partida' : 'partidas'}${champs ? `, campeão ${esc(champs)}` : ''}. Como é teste, nada vai para as estatísticas e a rodada que já está lançada continua igual.`, 'Encerrar teste', false);
    if (!ok) return;
    L.saveLive(null); keepAwake(false); toast('Teste encerrado. Nada foi lançado.'); location.hash = '#/inicio';
    return;
  }
  const date = await new Promise(res => {
    const body = () => {
      const d = $('#lfDate', sheetRoot)?.value || l.date;
      const ex = store.rounds.find(r => r.date === d && !r.summary);
      return ex ? '<p class="warn" style="margin-top:8px">Já existe uma rodada nessa data. Ela será substituída, e a versão de agora fica guardada como cópia em Ajustes.</p>' : '';
    };
    openSheet(`<h2>Encerrar a noite e lançar a rodada?</h2>
      <p class="muted" style="margin-bottom:12px">${l.history.length} partidas. ${champs ? `Campeão: ${esc(champs)}${TI ? ' do torneio' : ` (${top.pts} pontos)`}. ` : TI ? '<b>O torneio ainda não teve a final.</b> ' : ''}Gols, assistências, cartões, vitórias, empates, derrotas e os números dos goleiros vão para a rodada desta data:</p>
      ${dateFieldHTML('lfDate', l.date)}<div id="lfWarn"></div>
      <button class="btn primary block" style="margin-top:12px" id="lfGo">Lançar rodada</button>
      <button class="btn ghost block" style="margin-top:8px" id="lfNo">Voltar</button>`, s => {
      bindDateHint(s, 'lfDate');
      $('#lfWarn', s).innerHTML = body();
      $('#lfDate', s).addEventListener('change', () => { $('#lfWarn', s).innerHTML = body(); });
      $('#lfGo', s).onclick = () => { const d = $('#lfDate', s).value; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { toast('Escolha a data da rodada', true); return; } closeSheet(); res(d); };
      $('#lfNo', s).onclick = () => { closeSheet(); res(null); };
      $('.sheet-x', sheetRoot).addEventListener('click', () => res(null), { once: true });
      $('.sheet-bg', sheetRoot).addEventListener('click', () => res(null), { once: true });
    });
  });
  if (!date) return;
  if (date !== l.date) { l.date = date; L.saveLive(l); }
  try {
    const round = { date: l.date, entries, note: `Contada ao vivo: ${l.history.length} partidas.`, teams: l.teams.map(t => ({ name: t.name, ids: t.ids, ...(t.cap ? { cap: t.cap } : {}) })), gks: l.gks || [], matches: l.history.map(h => ({ a: h.a, b: h.b, ga: h.ga, gb: h.gb, gkA: h.gkA || null, gkB: h.gkB || null, ...(h.stage ? { stage: h.stage } : {}), ...(h.pen != null ? { pen: h.pen } : {}), gols: (h.events || []).filter(e => e.type === 'g').map(e => ({ s: e.team === h.a ? 0 : 1, pid: e.pid || null, ast: e.ast || null })) })), ...(l.tour ? { tour: true, note: `Torneio contado ao vivo: ${l.history.length} partidas.` } : {}) };
    const r = await store.saveRound(round, null, 'substituída ao vivo');
    L.saveLive(null); keepAwake(false);
    // avisa a galera que a rodada acabou (mostra o melhor time por 12 horas)
    state.liveShownFor = l.id;
    store.saveLive({ id: l.id, date: l.date, finishedAt: Date.now(), teams: l.teams, history: l.history.map(h => ({ a: h.a, b: h.b, ga: h.ga, gb: h.gb, winner: h.winner, n: h.n })), queue: [], gks: l.gks || [] })?.catch?.(() => {});
    state.liveShownFor = l.id;
    toast(r === 'queued' ? 'Rodada salva. Sincroniza quando a internet voltar.' : 'Rodada lançada');
    location.hash = '#/rodada/' + l.date;
  } catch (e) { toast(e.message, true); }
}

function liveEditTeams() {
  const l = L.loadLive(); if (!l) return;
  const all = store.players.filter(p => p.active !== false && p.pos !== 'G').sort((x, y) => dn(x).localeCompare(dn(y)));
  const where = {}; l.teams.forEach((t, i) => t.ids.forEach(id => { where[id] = i; }));
  const names = l.teams.map(t => t.name);
  openSheet(`<h2>Ajustar times</h2><p class="muted" style="margin:-6px 0 12px">Mude os nomes e toque no atleta para trocar de time. Quem chegou atrasado entra aqui.</p>
    <div class="field">${names.map((n, i) => `<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">${tDot(i)}<input class="input" data-tn="${i}" maxlength="24" value="${esc(n)}"></div>`).join('')}</div>
    <div id="ltBody"></div><button class="btn primary block" style="margin-top:14px" data-lt="save">Salvar times</button>`, s => {
    const draw = () => {
      $('#ltBody', s).innerHTML = [...l.teams.map((t, i) => i), -1].map(i => `<div class="group-title" style="display:flex;gap:8px;align-items:center">${i >= 0 ? tDot(i) + esc(names[i]) : 'Fora dos times'}</div>
        <div class="pick">${all.filter(p => (where[p.id] ?? -1) === i).map(p => `<button class="pk" data-lt="mv" data-id="${esc(p.id)}">${avatar(p, 's')}<span class="nm">${esc(dn(p))}</span></button>`).join('') || '<span class="hint">Ninguém</span>'}</div>`).join('');
    };
    draw();
    s.addEventListener('input', ev => { const i = ev.target.dataset?.tn; if (i != null) { names[+i] = ev.target.value; } });
    s.addEventListener('click', ev => {
      const b = ev.target.closest('[data-lt]'); if (!b) return;
      if (b.dataset.lt === 'mv') {
        const cur = where[b.dataset.id] ?? -1;
        const nxt = cur + 1 >= l.teams.length ? -1 : cur + 1;
        if (nxt === -1) delete where[b.dataset.id]; else where[b.dataset.id] = nxt;
        draw();
      }
      if (b.dataset.lt === 'save') {
        const l2 = L.loadLive(); if (!l2) return;
        l2.teams.forEach((t, i) => { t.ids = Object.keys(where).filter(id => where[id] === i); t.name = (names[i] || '').trim() || TEAM_NAMES[i]; });
        L.saveLive(l2); closeSheet(); render(); toast('Times ajustados');
      }
    });
  });
}

const drawGks = () => [...state.draw.sel].filter(id => { const p = playerById(id); return p && p.pos === 'G' && p.active !== false; });

// Montar/ajustar os times à mão (draft feito no WhatsApp):
// toca no atleta, escolhe o time dele na barra de baixo; "C" faz dele o capitão do time.
function manualTeamsSheet(fresh) {
  const d = state.draw;
  // todo o elenco de linha: quem foi marcado em "Quem vai jogar" aparece primeiro; dá para pôr qualquer um (quem chegou de última hora)
  const line = store.players.filter(p => p.pos !== 'G' && p.active !== false).sort((a, b) => dn(a).localeCompare(dn(b)));
  let n = d.n || 4;
  const where = {};
  let caps = {};
  if (!fresh && d.result) {
    d.result.forEach((t, i) => t.forEach(id => { where[id] = i; }));
    n = Math.max(n, d.result.length);
    Object.entries(d.caps || {}).forEach(([i, id]) => { if (where[id] === +i) caps[i] = id; });
  }
  let picked = null, q = '';
  const count = i => line.filter(p => where[p.id] === i).length;
  const capOf = id => where[id] != null && caps[where[id]] === id;
  const chip = p => `<button type="button" class="pk mt-pk ${picked === p.id ? 'sel' : ''} ${where[p.id] != null ? 'in' : ''}" data-mt="pick" data-id="${esc(p.id)}">${capOf(p.id) ? '<span class="cap on-av">C</span>' : ''}${avatar(p, 's')}<span class="nm">${esc(dn(p))}</span></button>`;
  const txtOn = i => lightTeam(i) ? 'color:var(--noite)' : 'color:#fff';

  openSheet(`<h2>${fresh ? 'Montar times à mão' : 'Ajustar times'}</h2>
    <p class="muted" style="margin:-6px 0 12px">Toque no atleta e depois no time dele. Na mesma barra, <b>C</b> marca o capitão. Goleiros ficam soltos.</p>
    <div class="seg" id="mtN" style="margin-bottom:12px">${[2, 3, 4, 5].map(k => `<button type="button" class="${k === n ? 'on' : ''}" data-mt="n" data-n="${k}">${k} times</button>`).join('')}</div>
    <input class="search" type="search" id="mtQ" placeholder="Buscar atleta" aria-label="Buscar atleta" autocomplete="off" style="margin-bottom:4px">
    <div id="mtBody"></div>
    <div class="mt-bar" id="mtBar" hidden></div>
    <button class="btn primary block" style="margin-top:14px" data-mt="save">Salvar times</button>
    <p class="hint" style="margin-top:8px">Salvar guarda os times neste celular. Depois toque em "Publicar para a galera". Dá para voltar e editar quantas vezes precisar.</p>`, s => {
    const body = $('#mtBody', s), bar = $('#mtBar', s);
    const draw = () => {
      const f = fold(q);
      const vis = p => !f || searchKey(p).includes(f);
      const sec = (title, ps, empty) => `<div class="group-title" style="display:flex;gap:8px;align-items:center">${title}</div>
        <div class="pick mt-pick">${ps.filter(vis).map(chip).join('') || `<span class="hint">${f && ps.length ? 'Ninguém com esse nome aqui' : empty}</span>`}</div>`;
      const teams = Array.from({ length: n }, (_, i) => {
        const ps = line.filter(p => where[p.id] === i), c = ps.length;
        const cap = caps[i] && where[caps[i]] === i ? playerById(caps[i]) : null;
        return sec(`${tDot(i)}${esc(dName(i))} <span class="small" style="color:${c === PER_TEAM ? '#3ccf8e' : c > PER_TEAM ? 'var(--sombrero-claro)' : 'var(--texto-3)'}">(${c}/${PER_TEAM})</span>${cap ? `<span class="small muted" style="margin-left:auto">capitão: ${esc(dn(cap))}</span>` : ''}`, ps, 'Ninguém ainda');
      }).join('');
      const marked = line.filter(p => where[p.id] == null && d.sel.has(p.id));
      const others = line.filter(p => where[p.id] == null && !d.sel.has(p.id));
      body.innerHTML = teams + sec('Marcados sem time', marked, 'Ninguém')
        + `<details class="mt-more" ${f ? 'open' : ''}><summary class="group-title">Outros do elenco (${others.length}) · toque para abrir</summary><div class="pick mt-pick">${others.filter(vis).map(chip).join('') || '<span class="hint">Ninguém</span>'}</div></details>`;
      // barra de ação do atleta escolhido
      const p = picked ? playerById(picked) : null;
      bar.hidden = !p;
      if (p) {
        const cur = where[p.id];
        bar.innerHTML = `<div class="mt-who">${avatar(p, 's')}<b>${esc(dn(p))}</b><span class="muted small">${cur != null ? 'está no ' + esc(dName(cur)) : 'sem time'}</span><button type="button" class="mt-x" data-mt="unpick" aria-label="Fechar">✕</button></div>
          <div class="mt-teams">${Array.from({ length: n }, (_, i) => `<button type="button" class="mt-team ${cur === i ? 'on' : ''}" style="background:${TEAM_COLORS[i % TEAM_COLORS.length]};${txtOn(i)}" data-mt="to" data-t="${i}"><b>${esc(dName(i))}</b><small>${count(i)}/${PER_TEAM}</small></button>`).join('')}</div>
          <div class="mt-acts"><button type="button" class="btn sm ${capOf(p.id) ? 'primary' : ''}" data-mt="cap" ${cur == null ? 'disabled' : ''}><span class="cap">C</span>${capOf(p.id) ? 'Capitão (tirar)' : 'Fazer capitão'}</button>
            <button type="button" class="btn sm ghost" data-mt="to" data-t="-1" ${cur == null ? 'disabled' : ''}>Tirar do time</button></div>`;
      }
    };
    draw();
    $('#mtQ', s).addEventListener('input', ev => { q = ev.target.value; draw(); });
    $('#mtQ', s).addEventListener('keydown', ev => {
      if (ev.key !== 'Enter') return;
      const f = fold(q); const hits = line.filter(p => searchKey(p).includes(f));
      if (f && hits.length === 1) { ev.preventDefault(); picked = hits[0].id; draw(); }
    });
    s.addEventListener('click', ev => {
      const b = ev.target.closest('[data-mt]'); if (!b || b.disabled) return;
      const x = b.dataset.mt;
      if (x === 'n') {
        n = +b.dataset.n;
        Object.keys(where).forEach(id => { if (where[id] >= n) delete where[id]; });
        Object.keys(caps).forEach(i => { if (+i >= n) delete caps[i]; });
        s.querySelectorAll('#mtN button').forEach(e => e.classList.toggle('on', e === b)); draw();
      }
      if (x === 'pick') { picked = picked === b.dataset.id ? null : b.dataset.id; draw(); }
      if (x === 'unpick') { picked = null; draw(); }
      if (x === 'to' && picked) {
        const t = +b.dataset.t, old = where[picked];
        if (old != null && caps[old] === picked && old !== t) delete caps[old];
        if (t < 0) delete where[picked]; else where[picked] = t;
        const who = dn(playerById(picked));
        picked = null;
        // depois de escolher pela busca, limpa o campo para o próximo nome
        if (q) { q = ''; $('#mtQ', s).value = ''; }
        draw(); toast(t < 0 ? `${who} ficou sem time` : `${who} → ${dName(t)}`);
      }
      if (x === 'cap' && picked && where[picked] != null) {
        const t = where[picked];
        if (caps[t] === picked) delete caps[t]; else caps[t] = picked;
        draw();
      }
      if (x === 'save') {
        const res = Array.from({ length: n }, (_, i) => line.filter(p => where[p.id] === i).map(p => p.id));
        if (res.filter(t => t.length).length < 2) { toast('Monte pelo menos 2 times', true); return; }
        // quem entrou num time passa a contar como marcado
        res.flat().forEach(id => d.sel.add(id));
        d.caps = Object.fromEntries(Object.entries(caps).filter(([i, id]) => res[+i]?.includes(id)));
        d.result = res; d.n = n; d.manual = true; d.out = line.filter(p => where[p.id] == null && d.sel.has(p.id)).map(p => p.id); d.animate = false; saveDraw(); closeSheet(); render();
        setTimeout(() => $('#drawResult')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      }
    });
  });
}

function drawShareText() {
  const d = state.draw;
  const lines = [`⚽ Capelota, times de ${C.fmtDate(C.isoDate(now()), { year: false })}`, ''];
  d.result.forEach((t, i) => {
    if (!t.length) return;
    lines.push(`${TEAM_EMOJI[i]} ${dName(i)}`);
    t.forEach(id => { const p = playerById(id); lines.push(`• ${dn(p)}${dCap(i) === id ? ' (C)' : ''}${p?.pos === 'G' ? ' (goleiro)' : ''}`); });
    lines.push('');
  });
  const gks = [...d.sel].map(playerById).filter(p => p && p.pos === 'G' && p.active !== false);
  if (gks.length) lines.push('🧤 Goleiros: ' + gks.map(dn).join(', '));
  return lines.join('\n').trim();
}

// ================= PRÊMIOS =================
const FORMATION = { 1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [2, 1, 2], 6: [3, 3], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3], 10: [4, 3, 3] };

function vPremios() {
  if (!state.awards) {
    const ms = C.monthsWithRounds(store.rounds);
    state.awards = ms[0] ? { ...ms[0] } : { y: thisY(), m: thisM() };
  }
  const { y, m } = state.awards;
  const A = C.monthAwards(store.rounds, store.players, y, m, store.settings);
  const T = A.totals;
  const isCur = y === thisY() && m === thisM();
  const nextOff = y > thisY() || isCur;
  const nav = `<div class="stepnav" style="margin:0 0 18px">
      <button aria-label="Mês anterior" data-act="aw-step" data-d="-1">${I.prev}</button>
      <div class="lbl">${C.MONTHS[m - 1]} ${y}</div>
      <button aria-label="Próximo mês" data-act="aw-step" data-d="1" ${nextOff ? 'disabled' : ''}>${I.next}</button></div>`;
  const head = `<div class="page-head"><div><h1>${store.isMaster ? 'Prêmios do mês' : 'Craque do mês'}</h1><p>Calculados sozinhos a partir das rodadas.${isCur ? ' O mês ainda está rolando.' : ''}</p></div></div>`;
  if (!A.rounds.length) return head + nav + `<div class="empty"><img src="icons/logo-256.png" alt=""><h3>Sem rodadas em ${C.MONTHS[m - 1].toLowerCase()}</h3><p>Os prêmios aparecem assim que a primeira rodada do mês for lançada.</p></div>` + yearList(y);

  const mvp = A.mvp; const tm = T[mvp.id];
  const M = store.isMaster;
  const craque = `<a href="#/atleta/${esc(mvp.id)}" class="craque">
      ${figurinha(mvp, { link: false })}
      <div><div class="k">Craque do mês</div><h2>${esc(dn(mvp))}</h2>
        <div class="pts">${tm.pts}<small> pts</small></div>
        <div class="line">${mvp.pos === 'G' ? `<span class="pill">${tm.cs} sem sofrer</span>` : `<span class="pill">${tm.g} gols</span><span class="pill">${tm.a} assist.</span>`}<span class="pill">${tm.p}/${A.nRounds} presenças</span></div>
      </div></a>`;
  const val = (list, k) => list.length ? T[list[0].id][k] : 0;
  const hls = `<div class="highlights sec">
    ${hlCard('Artilheiro do mês', I.ball, A.artilheiro, val(A.artilheiro, 'g'), 'gols')}
    ${hlCard('Garçom do mês', I.pass, A.garcom, val(A.garcom, 'a'), 'assist.')}
    ${A.paredao && T[A.paredao.id].mj ? hlCard('Melhor goleiro do mês', I.glove, [A.paredao], T[A.paredao.id].gc, T[A.paredao.id].gc === 1 ? 'gol sofrido' : 'gols sofridos') : hlCard('Melhor goleiro do mês', I.glove, A.paredao ? [A.paredao] : [], A.paredao ? T[A.paredao.id].cs : 0, 'sem sofrer')}
    <div class="hl"><div class="lbl">${I.trophy}Rodadas no mês</div><div class="val">${A.nRounds}</div>
      <div class="who" style="color:var(--texto-2);font-size:13.5px">${A.rounds.map(r => r.summary ? 'Resumo da planilha' : C.fmtDate(r.date, { year: false })).reverse().join(', ')}</div></div>
  </div>`;

  const line = A.time.line;
  const rows = FORMATION[line.length] || [line.length];
  let k = 0;
  const bdg = monthBadges(A);
  const spot = (p, gk) => `<a href="#/atleta/${esc(p.id)}" class="spot ${gk ? 'gk' : ''}"><span class="spot-av">${avatar(p)}${(bdg[p.id] || []).map((k, i) => `<span class="award a${i}" title="${AWARD_LABEL[k]}">${AWARD_SVG[k]}</span>`).join('')}</span><span class="nm">${esc(dn(p))}</span><span class="pt">${T[p.id].pts} pts</span></a>`;
  const pitch = `<div class="pitch" role="img" aria-label="Time ideal do mês">
    ${rows.map(n => `<div class="line">${line.slice(k, k += n).map(p => spot(p)).join('')}</div>`).join('')}
    ${A.time.gk ? `<div class="line">${spot(A.time.gk, true)}</div>` : ''}
  </div>`;

  if (!M) {
    return head + nav + craque + hls + `
    <section class="sec"><div class="sec-head"><h2>Time ideal</h2><span class="muted small">Os ${line.length} de linha${A.time.gk ? ' e o goleiro' : ''} com mais pontos</span></div>${pitch}
      <p class="legend-awards"><span>${AWARD_SVG.crown}Craque</span><span>${AWARD_SVG.boot}Artilheiro</span><span>${AWARD_SVG.hat}Garçom</span></p></section>
    ${yearList(y)}`;
  }
  return head + nav + craque + hls + `
    <section class="sec"><div class="sec-head"><h2>Time ideal</h2><span class="muted small">Os ${line.length} de linha${A.time.gk ? ' e o goleiro' : ''} com mais pontos</span></div>${pitch}
      <p class="legend-awards"><span>${AWARD_SVG.crown}Craque</span><span>${AWARD_SVG.boot}Artilheiro</span><span>${AWARD_SVG.hat}Garçom</span></p></section>
    <div class="btn-row sec"><button class="btn primary" data-act="share-month">${I.share}Compartilhar no Instagram</button></div>
    <p class="hint" style="margin-top:8px">Gera duas imagens, no tamanho do feed ou do story: o time ideal e os destaques do mês.</p>
    ${yearList(y)}`;
}

function yearList(y) {
  const ms = C.monthsWithRounds(store.rounds).filter(x => x.y === y);
  if (!ms.length) return '';
  return `<section class="sec"><div class="sec-head"><h2>Craques de ${y}</h2></div><div class="year-list">${ms.map(({ m }) => {
    const A = C.monthAwards(store.rounds, store.players, y, m, store.settings);
    return `<button class="yl" style="text-align:left;width:100%;color:inherit" data-act="aw-go" data-y="${y}" data-m="${m}"><span class="mo">${C.MONTHS[m - 1].slice(0, 3)}</span>
      <span class="who">Craque: <b>${esc(dn(A.mvp))}</b><br>Artilheiro: ${A.artilheiro.length ? A.artilheiro.map(p => esc(dn(p))).join(', ') + ` (${A.totals[A.artilheiro[0].id].g})` : '–'}</span></button>`;
  }).join('')}</div></section>`;
}

// ================= AJUSTES =================
function vAjustes() {
  const w = store.settings.weights;
  const M = store.isMaster;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const sc = store.settings.scoring || 'capelota';
  const wf = (k, l) => `<label>${l}<input type="number" inputmode="numeric" step="1" data-w="${k}" value="${w[k]}" ${M ? '' : 'disabled'}></label>`;
  const install = standalone ? '' : `<div class="panel"><h3>Colocar na tela inicial</h3>
      ${state.installPrompt ? `<p>Instale o Capelota como app, com ícone próprio.</p><button class="btn primary" data-act="install">Instalar app</button>`
        : isIOS ? `<p>No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".</p>`
        : `<p>No Chrome, abra o menu ⋮ e toque em "Instalar app" ou "Adicionar à tela inicial".</p>`}
    </div>`;
  if (!M) {
    return `<div class="page-head"><div><h1>Ajustes</h1></div></div>
    <div class="panel"><h3>Acesso da comissão</h3><p>Quem é da comissão entra com CPF e senha para lançar rodadas, sortear times e cuidar dos atletas.</p>
      <button class="btn primary" data-act="login">Entrar como master</button></div>
    ${install}
    <p class="hint" style="text-align:center;margin-top:22px">Capelota, terças às 19h.</p>`;
  }
  return `<div class="page-head"><div><h1>Ajustes</h1></div></div>
    <div class="panel"><h3>Acesso master</h3>
      ${M ? `<p>Você está como master${store.user?.name ? `: <b style="color:var(--texto)">${esc(store.user.name)}</b>` : ''}. Pode cadastrar atletas, lançar, editar e apagar rodadas.</p>
        <div class="group-title" style="margin-top:4px">Comissão</div>
        <div class="sheet-table" style="margin-bottom:12px">${store.commission.map(m => { const pl = playerById(m.playerId); return `<a class="st-row" href="${pl ? '#/atleta/' + esc(pl.id) : '#/ajustes'}">${avatar(pl || { id: m.name, name: m.name }, 's')}<span class="nm">${esc(m.name)}<small>${m.founder ? 'Fundador do site' : 'Membro da comissão' + (m.cpfEnd ? ', CPF ' + maskCpfEnd('000000' + m.cpfEnd) : '')}</small></span><span></span></a>`; }).join('')}</div>
        <p class="hint" style="margin-bottom:12px">Para dar acesso a mais alguém, abra o perfil do atleta, toque em Editar e ligue "Comissão".</p>
        <button class="btn" data-act="logout">Sair do acesso master</button>`
      : `<p>Todo mundo vê as estatísticas. Só masters (CPF e senha) podem cadastrar, editar e apagar.</p>
        <button class="btn primary" data-act="login">Entrar como master</button>`}
    </div>
    <div class="panel"><h3>Banco de dados</h3>
      ${store.mode === 'cloud'
        ? `<div class="status ok"><i></i><span>Banco compartilhado ligado. Todo mundo que abre o app vê os mesmos números, em tempo real.</span></div>`
        : `<div class="status"><i></i><span>Modo local: os dados ficam só neste aparelho. Para a galera toda acompanhar, ligue o banco compartilhado (passo a passo no README do projeto).</span></div>`}
      <p>${store.players.length} atletas e ${C.roundCount(store.rounds)} rodadas guardados${store.usingSeed ? ', vindos da planilha oficial publicada com o app' : ''}.</p>
      ${M ? `<button class="btn" data-act="load-seed">Atualizar estatísticas pela planilha</button>` : ''}
    </div>
    <div class="panel"><h3>Rodadas guardadas</h3>
      ${store.misplacedRounds.length ? `<div class="status"><i></i><span>${store.misplacedRounds.length === 1 ? 'Uma rodada está' : store.misplacedRounds.length + ' rodadas estão'} guardada${store.misplacedRounds.length === 1 ? '' : 's'} com a data trocada: ${store.misplacedRounds.map(r => `a de <b>${C.fmtDate(r.date)}</b> está no lugar de ${C.fmtDate(r.id)}`).join('; ')}. A próxima rodada lançada em ${store.misplacedRounds.map(r => C.fmtDate(r.id, { year: false })).join(', ')} apagaria esses números.</span></div>
        <button class="btn primary" data-act="fix-ids" style="margin-bottom:12px">Corrigir a data das rodadas</button>` : ''}
      <p>Toda rodada substituída ou apagada fica guardada como cópia. Se algo sumir, dá para trazer de volta.</p>
      <button class="btn" data-act="bkp-list">Ver cópias guardadas</button>
    </div>
    <div class="panel"><h3>Planilha de estatísticas</h3>
      <p>Baixa um Excel no mesmo formato da planilha da Capelota: uma aba por ano, o mês atual e uma aba por mês, mais as rodadas e os atletas, com tudo que está no app agora.</p>
      <button class="btn primary" data-act="export-xlsx">Exportar planilha (.xlsx)</button>
    </div>
    <div class="panel"><h3>Backup</h3>
      <p>Baixe um arquivo com todos os atletas, fotos e rodadas. Para restaurar, escolha um backup baixado antes: ele substitui os dados atuais.</p>
      <div class="btn-row">
        <button class="btn" data-act="backup">Baixar backup</button>
        <button class="btn ${M ? '' : 'ghost'}" data-act="restore" ${M ? '' : 'disabled'}>Restaurar backup</button>
      </div>
      ${M ? '' : '<p class="hint" style="margin:10px 0 0">Restaurar é só para masters.</p>'}
    </div>
    <div class="panel"><h3>Pontuação e time ideal</h3>
      <p>Os pontos decidem o craque, o ranking geral e o time ideal do mês.</p>
      <div class="seg" style="margin-bottom:12px">
        <button class="${sc === 'capelota' ? 'on' : ''}" data-act="scoring" data-v="capelota" ${M ? '' : 'disabled'}>Fórmula da planilha</button>
        <button class="${sc === 'pesos' ? 'on' : ''}" data-act="scoring" data-v="pesos" ${M ? '' : 'disabled'}>Pesos simples</button>
      </div>
      <p class="hint" style="margin-bottom:12px">${pointsHint()}</p>
      <div class="weights" ${sc === 'capelota' ? 'hidden' : ''}>
        ${wf('goal', 'Gol')}${wf('assist', 'Assistência')}${wf('win', 'Vitória')}${wf('draw', 'Empate')}
        ${wf('title', 'Título')}${wf('presence', 'Presença')}${wf('yellow', 'Amarelo')}${wf('red', 'Vermelho')}
        ${wf('cleanSheet', 'Sem sofrer gol')}
        <label>Linha no time ideal<input type="number" inputmode="numeric" min="1" max="10" data-per value="${store.settings.perTeam}" ${M ? '' : 'disabled'}></label>
      </div>
      <div class="weights" ${sc === 'capelota' ? '' : 'hidden'}><label>Linha no time ideal<input type="number" inputmode="numeric" min="1" max="10" data-per2 value="${store.settings.perTeam}" ${M ? '' : 'disabled'}></label></div>
      ${M ? '<button class="btn primary block" style="margin-top:14px" data-act="save-weights">Salvar pontuação</button>' : ''}
    </div>
    ${standalone ? '' : `<div class="panel"><h3>Colocar na tela inicial</h3>
      ${state.installPrompt ? `<p>Instale o Capelota como app, com ícone próprio.</p><button class="btn primary" data-act="install">Instalar app</button>`
        : isIOS ? `<p>No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".</p>`
        : `<p>No Chrome, abra o menu ⋮ e toque em "Instalar app" ou "Adicionar à tela inicial".</p>`}
    </div>`}
    <p class="hint" style="text-align:center;margin-top:22px">Capelota, terças às 19h. Versão 69.</p>`;
}

// ================= EDITOR DE RODADA =================
function newEditor(date, teams) {
  const ex = store.rounds.find(r => r.date === date && !r.summary);
  if (ex && !teams) {
    return { date, origId: ex.id, entries: JSON.parse(JSON.stringify(ex.entries || {})), teams: ex.teams ? JSON.parse(JSON.stringify(ex.teams)) : null, note: ex.note || '' };
  }
  // vindo do sorteio: rodada nova só com os sorteados presentes (se a data já existir, o salvar avisa)
  const entries = {};
  (teams || []).forEach(t => t.ids.forEach(id => { entries[id] = { p: 1 }; }));
  return { date, origId: null, entries, teams: teams || null, note: '' };
}

function defaultRoundDate() { return officialRoundDate(); }

function edEntry(pid) { return state.editor.entries[pid] || (state.editor.entries[pid] = { p: 0 }); }

function stepper(pid, f, label, v, html) {
  return `<div class="st"><span class="l">${html || label}</span><div class="c">
    <button data-act="ed-step" data-pid="${esc(pid)}" data-f="${f}" data-d="-1" aria-label="Menos ${label}">−</button>
    <b id="v-${esc(pid)}-${f}">${v || 0}</b>
    <button data-act="ed-step" data-pid="${esc(pid)}" data-f="${f}" data-d="1" aria-label="Mais ${label}">+</button></div></div>`;
}

function edPlayer(p) {
  const e = state.editor.entries[p.id] || { p: 0 };
  const on = !!e.p;
  const isG = p.pos === 'G';
  const S = state.editor.summary;
  const stats = !on ? '' : S
    ? (isG
      ? `<div class="pe-stats">${stepper(p.id, 'p', 'Presenças', e.p, 'Presenças')}${stepper(p.id, 'g', 'Gols', e.g)}${stepper(p.id, 'a', 'Assist.', e.a)}${stepper(p.id, 'cs', 'Sem sofrer', e.cs)}</div>`
      : `<div class="pe-stats">
        ${stepper(p.id, 'p', 'Presenças', e.p, 'Pres.')}${stepper(p.id, 'g', 'Gols', e.g)}${stepper(p.id, 'a', 'Assist.', e.a)}${stepper(p.id, 't', 'Títulos', e.t)}
        ${stepper(p.id, 'w', 'Vitórias', e.w)}${stepper(p.id, 'd', 'Empates', e.d)}${stepper(p.id, 'l', 'Derrotas', e.l)}${stepper(p.id, 'y', 'cartão amarelo', e.y, '<span class="card-y"></span>Amar.')}
        ${stepper(p.id, 'r', 'cartão vermelho', e.r, '<span class="card-r"></span>Verm.')}</div>`)
    : isG
    ? `<div class="pe-stats gk">${stepper(p.id, 'g', 'Gols', e.g)}${stepper(p.id, 'a', 'Assist.', e.a)}${stepper(p.id, 'cs', 'Sem sofrer', e.cs)}</div>`
    : `<div class="pe-stats">
        ${stepper(p.id, 'g', 'Gols', e.g)}${stepper(p.id, 'a', 'Assist.', e.a)}
        ${stepper(p.id, 'y', 'cartão amarelo', e.y, '<span class="card-y"></span>Amar.')}${stepper(p.id, 'r', 'cartão vermelho', e.r, '<span class="card-r"></span>Verm.')}
        ${stepper(p.id, 'w', 'Vitórias', e.w)}${stepper(p.id, 'd', 'Empates', e.d)}${stepper(p.id, 'l', 'Derrotas', e.l)}
        <button class="st title ${e.t ? 'on' : ''}" data-act="ed-title" data-pid="${esc(p.id)}" aria-pressed="${!!e.t}">${I.trophy.replace('class="ico"', '')}<span class="l">${e.t ? 'Campeão' : 'Título?'}</span></button>
      </div>`;
  return `<div class="pe ${on ? 'on' : ''}" id="pe-${esc(p.id)}">
    <button class="pe-head" data-act="ed-toggle" data-pid="${esc(p.id)}" aria-pressed="${on}">${avatar(p)}
      <span class="nm">${esc(dn(p))}<small>${flag(p)} ${isG ? 'Goleiro' : 'Linha'}${on ? '' : ', toque para marcar presença'}</small></span>
      <span class="check">${I.check}</span></button>
    ${stats}</div>`;
}

function teamResBox(i) {
  const ed = state.editor; const t = ed.teams[i];
  const fid = t.ids.find(id => ed.entries[id]?.p && playerById(id)?.pos !== 'G');
  const first = fid ? ed.entries[fid] : {};
  const tv = f => first[f] || 0;
  return `<div class="team-res">
    ${['w', 'd', 'l'].map(f => `<div class="st"><span class="l">${{ w: 'Vitórias', d: 'Empates', l: 'Derrotas' }[f]}</span><div class="c">
      <button data-act="ed-team" data-i="${i}" data-f="${f}" data-d="-1" aria-label="Menos">−</button><b>${tv(f)}</b>
      <button data-act="ed-team" data-i="${i}" data-f="${f}" data-d="1" aria-label="Mais">+</button></div></div>`).join('')}
    <button class="st title ${tv('t') ? 'on' : ''}" data-act="ed-team-title" data-i="${i}">${I.trophy.replace('class="ico"', '')}<span class="l">${tv('t') ? 'Campeão' : 'Título?'}</span></button>
  </div>`;
}

function vLancar(date) {
  if (!store.isMaster) {
    return `<a class="back" href="#/inicio">${I.back}Início</a><div class="empty"><h3>Só masters lançam rodadas</h3><p>Entre com CPF e senha de master para continuar.</p><button class="btn primary" data-act="login">Entrar como master</button></div>`;
  }
  let sumRound = date ? store.rounds.find(r => r.id === date && r.summary) : null;
  // resumo novo para um mês sem dados (ex.: #/lancar/resumo-2026-03)
  const mNew = !sumRound && date && /^resumo-(\d{4})-(\d{2})$/.exec(date);
  if (mNew) {
    const yy = +mNew[1], mm = +mNew[2];
    let tues = 0; for (let d = 1; d <= new Date(yy, mm, 0).getDate(); d++) if (new Date(yy, mm - 1, d).getDay() === 2) tues++;
    sumRound = { id: date, date: `${mNew[1]}-${mNew[2]}-01`, summary: true, rounds: tues, entries: {}, note: '' };
  }
  if (sumRound) {
    if (!state.editor || state.editor.origId !== sumRound.id) {
      state.editor = { summary: true, origId: sumRound.id, date: sumRound.date, rounds: sumRound.rounds || 1, entries: JSON.parse(JSON.stringify(sumRound.entries || {})), teams: null, note: sumRound.note || '' };
    }
    return vLancarSummary();
  }
  if (!state.editor || (date && state.editor.date !== date && state.editor.origId !== date)) state.editor = newEditor(date || defaultRoundDate());
  const ed = state.editor;
  view.classList.add('has-savebar');
  const byName = (a, b) => dn(a).localeCompare(dn(b));
  const involved = new Set(Object.keys(ed.entries).filter(id => ed.entries[id].p));
  const pool = store.players.filter(p => p.active !== false || involved.has(p.id));
  let body;
  if (ed.teams && ed.teams.length) {
    const inTeam = new Set(ed.teams.flatMap(t => t.ids));
    body = ed.teams.map((t, i) => `<div class="team-box"><div class="tb-head"><span class="dot" style="background:${TEAM_COLORS[i % TEAM_COLORS.length]}"></span><h3>${esc(t.name || TEAM_NAMES[i])}</h3><span class="hint">${t.cap && playerById(t.cap) ? `<span class="cap">C</span>${esc(dn(playerById(t.cap)))} · ` : ''}vale para o time todo</span></div>
      ${teamResBox(i)}
      ${t.ids.map(playerById).filter(Boolean).map(edPlayer).join('')}</div>`).join('')
      + `<div class="group-title">Outros atletas</div>` + pool.filter(p => !inTeam.has(p.id)).sort(byName).map(edPlayer).join('');
  } else {
    const gk = pool.filter(p => p.pos === 'G').sort(byName), ln = pool.filter(p => p.pos !== 'G').sort(byName);
    body = (ln.length ? `<div class="group-title">Linha</div>${ln.map(edPlayer).join('')}` : '') + (gk.length ? `<div class="group-title">Goleiros</div>${gk.map(edPlayer).join('')}` : '');
  }
  const exists = store.rounds.find(r => r.date === ed.date && !r.summary);
  return `<a class="back" href="#/inicio">${I.back}Início</a>
    <div class="page-head"><div><h1>${ed.origId ? 'Editar rodada' : 'Lançar rodada'}</h1><p>Marque quem jogou e some os números de cada um.</p></div></div>
    <div class="field"><label for="edDate">Data oficial da rodada</label><input class="input" type="date" id="edDate" value="${ed.date}" data-input="ed-date">
      <span class="hint">O dia em que a pelada aconteceu, não o dia em que você lança.</span>
      ${exists && exists.id !== ed.origId ? `<span class="warn">Já existe uma rodada nessa data. Salvar vai substituir (a versão de agora fica guardada como cópia em Ajustes).</span>` : ''}</div>
    ${pool.length ? body : `<div class="empty"><p>Cadastre os atletas antes de lançar a rodada.</p><a class="btn primary" href="#/atletas">Ir para Atletas</a></div>`}
    <div class="field" style="margin-top:18px"><label for="edNote">Observação (opcional)</label><textarea class="input" id="edNote" data-input="ed-note" placeholder="Ex.: chuva, jogo até 22h, golaço do Fulano">${esc(ed.note)}</textarea></div>
    ${ed.origId ? `<button class="btn danger block" data-act="round-del" data-date="${ed.origId}">Apagar esta rodada</button>` : ''}
    <div class="savebar"><span class="sum" id="edSum">${edSummary()}</span><button class="btn primary" data-act="ed-save">Salvar rodada</button></div>`;
}

function vLancarSummary() {
  const ed = state.editor;
  view.classList.add('has-savebar');
  const mi = +ed.date.slice(5, 7) - 1;
  const byName = (a, b) => dn(a).localeCompare(dn(b));
  const involved = new Set(Object.keys(ed.entries).filter(id => ed.entries[id].p));
  const pool = store.players.filter(p => p.active !== false || involved.has(p.id));
  const on = pool.filter(p => involved.has(p.id)).sort(byName), off = pool.filter(p => !involved.has(p.id)).sort(byName);
  return `<a class="back" href="#/rodada/${esc(ed.origId)}">${I.back}Voltar</a>
    <div class="page-head"><div><h1>Editar ${C.MONTHS[mi].toLowerCase()}</h1><p>Resumo do mês: os números de cada atleta somados no mês inteiro.</p></div></div>
    <div class="team-res" style="grid-template-columns:1fr;max-width:220px;margin-bottom:16px"><div class="st"><span class="l">Rodadas no mês</span><div class="c">
      <button data-act="ed-rounds" data-d="-1" aria-label="Menos rodadas">−</button><b id="edRounds">${ed.rounds}</b>
      <button data-act="ed-rounds" data-d="1" aria-label="Mais rodadas">+</button></div></div></div>
    <div class="group-title">Jogaram no mês</div>${on.map(edPlayer).join('') || '<p class="hint">Ninguém marcado.</p>'}
    <div class="group-title">Outros atletas</div>${off.map(edPlayer).join('')}
    <div class="savebar"><span class="sum" id="edSum">${edSummary()}</span><button class="btn primary" data-act="ed-save">Salvar mês</button></div>`;
}

function edSummary() {
  const es = Object.values(state.editor.entries).filter(e => e.p);
  return `<b>${es.length}</b> presentes<br><b>${es.reduce((s, e) => s + (e.g || 0), 0)}</b> gols`;
}
function refreshPlayer(pid) {
  const p = playerById(pid); const el = $(`#pe-${CSS.escape(pid)}`);
  if (p && el) el.outerHTML = edPlayer(p);
  const s = $('#edSum'); if (s) s.innerHTML = edSummary();
}

// ================= FOLHAS (bottom sheets) =================
function openSheet(html, onMount) {
  sheetRoot.innerHTML = `<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><button class="sheet-x" aria-label="Fechar" data-act="sheet-close">✕</button>${html}</div>`;
  setTimeout(loadThumbs, 0);
  sheetRoot.hidden = false;
  document.body.style.overflow = 'hidden';
  if (onMount) onMount($('.sheet', sheetRoot));
  const f = $('.sheet [autofocus]', sheetRoot); if (f) setTimeout(() => f.focus(), 60);
}
function closeSheet() { sheetRoot.hidden = true; sheetRoot.innerHTML = ''; document.body.style.overflow = ''; }

function confirmSheet(title, text, okLabel = 'Confirmar', danger = true) {
  return new Promise(res => {
    openSheet(`<h2>${esc(title)}</h2><p class="muted" style="margin-bottom:18px">${text}</p>
      <div class="btn-row"><button class="btn" id="cfNo">Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" id="cfOk">${esc(okLabel)}</button></div>`, s => {
      $('#cfNo', s).onclick = () => { closeSheet(); res(false); };
      $('#cfOk', s).onclick = () => { closeSheet(); res(true); };
    });
  });
}

// Pede a senha do master logado; roda a ação e mostra o erro ali mesmo se a senha estiver errada
function passwordSheet(title, action) {
  return new Promise(res => {
    openSheet(`<h2>${esc(title)}</h2><p class="muted" style="margin-bottom:14px">Confirme com a sua senha de master.</p>
      <form id="cpForm"><div class="field"><label for="cpPass">Sua senha</label><input class="input" id="cpPass" type="password" autocomplete="current-password" required autofocus></div>
      <p class="warn" id="cpErr" hidden></p>
      <button class="btn primary block" type="submit" id="cpOk">Confirmar e salvar</button>
      <button class="btn ghost block" type="button" id="cpNo" style="margin-top:8px">Cancelar</button></form>`, s => {
      $('#cpNo', s).onclick = () => { closeSheet(); res(false); };
      $('.sheet-bg', sheetRoot).dataset.act = '';
      $('.sheet-bg', sheetRoot).onclick = () => { closeSheet(); res(false); };
      $('#cpForm', s).addEventListener('submit', async ev => {
        ev.preventDefault();
        const btn = $('#cpOk', s), err = $('#cpErr', s);
        btn.disabled = true; btn.textContent = 'Conferindo…'; err.hidden = true;
        try { await action($('#cpPass', s).value); closeSheet(); res(true); }
        catch (e) { err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = 'Confirmar e salvar'; }
      });
    });
  });
}

// Cópias de rodadas substituídas ou apagadas, com opção de trazer de volta
async function roundBackupsSheet() {
  openSheet(`<h2>Cópias guardadas</h2><div id="bkBody"><p class="hint">Carregando…</p></div>`);
  let list = [];
  try { list = await store.listRoundBackups(); }
  catch (e) { const b = $('#bkBody'); if (b) b.innerHTML = `<p class="warn">Não consegui ler as cópias: ${esc(e.message)}</p>`; return; }
  const box = $('#bkBody'); if (!box) return;
  if (!list.length) { box.innerHTML = '<p class="hint">Nenhuma cópia ainda. Elas aparecem aqui quando uma rodada é substituída ou apagada.</p>'; return; }
  const when = t => { const d = new Date(t); return `${C.fmtDate(C.isoDate(d), { year: false })} às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const info = b => { try { const r = JSON.parse(b.json); const es = Object.values(r.entries || {}).filter(e => e.p); return `${es.length} atletas, ${es.reduce((a, e) => a + (e.g || 0), 0)} gols`; } catch (e) { return ''; } };
  box.innerHTML = `<p class="muted" style="margin:-6px 0 12px">Da mais nova para a mais antiga. Restaurar troca a rodada daquela data por esta cópia (e guarda a de agora).</p>
    <div class="sheet-table">${list.slice(0, 60).map((b, i) => `<div class="st-row"><span class="nm">${b.summary ? 'Resumo de ' + esc(C.MONTHS[+b.date.slice(5, 7) - 1].toLowerCase()) : 'Rodada de ' + C.fmtDate(b.date)}${b.roundId !== b.date && !b.summary ? ` <small>(guardada como ${esc(b.roundId)})</small>` : ''}<small>${esc(b.reason || '')} em ${when(b.at)}${b.by ? ' por ' + esc(b.by) : ''} · ${info(b)}</small></span><span class="line"><button class="btn sm" data-bk="${i}">Restaurar</button></span></div>`).join('')}</div>`;
  box.addEventListener('click', async ev => {
    const btn = ev.target.closest('[data-bk]'); if (!btn) return;
    const b = list[+btn.dataset.bk];
    const label = b.summary ? 'o resumo de ' + C.MONTHS[+b.date.slice(5, 7) - 1].toLowerCase() : 'a rodada de ' + C.fmtDate(b.date);
    const ok = await confirmSheet('Restaurar esta cópia?', `Volta ${label} como estava em ${when(b.at)}. A versão de agora fica guardada como cópia.`, 'Restaurar', false);
    if (!ok) return;
    try { await store.restoreRoundBackup(b); toast('Cópia restaurada'); } catch (e) { toast(e.message, true); }
  });
}

// ---------- partidas da noite ----------
// Lista das partidas de uma rodada contada ao vivo, na ordem em que aconteceram
// Rodada com as partidas da noite: se ela foi gravada sem a lista de partidas,
// usa a noite ao vivo encerrada da mesma data (que fica no banco por 12 horas)
function roundWithMatches(r) {
  if (!r || r.summary) return r;
  const okM = r.matches?.length, okT = r.teams?.length;
  if (okM && okT) return r;
  const l = store.live;
  if (!l?.finishedAt || l.date !== r.date || !l.history?.length) return r;
  return { ...r,
    teams: okT ? r.teams : l.teams.map(t => ({ name: t.name, ids: [...t.ids], ...(t.cap ? { cap: t.cap } : {}) })),
    matches: okM ? r.matches : l.history.map(h => ({ a: h.a, b: h.b, ga: h.ga, gb: h.gb, gkA: h.gkA || null, gkB: h.gkB || null, gols: (h.events || []).filter(e => e.type === 'g').map(e => ({ s: e.team === h.a ? 0 : 1, pid: e.pid || null, ast: e.ast || null })) })) };
}
function roundMatchesHTML(r0) {
  const r = roundWithMatches(r0);
  const ms = r?.matches || [];
  if (!ms.length || !r.teams?.length) return '';
  const ed = store.isMaster && state.matchEdit?.rid === r.id ? state.matchEdit : null;
  const nm = i => esc(r.teams[i]?.name || TEAM_NAMES[i]);
  const gk = id => { const p = id && playerById(id); return p ? esc(dn(p)) : ''; };
  const scorers = (m, side) => {
    const c = {}; (m.gols || []).filter(g => g.s === side && g.pid).forEach(g => { c[g.pid] = (c[g.pid] || 0) + 1; });
    return Object.entries(c).map(([id, n]) => esc(dn(playerById(id))) + (n > 1 ? ' ' + n : '')).join(', ');
  };
  const sel = (k, side, cur, other) => `<select class="input mt-sel" data-input="mt-edit" data-k="${k}" data-side="${side}" aria-label="Time do lado ${side === 'a' ? 'esquerdo' : 'direito'}">${r.teams.map((t, i) => `<option value="${i}" ${i === cur ? 'selected' : ''} ${i === other ? 'disabled' : ''}>${nm(i)}</option>`).join('')}</select>`;
  const rows = ms.map((m0, k) => {
    const m = ed ? { ...m0, ...ed.draft[k] } : m0;
    const changed = ed && (m.a !== m0.a || m.b !== m0.b);
    if (ed) return `<div class="mt-row ${changed ? 'chg' : ''}"><span class="mt-n">${k + 1}ª</span><div class="mt-main">
        <div class="mt-line">${tDot(m.a)}${sel(k, 'a', m.a, m.b)}<b class="mt-sc">${m.ga}</b></div>
        <div class="mt-line">${tDot(m.b)}${sel(k, 'b', m.b, m.a)}<b class="mt-sc">${m.gb}</b></div>
        ${changed ? `<small>Antes: ${nm(m0.a)} ${m0.ga} × ${m0.gb} ${nm(m0.b)}</small>` : ''}</div></div>`;
    const res = (m.stage ? L.STAGE_NAME[m.stage] + ' · ' : '') + (m.ga > m.gb ? `${nm(m.a)} venceu` : m.gb > m.ga ? `${nm(m.b)} venceu` : m.pen != null && r.teams[m.pen] ? `Empate, ${nm(m.pen)} nos pênaltis` : 'Empate');
    const sa = scorers(m, 0), sb = scorers(m, 1);
    const gks = [gk(m.gkA), gk(m.gkB)];
    return `<div class="mt-row">
      <span class="mt-n">${k + 1}ª</span>
      <div class="mt-main">
        <div class="mt-line ${m.ga > m.gb ? 'win' : ''}">${tDot(m.a)}<span class="mt-t">${nm(m.a)}</span><b class="mt-sc">${m.ga}</b></div>
        <div class="mt-line ${m.gb > m.ga ? 'win' : ''}">${tDot(m.b)}<span class="mt-t">${nm(m.b)}</span><b class="mt-sc">${m.gb}</b></div>
        <small>${res}${gks[0] || gks[1] ? ` · no gol: ${gks[0] || '?'} e ${gks[1] || '?'}` : ''}</small>
        ${sa || sb ? `<small>⚽ ${[sa && nm(m.a) + ': ' + sa, sb && nm(m.b) + ': ' + sb].filter(Boolean).join(' · ')}</small>` : ''}
      </div>
    </div>`;
  }).join('');
  const nChg = ed ? ms.filter((m0, k) => ed.draft[k].a !== m0.a || ed.draft[k].b !== m0.b).length : 0;
  const head = `<div class="sec-head"><h2>Partidas da noite</h2>${store.isMaster && !ed ? `<button class="btn sm" data-act="mt-edit-on" data-r="${esc(r.id)}">✏ Editar partidas</button>` : `<span class="muted small">${ms.length} ${ms.length === 1 ? 'partida' : 'partidas'}</span>`}</div>`;
  const tip = ed ? `<p class="hint" style="margin-bottom:10px">Escolha quem jogou de cada lado. O placar e os gols de cada atleta ficam iguais; vitórias, empates, derrotas e o campeão da noite são refeitos ao salvar.</p>` : '';
  const foot = ed ? `<div class="mt-save"><button class="btn ghost" data-act="mt-edit-off">Cancelar</button><button class="btn primary" data-act="mt-edit-save" ${nChg ? '' : 'disabled'}>Salvar${nChg ? ` (${nChg} ${nChg === 1 ? 'partida' : 'partidas'})` : ''}</button></div>` : '';
  return `<section class="sec" id="mtSec">${head}${tip}<div class="mt-list">${rows}</div>${foot}</section>`;
}
// redesenha a lista de partidas onde ela estiver (página da rodada ou janela de rodada encerrada)
function redrawMatches(full = false, rid = state.matchEdit?.rid) {
  const sec = document.getElementById('mtSec'), r = rid && roundById(rid);
  if (!full && sec && r) { sec.outerHTML = roundMatchesHTML(r); return; }
  if (document.getElementById('lvDone')) { const box = sheetRoot.querySelector('.sheet'); const t = box?.scrollTop || 0; openLiveViewer(); const nb = sheetRoot.querySelector('.sheet'); if (nb) nb.scrollTop = t; return; }
  const y = window.scrollY; render(); window.scrollTo(0, y);
}

// Resultado de cada atleta de linha numa lista de partidas (pelo elenco dos times)
function matchResults(teams, matches) {
  const R = {};
  const add = (ti, gf, gc) => (teams[ti]?.ids || []).forEach(pid => {
    if (playerById(pid)?.pos === 'G') return;
    const k = gf > gc ? 'w' : gf === gc ? 'd' : 'l';
    R[pid] = R[pid] || { w: 0, d: 0, l: 0 }; R[pid][k]++;
  });
  matches.forEach(m => { add(m.a, m.ga, m.gb); add(m.b, m.gb, m.ga); });
  return R;
}
// Times campeões da noite (mesma regra do encerramento: pontos, saldo, gols feitos)
function champTeams(teams, matches) {
  // torneio: campeão é quem venceu a final
  const fin = matches.find(m => m.stage === 'f');
  if (fin) { const w = L.winnerOf({ winner: fin.ga > fin.gb ? fin.a : fin.gb > fin.ga ? fin.b : null, pen: fin.pen }); return new Set(w != null ? [w] : []); }
  if (matches.some(m => m.stage)) return new Set();
  const st = L.standings({ teams, history: matches }), top = st[0];
  if (!top || top.pts <= 0) return new Set();
  return new Set(st.filter(t => t.pts === top.pts && t.sg === top.sg && t.gf === top.gf).map(t => t.i));
}
// Troca os times de uma partida mantendo o placar de cada lado e acerta V/E/D e título dos atletas
function fixRoundMatch(r, k, na, nb) {
  const old = r.matches;
  const m = old[k];
  const neu = old.map((x, i) => i === k ? { ...x, a: na, b: nb } : x);
  const before = matchResults(r.teams, old), after = matchResults(r.teams, neu);
  const entries = JSON.parse(JSON.stringify(r.entries || {}));
  const bump = (pid, f, v) => {
    if (!v) return;
    const e = entries[pid] || (entries[pid] = { p: 1 });
    e[f] = Math.max(0, (e[f] || 0) + v);
    if (!e[f]) delete e[f];
  };
  new Set([...Object.keys(before), ...Object.keys(after)]).forEach(pid => ['w', 'd', 'l'].forEach(f => bump(pid, f, (after[pid]?.[f] || 0) - (before[pid]?.[f] || 0))));
  const cb = champTeams(r.teams, old), ca = champTeams(r.teams, neu);
  r.teams.forEach((t, ti) => {
    const d = (ca.has(ti) ? 1 : 0) - (cb.has(ti) ? 1 : 0);
    if (d) t.ids.forEach(pid => { if (playerById(pid)?.pos !== 'G' && entries[pid]) bump(pid, 't', d); });
  });
  const { id, updatedAt, updatedBy, ...rest } = r;
  return { ...rest, matches: neu, entries };
}

// Sheet para escolher os dois times de uma partida (o placar fica com o lado)
function matchTeamsSheet({ title, teams, a, b, ga, gb, hint }) {
  return new Promise(res => {
    let A = a, B = b;
    const nm = i => esc(teams[i]?.name || TEAM_NAMES[i]);
    const txt = i => lightTeam(i) ? 'color:var(--noite)' : 'color:#fff';
    const side = (cur, key, other) => `<div class="mt-teams">${teams.map((t, i) => `<button type="button" class="mt-team ${cur === i ? 'on' : ''}" style="background:${TEAM_COLORS[i % TEAM_COLORS.length]};${txt(i)}${i === other ? ';opacity:.35' : ''}" data-side="${key}" data-t="${i}" ${i === other ? 'disabled' : ''}><b>${nm(i)}</b></button>`).join('')}</div>`;
    const draw = s => {
      $('#mfBody', s).innerHTML = `<div class="lbl-sm">Lado que fez ${ga} ${ga === 1 ? 'gol' : 'gols'}</div>${side(A, 'a', B)}
        <div class="mf-score">${tDot(A)}<span>${nm(A)}</span><b>${ga} × ${gb}</b><span>${nm(B)}</span>${tDot(B)}</div>
        <div class="lbl-sm">Lado que fez ${gb} ${gb === 1 ? 'gol' : 'gols'}</div>${side(B, 'b', A)}`;
    };
    openSheet(`<h2>${title}</h2><p class="muted" style="margin:-6px 0 12px">${hint}</p><div id="mfBody"></div>
      <button class="btn primary block" style="margin-top:14px" id="mfGo">Salvar</button>
      <button class="btn ghost block" style="margin-top:8px" id="mfNo">Cancelar</button>`, s => {
      draw(s);
      $('#mfBody', s).addEventListener('click', ev => {
        const btn = ev.target.closest('[data-side]'); if (!btn || btn.disabled) return;
        if (btn.dataset.side === 'a') A = +btn.dataset.t; else B = +btn.dataset.t;
        draw(s);
      });
      $('#mfGo', s).onclick = () => { closeSheet(); res(A === a && B === b ? null : { a: A, b: B }); };
      $('#mfNo', s).onclick = () => { closeSheet(); res(null); };
      $('.sheet-x', sheetRoot).addEventListener('click', () => res(null), { once: true });
      $('.sheet-bg', sheetRoot).addEventListener('click', () => res(null), { once: true });
    });
  });
}

// Corrige uma partida que já acabou na noite ao vivo (antes de lançar)
function fixLiveMatch(l, k, na, nb) {
  const h = l.history[k];
  const map = { [h.a]: na, [h.b]: nb };
  const lu = {};
  if (h.lineups) { lu[na] = h.a === na || h.b === na ? h.lineups[na] || L.defaultLineup(l, na) : L.defaultLineup(l, na); lu[nb] = h.a === nb || h.b === nb ? h.lineups[nb] || L.defaultLineup(l, nb) : L.defaultLineup(l, nb); }
  // gols e cartões seguem o lado
  (h.events || []).forEach(e => { if (e.team in map) e.team = map[e.team]; });
  h.a = na; h.b = nb;
  if (h.lineups) h.lineups = lu;
  h.winner = h.ga > h.gb ? na : h.gb > h.ga ? nb : null;
  // foi a última partida: acerta quem fica em campo, a fila e os goleiros de cada time
  if (k === l.history.length - 1 && !l.match) {
    l.stay = h.winner;
    const inMatch = [na, nb];
    const out = h.winner != null ? inMatch.filter(t => t !== h.winner) : inMatch;
    l.queue = l.queue.filter(i => !inMatch.includes(i)).concat(out);
    l.teams.forEach((_, i) => { if (!inMatch.includes(i) && i !== l.stay && !l.queue.includes(i)) l.queue.push(i); });
    l.lastGk = { [na]: h.gkA || null, [nb]: h.gkB || null };
  }
}

// Master: escolher o que editar num mês (rodadas lançadas e/ou resumo)
function editMonthSheet(y, m) {
  const key = `${y}-${String(m).padStart(2, '0')}`;
  const rs = C.sortedRounds(store.rounds.filter(r => r.date.startsWith(key))).reverse();
  const sum = rs.find(r => r.summary);
  const item = (href, title, sub) => `<a class="rd" href="${href}" data-act="sheet-close-go"><span class="day"><b style="font-size:20px">${title}</b></span><span class="info">${sub}</span><span class="ico" style="color:var(--texto-3)">${I.edit}</span></a>`;
  openSheet(`<h2>Editar ${C.MONTHS[m - 1].toLowerCase()} de ${y}</h2>
    <p class="muted" style="margin-bottom:14px">Escolha o que corrigir. As estatísticas, o ranking e os prêmios do mês se atualizam na hora.</p>
    <div class="rounds">
      ${rs.filter(r => !r.summary).map(r => item(`#/lancar/${r.id}`, C.fmtDate(r.date, { year: false }), `Rodada: ${Object.values(r.entries || {}).filter(e => e.p).length} presentes`)).join('')}
      ${sum ? item(`#/lancar/${sum.id}`, C.MONTHS_SHORT[m - 1], `Resumo do mês: ${sum.rounds} rodadas, ${Object.keys(sum.entries || {}).length} atletas`) : ''}
      ${!sum ? item(`#/lancar/resumo-${key}`, C.MONTHS_SHORT[m - 1], rs.length ? 'Criar resumo do mês (para somar números que não estão nas rodadas)' : 'Criar resumo do mês com os números de cada atleta') : ''}
      ${item('#/lancar', '+', 'Lançar uma rodada nova')}
    </div>`);
}

function loginSheet() {
  // Entrada da comissão: a logo em 3D e o botão que vira o painel (entrada3d.js)
  closeSheet();
  const s = document.createElement('entrada-3d');
  for (const [k, v] of Object.entries({ fixa: '', logo: 'icons/logo-512.png', nome: 'Cape', destaque: 'lota', faixa: 'Terças, 19h', frase: 'Rodada, sorteio, caixa e atletas na mão da comissão.', botao: 'Entrar como master' })) s.setAttribute(k, v);
  s.innerHTML = `<button type="button" slot="topo" class="btn sm" id="lgSair">Fechar</button>
    <form id="loginForm" autocomplete="on"><h2>Entrar como master</h2>
      <div class="field"><label for="lgCpf">CPF</label><input class="input" id="lgCpf" name="username" inputmode="numeric" autocomplete="username" placeholder="000.000.000-00" maxlength="14" required></div>
      <div class="field"><label for="lgPass">Senha</label><input class="input" id="lgPass" name="password" type="password" autocomplete="current-password" required></div>
      <p class="warn" id="lgErr" role="alert" hidden></p>
      <button class="btn primary block" type="submit" id="lgBtn">Entrar</button>
    </form>`;
  const sair = () => { s.remove(); document.body.style.overflow = ''; removeEventListener('hashchange', sair); };
  document.body.append(s); document.body.style.overflow = 'hidden'; addEventListener('hashchange', sair);
  $('#lgSair', s).addEventListener('click', sair);
  const cpf = $('#lgCpf', s);
  cpf.addEventListener('input', () => {
    const d = onlyDigits(cpf.value).slice(0, 11);
    cpf.value = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  });
  $('#loginForm', s).addEventListener('submit', async ev => {
    ev.preventDefault();
    const btn = $('#lgBtn', s), err = $('#lgErr', s);
    btn.disabled = true; btn.textContent = 'Entrando…'; err.hidden = true; s.setAttribute('fase', 'entrando');
    try {
      await store.login(cpf.value, $('#lgPass', s).value);
      s.setAttribute('ola', store.user?.name ? `Bem-vindo, ${store.user.name}!` : 'Bem-vindo, master!'); s.setAttribute('fase', 'feito');
      setTimeout(() => { sair(); if (store.mode === 'cloud' && !store.user?.name) nameSheet(); }, 1500);
    } catch (e) {
      s.setAttribute('fase', 'solta'); err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = 'Entrar';
    }
  });
}

function nameSheet() {
  openSheet(`<h2>Como você quer aparecer?</h2><p class="muted" style="margin-bottom:14px">Seu nome aparece como autor das rodadas que você lançar.</p>
    <form id="nmForm"><div class="field"><input class="input" id="nmIn" required maxlength="30" placeholder="Ex.: Cícero" autofocus></div>
    <button class="btn primary block" type="submit">Salvar nome</button></form>`, s => {
    $('#nmForm', s).addEventListener('submit', async ev => {
      ev.preventDefault();
      try { await store.setDisplayName($('#nmIn', s).value.trim()); closeSheet(); toast('Nome salvo'); } catch (e) { toast(e.message, true); }
    });
  });
}

let formPhoto = null;
function playerSheet(p) {
  const isNew = !p;
  p = p || { name: '', nick: '', pos: 'L', tipo: 'M', num: '', level: 3, active: true, photo: '' };
  formPhoto = p.photo || '';
  let pos = p.pos || 'L', level = p.level || 3, active = p.active !== false, tipo = tipoOf(p);
  const wasMaster = !isNew && store.isPlayerMaster(p.id);
  const founder = !isNew && store.commission.some(m => m.playerId === p.id && m.founder);
  const mrec = !isNew ? store.commission.find(m => m.playerId === p.id) : null;
  let masterOn = wasMaster;
  p.cpf = '';
  const fmtCpf = v => { const d = onlyDigits(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4'); };
  const draw = () => `
    <h2>${isNew ? 'Novo atleta' : 'Editar atleta'}</h2>
    <div class="photo-pick">${formPhoto ? `<span class="av"><img src="${formPhoto}" alt=""></span>` : `<span class="av ${colorClass(p.id || 'x')}">${I.person.replace('<svg', '<svg style="width:46px;fill:rgba(255,255,255,.8)"')}</span>`}
      <div class="btn-row" style="flex-direction:column;flex:1">
        <button type="button" class="btn sm" data-pf="photo">${formPhoto ? 'Trocar foto' : 'Escolher foto'}</button>
        ${formPhoto ? '<button type="button" class="btn sm ghost" data-pf="nophoto">Tirar foto</button>' : ''}
      </div></div>
    <div class="field"><label for="pfName">Nome</label><input class="input" id="pfName" required maxlength="40" value="${esc(p.name)}" placeholder="Nome do atleta"></div>
    <div class="field"><label for="pfNick">Apelido</label><input class="input" id="pfNick" maxlength="20" value="${esc(p.nick)}" placeholder="Como a galera chama"><span class="hint">Se preencher, o apelido aparece no lugar do nome.</span></div>
    <div class="field"><span class="lab">Vínculo</span><div class="seg tipo-seg">${Object.entries(TIPOS).map(([k, l]) => `<button type="button" class="${tipo === k ? 'on' : ''}" data-pf="tipo" data-v="${k}">${l.replace('Diarista do ', 'Diarista<br>do ')}</button>`).join('')}</div></div>
    <div class="field"><span class="lab">Posição</span><div class="seg"><button type="button" class="${pos === 'L' ? 'on' : ''}" data-pf="pos" data-v="L">Linha</button><button type="button" class="${pos === 'G' ? 'on' : ''}" data-pf="pos" data-v="G">Goleiro</button></div></div>
    <div class="field"><label for="pfNum">Número da camisa</label><input class="input" id="pfNum" inputmode="numeric" maxlength="3" value="${esc(p.num)}" placeholder="Opcional"></div>
    <div class="field"><span class="lab">Nível para o sorteio</span><div class="level-pick">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n <= level ? 'on' : ''}" data-pf="level" data-v="${n}" aria-label="Nível ${n}">${n}</button>`).join('')}</div>
      <span class="hint">Só os masters veem. Serve para equilibrar os times.</span></div>
    <div class="toggle-row"><span><b>No elenco</b><br><span class="hint">Desligue para tirar do álbum e do sorteio sem apagar as estatísticas.</span></span>
      <button type="button" class="switch" role="switch" aria-checked="${active}" data-pf="active" aria-label="No elenco"></button></div>
    <div class="master-box ${masterOn ? 'on' : ''}">
      <div class="toggle-row" style="padding:0"><span><b>Membro da comissão (acesso master)</b><br><span class="hint">Pode lançar rodadas, sortear, editar atletas e compartilhar.</span></span>
        <button type="button" class="switch" role="switch" aria-checked="${masterOn}" data-pf="master" aria-label="Acesso master" ${founder ? 'disabled' : ''}></button></div>
      ${masterOn && !wasMaster ? `<div class="field" style="margin:14px 0 0"><label for="pfCpf">CPF do novo master</label><input class="input" id="pfCpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" value="${esc(p.cpf)}">
        <span class="hint">Ele entra com esse CPF e a senha geral da comissão. Para salvar, você confirma com a sua senha.</span></div>` : ''}
      ${wasMaster ? `<p class="hint" style="margin-top:10px">${founder ? 'Fundador do site. Não pode ser removido.' : `Membro da comissão${mrec?.cpfEnd ? `, CPF ${maskCpfEnd('000000' + mrec.cpfEnd)}` : ''}${mrec?.addedBy ? `, adicionado por ${esc(mrec.addedBy)}` : ''}.`}${!founder && !masterOn ? ' Ao salvar, ele perde o acesso.' : ''}</p>` : ''}
    </div>
    <button class="btn primary block" data-pf="save">Salvar atleta</button>
    ${isNew ? '' : '<button class="btn danger block" style="margin-top:10px" data-pf="del">Apagar atleta</button>'}`;
  const keep = s => ({ name: $('#pfName', s)?.value ?? p.name, nick: $('#pfNick', s)?.value ?? p.nick, num: $('#pfNum', s)?.value ?? p.num, cpf: $('#pfCpf', s)?.value ?? p.cpf });
  openSheet(`<div id="pfBody">${draw()}</div>`, s => {
    const redraw = () => { Object.assign(p, keep(s)); $('#pfBody', s).innerHTML = draw(); };
    s.addEventListener('input', ev => { if (ev.target.id === 'pfCpf') ev.target.value = fmtCpf(ev.target.value); });
    s.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-pf]'); if (!b) return;
      const a = b.dataset.pf;
      if (a === 'pos') { pos = b.dataset.v; redraw(); }
      if (a === 'tipo') { tipo = b.dataset.v; redraw(); }
      if (a === 'level') { level = +b.dataset.v; redraw(); }
      if (a === 'active') { active = !active; b.setAttribute('aria-checked', active); }
      if (a === 'master' && !founder) { masterOn = !masterOn; redraw(); if (masterOn && !wasMaster) setTimeout(() => $('#pfCpf', s)?.focus(), 50); }
      if (a === 'nophoto') { formPhoto = ''; redraw(); }
      if (a === 'photo') {
        const inp = $('#filePhoto'); inp.value = '';
        inp.onchange = async () => {
          const f = inp.files[0]; if (!f) return;
          try { formPhoto = await resizePhoto(f); redraw(); } catch (e) { toast('Não consegui ler essa imagem. Tente outra.', true); }
        };
        inp.click();
      }
      if (a === 'save') {
        const v = keep(s);
        if (!v.name.trim()) { $('#pfName', s).focus(); toast('Coloque o nome do atleta', true); return; }
        const promote = masterOn && !wasMaster, demote = !masterOn && wasMaster;
        if (promote && !validCpf(v.cpf)) { $('#pfCpf', s)?.focus(); toast('CPF inválido. Confira os números.', true); return; }
        const id = p.id || store.newId();
        const data = { id, createdAt: p.createdAt || Date.now(), name: v.name.trim(), nick: v.nick.trim(), num: onlyDigits(v.num), pos, tipo, level, active, photo: formPhoto };
        if (promote || demote) {
          const who = data.nick || data.name;
          closeSheet();
          const ok = await passwordSheet(promote ? `Dar acesso master a ${who}` : `Tirar ${who} da comissão`, async pass => {
            await store.confirmPassword(pass);
            await store.savePlayer(data);
            if (promote) await store.addMaster({ cpf: v.cpf, playerId: id, name: who }, pass);
            else await store.removeMaster(id, pass);
          });
          if (ok) toast(promote ? `${who} agora é membro da comissão` : `${who} saiu da comissão`);
          else toast('Nada foi salvo');
          return;
        }
        b.disabled = true;
        try {
          await store.savePlayer(data);
          closeSheet(); toast(isNew ? 'Atleta cadastrado' : 'Atleta salvo');
        } catch (e) { toast(e.message, true); b.disabled = false; }
      }
      if (a === 'del') {
        closeSheet();
        const ok = await confirmSheet(`Apagar ${dn(p)}?`, 'As estatísticas dele somem dos rankings. Para só tirar do elenco, edite e desligue "No elenco".', 'Apagar atleta');
        if (!ok) return;
        try { await store.deletePlayer(p.id); toast('Atleta apagado'); location.hash = '#/atletas'; } catch (e) { toast(e.message, true); }
      }
    });
  });
}

async function resizePhoto(file, size = 360) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - s) / 2, sy = (img.naturalHeight - s) / 2.6;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, Math.max(0, sy), s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}

// ================= CARDS PARA COMPARTILHAR (tamanho story: 1080 x 1920) =================
// Formatos do Instagram: story 1080x1920 (9:16) e feed 1080x1350 (4:5)
const W = 1080;
let H = 1920, FEED = false;
function setFormat(f) { FEED = f === 'feed'; H = FEED ? 1350 : 1920; }
// Ícones dos prêmios: coroa (craque), chuteira (artilheiro), cartola (garçom)
const AWARD_SVG = {
  crown: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M10 47 6 20l14 11 12-20 12 20 14-11-4 27z" fill="#f2c230" stroke="#0a0f1e" stroke-width="3.5" stroke-linejoin="round"/><rect x="9" y="46" width="46" height="9" rx="2.5" fill="#e0a12a" stroke="#0a0f1e" stroke-width="3.5"/><circle cx="32" cy="11" r="4.5" fill="#d63050" stroke="#0a0f1e" stroke-width="3"/><circle cx="6" cy="20" r="4" fill="#d63050" stroke="#0a0f1e" stroke-width="3"/><circle cx="58" cy="20" r="4" fill="#d63050" stroke="#0a0f1e" stroke-width="3"/><circle cx="32" cy="38" r="3.5" fill="#3c8ea6"/></svg>`,
  boot: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M5 40c0-7 3-15 9-18l11-3c2 6 8 10 16 11l13 2c6 1 8 6 6 10l-2 5H8c-2-2-3-4-3-7z" fill="#d63050" stroke="#0a0f1e" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 31c8 4 20 6 33 5" fill="none" stroke="#f2ece0" stroke-width="3.5" stroke-linecap="round"/><path d="M24 23l3 4M29 21l3 4M34 22l2 4" stroke="#f2ece0" stroke-width="2.6" stroke-linecap="round"/><rect x="7" y="47" width="51" height="5" rx="2" fill="#0a0f1e"/><path d="M13 52v6M23 52v6M41 52v6M51 52v6" stroke="#0a0f1e" stroke-width="5" stroke-linecap="round"/></svg>`,
  wall: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="#0a0f1e" stroke-width="2.6"><rect x="4" y="30" width="18" height="10" fill="#c0573e"/><rect x="22" y="30" width="18" height="10" fill="#b14a33"/><rect x="40" y="30" width="20" height="10" fill="#c0573e"/><rect x="4" y="40" width="9" height="10" fill="#b14a33"/><rect x="13" y="40" width="18" height="10" fill="#c0573e"/><rect x="31" y="40" width="18" height="10" fill="#b14a33"/><rect x="49" y="40" width="11" height="10" fill="#c0573e"/><rect x="4" y="50" width="18" height="10" fill="#c0573e"/><rect x="22" y="50" width="18" height="10" fill="#b14a33"/><rect x="40" y="50" width="20" height="10" fill="#c0573e"/></g><path d="M22 34V14c0-2.2 3.6-2.2 3.6 0v12-16c0-2.4 3.8-2.4 3.8 0v16-18c0-2.4 3.8-2.4 3.8 0v18-15c0-2.3 3.7-2.3 3.7 0v20l4-5c1.8-2.2 5-.2 3.6 2.2L37 42c-1.4 2.4-3.4 3.6-6 3.6h-3.4c-3.4 0-5.6-2.6-5.6-6z" fill="#f2ece0" stroke="#0a0f1e" stroke-width="3" stroke-linejoin="round"/><path d="M23 36h16" stroke="#3c8ea6" stroke-width="3.4"/></svg>`,
  hat: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M18 9h28l-2 35H20z" fill="#1d2232" stroke="#0a0f1e" stroke-width="3.5" stroke-linejoin="round"/><path d="M19.4 33h25.2l-.5 8H19.9z" fill="#d63050"/><ellipse cx="32" cy="46" rx="27" ry="8" fill="#1d2232" stroke="#0a0f1e" stroke-width="3.5"/><path d="M23 13h4l-1 18h-3z" fill="#ffffff" opacity=".22"/></svg>`
};
const awardImgs = {};
async function awardImg(k) {
  if (!awardImgs[k]) awardImgs[k] = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(AWARD_SVG[k]));
  return awardImgs[k];
}
const AWARD_LABEL = { crown: 'Craque do mês', boot: 'Artilheiro do mês', hat: 'Garçom do mês', wall: 'Goleiro menos vazado' };

const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
const FD = '"Big Shoulders Display", Barlow, sans-serif', FB = 'Barlow, sans-serif';
function fit(x, text, maxW) { let t = text; while (x.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2) + '…'; return t !== text && !t.endsWith('…') ? t + '…' : t; }

async function cardBase(title, subtitle) {
  await Promise.all(['900 80px "Big Shoulders Display"', '800 40px "Big Shoulders Display"', '600 30px Barlow', '700 30px Barlow'].map(f => document.fonts.load(f, 'Capelota 0123'))).catch(() => {});
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#0a0f1e'; x.fillRect(0, 0, W, H);
  let g = x.createRadialGradient(1000, 100, 40, 1000, 100, 1100); g.addColorStop(0, 'rgba(214,48,80,.45)'); g.addColorStop(1, 'rgba(214,48,80,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(0, H, 40, 0, H, 1100); g.addColorStop(0, 'rgba(58,97,136,.5)'); g.addColorStop(1, 'rgba(58,97,136,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const pat = ['#d63050', '#3c8ea6', '#f2ece0', '#3c8ea6'], wd = [36, 16, 8, 16];
  for (let px = 0, i = 0; px < W; px += wd[i % 4], i++) { x.fillStyle = pat[i % 4]; x.fillRect(px, H - 28, wd[i % 4], 28); }
  const logo = await loadImg('icons/logo-512.png');
  const oy = FEED ? -40 : 0, ls = FEED ? 130 : 160;
  if (logo) x.drawImage(logo, 60, 90 + oy, ls, ls * logo.height / logo.width);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  const tx = 60 + ls + 20;
  x.fillStyle = '#f2ece0'; x.font = `900 ${FEED ? 80 : 92}px ${FD}`; x.fillText('Capelota', tx, 175 + oy - (FEED ? 8 : 0));
  x.fillStyle = '#a7b0c5'; x.font = `600 ${FEED ? 30 : 34}px ${FB}`; x.fillText(subtitle, tx + 3, 225 + oy - (FEED ? 12 : 0));
  x.fillStyle = '#ff7088'; x.font = `600 ${FEED ? 32 : 36}px ${FB}`; x.textAlign = 'right'; x.fillText(title, 1020, 175 + oy - (FEED ? 8 : 0)); x.textAlign = 'left';
  return { c, x };
}

async function drawSticker(x, p, cx, cy, w, h, rot, opts = {}) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 40; x.shadowOffsetY = 18;
  x.fillStyle = '#f2ece0'; rr(x, -w / 2, -h / 2, w, h, w * 0.04); x.fill();
  x.shadowColor = 'transparent';
  const pad = w * 0.03, band = h * 0.17, phH = h - band - pad * 1.6;
  x.save(); rr(x, -w / 2 + pad, -h / 2 + pad, w - pad * 2, phH, w * 0.025); x.clip();
  const g = x.createLinearGradient(0, -h / 2, 0, -h / 2 + phH); g.addColorStop(0, '#3a6188'); g.addColorStop(1, '#22395a');
  x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h);
  const img = await loadImg(p.photo);
  if (img) x.drawImage(img, -w / 2 + pad, -h / 2 + pad, w - pad * 2, phH);
  else { x.fillStyle = 'rgba(255,255,255,.78)'; x.font = `900 ${Math.round(w * 0.38)}px ${FD}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initials(p), 0, -h / 2 + pad + phH / 2); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; }
  x.restore();
  if (p.num) {
    const r = w * 0.07, bx = -w / 2 + pad + r + 12, by = -h / 2 + pad + r + 12;
    x.fillStyle = '#d63050'; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.font = `900 ${Math.round(r * 1.15)}px ${FD}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.num, bx, by + 2); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  }
  x.fillStyle = '#0a0f1e'; x.fillRect(-w / 2, h / 2 - band, w, band);
  x.fillStyle = '#d63050'; x.fillRect(-w / 2, h / 2 - band, w, Math.max(6, band * 0.08));
  x.fillStyle = '#f2ece0'; x.font = `900 ${Math.round(band * 0.55)}px ${FD}`; x.textAlign = 'center';
  x.fillText(fit(x, dn(p), w - 40), 0, h / 2 - band * 0.3); x.textAlign = 'left';
  // capitão: selo "C" no canto de cima
  if (opts.cap) {
    const r = w * 0.085, bx = w / 2 - pad - r - 10, by = -h / 2 + pad + r + 10;
    x.fillStyle = '#f2c230'; x.beginPath(); x.arc(bx, by, r, 0, Math.PI * 2); x.fill();
    x.lineWidth = Math.max(3, r * 0.14); x.strokeStyle = '#0a0f1e'; x.stroke();
    x.fillStyle = '#0a0f1e'; x.font = `900 ${Math.round(r * 1.25)}px ${FD}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('C', bx, by + 2); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  }
  x.restore();
}

async function drawBadge(x, kind, cx, cy, r) {
  x.save();
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 16; x.shadowOffsetY = 6;
  x.fillStyle = '#f2ece0'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.shadowColor = 'transparent';
  x.lineWidth = Math.max(3, r * 0.09); x.strokeStyle = kind === 'crown' ? '#f2c230' : '#d63050'; x.stroke();
  const img = await awardImg(kind);
  if (img) x.drawImage(img, cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44);
  x.restore();
}

async function drawAvatar(x, p, cx, cy, r, ring) {
  x.save();
  x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
  x.fillStyle = ring; x.beginPath(); x.arc(cx, cy, r + 7, 0, Math.PI * 2); x.fill();
  x.shadowColor = 'transparent';
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
  const g = x.createLinearGradient(0, cy - r, 0, cy + r); g.addColorStop(0, '#3a6188'); g.addColorStop(1, '#22395a');
  x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  const img = await loadImg(p.photo);
  if (img) x.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  else { x.fillStyle = '#fff'; x.font = `900 ${Math.round(r * 0.8)}px ${FD}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initials(p), cx, cy + 3); }
  x.restore();
}

function statTiles(x, items, y, th = 190) {
  const n = items.length, gap = 18, w = (960 - gap * (n - 1)) / n, k = th / 190;
  items.forEach(([v, l], i) => {
    const px = 60 + i * (w + gap);
    x.fillStyle = 'rgba(24,35,60,.92)'; rr(x, px, y, w, th, 24); x.fill();
    x.strokeStyle = '#27365a'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#f2ece0'; x.font = `900 ${Math.round((String(v).length > 3 ? 72 : 92) * k)}px ${FD}`; x.textAlign = 'center'; x.fillText(String(v), px + w / 2, y + 112 * k);
    x.fillStyle = '#a7b0c5'; x.font = `600 ${Math.round(30 * k)}px ${FB}`; x.fillText(l, px + w / 2, y + 160 * k); x.textAlign = 'left';
  });
}

async function canvasFile(c, name) {
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  return new File([blob], name, { type: 'image/png' });
}
async function shareFiles(files) {
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files, title: 'Capelota' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  for (const f of files) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    await new Promise(r => setTimeout(r, 400));
  }
  toast(files.length > 1 ? 'Imagens baixadas' : 'Imagem baixada');
}

async function sharePlayer(id, fmt) {
  const p = playerById(id); if (!p) return;
  setFormat(fmt);
  const per = state.pers.prof;
  const { totals: T } = C.aggregate(store.rounds, store.players, per, store.settings);
  const t = T[p.id] || C.zero();
  const { c, x } = await cardBase(C.periodLabel(per), 'Terças, 19h');
  const items = p.pos === 'G' ? [[t.p, 'Presenças'], [t.cs, 'Sem sofrer'], [t.g, 'Gols'], [t.pts, 'Pontos']] : [[t.p, 'Presenças'], [t.g, 'Gols'], [t.a, 'Assist.'], [t.pts, 'Pontos']];
  if (FEED) {
    await drawSticker(x, p, 540, 605, 540, 690, -0.04);
    statTiles(x, items, 1010, 180);
    if (p.pos !== 'G') { x.fillStyle = '#a7b0c5'; x.font = `600 30px ${FB}`; x.textAlign = 'center'; x.fillText(`${t.w} vitórias, ${t.d} empates, ${t.l} derrotas, ${t.t} títulos`, 540, 1255); x.textAlign = 'left'; }
  } else {
    await drawSticker(x, p, 540, 860, 720, 920, -0.04);
    statTiles(x, items, 1450);
    if (p.pos !== 'G') statTiles(x, [[t.w, 'Vitórias'], [t.d, 'Empates'], [t.l, 'Derrotas'], [t.t, 'Títulos']], 1662);
  }
  await shareFiles([await canvasFile(c, `capelota-${dn(p).toLowerCase().replace(/\W+/g, '-')}-${FEED ? 'feed' : 'story'}.png`)]);
}

// Quem leva cada ícone no mês
function monthBadges(A) {
  const b = {};
  const add = (id, k) => { (b[id] = b[id] || []).push(k); };
  if (A.mvp) add(A.mvp.id, 'crown');
  A.artilheiro.forEach(p => add(p.id, 'boot'));
  A.garcom.forEach(p => add(p.id, 'hat'));
  return b;
}

async function cardTimeIdeal(A) {
  const T = A.totals, { y, m } = A, badges = monthBadges(A);
  const { c, x } = await cardBase(`${C.MONTHS[m - 1]} ${y}`, 'Time ideal do mês');
  // campo
  const fx = 50, fy = FEED ? 220 : 300, fw = 980, fh = FEED ? 900 : 1290;
  x.save(); rr(x, fx, fy, fw, fh, 36); x.clip();
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#12303a' : '#0f2a33'; x.fillRect(fx, fy + i * fh / 12, fw, fh / 12 + 1); }
  x.strokeStyle = 'rgba(242,236,224,.2)'; x.lineWidth = 4;
  rr(x, fx + 24, fy + 24, fw - 48, fh - 48, 10); x.stroke();
  x.beginPath(); x.arc(fx + fw / 2, fy + 24, FEED ? 95 : 120, 0, Math.PI); x.stroke();
  const ah = FEED ? 120 : 170, gh = FEED ? 50 : 70;
  x.strokeRect(fx + fw / 2 - 210, fy + fh - 24 - ah, 420, ah);
  x.strokeRect(fx + fw / 2 - 100, fy + fh - 24 - gh, 200, gh);
  x.restore();
  const line = A.time.line, rows = FORMATION[line.length] || [line.length];
  const nRows = rows.length + (A.time.gk ? 1 : 0);
  const top = fy + (FEED ? 105 : 150), bottom = fy + fh - (FEED ? 140 : 170), step = nRows > 1 ? (bottom - top) / (nRows - 1) : 0;
  const R = FEED ? (nRows > 3 ? 56 : 66) : (line.length > 6 ? 78 : 92);
  const k0 = FEED ? 0.8 : 1;
  const spots = []; let k = 0;
  rows.forEach((n, ri) => { const ps = line.slice(k, k += n); ps.forEach((p, i) => spots.push({ p, cx: fx + fw * (i + 1) / (n + 1), cy: top + ri * step })); });
  if (A.time.gk) spots.push({ p: A.time.gk, cx: fx + fw / 2, cy: top + rows.length * step, gk: true });
  for (const s of spots) {
    await drawAvatar(x, s.p, s.cx, s.cy, R, s.gk ? '#3c8ea6' : '#f2ece0');
    const bs = badges[s.p.id] || [];
    for (let i = 0; i < bs.length; i++) {
      const ang = -Math.PI / 4 - i * 0.75;
      await drawBadge(x, bs[i], s.cx + Math.cos(ang) * (R + 8), s.cy + Math.sin(ang) * (R + 8), Math.round(40 * k0));
    }
    x.font = `800 ${Math.round(36 * k0)}px ${FD}`; x.textAlign = 'center';
    const nm = fit(x, dn(s.p), 230), tw = x.measureText(nm).width;
    const lh = Math.round(50 * k0);
    x.fillStyle = 'rgba(10,15,30,.86)'; rr(x, s.cx - tw / 2 - 14, s.cy + R + 14, tw + 28, lh, 12); x.fill();
    x.fillStyle = '#f2ece0'; x.fillText(nm, s.cx, s.cy + R + 14 + lh * 0.76);
    x.fillStyle = '#c9cfdc'; x.font = `600 ${Math.round(26 * k0)}px ${FB}`; x.fillText(`${T[s.p.id].pts} pts`, s.cx, s.cy + R + 14 + lh + 30 * k0);
    x.textAlign = 'left';
  }
  // legenda
  const leg = [['crown', A.mvp ? `${dn(A.mvp)}` : '–', 'Craque'], ['boot', A.artilheiro.length ? `${A.artilheiro.map(dn).join(', ')} (${T[A.artilheiro[0].id].g})` : '–', 'Artilheiro'], ['hat', A.garcom.length ? `${A.garcom.map(dn).join(', ')} (${T[A.garcom[0].id].a})` : '–', 'Garçom']];
  if (FEED) {
    for (let i = 0; i < leg.length; i++) {
      const [kind, who, lab] = leg[i], lx = 60 + i * 330;
      await drawBadge(x, kind, lx + 30, 1215, 30);
      x.fillStyle = '#a7b0c5'; x.font = `600 24px ${FB}`; x.fillText(lab, lx + 72, 1203);
      x.fillStyle = '#f2ece0'; x.font = `700 28px ${FB}`; x.fillText(fit(x, who, 245), lx + 72, 1239);
    }
  } else {
    let ly = 1640;
    for (const [kind, who, lab] of leg) {
      await drawBadge(x, kind, 98, ly + 30, 34);
      x.fillStyle = '#a7b0c5'; x.font = `600 28px ${FB}`; x.fillText(lab, 150, ly + 18);
      x.fillStyle = '#f2ece0'; x.font = `700 34px ${FB}`; x.fillText(fit(x, who, 860), 150, ly + 56);
      ly += 82;
    }
  }
  return canvasFile(c, `capelota-time-ideal-${y}-${String(m).padStart(2, '0')}-${FEED ? 'feed' : 'story'}.png`);
}

async function cardDestaques(A) {
  const T = A.totals, { y, m } = A;
  const { c, x } = await cardBase(`${C.MONTHS[m - 1]} ${y}`, 'Destaques do mês');
  const mvp = A.mvp;
  // craque
  const L = FEED
    ? { sx: 250, sy: 480, sw: 330, sh: 420, bx: 395, by: 285, br: 50, tx: 470, k: 0.85, t0: 380 }
    : { sx: 330, sy: 690, sw: 440, sh: 560, bx: 515, by: 430, br: 62, tx: 600, k: 1, t0: 520 };
  await drawSticker(x, mvp, L.sx, L.sy, L.sw, L.sh, -0.05);
  await drawBadge(x, 'crown', L.bx, L.by, L.br);
  const k = L.k, t0 = L.t0;
  x.fillStyle = '#ff7088'; x.font = `600 ${Math.round(36 * k)}px ${FB}`; x.fillText('Craque do mês', L.tx, t0);
  x.fillStyle = '#f2ece0'; x.font = `900 ${Math.round(96 * k)}px ${FD}`; x.fillText(fit(x, dn(mvp), 1020 - L.tx), L.tx - 4, t0 + 95 * k);
  x.font = `900 ${Math.round(150 * k)}px ${FD}`; x.fillText(String(T[mvp.id].pts), L.tx - 4, t0 + 255 * k);
  x.fillStyle = '#a7b0c5'; x.font = `800 ${Math.round(44 * k)}px ${FD}`; x.fillText('pontos', L.tx, t0 + 310 * k);
  x.fillStyle = '#c9cfdc'; x.font = `600 ${Math.round(32 * k)}px ${FB}`;
  x.fillText(mvp.pos === 'G' ? `${T[mvp.id].cs} sem sofrer gol` : `${T[mvp.id].g} gols, ${T[mvp.id].a} assist.`, L.tx, t0 + 370 * k);
  x.fillText(`${T[mvp.id].p} presenças`, L.tx, t0 + 416 * k);
  // artilheiro e garçom
  const B = FEED
    ? { by: 765, bh: 530, lab: 56, scy: 235, sw: 210, sh: 270, bdx: 95, bdy: 110, bdr: 40, vy: 470, vf: 96, uy: 512 }
    : { by: 1060, bh: 760, lab: 70, scy: 330, sw: 300, sh: 380, bdx: 140, bdy: 150, bdr: 50, vy: 660, vf: 120, uy: 712 };
  const box = async (kind, list, val, unit, bx) => {
    const by = B.by, bw = 470, bh = B.bh;
    x.fillStyle = 'rgba(24,35,60,.9)'; rr(x, bx, by, bw, bh, 32); x.fill(); x.strokeStyle = '#27365a'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#ff7088'; x.font = `600 ${FEED ? 30 : 34}px ${FB}`; x.textAlign = 'center'; x.fillText(AWARD_LABEL[kind], bx + bw / 2, by + B.lab); x.textAlign = 'left';
    if (!list.length) { x.fillStyle = '#6f7a94'; x.font = `600 34px ${FB}`; x.textAlign = 'center'; x.fillText('Ninguém ainda', bx + bw / 2, by + bh / 2); x.textAlign = 'left'; return; }
    const p = list[0];
    await drawSticker(x, p, bx + bw / 2, by + B.scy, B.sw, B.sh, kind === 'boot' ? -0.04 : 0.04);
    await drawBadge(x, kind, bx + bw / 2 + B.bdx, by + B.bdy, B.bdr);
    x.textAlign = 'center';
    x.fillStyle = '#f2ece0'; x.font = `900 ${B.vf}px ${FD}`; x.fillText(String(val), bx + bw / 2, by + B.vy);
    x.fillStyle = '#a7b0c5'; x.font = `700 ${FEED ? 28 : 32}px ${FB}`; x.fillText(list.length > 1 ? `${unit}, empatados: ${list.length}` : unit, bx + bw / 2, by + B.uy);
    x.textAlign = 'left';
  };
  await box('boot', A.artilheiro, A.artilheiro.length ? T[A.artilheiro[0].id].g : 0, 'gols', 50);
  await box('hat', A.garcom, A.garcom.length ? T[A.garcom[0].id].a : 0, 'assistências', 560);
  return canvasFile(c, `capelota-destaques-${y}-${String(m).padStart(2, '0')}-${FEED ? 'feed' : 'story'}.png`);
}


// ---------- rodada: time campeão e time ideal ----------
// Campeão da noite: 1º da classificação (partidas contadas ao vivo); sem partidas, quem ganhou título na rodada
function roundChampion(r) {
  if (r.teams?.length && r.matches?.length) {
    const st = L.standings({ teams: r.teams, history: r.matches });
    const top = st[0]; if (!top || top.pts <= 0) return null;
    const ti = top.i, t = r.teams[ti];
    const cnt = {};
    r.matches.forEach(m => { if (m.a === ti && m.gkA) cnt[m.gkA] = (cnt[m.gkA] || 0) + 1; if (m.b === ti && m.gkB) cnt[m.gkB] = (cnt[m.gkB] || 0) + 1; });
    const gkId = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    const line = t.ids.map(playerById).filter(p => p && p.pos !== 'G');
    const gkInTeam = t.ids.map(playerById).find(p => p && p.pos === 'G');
    return { name: t.name, color: ti, line, gk: gkId ? playerById(gkId) : gkInTeam || null, st: top };
  }
  const ids = Object.entries(r.entries || {}).filter(([, e]) => e.p && e.t).map(([id]) => playerById(id)).filter(Boolean);
  if (!ids.length) return null;
  return { name: 'Campeões', color: 0, line: ids.filter(p => p.pos !== 'G'), gk: ids.find(p => p.pos === 'G') || null, st: null };
}
function roundBadges(A) {
  const b = monthBadges(A);
  if (A.goleiro) (b[A.goleiro.id] = b[A.goleiro.id] || []).push('wall');
  return b;
}
const nightLine = (T, p) => { const t = T[p.id] || C.zero(); return p.pos === 'G' ? (!t.mj ? 'Goleiro' : `${t.gc || 0} ${(t.gc || 0) === 1 ? 'sofrido' : 'sofridos'}`) : [t.g ? `${t.g} ${t.g === 1 ? 'gol' : 'gols'}` : '', t.a ? `${t.a} assist.` : ''].filter(Boolean).join(' · ') || `${t.pts} pts`; };

// Campinho em imagem (feed ou story), reaproveitado pelos cards da rodada
async function drawPitchCanvas(x, line, gk, badges, sub, opts = {}) {
  const fx = 50, fy = opts.fy ?? (FEED ? 220 : 300), fw = 980, fh = opts.fh ?? (FEED ? 860 : 1220);
  x.save(); rr(x, fx, fy, fw, fh, 36); x.clip();
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#12303a' : '#0f2a33'; x.fillRect(fx, fy + i * fh / 12, fw, fh / 12 + 1); }
  x.strokeStyle = 'rgba(242,236,224,.2)'; x.lineWidth = 4;
  rr(x, fx + 24, fy + 24, fw - 48, fh - 48, 10); x.stroke();
  x.beginPath(); x.arc(fx + fw / 2, fy + 24, FEED ? 95 : 120, 0, Math.PI); x.stroke();
  const ah = FEED ? 120 : 170, gh = FEED ? 50 : 70;
  x.strokeRect(fx + fw / 2 - 210, fy + fh - 24 - ah, 420, ah);
  x.strokeRect(fx + fw / 2 - 100, fy + fh - 24 - gh, 200, gh);
  x.restore();
  const rows = FORMATION[line.length] || [line.length];
  const nRows = rows.length + (gk ? 1 : 0);
  const top = fy + (FEED ? 105 : 150), bottom = fy + fh - (FEED ? 140 : 170), step = nRows > 1 ? (bottom - top) / (nRows - 1) : 0;
  const R = FEED ? (nRows > 3 ? 54 : 64) : (line.length > 6 ? 78 : 90);
  const k0 = FEED ? 0.8 : 1;
  const spots = []; let k = 0;
  rows.forEach((n, ri) => { const ps = line.slice(k, k += n); ps.forEach((p, i) => spots.push({ p, cx: fx + fw * (i + 1) / (n + 1), cy: top + ri * step })); });
  if (gk) spots.push({ p: gk, cx: fx + fw / 2, cy: top + rows.length * step, gk: true });
  for (const s of spots) {
    await drawAvatar(x, s.p, s.cx, s.cy, R, s.gk ? '#3c8ea6' : '#f2ece0');
    const bs = badges[s.p.id] || [];
    for (let i = 0; i < bs.length; i++) {
      const ang = -Math.PI / 4 - i * 0.75;
      await drawBadge(x, bs[i], s.cx + Math.cos(ang) * (R + 8), s.cy + Math.sin(ang) * (R + 8), Math.round(40 * k0));
    }
    x.font = `800 ${Math.round(36 * k0)}px ${FD}`; x.textAlign = 'center';
    const nm = fit(x, dn(s.p), 230), tw = x.measureText(nm).width;
    const lh = Math.round(50 * k0);
    x.fillStyle = 'rgba(10,15,30,.86)'; rr(x, s.cx - tw / 2 - 14, s.cy + R + 14, tw + 28, lh, 12); x.fill();
    x.fillStyle = '#f2ece0'; x.fillText(nm, s.cx, s.cy + R + 14 + lh * 0.76);
    x.fillStyle = '#c9cfdc'; x.font = `600 ${Math.round(26 * k0)}px ${FB}`; x.fillText(sub(s.p), s.cx, s.cy + R + 14 + lh + 30 * k0);
    x.textAlign = 'left';
  }
  return fy + fh;
}
async function drawLegend(x, leg, y0) {
  if (FEED) {
    const cols = leg.length, cw = 960 / cols;
    for (let i = 0; i < cols; i++) {
      const [kind, who, lab] = leg[i], lx = 60 + i * cw;
      await drawBadge(x, kind, lx + 26, y0 + 26, 26);
      x.fillStyle = '#a7b0c5'; x.font = `600 21px ${FB}`; x.fillText(lab, lx + 60, y0 + 16);
      x.fillStyle = '#f2ece0'; x.font = `700 24px ${FB}`; x.fillText(fit(x, who, cw - 66), lx + 60, y0 + 46);
    }
  } else {
    let ly = y0;
    for (const [kind, who, lab] of leg) {
      await drawBadge(x, kind, 98, ly + 30, 32);
      x.fillStyle = '#a7b0c5'; x.font = `600 26px ${FB}`; x.fillText(lab, 150, ly + 18);
      x.fillStyle = '#f2ece0'; x.font = `700 32px ${FB}`; x.fillText(fit(x, who, 860), 150, ly + 54);
      ly += 72;
    }
  }
}
function roundLegend(A) {
  const T = A.totals, names = l => l.map(dn).join(', ');
  return [
    ['crown', A.mvp ? `${dn(A.mvp)} (${T[A.mvp.id].pts} pts)` : '–', 'Craque da noite'],
    ['boot', A.artilheiro.length ? `${names(A.artilheiro)} (${T[A.artilheiro[0].id].g})` : '–', 'Artilheiro'],
    ['hat', A.garcom.length ? `${names(A.garcom)} (${T[A.garcom[0].id].a})` : '–', 'Garçom'],
    ['wall', A.goleiro ? (T[A.goleiro.id].mj ? `${dn(A.goleiro)} (${T[A.goleiro.id].gc || 0} sofr.)` : dn(A.goleiro)) : '–', 'Menos vazado']
  ];
}
async function cardRoundChampion(r, A, ch) {
  const { c, x } = await cardBase(C.fmtDate(r.date, { year: false }), 'Time campeão da noite');
  // nome do time e campanha
  const ty = FEED ? 250 : 330;
  x.fillStyle = TEAM_COLORS[ch.color % TEAM_COLORS.length]; x.beginPath(); x.arc(78, ty - 20, 16, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f2ece0'; x.font = `900 ${FEED ? 64 : 80}px ${FD}`; x.fillText(fit(x, '🏆 ' + ch.name, 900), 108, ty);
  if (ch.st) {
    const s = ch.st, sg = (s.sg > 0 ? '+' : '') + s.sg;
    statTiles(x, [[s.pts, 'Pontos'], [s.j, 'Jogos'], [`${s.v}-${s.e}-${s.d}`, 'V-E-D'], [s.gf, 'Gols feitos'], [s.gs, 'Gols sofridos'], [sg, 'Saldo']], ty + 24, FEED ? 120 : 150);
  }
  const fy = ch.st ? (FEED ? 410 : 540) : (FEED ? 280 : 370);
  const end = await drawPitchCanvas(x, ch.line, ch.gk, roundBadges(A), p => nightLine(A.totals, p), { fy, fh: FEED ? 1110 - fy : 1490 - fy });
  await drawLegend(x, roundLegend(A), end + (FEED ? 30 : 36));
  return canvasFile(c, `capelota-campeao-${r.date}-${FEED ? 'feed' : 'story'}.png`);
}
async function cardRoundIdeal(r, A) {
  const { c, x } = await cardBase(C.fmtDate(r.date, { year: false }), 'Time ideal da rodada');
  const end = await drawPitchCanvas(x, A.time.line, A.time.gk, roundBadges(A), p => p.pos === 'G' ? nightLine(A.totals, p) : `${A.totals[p.id].pts} pts`, { fy: FEED ? 220 : 300, fh: FEED ? 890 : 1190 });
  await drawLegend(x, roundLegend(A), end + (FEED ? 30 : 36));
  return canvasFile(c, `capelota-time-ideal-${r.date}-${FEED ? 'feed' : 'story'}.png`);
}
async function shareRound(id, fmt) {
  const r = roundById(id); if (!r) return;
  const A = C.roundAwards(store.rounds, store.players, r.date, store.settings);
  setFormat(fmt);
  toast('Montando as imagens…');
  const ch = roundChampion(r);
  const files = [];
  if (ch && ch.line.length) files.push(await cardRoundChampion(r, A, ch));
  if (A.time.line.length) files.push(await cardRoundIdeal(r, A));
  if (files.length) await shareFiles(files);
}

// Story de um time do sorteio: figurinha de cada jogador espalhada na tela
async function cardTeamStory(i) {
  setFormat('story');
  const ids = state.draw.result[i] || [];
  const ps = ids.map(playerById).filter(Boolean);
  const n = now(); const date = C.isoDate(n.getDay() === 2 ? n : C.nextGame(n));
  const { c, x } = await cardBase(C.fmtDate(date, { year: false }), 'Times da noite');
  const col = TEAM_COLORS[i % TEAM_COLORS.length];
  // faixa com o nome do time
  x.fillStyle = col; rr(x, 60, 300, 960, 150, 30); x.fill();
  x.fillStyle = lightTeam(i) ? '#0a0f1e' : '#f2ece0';
  x.font = `900 96px ${FD}`; x.textAlign = 'center'; x.fillText(fit(x, dName(i), 900), 540, 410); x.textAlign = 'left';
  // posições das figurinhas (até 5 em 2-1-2; mais que isso em grade)
  const L5 = [[300, 730], [780, 730], [540, 1170], [300, 1610], [780, 1610]];
  const rots = [-0.05, 0.05, -0.02, 0.04, -0.04];
  let pos;
  if (ps.length <= 5) pos = ps.length === 4 ? [L5[0], L5[1], L5[3], L5[4]] : L5.slice(0, ps.length);
  else { const cols = 3, rows = Math.ceil(ps.length / cols); pos = ps.map((_, k) => [200 + (k % cols) * 340, 700 + Math.floor(k / cols) * (1180 / rows)]); }
  const big = ps.length <= 5;
  for (let k = 0; k < ps.length; k++) await drawSticker(x, ps[k], pos[k][0], pos[k][1], big ? 330 : 270, big ? 420 : 344, rots[k % 5], { cap: dCap(i) === ps[k].id });
  return canvasFile(c, `capelota-${dName(i).toLowerCase().replace(/\W+/g, '-')}-story.png`);
}
async function shareTeams(which) {
  toast('Montando as imagens…');
  const list = which === 'all' ? state.draw.result.map((t, i) => t.length ? i : -1).filter(i => i >= 0) : [+which];
  const files = [];
  for (const i of list) files.push(await cardTeamStory(i));
  await shareFiles(files);
}

async function shareMonth(fmt) {
  const { y, m } = state.awards;
  const A = C.monthAwards(store.rounds, store.players, y, m, store.settings);
  if (!A.mvp) return;
  setFormat(fmt);
  toast('Montando as imagens…');
  const files = [await cardTimeIdeal(A), await cardDestaques(A)];
  await shareFiles(files);
}

// Pergunta onde vai postar: feed (4:5) ou story (9:16)
function askFormat(title) {
  return new Promise(res => {
    openSheet(`<h2>${esc(title)}</h2><p class="muted" style="margin-bottom:16px">Onde você vai postar no Instagram?</p>
      <div class="fmt-pick">
        <button class="fmt" data-fmt="feed"><span class="shape feed"></span><b>Feed</b><span>1080 × 1350</span></button>
        <button class="fmt" data-fmt="story"><span class="shape story"></span><b>Story</b><span>1080 × 1920</span></button>
      </div>
      <button class="btn ghost block" style="margin-top:12px" data-fmt="">Cancelar</button>`, s => {
      s.addEventListener('click', ev => {
        const b = ev.target.closest('[data-fmt]'); if (!b) return;
        closeSheet(); res(b.dataset.fmt || null);
      });
    });
  });
}

// ================= PLANILHA (só masters) =================
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('sem internet para gerar a planilha')); document.head.appendChild(s); });
}
const MONTH_TABS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

async function exportXlsx() {
  if (!window.XLSX) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  const X = window.XLSX;
  toast('Montando a planilha…');
  const S = store.settings;
  const HEAD = ['Atleta', 'Gols', 'Assistências', 'G/A', 'V', 'E', 'D', 'Pontos', 'Partidas', 'Aproveitamento %', 'Títulos', 'Presenças', 'Total Pontos',
    'Amarelos', 'Vermelhos', 'Jogos sem sofrer gol', 'Artilheiro da noite', 'Garçom da noite', 'Posição', 'Vínculo', 'No elenco'];
  const sheetFor = per => {
    const { totals: T } = C.aggregate(store.rounds, store.players, per, S);
    const rows = store.players.filter(p => T[p.id]).map(p => {
      const t = T[p.id], pts = t.w * 3 + t.d, games = t.w + t.d + t.l;
      return [dn(p), t.g, t.a, t.g + t.a, t.w, t.d, t.l, pts, games, games ? pts / (games * 3) : 0, t.t, t.p, t.pts,
        t.y, t.r, t.cs, t.art, t.gar, p.pos === 'G' ? 'Goleiro' : 'Linha', TIPOS[tipoOf(p)], p.active === false ? 'Não' : 'Sim'];
    }).sort((x, y) => y[12] - x[12] || y[1] - x[1]);
    const ws = X.utils.aoa_to_sheet([HEAD, ...rows]);
    ws['!cols'] = HEAD.map((h, i) => ({ wch: i === 0 ? 22 : Math.max(8, h.length + 2) }));
    ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: HEAD.length - 1 } }) };
    for (let r = 1; r <= rows.length; r++) { const c = ws[X.utils.encode_cell({ r, c: 9 })]; if (c) c.z = '0%'; }
    return ws;
  };
  const wb = X.utils.book_new();
  const years = [...new Set(store.rounds.map(r => +r.date.slice(0, 4)))].sort((a, b) => b - a);
  const cy = thisY(), cm = thisM();
  years.forEach(y => X.utils.book_append_sheet(wb, sheetFor({ type: 'year', y }), String(y)));
  X.utils.book_append_sheet(wb, sheetFor({ type: 'month', y: cy, m: cm }), 'Mês Atual');
  if (years.length > 1) X.utils.book_append_sheet(wb, sheetFor({ type: 'all' }), 'Geral');
  C.monthsWithRounds(store.rounds).forEach(({ y, m }) => {
    const name = MONTH_TABS[m - 1] + (y === cy ? '' : ' ' + y);
    X.utils.book_append_sheet(wb, sheetFor({ type: 'month', y, m }), name);
  });
  // Rodadas: uma linha por atleta em cada rodada (ou resumo de mês)
  const RH = ['Data', 'Tipo', 'Atleta', 'Presenças', 'Gols', 'Assistências', 'V', 'E', 'D', 'Títulos', 'Amarelos', 'Vermelhos', 'Jogos sem sofrer gol', 'Time'];
  const rr = [];
  C.sortedRounds(store.rounds).forEach(r => {
    const teamOf = {}; (r.teams || []).forEach(t => (t.ids || []).forEach(id => { teamOf[id] = t.name; }));
    Object.entries(r.entries || {}).filter(([, e]) => e.p).forEach(([pid, e]) => {
      rr.push([r.summary ? `${MONTH_TABS[+r.date.slice(5, 7) - 1]}/${r.date.slice(0, 4)}` : C.fmtDate(r.date), r.summary ? 'Resumo do mês' : 'Rodada',
        dn(playerById(pid)), e.p || 0, e.g || 0, e.a || 0, e.w || 0, e.d || 0, e.l || 0, e.t || 0, e.y || 0, e.r || 0, e.cs || 0, teamOf[pid] || '']);
    });
  });
  const wr = X.utils.aoa_to_sheet([RH, ...rr]);
  wr['!cols'] = RH.map((h, i) => ({ wch: i === 2 ? 22 : Math.max(8, h.length + 2) }));
  X.utils.book_append_sheet(wb, wr, 'Rodadas');
  // Atletas
  const AH = ['Atleta', 'Nome completo', 'Apelido', 'Camisa', 'Posição', 'Vínculo', 'Nível (sorteio)', 'No elenco', 'Comissão'];
  const ar = store.players.slice().sort((x, y) => dn(x).localeCompare(dn(y))).map(p => [dn(p), p.name, p.nick || '', p.num || '', p.pos === 'G' ? 'Goleiro' : 'Linha', TIPOS[tipoOf(p)], p.level || 3, p.active === false ? 'Não' : 'Sim',
    store.isPlayerMaster(p.id) ? (store.commission.find(m => m.playerId === p.id)?.founder ? 'Fundador' : 'Membro') : '']);
  const wa = X.utils.aoa_to_sheet([AH, ...ar]); wa['!cols'] = AH.map((h, i) => ({ wch: i < 3 ? 22 : 14 }));
  X.utils.book_append_sheet(wb, wa, 'Atletas');

  const fname = `Estatisticas Capelota ${C.isoDate(now())}.xlsx`;
  const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
  const file = new File([out], fname, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  if (/android|iphone|ipad/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Estatísticas Capelota' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(file); aEl.download = fname; aEl.click();
  setTimeout(() => URL.revokeObjectURL(aEl.href), 4000);
  toast('Planilha baixada');
}

// ================= BACKUP =================
function downloadBackup() {
  const data = store.exportAll();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const name = `capelota-backup-${C.isoDate(now())}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  const isMobile = /android|iphone|ipad/i.test(navigator.userAgent);
  if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Backup Capelota' }).catch(() => {});
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Backup baixado');
}

function restoreBackup() {
  const inp = $('#fileBackup'); inp.value = '';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch (e) { toast('Esse arquivo não é um backup válido.', true); return; }
    if (data?.app !== 'capelota') { toast('Esse arquivo não é um backup do Capelota.', true); return; }
    const when = data.exportedAt ? new Date(data.exportedAt).toLocaleDateString('pt-BR') : 'data desconhecida';
    const ok = await confirmSheet('Restaurar backup?', `Backup de ${esc(when)} com ${data.players?.length || 0} atletas e ${data.rounds?.length || 0} rodadas. Isso substitui todos os dados atuais${store.mode === 'cloud' ? ' para todo mundo' : ''}.`, 'Restaurar backup');
    if (!ok) return;
    try { const r = await store.importAll(data); toast(`Backup restaurado: ${r.players} atletas e ${r.rounds} rodadas`); } catch (e) { toast(e.message, true); }
  };
  inp.click();
}

// ================= AÇÕES =================
const actions = {
  'per-type': el => { setPerType(el.dataset.key, el.dataset.type); render(); },
  'per-step': el => { stepPer(el.dataset.key, +el.dataset.d); render(); },
  'rank-group': el => { state.rankGroup = el.dataset.g; state.rankStat = el.dataset.g === 'G' ? 'best' : 'pts'; render(); },
  'rank-stat': el => { state.rankStat = el.dataset.k; render(); },
  'album-filter': el => { state.albumFilter = el.dataset.f; render(); },
  'player-new': () => store.isMaster ? playerSheet(null) : loginSheet(),
  'player-edit': el => playerSheet(JSON.parse(JSON.stringify(playerById(el.dataset.id)))),
  'share-player': async el => {
    const fmt = await askFormat('Compartilhar figurinha'); if (!fmt) return;
    el.disabled = true; try { await sharePlayer(el.dataset.id, fmt); } finally { el.disabled = false; }
  },
  'share-team': async el => { el.disabled = true; try { await shareTeams(el.dataset.i); } catch (e) { toast(e.message, true); } finally { el.disabled = false; } },
  'share-round': async el => {
    const fmt = await askFormat('Compartilhar a rodada'); if (!fmt) return;
    el.disabled = true; try { await shareRound(el.dataset.id, fmt); } finally { el.disabled = false; }
  },
  'share-month': async el => {
    const fmt = await askFormat('Compartilhar prêmios do mês'); if (!fmt) return;
    el.disabled = true; try { await shareMonth(fmt); } finally { el.disabled = false; }
  },
  'login': () => loginSheet(),
  'logout': async () => { await store.logout(); toast('Você saiu do acesso master'); },
  'sheet-close': () => closeSheet(),
  'backup': () => downloadBackup(),
  'export-xlsx': async el => { if (!store.isMaster) return; el.disabled = true; try { await exportXlsx(); } catch (e) { toast('Não consegui gerar a planilha: ' + e.message, true); } finally { el.disabled = false; } },
  'restore': () => { if (!store.isMaster) return loginSheet(); restoreBackup(); },
  'install': async () => { const p = state.installPrompt; if (!p) return; p.prompt(); await p.userChoice.catch(() => {}); state.installPrompt = null; render(); },
  'save-weights': async () => {
    const wts = { ...store.settings.weights };
    $$('[data-w]').forEach(i => { const v = parseInt(i.value, 10); if (!isNaN(v)) wts[i.dataset.w] = v; });
    const sc = state.scoringDraft || store.settings.scoring || 'capelota';
    const perIn = sc === 'capelota' ? $('[data-per2]') : $('[data-per]');
    const per = Math.min(10, Math.max(1, parseInt(perIn.value, 10) || 5));
    try { await store.saveSettings({ ...store.settings, weights: wts, perTeam: per, scoring: sc }); state.scoringDraft = null; toast('Pontuação salva'); } catch (e) { toast(e.message, true); }
  },
  'scoring': el => {
    state.scoringDraft = el.dataset.v;
    $$('[data-act=scoring]').forEach(b => b.classList.toggle('on', b === el));
    const ws = $$('.weights'); ws[0].hidden = el.dataset.v === 'capelota'; ws[1].hidden = el.dataset.v !== 'capelota';
  },
  'load-seed': async () => {
    try {
      const data = await store.fetchSeed();
      await store._ensureBase();
      const plan = store.planSheet(data);
      const ign = plan.ignored;
      const ok = await confirmSheet('Atualizar estatísticas pela planilha?',
        `<b>${plan.months.size} meses</b> da planilha. <b>${plan.matched}</b> atletas da planilha encontrados no app recebem as estatísticas. Fotos, números, apelidos, vínculo e nível continuam como estão.`
        + (ign.length ? `<br><br><b>${ign.length} nomes da planilha não estão no app e serão ignorados:</b> ${ign.map(esc).join(', ')}.` : '')
        + (plan.replaced ? `<br><br>${plan.replaced} rodada(s) lançada(s) no app nesses meses serão trocadas pelo resumo da planilha.` : ''),
        'Atualizar estatísticas', false);
      if (!ok) return;
      const r = await store.importSheet(data, plan);
      toast(`Planilha aplicada: ${r.months} meses, ${r.matched} atletas${r.ignored ? `, ${r.ignored} ignorados` : ''}`);
    } catch (e) { toast(e.message, true); }
  },


  'edit-month': el => editMonthSheet(+el.dataset.y, +el.dataset.m),
  'fix-ids': async el => {
    const list = store.misplacedRounds;
    const ok = await confirmSheet('Corrigir a data das rodadas?', list.map(r => `A rodada de <b>${C.fmtDate(r.date)}</b> sai do lugar de ${C.fmtDate(r.id)} e vai para ${C.fmtDate(r.date)}. Os números não mudam.`).join('<br>') + '<br><br>Uma cópia da versão de agora fica guardada.', 'Corrigir', false);
    if (!ok) return;
    el.disabled = true;
    try {
      const { fixed, skipped } = await store.fixRoundIds();
      toast(fixed.length ? `Corrigido: ${fixed.map(r => C.fmtDate(r.date, { year: false })).join(', ')}` : 'Nada para corrigir');
      if (skipped.length) toast(`Não mexi em ${skipped.map(r => C.fmtDate(r.date, { year: false })).join(', ')}: já existe outra rodada nessa data.`, true);
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'bkp-list': () => roundBackupsSheet(),
  'mt-edit-on': el => {
    const r = roundWithMatches(roundById(el.dataset.r)); if (!r?.matches?.length) { toast('Essa rodada não tem as partidas guardadas.', true); return; }
    state.matchEdit = { rid: r.id, draft: r.matches.map(m => ({ a: m.a, b: m.b })) }; redrawMatches();
  },
  'mt-edit-off': () => { const rid = state.matchEdit?.rid; state.matchEdit = null; redrawMatches(false, rid); },
  'mt-edit-save': async el => {
    const ed = state.matchEdit; const r = ed && roundWithMatches(roundById(ed.rid)); if (!r?.matches?.length) return;
    let cur = r, n = 0;
    ed.draft.forEach((d, k) => { const m = cur.matches[k]; if (d.a !== m.a || d.b !== m.b) { cur = { ...fixRoundMatch(cur, k, d.a, d.b), id: r.id }; n++; } });
    if (!n) { state.matchEdit = null; redrawMatches(false, r.id); return; }
    el.disabled = true;
    try { await store.saveRound(cur, null, 'partidas corrigidas'); state.matchEdit = null; toast(n === 1 ? 'Partida corrigida' : `${n} partidas corrigidas`); }
    catch (e) { toast(e.message, true); el.disabled = false; return; }
    redrawMatches(true, r.id);
  },
  'tour-semi-first': el => {
    const l = L.loadLive(); if (!l?.tour || l.match) return;
    const T = L.tourInfo(l); if (!T?.next?.choose) return;
    l.tour.semiFirst = el.dataset.s; L.saveLive(l); state.livePick = null; render();
  },
  'live-swap': async () => {
    const l = L.loadLive(); const m = l?.match; if (!m) return;
    const [ga, gb] = L.score(m);
    const pick = await matchTeamsSheet({ title: `Trocar times da partida ${m.n}`, teams: l.teams, a: m.a, b: m.b, ga, gb, hint: 'Tocou no time errado? Escolha quem está jogando de cada lado. Gols, cartões e o cronômetro continuam.' });
    if (!pick) return;
    const l2 = L.loadLive(); L.changeMatchTeams(l2, pick.a, pick.b); L.saveLive(l2); toast('Times trocados'); render();
  },
  'live-match-fix': async el => {
    const k = +el.dataset.k;
    const mine = L.loadLive();
    const remote = liveOn();
    // este celular conta a noite: corrige direto. Outro celular conta: manda a correção para ele.
    const here = mine && (!remote || remote.id === mine.id);
    const l = here ? mine : remote;
    const h = l?.history?.[k]; if (!h) return;
    const reopen = !!document.getElementById('lvViewer');
    const pick = await matchTeamsSheet({ title: `Corrigir a ${h.n}ª partida`, teams: l.teams, a: h.a, b: h.b, ga: h.ga, gb: h.gb, hint: 'Escolha quem jogou de cada lado. O placar e os gols continuam iguais; a tabela da noite é refeita.' });
    if (!pick) { if (reopen) openLiveViewer(); return; }
    if (here) { const l2 = L.loadLive(); fixLiveMatch(l2, k, pick.a, pick.b); L.saveLive(l2); toast(`${h.n}ª partida corrigida`); render(); }
    else {
      try { await store.saveLiveFix(l.id, { k, n: h.n, a: pick.a, b: pick.b }); toast(`Correção enviada. Aparece para todos assim que o celular de ${l._by || 'quem está contando'} receber.`); }
      catch (e) { toast(e.message, true); }
    }
    if (reopen) openLiveViewer();
  },
  'aw-step': el => {
    let { y, m } = state.awards; m += +el.dataset.d;
    if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
    state.awards = { y, m }; render(); window.scrollTo(0, 0);
  },
  'aw-go': el => { state.awards = { y: +el.dataset.y, m: +el.dataset.m }; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },

  // sorteio
  'draw-toggle': el => {
    const id = el.dataset.id; state.draw.sel.has(id) ? state.draw.sel.delete(id) : state.draw.sel.add(id); saveDraw(); state.draw.animate = false;
    // buscou e marcou: limpa a busca e deixa o campo pronto para o próximo nome
    const searching = !!state.drawSearch.trim();
    if (searching) state.drawSearch = '';
    const y = window.scrollY; render(); window.scrollTo(0, y);
    if (searching) { const inp = $('#drawSearch'); inp?.focus({ preventScroll: true }); toast(`${dn(playerById(id))} ${state.draw.sel.has(id) ? 'marcado' : 'desmarcado'}`); }
  },
  'draw-mens': () => { store.players.filter(p => p.active !== false && tipoOf(p) === 'M').forEach(p => state.draw.sel.add(p.id)); saveDraw(); render(); },
  'draw-all': () => { store.players.filter(p => p.active !== false).forEach(p => state.draw.sel.add(p.id)); saveDraw(); render(); },
  'draw-none': () => { state.draw.sel.clear(); state.draw.result = null; saveDraw(); render(); },
  'draw-last': () => {
    const r = C.sortedRounds(realRounds())[0] || C.sortedRounds(store.rounds)[0];
    if (!r) { toast('Ainda não tem rodada lançada', true); return; }
    state.draw.sel = new Set(Object.keys(r.entries || {}).filter(id => r.entries[id].p && playerById(id)?.active !== false));
    saveDraw(); render();
  },
  'draw-n': el => { state.draw.n = +el.dataset.n; saveDraw(); render(); },
  'draw-mode': el => { state.draw.mode = el.dataset.m; saveDraw(); render(); },
  'draw-go': () => {
    const ps = [...state.draw.sel].map(playerById).filter(Boolean);
    if (ps.length < state.draw.n) { toast('Marque mais atletas', true); return; }
    const lineAll = ps.filter(p => p.pos !== 'G');
    if (lineAll.length < state.draw.n) { toast('Marque mais atletas de linha', true); return; }
    // fecha os times com 5 cada: se sobrar gente, tem prioridade Mensalista, depois Diarista do Grupo, depois Diarista
    const cap = state.draw.n * PER_TEAM, rank = { M: 0, DG: 1, DN: 2 };
    const line = lineAll.map(p => ({ p, r: (rank[tipoOf(p)] ?? 2) + Math.random() * 0.5 })).sort((a, b) => a.r - b.r).map(x => x.p);
    const inn = line.slice(0, cap), out = line.slice(cap);
    state.draw.result = C.drawTeams(inn, state.draw.n, state.draw.mode).map(t => t.map(p => p.id));
    state.draw.out = out.map(p => p.id); state.draw.caps = {}; saveDraw();
    state.draw.manual = false; state.draw.animate = true; render();
    setTimeout(() => $('#drawResult')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  },
  'draw-manual-new': () => manualTeamsSheet(true),
  'draw-load-pub': () => {
    const pub = store.draw; if (!pub?.teams?.length) return;
    const d = state.draw;
    d.result = pub.teams.map(t => [...t.ids]); d.names = pub.teams.map(t => t.name); d.n = pub.teams.length; d.manual = true; d.out = [];
    d.caps = Object.fromEntries(pub.teams.map((t, i) => [i, t.cap || null]).filter(([, c]) => c));
    pub.teams.forEach(t => t.ids.forEach(id => d.sel.add(id))); (pub.gks || []).forEach(id => d.sel.add(id));
    saveDraw(); manualTeamsSheet(false);
  },
  'draw-rename': el => {
    const i = +el.dataset.i;
    openSheet(`<h2>Nome do time</h2><div class="field"><input class="input" id="tmName" maxlength="24" value="${esc(dName(i))}" autofocus></div>
      <button class="btn primary block" id="tmOk">Salvar nome</button>`, s => {
      const ok = () => { state.draw.names = state.draw.names || []; state.draw.names[i] = s.querySelector('#tmName').value.trim(); saveDraw(); closeSheet(); render(); };
      s.querySelector('#tmOk').onclick = ok;
      s.querySelector('#tmName').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    });
  },
  'draw-manual': () => manualTeamsSheet(false),
  'draw-share': async () => {
    const text = drawShareText();
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  },
  'cx-step': el => { let { y, m } = state.cx; m += +el.dataset.d; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } state.cx.y = y; state.cx.m = m; render(); },
  'cx-debt': () => { closeSheet(); const o = K.overdue(store.players, store.rounds, store.finance, C.isoDate(now()))[0]; Object.assign(state.cx, { y: o?.y || thisY(), m: o?.m || thisM(), tab: 'mens', filter: 'inad' }); if (location.hash === '#/caixa') render(); else location.hash = '#/caixa'; },
  'cx-fixed': el => fixedSheet(el.dataset.k, el.dataset.n),
  'cx-types': el => typesSheet(el.dataset.k),
  'cx-type': el => typeSheet(el.dataset.k),
  'cx-goto': el => { Object.assign(state.cx, { y: +el.dataset.y, m: +el.dataset.m, tab: 'caixa' }); render(); window.scrollTo(0, 0); },
  'cx-goto2': () => { Object.assign(state.cx, { y: +K.FINANCE_START.slice(0, 4), m: +K.FINANCE_START.slice(5, 7) }); render(); },
  'cx-tab': el => { state.cx.tab = el.dataset.t; render(); },
  'cx-filter': el => { state.cx.filter = el.dataset.f; render(); },
  'cx-fee': el => feeSheet(el.dataset.id),
  'cx-day': el => daySheet(el.dataset.id),
  'cx-exp': el => entrySheet('exp', el.dataset.id, el.dataset.cat),
  'cx-inc': el => entrySheet('inc', el.dataset.id, el.dataset.cat),
  'cx-prices': () => pricesSheet(),
  'cx-addfee': async () => {
    const v = cxView(); const inList = new Set(v.fees.map(f => f.id));
    const cands = store.players.filter(p => !inList.has(p.id)).sort((x, y) => dn(x).localeCompare(dn(y)));
    const pid = await pickPlayerSheet('Adicionar mensalista neste mês', cands.map(p => p.id));
    if (!pid) return;
    const v2 = cxView(); v2.doc.fees = { ...(v2.doc.fees || {}), [pid]: { paid: false, amount: v2.doc.prices.mensal } };
    await cxSave(v2, `${dn(playerById(pid))} entrou na lista do mês`);
  },
  'live-start': async () => {
    const teams = drawTeamsList();
    const gks = drawGks();
    if (teams.length < 2) { toast('Sorteie pelo menos 2 times', true); return; }
    if (L.loadLive() || liveOn()) { const ok = await confirmSheet('Já tem uma rodada ao vivo', 'Começar uma nova descarta a que está em andamento.', 'Começar nova'); if (!ok) return; }
    if (gks.length < 2) { const ok = await confirmSheet('Faltam goleiros', `${gks.length === 1 ? 'Só 1 goleiro marcado' : 'Nenhum goleiro marcado'} em "Quem vai jogar". Dá para começar e escolher o goleiro de cada time na partida.`, 'Começar assim', false); if (!ok) return; }
    const opt = await liveStartSheet(teams.length, gks); if (!opt) return;
    L.saveLive(L.newNight(teams, opt.date, gks, { test: opt.test, tour: opt.tour }));
    keepAwake(true);
    location.hash = '#/partida';
  },
  'live-clock': () => { const l = L.loadLive(); if (!l?.match) return;
    if (!l.match.runningSince && !L.elapsed(l.match)) { const nc = [l.match.a, l.match.b].filter(ti => !l.teams[ti].confirmed); if (nc.length) { toast(`Confirme se ${nc.map(ti => l.teams[ti].name).join(' e ')} ${nc.length > 1 ? 'estão completos' : 'está completo'}`, true); return; } } if (L.remaining(l.match) === 0) { liveEndFlow('Tempo esgotado'); return; } L.toggleClock(l); L.saveLive(l); keepAwake(true); render(); },
  'live-goal': el => liveGoal(+el.dataset.team),
  'live-card': el => liveCard(el.dataset.c),
  'live-undo': () => { const l = L.loadLive(); if (!l?.match) return; const e = L.undo(l); L.saveLive(l); render(); if (e) toast('Último lance desfeito'); },
  'live-end': () => liveEndFlow('Encerrar partida'),
  'cam-open': () => openCamera(),
  'clip-play': el => playClip(el.dataset.id),
  'live-gk': el => liveGk(el.dataset.side),
  'live-view': () => openLiveViewer(),
  'sheet-close-go': el => { closeSheet(); location.hash = el.getAttribute('href') || '#/partida'; },
  'live-pick': el => {
    const l = L.loadLive(); if (!l || l.match) return;
    const t = +el.dataset.t;
    let sel = (state.livePick && state.livePick.h === l.history.length && state.livePick.id === l.id) ? [...state.livePick.sel] : L.nextPair(l).filter(x => x != null);
    if (sel.includes(t)) sel = sel.filter(x => x !== t); else { sel.push(t); if (sel.length > 2) sel = sel.slice(-2); }
    state.livePick = { id: l.id, h: l.history.length, sel }; render();
  },
  'live-start-match': () => {
    const l = L.loadLive(); if (!l || l.match) return;
    const sel = (state.livePick && state.livePick.h === l.history.length && state.livePick.id === l.id) ? state.livePick.sel : L.nextPair(l);
    if (sel.length !== 2 || sel[0] == null || sel[1] == null) { toast('Escolha dois times', true); return; }
    const why = l.tour ? L.tourCheck(l, sel[0], sel[1]) : null;
    if (why) { toast(why, true); return; }
    L.startMatch(l, sel[0], sel[1]); state.livePick = null; L.saveLive(l); keepAwake(true); render(); window.scrollTo(0, 0);
  },
  'live-confirm': el => { const l = L.loadLive(); if (!l) return; l.teams[+el.dataset.t].confirmed = true; L.saveLive(l); render(); toast('Time confirmado'); },
  'live-lineup': el => liveLineupSheet(+el.dataset.t),
  'live-next-close': el => { closeSheet(); const l = L.loadLive(); if (!l) return; L.nextMatch(l, +el.dataset.opp); L.saveLive(l); keepAwake(true); render(); window.scrollTo(0, 0); },
  'live-takeover': async () => {
    const lv = liveOn(); if (!lv) return;
    const ok = await confirmSheet('Assumir a contagem?', 'A partida passa a ser controlada por este celular. Use só se o outro celular parou de contar.', 'Assumir', false);
    if (!ok) return;
    const { _at, _by, ...l } = lv; L.saveLive(l); keepAwake(true); render();
  },
  'live-next': el => { const l = L.loadLive(); if (!l) return; L.nextMatch(l, +el.dataset.opp); L.saveLive(l); keepAwake(true); render(); window.scrollTo(0, 0); },
  'live-finish': () => liveFinish(),
  'live-discard': async () => {
    const ok = await confirmSheet('Descartar a noite?', 'Tudo que foi contado nesta noite (partidas, gols, cartões) some e nada vai para as estatísticas. Bom para testar.', 'Descartar');
    if (ok) { L.saveLive(null); keepAwake(false); toast('Noite descartada'); location.hash = '#/inicio'; }
  },
  'live-edit-teams': () => liveEditTeams(),
  'draw-publish': async el => {
    const teams = drawTeamsList();
    const gks = drawGks();
    const n = now(); const date = C.isoDate(n.getDay() === 2 ? n : C.nextGame(n));
    el.disabled = true;
    try { await store.saveDraw({ date, teams, gks }); toast('Times publicados para a galera'); } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'draw-to-round': () => {
    const teams = drawTeamsList();
    state.editor = newEditor(defaultRoundDate(), teams);
    location.hash = '#/lancar';
  },

  // editor
  'ed-toggle': el => {
    const pid = el.dataset.pid; const e = edEntry(pid); e.p = e.p ? 0 : 1;
    // se a pessoa está num time, herda o resultado do time
    if (e.p && state.editor.teams) {
      const ti = state.editor.teams.findIndex(t => t.ids.includes(pid));
      if (ti >= 0 && playerById(pid)?.pos !== 'G') {
        const mate = state.editor.teams[ti].ids.map(id => state.editor.entries[id]).find(x => x && x.p && x !== e && (x.w || x.d || x.l || x.t));
        if (mate) ['w', 'd', 'l', 't'].forEach(f => { e[f] = mate[f] || 0; });
      }
    }
    refreshPlayer(pid);
  },
  'ed-step': el => {
    const { pid, f } = el.dataset; const e = edEntry(pid);
    e[f] = Math.max(0, Math.min(99, (e[f] || 0) + +el.dataset.d));
    const b = document.getElementById(`v-${pid}-${f}`); if (b) b.textContent = e[f];
    const s = $('#edSum'); if (s) s.innerHTML = edSummary();
  },
  'ed-rounds': el => {
    state.editor.rounds = Math.max(1, Math.min(6, state.editor.rounds + +el.dataset.d));
    const b = $('#edRounds'); if (b) b.textContent = state.editor.rounds;
  },
  'ed-title': el => { const e = edEntry(el.dataset.pid); e.t = e.t ? 0 : 1; refreshPlayer(el.dataset.pid); },
  'ed-team': el => {
    const i = +el.dataset.i, f = el.dataset.f, ed = state.editor;
    const members = ed.teams[i].ids.filter(id => playerById(id)?.pos !== 'G');
    const cur = members.map(id => ed.entries[id]).find(e => e && e.p)?.[f] || 0;
    const nv = Math.max(0, Math.min(99, cur + +el.dataset.d));
    members.forEach(id => { const e = edEntry(id); if (e.p) e[f] = nv; });
    render();
  },
  'ed-team-title': el => {
    const i = +el.dataset.i, ed = state.editor;
    const members = ed.teams[i].ids.filter(id => playerById(id)?.pos !== 'G');
    const cur = members.map(id => ed.entries[id]).find(e => e && e.p)?.t || 0;
    members.forEach(id => { const e = edEntry(id); if (e.p) e.t = cur ? 0 : 1; });
    render();
  },
  'ed-save': async el => {
    const ed = state.editor;
    if (ed.summary) {
      const entries = {};
      Object.entries(ed.entries).forEach(([id, e]) => {
        if (!e.p) return;
        const clean = {}; C.FIELDS.forEach(f => { if (e[f]) clean[f] = e[f]; }); entries[id] = clean;
      });
      el.disabled = true;
      try {
        const rounds = Math.max(ed.rounds, ...Object.values(entries).map(e => e.p), 1);
        const r = await store.saveRound({ id: ed.origId, date: ed.date, summary: true, rounds, entries, note: ed.note || '' }, ed.origId);
        const id = ed.origId; state.editor = null;
        toast(r === 'queued' ? 'Salvo. Sincroniza quando a internet voltar.' : 'Mês salvo');
        location.hash = '#/rodada/' + id;
      } catch (e) { toast(e.message, true); el.disabled = false; }
      return;
    }
    if (!ed.date) { toast('Escolha a data da rodada', true); return; }
    const entries = {};
    Object.entries(ed.entries).forEach(([id, e]) => {
      if (!e.p) return;
      const clean = { p: 1 };
      C.FIELDS.forEach(f => { if (f !== 'p' && e[f]) clean[f] = e[f]; });
      entries[id] = clean;
    });
    if (!Object.keys(entries).length) { toast('Marque pelo menos um atleta presente', true); return; }
    const exists = store.rounds.find(r => r.date === ed.date && !r.summary);
    if (exists && exists.id !== ed.origId) {
      const ok = await confirmSheet('Substituir rodada?', `Já existe uma rodada em ${C.fmtDate(ed.date)}. Salvar agora troca os números dela por estes.`, 'Substituir');
      if (!ok) return;
    }
    el.disabled = true;
    try {
      const round = { date: ed.date, entries, note: ed.note || '' };
      if (ed.teams && ed.teams.length) round.teams = ed.teams.map(t => ({ name: t.name, ids: [...t.ids], ...(t.cap && t.ids.includes(t.cap) ? { cap: t.cap } : {}) }));
      const r = await store.saveRound(round, ed.origId);
      const date = ed.date;
      state.editor = null;
      toast(r === 'queued' ? 'Rodada salva. Sincroniza quando a internet voltar.' : 'Rodada salva');
      state.pers.dash = { ...state.pers.dash, type: 'round', date };
      location.hash = '#/rodada/' + date;
    } catch (e) { toast(e.message, true); el.disabled = false; }
  },
  'round-del': async el => {
    const date = el.dataset.date;
    const rr0 = roundById(date);
    const ok = await confirmSheet(rr0?.summary ? 'Apagar resumo do mês?' : 'Apagar rodada?', `${rr0?.summary ? 'O resumo de ' + C.MONTHS[+rr0.date.slice(5, 7) - 1].toLowerCase() : 'A rodada de ' + C.fmtDate(rr0?.date || date)} e todos os números somem das estatísticas.`, 'Apagar');
    if (!ok) return;
    try {
      await store.deleteRound(date); state.editor = null;
      // se era a rodada do aviso "rodada encerrada", tira o aviso do banco também
      if (store.live?.finishedAt && (store.live.date === date || store.live.date === rr0?.date)) store.saveLive(null)?.catch?.(() => {}); toast('Apagado'); location.hash = '#/inicio'; } catch (e) { toast(e.message, true); }
  }
};

document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !sheetRoot.hidden) closeSheet(); });

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el, ev); }
});

document.addEventListener('input', ev => {
  const k = ev.target.dataset?.input;
  if (k === 'search') {
    state.search = ev.target.value;
    // atualiza só o álbum para não perder o foco
    const { totals: T } = C.aggregate(store.rounds, store.players, { type: 'year', y: thisY() }, store.settings);
    const q = state.search.trim().toLowerCase(), f = state.albumFilter;
    const list = store.players.filter(p => albumMatch(p, f))
      .filter(p => !q || (p.name + ' ' + (p.nick || '')).toLowerCase().includes(q)).sort((a, b) => dn(a).localeCompare(dn(b)));
    $('#albumBody').innerHTML = albumBody(list.filter(p => p.active !== false), list.filter(p => p.active === false), p => figurinha(p, { totals: T[p.id] || C.zero() }));
  }
  if (k === 'mt-edit' && state.matchEdit) {
    const d = state.matchEdit.draft[+ev.target.dataset.k]; d[ev.target.dataset.side] = +ev.target.value;
    redrawMatches(); return;
  }
  if (k === 'draw-search') {
    state.drawSearch = ev.target.value;
    const q = fold(state.drawSearch); let any = false;
    $$('#drawPick .pk').forEach(b => { const hit = !q || b.dataset.q.includes(q); b.hidden = !hit; any = any || hit; });
    const nh = $('#drawNoHit'); if (nh) nh.hidden = any;
  }
  if (k === 'ed-note' && state.editor) state.editor.note = ev.target.value;
  if (k === 'team-search') {
    const q = ev.target.value.trim().toLowerCase();
    $$('#pubTeams .team').forEach(t => {
      let hit = false;
      $$('li', t).forEach(li => { const m = q && li.textContent.toLowerCase().includes(q); li.classList.toggle('hit', !!m); hit = hit || m; });
      t.classList.toggle('dim', !!q && !hit);
    });
  }
});
document.addEventListener('change', ev => {
  if (ev.target.dataset?.input === 'ed-date' && state.editor) {
    const d = ev.target.value; if (!d) return;
    const ex = store.rounds.find(r => r.date === d && !r.summary);
    if (ex && ex.id !== state.editor.origId && !state.editor.teams && !Object.values(state.editor.entries).some(e => e.p)) {
      state.editor = newEditor(d); toast(`Abri a rodada de ${C.fmtDate(d)} para editar`);
    } else state.editor.date = d;
    render();
  }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target?.id === 'drawSearch') {
    const vis = $$('#drawPick .pk').filter(b => !b.hidden);
    if (vis.length === 1) { ev.preventDefault(); actions['draw-toggle'](vis[0]); }
  }
});

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt = e; if (route().name === 'ajustes') render(); });

setInterval(() => { if (route().name === 'inicio' && !sheetRoot.innerHTML) { const y = window.scrollY; render(); window.scrollTo(0, y); } }, 60000);

// ================= início =================
(async () => {
  if (!location.hash) history.replaceState(null, '', '#/inicio');
  render();
  await store.init();
  firstData();
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => reg.update()).catch(() => {});
    // quando sai versão nova do app, recarrega sozinho uma vez
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  }
})();

// iPhone: bloqueia o zoom de pinça e de toque duplo
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
let lastTouch = 0;
document.addEventListener('touchend', e => { const t = Date.now(); if (t - lastTouch < 320) e.preventDefault(); lastTouch = t; }, { passive: false });
