'use strict';
const assert = require('assert');
const { formatText, matches, applyFilters, sortCards, normCard, hasVerso, versoOf } = require('../app.js');

const roland = normCard({
  code: '01001', name: 'Roland Banks', real_name: 'Roland Banks', subname: "L'Agent Fédéral",
  pack_code: 'core', pack_name: 'Boîte de Base',
  type_code: 'investigator', type_name: 'Investigateur',
  faction_code: 'guardian', faction_name: 'Gardien',
  position: 1, quantity: 1, cost: null, xp: null,
  text: '[reaction] Après que vous avez vaincu un ennemi : découvrez 1 indice.\n[elder_sign] : +1 pour chaque indice. <b>Forcé</b> — test [[Élite]]',
  real_text: '[reaction] After you defeat an enemy: Discover 1 clue.',
  flavor: '« Tout doit être fait dans les règles. »',
  double_sided: true, imagesrc: '/bundles/cards/01001.png', backimagesrc: '/bundles/cards/01001b.png',
  back_text: '<b>Taille du Deck</b> : 30', skill_willpower: 3, health: 9, sanity: 5
});

const knife = normCard({
  code: '01086', name: 'Couteau', real_name: 'Knife', pack_code: 'core', pack_name: 'Boîte de Base',
  type_code: 'asset', type_name: 'Soutien', faction_code: 'neutral', faction_name: 'Neutre',
  position: 86, quantity: 4, cost: 1, xp: 0, slot: 'Main',
  text: '[action] : <b>Combattre</b>. Vous gagnez +1 [combat].',
  imagesrc: '/bundles/cards/01086.png'
});

const ghoul = normCard({
  code: '01117', name: 'Goule', pack_code: 'tgn', pack_name: 'La Cueillette',
  type_code: 'enemy', type_name: 'Ennemi', faction_code: 'mythos', faction_name: 'Mythe',
  position: 5, quantity: 3, encounter_set_code: 'tgn', encounter_set_name: 'La Cueillette',
  enemy_fight: 3, enemy_evade: 2, enemy_damage: 1, enemy_horror: 1, health: 3, shroud: 2,
  imagesrc: '/bundles/cards/01117.png'
});

const act = normCard({
  code: '02122', name: 'Acte 1', pack_code: 'tgn', pack_name: 'La Cueillette',
  type_code: 'act', type_name: 'Acte', faction_code: 'mythos', faction_name: 'Mythe',
  position: 1, quantity: 1, imagesrc: '/bundles/cards/02122.png',
  linked_card: { code: '02122b', name: 'Acte 1b', text: 'Verso du acte', imagesrc: '/bundles/cards/02122b.png' }
});

assert.strictEqual(roland.img, 'https://fr.arkhamdb.com/bundles/cards/01001.png');
assert.strictEqual(roland.backImg, 'https://fr.arkhamdb.com/bundles/cards/01001b.png');
assert.strictEqual(roland.imgFr, 'https://assets.arkhamhorror.app/img/arkham/fr/cards/01001.avif');
assert.strictEqual(roland.backImgFr, 'https://assets.arkhamhorror.app/img/arkham/fr/cards/01001b.avif');
assert.strictEqual(knife.imgFr, 'https://assets.arkhamhorror.app/img/arkham/fr/cards/01086.avif');
assert.strictEqual(knife.imgFr.includes('arkhamdb.com'), false);
assert.ok(hasVerso(roland));
assert.ok(hasVerso(act));
assert.ok(!hasVerso(knife));
assert.ok(versoOf(act).img.endsWith('02122b.png'));
assert.ok(versoOf(act).imgFr.endsWith('02122b.avif'));
assert.ok(roland.encounter === false);
assert.ok(ghoul.encounter === true);
assert.ok(act.encounter === true);

const html = formatText(roland.text);
assert.ok(html.includes('ic-reaction'), 'icône reaction');
assert.ok(html.includes('ic-elder_sign'), 'icône elder_sign');
assert.ok(html.includes('<b>Forcé</b>'), 'balise b conservée');
assert.ok(html.includes('<b class="kw">Élite</b>'), 'mot-clé [[...]]');
assert.ok(html.includes('<br>'), 'retours à la ligne');
assert.ok(!html.includes('[reaction]'), 'plus de token brut');
assert.ok(formatText(null) === '');

const cards = [roland, knife, ghoul, act];
assert.strictEqual(applyFilters(cards, { kind: 'player' }).length, 2);
assert.strictEqual(applyFilters(cards, { kind: 'encounter' }).length, 2);
assert.strictEqual(applyFilters(cards, { faction: 'guardian' }).length, 1);
assert.strictEqual(applyFilters(cards, { q: 'couteau' }).length, 1);
assert.strictEqual(applyFilters(cards, { q: 'knife' }).length, 1, 'recherche nom anglais');
assert.strictEqual(applyFilters(cards, { q: 'zzz' }).length, 0);
assert.strictEqual(applyFilters(cards, { cost: '1' }).length, 1);
assert.strictEqual(applyFilters(cards, { cost: 'null' }).length, 3);
assert.strictEqual(applyFilters(cards, { doubleOnly: true }).length, 2);
assert.strictEqual(applyFilters(cards, { pack: 'core' }).length, 2);

const byQty = sortCards(cards, 'quantity');
assert.strictEqual(byQty[0].code, '01086');
const byName = sortCards(cards, 'name');
assert.strictEqual(byName[0].name, 'Acte 1');

console.log('smoke OK —', cards.length, 'cartes de test, tous les assertions passent.');
