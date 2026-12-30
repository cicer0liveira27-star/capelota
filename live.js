// Partida ao vivo: 8 minutos ou 2 gols (o que vier primeiro; no torneio, 8 minutos corridos sem limite de gols), rodízio de times e lançamento automático da rodada.
// Regras da Capelota:
//  - a comissão escolhe livremente quais times jogam cada partida (o app só sugere: quem vence fica)
//  - antes do primeiro jogo de cada time, confirma-se se o time está completo; se faltar alguém,
//    entra um jogador de um time que está de fora, e gols/assistências contam para quem fez
//  - cartão azul: 2 minutos fora; amarelo: continua; vermelho: fora até o fim da partida
//  - expulso (vermelho) desfalca o time nos 2 primeiros minutos da partida seguinte desse time
//  - quem está fora por 2 minutos (azul ou expulsão do jogo anterior) volta na hora se o time dele levar gol
//  - torneio: fase de grupos (todos contra todos), os 4 primeiros vão para a semifinal (1º×4º, 2º×3º) e final
//  - goleiros ficam soltos: a cada partida escolhe-se quem está no gol de cada time
// O estado fica no aparelho do master que está contando e é publicado no banco para todo mundo acompanhar.
import * as C from './calc.js';

const LS = 'capelota:live';
export const MATCH_MS = 8 * 60 * 1000;
export const GOALS_TO_WIN = 2;
export const BLUE_MS = 2 * 60 * 1000;

let publisher = null;
export function setPublisher(fn) { publisher = fn; }

// Todos os masters controlam a mesma partida: o estado vale o mais recente entre este aparelho e o banco.
// remote() devolve { live, at }: a rodada publicada (ou null) e quando ela foi gravada.
let remote = null;
export function setRemote(fn) { remote = fn; }
function loadLocal() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
export function loadLive() {
  const local = loadLocal();
  if (local?.test) return local; // teste fica só neste aparelho
  const r = remote?.(); if (!r) return local;
  const cloud = r.live && !r.live.finishedAt && !r.live.test ? r.live : null;
  const lr = local?.rev || 0;
  if (cloud) {
    const cr = cloud.rev || r.at || 0;
    if (!local || cr > lr || cloud.id !== local.id && cr >= lr) {
      const { _at, _by, ...c } = cloud;
      try { localStorage.setItem(LS, JSON.stringify(c)); } catch (e) {}
      return c;
    }
    return local;
  }
  // no banco não há rodada ao vivo: se ela foi encerrada/descartada depois da última mudança daqui, some daqui também
  if (local && (r.at || 0) > lr) { try { localStorage.removeItem(LS); } catch (e) {} return null; }
  return local;
}
// Rodada de teste (l.test): fica só neste celular. Não é publicada para a galera, não troca a rodada
// ao vivo/encerrada que está no banco e, ao encerrar, não vai para as estatísticas.
export function saveLive(l) {
  const prev = loadLocal();
  if (l) l.rev = Math.max(Date.now(), (prev?.rev || 0) + 1);
  try { if (l) localStorage.setItem(LS, JSON.stringify(l)); else localStorage.removeItem(LS); } catch (e) {}
  if (l ? l.test : prev?.test) return;
  try { publisher?.(l); } catch (e) {}
}

// teams: [{ name, ids }]; gks: ids dos goleiros soltos
export function newNight(teams, date, gks = [], opts = {}) {
  const l = {
    ...(opts.tour ? { tour: { order: opts.tour.order === 'hora' ? 'hora' : 'fixa', gkL: opts.tour.gkL || null, gkR: opts.tour.gkR || null } } : {}),
    id: 'n-' + Date.now().toString(36),
    test: !!opts.test,
    date, teams: teams.map((t, i) => ({ name: t.name || ['Time A', 'Time B', 'Time C', 'Time D', 'Time E', 'Time F'][i], ids: [...t.ids], cap: t.cap && t.ids.includes(t.cap) ? t.cap : null })),
    gks: [...gks],
    queue: teams.map((_, i) => i), // ordem sugerida
    match: null,
    history: []
  };
  l.teams.forEach(t => { t.absent = []; t.confirmed = false; });
  return l;
}

export function newMatch(a, b, n, gkA = null, gkB = null, lineups = {}) {
  return { n, a, b, gkA, gkB, lineups, elapsed: 0, runningSince: null, events: [], carry: [], ended: false };
}

// Escalação padrão de um time: o elenco menos quem está marcado como ausente
export function defaultLineup(l, ti) { const t = l.teams[ti]; return t.ids.filter(id => !(t.absent || []).includes(id)); }
// Quem está escalado por um time na partida em andamento
export function lineupOf(l, ti) { const m = l.match; return (m && m.lineups && m.lineups[ti]) || defaultLineup(l, ti); }

