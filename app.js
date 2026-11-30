'use strict';

const HOST = 'https://fr.arkhamdb.com';
const API = HOST + '/api/public';
const OWN_KEY = 'ahc.owned.v1';

const ICONS = {
  willpower: '🧠', intellect: '📖', combat: '⚔️', agility: '👣', wild: '✳️',
  elder_sign: '🧲', health: '❤️', sanity: '🌀', resource: '🪙', clue: '🔍',
  action: '⚡', reaction: '💬', free: '🆓', fast: '⏩',
  skull: '💀', cultist: '🕯️', tablet: '📜', elder_thing: '👁️', auto_fail: '❌',
  surge: '⬆️', retaliate: '👊', alert: '❗', spawn: '🐣', haunted: '👻',
  hunter: '🏹', ambush: '🎯', prey: '🔖', bolt: '🔆',
  guardian: '🛡️', seeker: '🔎', rogue: '🗡️', mystic: '🔮', survivor: '🎒', neutral: '⚪',
  exceptional: '💠', myriad: '♾️', damage: '💥', horror: '😱', shroud: '🕯️'
};

const FACTION_ORDER = ['guardian', 'seeker', 'rogue', 'mystic', 'survivor', 'neutral', 'mythos'];

const DEFAULT_FILTERS = {
  q: '', faction: '', type: '', cost: '', xp: '', kind: 'all', pack: '',
  group: 'pack', sort: 'position', ownedOnly: false, doubleOnly: false
};

const state = {
  packs: [],
  cycles: [],
  byCycle: new Map(),
  cards: [],
  owned: new Set(),
  filters: { ...DEFAULT_FILTERS }
};

const el = id => document.getElementById(id);

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function formatText(t) {
  if (t == null) return '';
  let s = esc(t);
  s = s.replace(/&lt;(\/?)(b|i|em|strong|u)&gt;/gi, '<$1$2>');
  s = s.replace(/\[\[([^\]]+)\]\]/g, '<b class="kw">$1</b>');
  s = s.replace(/\[([a-z_]+)\]/g, (m, k) => ICONS[k] ? `<span class="ic ic-${k}" title="${k}">${ICONS[k]}</span>` : m);
  return s.replace(/\n/g, '<br>');
}

function imgUrl(c) {
  if (!c) return '';
  if (c.imagesrc) return HOST + c.imagesrc;
  if (c.image_url) return c.image_url;
  return '';
}

const IMG_FR = 'https://assets.arkhamhorror.app/img/arkham/fr/cards/';

function frImg(raw) {
  if (!raw || !raw.imagesrc) return '';
  const base = String(raw.imagesrc).split('/').pop().replace(/\.(png|jpe?g)$/i, '');
  return IMG_FR + base + '.avif';
}

function setImg(imgEl, frUrl, fallbackUrl) {
  imgEl.onerror = () => { imgEl.onerror = null; if (fallbackUrl && imgEl.src !== fallbackUrl) imgEl.src = fallbackUrl; };
  imgEl.src = frUrl || fallbackUrl || '';
}

function normCard(c) {
  return {
    raw: c,
    code: c.code,
    name: c.name || '',
    realName: c.real_name || '',
    subname: c.subname || '',
    packCode: c.pack_code || '',
    packName: c.pack_name || '',
    typeCode: c.type_code || '',
    typeName: c.type_name || '',
    subtypeCode: c.subtype_code || '',
    subtypeName: c.subtype_name || '',
    factionCode: c.faction_code || '',
    factionName: c.faction_name || '',
    position: c.position || 0,
    quantity: c.quantity == null ? 1 : c.quantity,
    cost: c.cost,
    xp: c.xp,
    slot: c.slot || '',
    traits: c.traits || '',
    realTraits: c.real_traits || '',
    text: c.text || '',
    realText: c.real_text || '',
    flavor: c.flavor || '',
    doubleSided: !!c.double_sided,
    img: imgUrl(c),
    imgFr: frImg(c),
    backImg: c.backimagesrc ? HOST + c.backimagesrc : null,
    backImgFr: c.backimagesrc ? frImg({ imagesrc: c.backimagesrc }) : null,
    backName: c.back_name || '',
    backText: c.back_text || '',
    backFlavor: c.back_flavor || '',
    linked: c.linked_card ? {
      code: c.linked_card.code,
      name: c.linked_card.name || '',
      text: c.linked_card.text || '',
      img: imgUrl(c.linked_card),
      imgFr: frImg(c.linked_card),
      backImg: c.linked_card.backimagesrc ? HOST + c.linked_card.backimagesrc : null,
      backImgFr: c.linked_card.backimagesrc ? frImg({ imagesrc: c.linked_card.backimagesrc }) : null
    } : null,
    encounter: !!c.encounter_set_code || c.type_code === 'act' || c.type_code === 'agenda',
    encounterSet: c.encounter_set_name || '',
    skills: {
      willpower: c.skill_willpower,
      intellect: c.skill_intellect,
      combat: c.skill_combat,
      agility: c.skill_agility
    },
    health: c.health,
    sanity: c.sanity,
    fight: c.enemy_fight,
    evade: c.enemy_evade,
    damage: c.enemy_damage,
    horror: c.enemy_horror,
    shroud: c.shroud,
    clues: c.clues,
    deckLimit: c.deck_limit,
    isUnique: !!c.is_unique,
    permanent: !!c.permanent,
    exceptional: !!c.exceptional,
    myriad: !!c.myriad,
    illustrator: c.illustrator || ''
  };
}

function hasVerso(c) {
  return !!(c.backImg || c.linked);
}

function versoOf(c) {
  if (c.linked) {
    return {
      img: c.linked.img || c.linked.backImg || '',
      imgFr: c.linked.imgFr || c.linked.backImgFr || '',
      name: c.linked.name || 'Verso',
      text: c.linked.text || '',
      flavor: ''
    };
  }
  if (c.backImg) {
    return { img: c.backImg, imgFr: c.backImgFr || '', name: c.backName || 'Verso', text: c.backText || '', flavor: c.backFlavor || '' };
  }
  return null;
}

function matches(c, filters) {
  const f = { ...DEFAULT_FILTERS, ...(filters || {}) };
  if (f.kind === 'player' && c.encounter) return false;
  if (f.kind === 'encounter' && !c.encounter) return false;
  if (f.faction && c.factionCode !== f.faction) return false;
  if (f.type && c.typeCode !== f.type) return false;
  if (f.pack && c.packCode !== f.pack) return false;
  if (f.cost) {
    const cost = c.cost == null ? 'null' : String(c.cost);
    if (cost !== f.cost) return false;
  }
  if (f.xp) {
    const xp = c.xp == null ? 'null' : String(c.xp);
    if (xp !== f.xp) return false;
  }
  if (f.ownedOnly && !state.owned.has(c.code)) return false;
  if (f.doubleOnly && !hasVerso(c)) return false;
  if (f.q) {
    const q = String(f.q).toLowerCase();
    const hay = [c.name, c.realName, c.subname, c.text, c.realText, c.traits, c.realTraits, c.code, c.packName, c.encounterSet, c.typeName, c.factionName]
      .join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function applyFilters(cards, filters) {
  return cards.filter(c => matches(c, filters));
}

function sortCards(cards, mode) {
  const arr = [...cards];
  if (mode === 'name') arr.sort((a, b) => a.name.localeCompare(b.name, 'fr') || a.code.localeCompare(b.code));
  else if (mode === 'cost') arr.sort((a, b) => (a.cost == null ? 99 : +a.cost) - (b.cost == null ? 99 : +b.cost) || a.name.localeCompare(b.name, 'fr'));
  else if (mode === 'xp') arr.sort((a, b) => (a.xp == null ? -1 : +a.xp) - (b.xp == null ? -1 : +b.xp) || a.name.localeCompare(b.name, 'fr'));
  else if (mode === 'quantity') arr.sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, 'fr'));
  else arr.sort((a, b) => (a.position - b.position) || a.code.localeCompare(b.code));
  return arr;
}