export function elapsed(m) { return m.elapsed + (m.runningSince ? Date.now() - m.runningSince : 0); }
export function remaining(m) { return Math.max(0, MATCH_MS - elapsed(m)); }
export function fmtClock(ms) { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

export function score(m) {
  let a = 0, b = 0;
  m.events.forEach(e => { if (e.type === 'g') { if (e.team === m.a) a++; else b++; } });
  return [a, b];
}

// Quem está fora agora:
//  - vermelho: até o fim da partida
//  - azul: 2 minutos
//  - 'c': expulso no jogo anterior, cumprindo 2 minutos no começo deste
// Azul e 'c' voltam antes se o time deles levar gol (um atleta volta a cada gol sofrido, o mais antigo primeiro).
export function suspensions(m) {
  const list = [];
  (m.carry || []).forEach(c => list.push({ pid: c.pid, team: c.team, kind: 'c', at: 0 }));
  m.events.forEach(e => { if (e.type === 'b') list.push({ pid: e.pid, team: e.team, kind: 'b', at: e.at || 0 }); });
  list.sort((x, y) => x.at - y.at);
  m.events.filter(e => e.type === 'g').forEach(g => {
    const at = g.at || 0;
    const s = list.find(x => !x.back && x.team !== g.team && x.at <= at && at - x.at < BLUE_MS);
    if (s) s.back = at;
  });
  return list;
}
export function suspended(m) {
  const now = elapsed(m), out = [];
  m.events.forEach(e => { if (e.type === 'r') out.push({ pid: e.pid, team: e.team, kind: 'r', left: null }); });
  suspensions(m).forEach(x => { if (x.back == null && now - x.at < BLUE_MS) out.push({ pid: x.pid, team: x.team, kind: x.kind, left: BLUE_MS - (now - x.at) }); });
  return out;
}

export function toggleClock(l) {
  const m = l.match;
  if (m.runningSince) { m.elapsed += Date.now() - m.runningSince; m.runningSince = null; }
  else if (!m.ended) m.runningSince = Date.now();
}

export function pause(l) { const m = l.match; if (m.runningSince) { m.elapsed += Date.now() - m.runningSince; m.runningSince = null; } }

export function addEvent(l, ev) { l.match.events.push({ ...ev, at: elapsed(l.match) }); }
export function undo(l) { return l.match.events.pop(); }

// Partidas disputadas por cada time na noite
export function playedCount(l) {
  const c = l.teams.map(() => 0);
  l.history.forEach(h => { c[h.a]++; c[h.b]++; });
  return c;
}

// Fecha a partida. Vitória: vencedor fica, perdedor vai para o fim da fila.
// Empate: os dois saem e voltam para a fila, primeiro quem jogou menos.
export function endMatch(l, opts = {}) {
  const m = l.match; pause(l);
  const [ga, gb] = score(m);
  const winner = ga > gb ? m.a : gb > ga ? m.b : null;
  const h = { n: m.n, a: m.a, b: m.b, ga, gb, winner, gkA: m.gkA || null, gkB: m.gkB || null, lineups: { [m.a]: lineupOf(l, m.a), [m.b]: lineupOf(l, m.b) }, events: m.events, time: elapsed(m) };
  if (m.stage) h.stage = m.stage;
  if (winner == null && opts.pen != null && (opts.pen === m.a || opts.pen === m.b)) h.pen = opts.pen;
  if (m.carry?.length) h.carry = m.carry;
  l.history.push(h);
  // expulso: desfalca o time nos 2 primeiros minutos da próxima partida dele
  l.carry = (l.carry || []).filter(c => c.team !== m.a && c.team !== m.b);
  m.events.filter(e => e.type === 'r' && e.pid).forEach(e => l.carry.push({ pid: e.pid, team: e.team }));
  // fila só para sugerir o próximo jogo: quem jogou vai para o fim (o vencedor fica)
  const out = winner != null ? [winner === m.a ? m.b : m.a] : [m.a, m.b];
  l.queue = l.queue.filter(i => !out.includes(i) && i !== winner).concat(out);
  l.stay = winner;
  l.lastGk = { [m.a]: m.gkA || null, [m.b]: m.gkB || null };
  l.match = null;
  return { winner, ga, gb };
}

// Sugestão do próximo confronto (a comissão pode trocar à vontade): [time A, time B]
export function nextPair(l) {
  if (l.tour) { const t = tourInfo(l); return t.next?.pair ? [...t.next.pair] : [null, null]; }
  if (!l.history.length) return [0, 1];
  const waiting = l.queue.filter(i => i !== l.stay);
  if (l.stay != null) return [l.stay, waiting[0]];
  return [waiting[0], waiting[1]];
}

// Começa a partida entre os times a e b
// Goleiros: quem estava no gol de um time continua com ele; os outros vão para quem entra.
export function startMatch(l, a, b) {
  // o vencedor que não for escalado agora volta para a frente da fila
  if (l.stay != null && l.stay !== a && l.stay !== b && !l.queue.includes(l.stay)) l.queue.unshift(l.stay);
  l.queue = l.queue.filter(i => i !== a && i !== b);
  const prev = l.lastGk || {};
  const gks = l.gks || [];
  let gkA = prev[a] || null, gkB = prev[b] || null;
  const used = new Set([gkA, gkB].filter(Boolean));
  const free = gks.filter(g => !used.has(g));
  if (!gkA) gkA = free.shift() || null;
  if (!gkB) gkB = free.shift() || null;
  if (gkA && gkA === gkB) gkB = free.shift() || null;
  // torneio com goleiro fixo por lado: o da esquerda pega o time A da partida, o da direita o time B
  if (l.tour?.gkL || l.tour?.gkR) { gkA = l.tour.gkL || gkA; gkB = l.tour.gkR || gkB; }
  l.match = newMatch(a, b, l.history.length + 1, gkA, gkB, { [a]: defaultLineup(l, a), [b]: defaultLineup(l, b) });
  // expulsos do jogo anterior desses times começam fora por 2 minutos
  l.match.carry = (l.carry || []).filter(c => c.team === a || c.team === b);
  l.carry = (l.carry || []).filter(c => c.team !== a && c.team !== b);
  if (l.tour) l.match.stage = tourInfo(l).next?.stage || null;
  l.stay = null;
  return l.match;
}

// ================= TORNEIO =================
// Ordem pronta dos jogos da fase de grupos. Para 5 times é a tabela da Capelota
// (cada time descansa entre um jogo e outro); para outros números, rodízio de todos contra todos.
const ORDER5 = [[0, 1], [2, 3], [4, 0], [1, 2], [3, 4], [0, 2], [4, 1], [3, 0], [2, 4], [1, 3]];
export function groupOrder(n) {
  if (n === 5) return ORDER5.map(p => [...p]);
  const ids = Array.from({ length: n }, (_, i) => i); if (n % 2) ids.push(null);
  const out = [], k = ids.length;
  for (let r = 0; r < k - 1; r++) {
    for (let i = 0; i < k / 2; i++) { const a = ids[i], b = ids[k - 1 - i]; if (a != null && b != null) out.push(r % 2 ? [b, a] : [a, b]); }
    ids.splice(1, 0, ids.pop());
  }
  return out;
}
const samePair = (h, a, b) => (h.a === a && h.b === b) || (h.a === b && h.b === a);
// Vencedor de uma partida (no mata-mata, empate vai para os pênaltis)
export const winnerOf = h => h.winner != null ? h.winner : (h.pen ?? null);
export const STAGE_NAME = { g: 'Fase de grupos', s1: 'Semifinal 1', s2: 'Semifinal 2', f: 'Final' };

// Situação do torneio: tabela dos grupos, chaveamento e qual é o próximo jogo
export function tourInfo(l) {
  if (!l?.tour) return null;
  const n = l.teams.length;
  const G = l.history.filter(h => h.stage === 'g');
  const totalG = n * (n - 1) / 2;
  const groupDone = G.length >= totalG;
  const table = standings({ teams: l.teams, history: G });
  const hasSemis = n >= 4;
  const S1 = l.history.find(h => h.stage === 's1'), S2 = l.history.find(h => h.stage === 's2'), F = l.history.find(h => h.stage === 'f');
  const top = table.map(t => t.i);
  const semis = groupDone && hasSemis ? [[top[0], top[3]], [top[1], top[2]]] : null;
  let final = null;
  if (hasSemis) { if (S1 && S2 && winnerOf(S1) != null && winnerOf(S2) != null) final = [winnerOf(S1), winnerOf(S2)]; }
  else if (groupDone) final = [top[0], top[1]];
  const champion = F ? winnerOf(F) : null;
  const left = groupDone ? [] : (l.tour.order === 'fixa' ? groupOrder(n) : allPairs(n)).filter(([a, b]) => !G.some(h => samePair(h, a, b)));
  let next = null;
  if (!groupDone) next = { stage: 'g', pair: l.tour.order === 'fixa' ? left[0] : suggestGroupPair(l, left), left };
  // o 1º colocado escolhe se joga a primeira ou a segunda semifinal (para não emendar direto do último jogo dos grupos)
  else if (hasSemis && !S1 && !S2) { const first = l.tour.semiFirst === 's2' ? 's2' : 's1'; next = { stage: first, pair: first === 's1' ? semis[0] : semis[1], choose: true }; }
  else if (hasSemis && !S1) next = { stage: 's1', pair: semis[0] };
  else if (hasSemis && !S2) next = { stage: 's2', pair: semis[1] };
  else if (!F && final) next = { stage: 'f', pair: final };
  const out = groupDone ? (hasSemis ? top.slice(4) : top.slice(2)) : [];
  return { n, G, totalG, groupDone, table, semis, final, champion, S1, S2, F, next, out, hasSemis };
}
function allPairs(n) { const o = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) o.push([a, b]); return o; }
// Ordem na hora: sugere o confronto entre os times que jogaram menos, evitando quem acabou de jogar
function suggestGroupPair(l, left) {
  if (!left.length) return null;
  const pc = playedCount({ teams: l.teams, history: l.history.filter(h => h.stage === 'g') });
  const last = l.history[l.history.length - 1];
  const tired = t => last && (last.a === t || last.b === t) ? 10 : 0;
  return left.slice().sort((x, y) => (pc[x[0]] + pc[x[1]] + tired(x[0]) + tired(x[1])) - (pc[y[0]] + pc[y[1]] + tired(y[0]) + tired(y[1])))[0];
}
// O confronto escolhido vale para esta fase? Devolve o motivo quando não vale.
export function tourCheck(l, a, b) {
  const t = tourInfo(l); if (!t?.next) return null; // torneio acabou: amistosos liberados
  if (t.next.stage === 'g') return t.G.some(h => samePair(h, a, b)) ? 'Esses dois já se enfrentaram na fase de grupos.' : null;
  const [x, y] = t.next.pair;
  return samePair({ a, b }, x, y) ? null : `Na ${STAGE_NAME[t.next.stage].toLowerCase()} jogam os times certos do chaveamento.`;
}
// Troca os times da partida em andamento (alguém tocou no time errado). Gols e cartões seguem o lado.
export function changeMatchTeams(l, na, nb) {
  const m = l.match; if (!m || na === nb) return;
  const oa = m.a, ob = m.b;
  const map = { [oa]: na, [ob]: nb };
  m.events.forEach(e => { if (e.team in map) e.team = map[e.team]; });
  const lu = {};
  [na, nb].forEach(t => { lu[t] = (t === oa || t === ob) && m.lineups?.[t] ? m.lineups[t] : defaultLineup(l, t); });
  m.lineups = lu;
  m.a = na; m.b = nb;
  // quem saiu volta para a frente da fila; quem entrou sai dela
  const out = [oa, ob].filter(t => t !== na && t !== nb);
  l.queue = out.concat(l.queue.filter(i => i !== na && i !== nb && !out.includes(i)));
}
export function nextMatch(l, opp) { const [a, b] = nextPair(l); return startMatch(l, a, opp != null && opp !== a ? opp : b); }