function groupCards(cards, f) {
  const sorted = sortCards(cards, f.sort);
  if (f.group === 'faction') {
    const m = new Map();
    for (const c of sorted) {
      if (!m.has(c.factionCode)) m.set(c.factionCode, []);
      m.get(c.factionCode).push(c);
    }
    const idx = k => { const i = FACTION_ORDER.indexOf(k); return i === -1 ? 50 : i; };
    return [...m.entries()]
      .sort((a, b) => idx(a[0]) - idx(b[0]))
      .map(([k, list]) => ({ title: list[0].factionName || k, sub: 'classe · ' + list.length + ' carte(s)', cards: list }));
  }
  if (f.group === 'type') {
    const m = new Map();
    for (const c of sorted) {
      if (!m.has(c.typeCode)) m.set(c.typeCode, []);
      m.get(c.typeCode).push(c);
    }
    return [...m.entries()]
      .sort((a, b) => a[1][0].typeName.localeCompare(b[1][0].typeName, 'fr'))
      .map(([k, list]) => ({ title: list[0].typeName || k, sub: 'type · ' + list.length + ' carte(s)', cards: list }));
  }
  const m = new Map();
  for (const c of sorted) {
    if (!m.has(c.packCode)) m.set(c.packCode, []);
    m.get(c.packCode).push(c);
  }
  const packsInfo = new Map(state.packs.map(p => [p.code, p]));
  return [...m.entries()]
    .map(([code, list]) => {
      const p = packsInfo.get(code);
      const cycName = p ? (state.byCycle.get(p.cycle_position) || '') : '';
      const sum = list.reduce((s, c) => s + c.quantity, 0);
      return {
        title: p ? p.name : code,
        sub: (cycName ? cycName + ' · ' : '') + list.length + ' carte(s) · ' + sum + ' exemplaire(s) au total',
        cards: list,
        cyclePos: p ? p.cycle_position : 999,
        packPos: p ? p.position : 999
      };
    })
    .sort((a, b) => (a.cyclePos - b.cyclePos) || (a.packPos - b.packPos));
}

async function fetchJsonProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' — ' + url);
  const total = +res.headers.get('content-length') || 0;
  if (!res.body || !res.body.getReader) {
    const j = await res.json();
    if (onProgress) onProgress(100);
    return j;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (onProgress && total) onProgress(Math.min(99, Math.round(received / total * 100)));
  }
  if (onProgress) onProgress(100);
  const text = await new Blob(chunks).text();
  return JSON.parse(text);
}

function loadOwned() {
  try {
    state.owned = new Set(JSON.parse(localStorage.getItem(OWN_KEY) || '[]'));
  } catch (e) {
    state.owned = new Set();
  }
}

function saveOwned() {
  try { localStorage.setItem(OWN_KEY, JSON.stringify([...state.owned])); } catch (e) { /* stockage indisponible */ }
}

function toggleOwn(code) {
  if (state.owned.has(code)) state.owned.delete(code); else state.owned.add(code);
  saveOwned();
  refreshOwnedUI();
  if (state.filters.ownedOnly) render();
  if (modalCard && modalCard.code === code && !el('modal').classList.contains('hidden')) {
    el('modal-info').innerHTML = infoHtml(modalCard, modalSide);
    bindModalOwn();
  }
}

function refreshOwnedUI() {
  el('owned-count').textContent = '★ ' + state.owned.size;
  document.querySelectorAll('.card[data-code]').forEach(t => {
    const on = state.owned.has(t.dataset.code);
    t.classList.toggle('owned', on);
    const b = t.querySelector('.own');
    if (b) b.textContent = on ? '★' : '☆';
  });
}

function buildPackTree() {
  const root = el('pack-tree');
  root.innerHTML = '';
  const filter = (el('pack-filter').value || '').toLowerCase();
  const byCycle = new Map();
  for (const p of state.packs) {
    if (filter && !p.name.toLowerCase().includes(filter)) continue;
    if (!byCycle.has(p.cycle_position)) byCycle.set(p.cycle_position, []);
    byCycle.get(p.cycle_position).push(p);
  }
  const cyclesSorted = [...byCycle.keys()].sort((a, b) => a - b);
  for (const cyc of cyclesSorted) {
    const det = document.createElement('details');
    det.open = true;
    const sum = document.createElement('summary');
    sum.textContent = state.byCycle.get(cyc) || ('Cycle ' + cyc);
    det.appendChild(sum);
    const packs = byCycle.get(cyc).sort((a, b) => a.position - b.position);
    for (const p of packs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pack-item' + (state.filters.pack === p.code ? ' active' : '') + (p.replaced ? ' replaced' : '');
      b.innerHTML = '<span>' + esc(p.name) + '</span>' + (p.known ? '<span class="pack-n">' + p.known + '</span>' : '');
      if (p.replaced) b.title = 'Édition remplacée par une réédition plus récente';
      b.addEventListener('click', () => {
        state.filters.pack = state.filters.pack === p.code ? '' : p.code;
        state.filters.group = 'pack';
        el('f-group').value = 'pack';
        buildPackTree();
        render();
      });
      det.appendChild(b);
    }
    root.appendChild(det);
  }
  if (!cyclesSorted.length) root.innerHTML = '<p class="empty">Aucune boîte ne correspond.</p>';
}

function buildFilterOptions() {
  const keep = id => el(id).value;
  const fF = el('f-faction'), fT = el('f-type'), fC = el('f-cost'), fX = el('f-xp');
  const prev = { f: keep('f-faction'), t: keep('f-type'), c: keep('f-cost'), x: keep('f-xp') };

  const factions = [...new Map(state.cards.map(c => [c.factionCode, c.factionName]))];
  const idx = k => { const i = FACTION_ORDER.indexOf(k); return i === -1 ? 50 : i; };
  factions.sort((a, b) => idx(a[0]) - idx(b[0]) || a[1].localeCompare(b[1], 'fr'));
  fF.innerHTML = '<option value="">Toutes les classes</option>' +
    factions.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('');

  const types = [...new Map(state.cards.map(c => [c.typeCode, c.typeName]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  fT.innerHTML = '<option value="">Tous les types</option>' +
    types.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('');

  const costs = [...new Set(state.cards.map(c => c.cost == null ? 'null' : String(c.cost)))];
  costs.sort((a, b) => (a === 'null' ? 99 : +a) - (b === 'null' ? 99 : +b));
  fC.innerHTML = '<option value="">Tous les coûts</option>' +
    costs.map(k => `<option value="${esc(k)}">${k === 'null' ? 'sans coût' : 'coût ' + k}</option>`).join('');

  const xps = [...new Set(state.cards.map(c => c.xp == null ? 'null' : String(c.xp)))];
  xps.sort((a, b) => (a === 'null' ? 99 : +a) - (b === 'null' ? 99 : +b));
  fX.innerHTML = '<option value="">Tous les niveaux</option>' +
    xps.map(k => `<option value="${esc(k)}">${k === 'null' ? 'sans niveau' : k + ' XP'}</option>`).join('');

  fF.value = prev.f; fT.value = prev.t; fC.value = prev.c; fX.value = prev.x;
}

function cardTile(c) {
  const d = document.createElement('div');
  d.className = 'card f-' + (FACTION_ORDER.includes(c.factionCode) ? c.factionCode : 'neutral') +
    (c.encounter ? ' encounter' : '') + (state.owned.has(c.code) ? ' owned' : '');
  d.dataset.code = c.code;
  d.tabIndex = 0;
  d.setAttribute('role', 'button');
  d.setAttribute('aria-label', c.name);
  const meta = [c.typeName];
  if (c.subtypeName) meta.push(c.subtypeName);
  if (c.cost != null) meta.push('coût ' + c.cost);
  if (c.xp != null && c.typeCode !== 'investigator') meta.push(c.xp + ' XP');
  d.innerHTML =
    '<div class="thumb"><img loading="lazy" alt="' + esc(c.name) + '"></div>' +
    '<div class="cmeta"><span class="cname">' + esc(c.name) + '</span>' +
    '<span class="ctype">' + esc(meta.join(' · ')) + '</span></div>' +
    '<span class="qty" title="Exemplaires dans « ' + esc(c.packName) + ' »">×' + c.quantity + '</span>' +
    (hasVerso(c) ? '<span class="rv" title="Carte recto-verso : voir les deux faces">⇄</span>' : '') +
    '<button class="own" type="button" title="Marquer comme possédée">' + (state.owned.has(c.code) ? '★' : '☆') + '</button>';
  d.addEventListener('click', e => {
    if (e.target.closest('.own')) return;
    openModal(c);
  });
  d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(c); } });
  d.querySelector('.own').addEventListener('click', () => toggleOwn(c.code));
  const img = d.querySelector('.thumb img');
  setImg(img, c.imgFr, c.img);
  const markLandscape = () => {
    if (img.naturalWidth > img.naturalHeight) { img.classList.add('landscape'); d.classList.add('landscape'); }
  };
  if (img.complete && img.naturalWidth) markLandscape(); else img.addEventListener('load', markLandscape);
  return d;
}