// Soma a noite inteira em estatísticas por atleta (formato das rodadas do app)
export function nightEntries(l, posOf) {
  const E = {};
  const get = pid => E[pid] || (E[pid] = { p: 1 });
  const inc = (pid, f, v = 1) => { const e = get(pid); e[f] = (e[f] || 0) + v; };
  // presença: quem entrou em campo em alguma partida (ou o elenco, em noites sem escalação registrada)
  const hasLineups = l.history.some(h => h.lineups);
  if (hasLineups) l.history.forEach(h => Object.values(h.lineups || {}).forEach(ids => ids.forEach(get)));
  else l.teams.forEach(t => t.ids.forEach(get));
  (l.gks || []).forEach(get);
  const wins = l.teams.map(() => 0);
  l.history.forEach(h => {
    const res = (ti, gf, gc, gk) => {
      ((h.lineups && h.lineups[ti]) || l.teams[ti].ids).forEach(pid => {
        if (posOf(pid) === 'G') { if (!gk) { inc(pid, 'mj'); inc(pid, 'gc', gc); if (gc === 0) inc(pid, 'cs'); } return; }
        inc(pid, gf > gc ? 'w' : gf === gc ? 'd' : 'l');
      });
      // goleiro solto que estava no gol desse time
      if (gk) { inc(gk, 'mj'); inc(gk, 'gc', gc); if (gc === 0) inc(gk, 'cs'); }
    };
    res(h.a, h.ga, h.gb, h.gkA); res(h.b, h.gb, h.ga, h.gkB);
    if (h.winner != null) wins[h.winner]++;
    h.events.forEach(e => {
      if (e.type === 'g') { if (e.pid) inc(e.pid, 'g'); if (e.ast) inc(e.ast, 'a'); }
      if (e.type === 'y' && e.pid) inc(e.pid, 'y');
      if (e.type === 'r' && e.pid) inc(e.pid, 'r');
      if (e.type === 'b' && e.pid) inc(e.pid, 'b');
    });
  });
  // título: no torneio, o campeão da final; nas noites normais, o primeiro da classificação
  const T = l.tour ? tourInfo(l) : null;
  if (T && T.champion != null) l.teams[T.champion].ids.forEach(pid => { if (posOf(pid) !== 'G' && E[pid]) inc(pid, 't'); });
  const st = standings(l), top = st[0];
  if (!T && top && top.pts > 0) st.filter(t => t.pts === top.pts && t.sg === top.sg && t.gf === top.gf).forEach(t => l.teams[t.i].ids.forEach(pid => { if (posOf(pid) !== 'G' && E[pid]) inc(pid, 't'); }));
  // limpa zeros (menos gols sofridos de goleiro que jogou)
  Object.values(E).forEach(e => Object.keys(e).forEach(k => { if (!e[k] && !(k === 'gc' && e.mj)) delete e[k]; }));
  Object.values(E).forEach(e => { e.p = 1; });
  return { entries: E, wins };
}