function render() {
  const f = state.filters;
  const cards = applyFilters(state.cards, f);
  el('stats').textContent =
    cards.length + ' carte(s) affichée(s) sur ' + state.cards.length +
    ' · ' + cards.reduce((s, c) => s + c.quantity, 0) + ' exemplaire(s) dans la sélection' +
    (f.pack ? ' · boîte : ' + (state.packs.find(p => p.code === f.pack) || {}).name : '');
  const groups = groupCards(cards, f);
  const root = el('results');
  root.innerHTML = '';
  if (!cards.length) {
    root.innerHTML = '<p class="empty">Aucune carte ne correspond aux filtres actuels.</p>';
    return;
  }
  for (const g of groups) {
    const sec = document.createElement('section');
    sec.className = 'group';
    const h = document.createElement('h2');
    h.innerHTML = esc(g.title) + (g.sub ? ' <span class="group-sub">' + esc(g.sub) + '</span>' : '');
    sec.appendChild(h);
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const c of g.cards) grid.appendChild(cardTile(c));
    sec.appendChild(grid);
    root.appendChild(sec);
  }
}

let modalCard = null;
let modalSide = 'front';

function infoHtml(c, side) {
  const v = versoOf(c);
  const showBack = side === 'back' && !!v;
  const text = showBack ? (v.text || '') : c.text;
  const flavor = showBack ? (v.flavor || '') : c.flavor;
  const title = showBack ? (v.name || 'Verso') : (c.name + (c.subname ? ' — ' + c.subname : ''));

  const rows = [];
  rows.push(['Type', esc(c.typeName) + (c.subtypeName ? ' (' + esc(c.subtypeName) + ')' : '') +
    ' — ' + esc(c.factionName) + (c.encounterSet ? ' — rencontre : ' + esc(c.encounterSet) : '')]);
  const bits = [];
  if (c.cost != null) bits.push('Coût : ' + esc(c.cost));
  if (c.xp != null) bits.push('Niveau ' + esc(c.xp) + ' XP');
  if (c.slot) bits.push('Emplacement : ' + esc(c.slot));
  if (c.traits) bits.push('Traits : ' + esc(c.traits));
  if (c.deckLimit != null) bits.push('Limite de deck : ' + c.deckLimit);
  if (bits.length) rows.push(['', bits.map(esc).join(' · ')]);
  rows.push(['Édition', '<a href="' + HOST + '/set/' + esc(c.packCode) + '" target="_blank" rel="noopener">' + esc(c.packName) + '</a>' +
    ' · <b>' + c.quantity + ' exemplaire(s)</b> dans cette boîte · n° ' + c.position + ' · code ' + esc(c.code)]);

  const sk = [];
  for (const k of ['willpower', 'intellect', 'combat', 'agility']) {
    if (c.skills[k] != null) sk.push('<span class="ic ic-' + k + '">' + ICONS[k] + '</span> ' + c.skills[k]);
  }
  const st = [];
  if (c.health != null) st.push('❤️ ' + c.health);
  if (c.sanity != null) st.push('🌀 ' + c.sanity);
  if (c.fight != null) st.push('Combat ' + c.fight);
  if (c.evade != null) st.push('Esquive ' + c.evade);
  if (c.damage != null) st.push('Dégâts ' + c.damage);
  if (c.horror != null) st.push('Horreur ' + c.horror);
  if (c.shroud != null) st.push('Voile ' + c.shroud);
  if (c.clues != null) st.push('Indices ' + c.clues);

  const textHtml = formatText(text);
  return '<h3 class="m-title">' + esc(title) + '</h3>' +
    '<table class="m-rows">' + rows.map(r => '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>').join('') + '</table>' +
    (sk.length ? '<div class="m-skills">' + sk.join(' ') + '</div>' : '') +
    (st.length ? '<div class="m-stats">' + st.join(' · ') + '</div>' : '') +
    (textHtml ? '<div class="m-text">' + textHtml + '</div>' : '') +
    (flavor ? '<p class="m-flavor">' + esc(flavor) + '</p>' : '') +
    (c.illustrator ? '<p class="m-flavor">Illustration : ' + esc(c.illustrator) + '</p>' : '') +
    '<div class="m-actions">' +
    '<button id="m-own" class="btn" type="button">' + (state.owned.has(c.code) ? '★ Retirer de ma collection' : '☆ Marquer comme possédée') + '</button>' +
    '<a class="btn ghost" href="' + HOST + '/card/' + esc(c.code) + '" target="_blank" rel="noopener">Voir sur ArkhamDB ↗</a>' +
    '</div>';
}

function bindModalOwn() {
  const b = el('m-own');
  if (b) b.addEventListener('click', () => toggleOwn(modalCard.code));
}

function updateModalMedia() {
  const v = versoOf(modalCard);
  const imgEl = el('modal-img');
  if (modalSide === 'back' && v && v.img) { setImg(imgEl, v.imgFr, v.img); imgEl.alt = v.name; }
  else { setImg(imgEl, modalCard.imgFr, modalCard.img); imgEl.alt = modalCard.name; }
  document.querySelectorAll('#rv-toggle .rv-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.side === modalSide);
  });
  el('modal-info').innerHTML = infoHtml(modalCard, modalSide);
  bindModalOwn();
}

function openModal(c) {
  modalCard = c;
  modalSide = 'front';
  const rv = el('rv-toggle');
  if (hasVerso(c)) {
    rv.innerHTML = '<button type="button" class="rv-btn active" data-side="front">Recto</button>' +
      '<button type="button" class="rv-btn" data-side="back">Verso ⇄</button>';
    rv.querySelectorAll('.rv-btn').forEach(b => b.addEventListener('click', () => { modalSide = b.dataset.side; updateModalMedia(); }));
  } else {
    rv.innerHTML = '';
  }
  el('modal').classList.remove('hidden');
  updateModalMedia();
}

function closeModal() {
  el('modal').classList.add('hidden');
  modalCard = null;
}

function exportSelection() {
  const cards = applyFilters(state.cards, state.filters);
  const pa = el('print-area');
  const rows = cards.map(c =>
    '<tr><td>' + esc(c.name) + (c.subname ? ' — ' + esc(c.subname) : '') + '</td>' +
    '<td>' + esc(c.code) + '</td><td>' + esc(c.typeName) + '</td><td>' + esc(c.factionName) + '</td>' +
    '<td>' + (c.cost == null ? '' : esc(c.cost)) + '</td><td>' + (c.xp == null ? '' : esc(c.xp)) + '</td>' +
    '<td>×' + c.quantity + '</td><td>' + esc(c.packName) + '</td><td>' + (state.owned.has(c.code) ? '★' : '') + '</td></tr>'
  ).join('');
  pa.innerHTML =
    '<h1>Horreur à Arkham (JCE) — sélection de ' + cards.length + ' carte(s)</h1>' +
    '<p>Généré le ' + new Date().toLocaleString('fr-FR') + ' — liste texte (sans images de cartes). Données : fr.arkhamdb.com. Site de fan non affilié à Fantasy Flight Games.</p>' +
    '<table><thead><tr><th>Carte</th><th>Code</th><th>Type</th><th>Classe</th><th>Coût</th><th>XP</th><th>Ex. dans la boîte</th><th>Boîte</th><th>Possédée</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table>';
  document.body.classList.add('printing');
  window.print();
}

function readFiltersFromUI() {
  const f = state.filters;
  f.q = el('q').value.trim();
  f.faction = el('f-faction').value;
  f.type = el('f-type').value;
  f.cost = el('f-cost').value;
  f.xp = el('f-xp').value;
  f.kind = el('f-kind').value;
  f.group = el('f-group').value;
  f.sort = el('f-sort').value;
  f.ownedOnly = el('f-owned').checked;
  f.doubleOnly = el('f-double').checked;
}