// Classificação da noite: vitória 3, empate 1, derrota 0. Desempate: saldo de gols, depois gols feitos.
export function standings(l) {
  const T = l.teams.map((t, i) => ({ i, j: 0, v: 0, e: 0, d: 0, pts: 0, gf: 0, gs: 0, sg: 0 }));
  l.history.forEach(h => {
    const add = (ti, gf, gs) => { const t = T[ti]; t.j++; t.gf += gf; t.gs += gs; if (gf > gs) { t.v++; t.pts += 3; } else if (gf === gs) { t.e++; t.pts += 1; } else t.d++; };
    add(h.a, h.ga, h.gb); add(h.b, h.gb, h.ga);
  });
  T.forEach(t => { t.sg = t.gf - t.gs; });
  return T.sort((x, y) => (y.pts - x.pts) || (y.sg - x.sg) || (y.gf - x.gf) || (x.i - y.i));
}

// Destaques ao vivo (partidas encerradas + a que está rolando): artilheiro, garçom e goleiro menos vazado
export function liveLeaders(l) {
  const g = {}, a = {}, gk = {};
  const matches = [...l.history, ...(l.match ? [{ ...l.match, ga: score(l.match)[0], gb: score(l.match)[1], gkA: l.match.gkA, gkB: l.match.gkB, live: true }] : [])];
  matches.forEach(h => {
    (h.events || []).forEach(e => { if (e.type === 'g') { if (e.pid) g[e.pid] = (g[e.pid] || 0) + 1; if (e.ast) a[e.ast] = (a[e.ast] || 0) + 1; } });
    const add = (id, gc) => { if (!id) return; const x = gk[id] || (gk[id] = { id, mj: 0, gc: 0, cs: 0 }); x.mj++; x.gc += gc; if (!gc && !h.live) x.cs++; };
    if (!h.live || h.events?.length || h.elapsed || h.runningSince) { add(h.gkA, h.gb); add(h.gkB, h.ga); }
  });
  const top = o => { const max = Math.max(0, ...Object.values(o)); return max ? { v: max, ids: Object.keys(o).filter(k => o[k] === max) } : { v: 0, ids: [] }; };
  const gks = Object.values(gk);
  const maxMj = Math.max(0, ...gks.map(x => x.mj));
  const ok = gks.filter(x => x.mj >= Math.ceil(maxMj / 2)).sort((x, y) => (x.gc - y.gc) || (y.cs - x.cs) || (y.mj - x.mj));
  const best = ok[0] ? ok.filter(x => x.gc === ok[0].gc && x.cs === ok[0].cs && x.mj === ok[0].mj) : [];
  return { art: top(g), gar: top(a), gk: best.length ? { ids: best.map(x => x.id), gc: best[0].gc, mj: best[0].mj } : { ids: [], gc: 0, mj: 0 } };
}

export function teamWins(l) {
  const w = l.teams.map(() => 0);
  l.history.forEach(h => { if (h.winner != null) w[h.winner]++; });
  return w;
}

export { C };