function debounce(fn, ms) {
  let t = null;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function wire() {
  const rerender = debounce(() => { readFiltersFromUI(); render(); }, 120);
  el('q').addEventListener('input', rerender);
  ['f-faction', 'f-type', 'f-cost', 'f-xp', 'f-kind', 'f-group', 'f-sort'].forEach(id => {
    el(id).addEventListener('change', () => { readFiltersFromUI(); if (id === 'f-group' || id === 'f-sort') { /* rien de plus */ } render(); });
  });
  el('f-owned').addEventListener('change', () => { readFiltersFromUI(); render(); });
  el('f-double').addEventListener('change', () => { readFiltersFromUI(); render(); });
  el('btn-reset').addEventListener('click', () => {
    state.filters = { ...DEFAULT_FILTERS };
    el('q').value = '';
    el('f-faction').value = ''; el('f-type').value = ''; el('f-cost').value = ''; el('f-xp').value = '';
    el('f-kind').value = 'all'; el('f-group').value = 'pack'; el('f-sort').value = 'position';
    el('f-owned').checked = false; el('f-double').checked = false;
    el('pack-filter').value = '';
    buildPackTree();
    render();
  });
  el('pack-filter').addEventListener('input', debounce(buildPackTree, 150));
  el('pack-clear').addEventListener('click', () => { el('pack-filter').value = ''; buildPackTree(); });
  el('btn-export').addEventListener('click', exportSelection);
  document.querySelectorAll('#modal [data-close]').forEach(n => n.addEventListener('click', closeModal));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.key === '/' && document.activeElement !== el('q')) { e.preventDefault(); el('q').focus(); }
  });
  window.addEventListener('afterprint', () => document.body.classList.remove('printing'));
}

async function boot() {
  loadOwned();
  wire();
  el('owned-count').textContent = '★ ' + state.owned.size;
  const lt = el('loader-text');
  const bar = el('loader-bar');
  try {
    lt.textContent = 'Chargement des boîtes et des cycles…';
    bar.value = 2;
    const packsP = fetchJsonProgress(API + '/packs/', p => { bar.value = 2 + p * 0.08; });
    const cyclesP = fetchJsonProgress(API + '/cycles/', () => {}).catch(() => []);
    const [packs, cycles] = await Promise.all([packsP, cyclesP]);
    state.packs = packs.sort((a, b) => (a.cycle_position - b.cycle_position) || (a.position - b.position));
    state.cycles = cycles || [];
    state.byCycle = new Map(state.cycles.map(c => [c.position, c.name]));
    buildPackTree();

    lt.textContent = 'Chargement des cartes joueur…';
    const player = await fetchJsonProgress(API + '/cards/', p => { bar.value = 10 + p * 0.45; });
    lt.textContent = 'Chargement des cartes de rencontre (scénarios)…';
    let encounter = [];
    try {
      encounter = await fetchJsonProgress(API + '/cards/?encounter=1', p => { bar.value = 55 + p * 0.45; });
    } catch (e) {
      console.warn('Cartes de rencontre non chargées :', e);
    }
    const map = new Map();
    for (const c of player) map.set(c.code, c);
    for (const c of encounter) map.set(c.code, c);
    state.cards = [...map.values()].map(normCard).sort((a, b) => a.code.localeCompare(b.code));

    buildFilterOptions();
    readFiltersFromUI();
    render();
    lt.textContent = 'Terminé : ' + state.cards.length + ' cartes chargées.';
    bar.value = 100;
    setTimeout(() => el('loader').classList.add('hidden'), 350);
  } catch (e) {
    console.error(e);
    lt.textContent = 'Erreur de chargement : ' + e.message + ' — vérifiez votre connexion Internet (les données proviennent de fr.arkhamdb.com).';
    bar.value = 0;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatText, matches, applyFilters, sortCards, groupCards, normCard, hasVerso, versoOf, frImg, ICONS, DEFAULT_FILTERS, state };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('DOMContentLoaded', boot);
}
