#!/usr/bin/env node
/* Runs the STAAD engine embedded in this repository's page, so the skill and the app always give the same numbers.
   node generate.cjs --preset hangar [--input overrides.json] [--out model.std] [--lang ar|en]
   node generate.cjs --defaults        prints every input with its default, and the preset names */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../../..');
const die = m => { console.error('ERROR: ' + m); process.exit(1); };

const opt = {}, known = ['preset', 'input', 'out', 'lang', 'defaults'];
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) {
  const k = a[i].replace(/^--/, '');
  if (!a[i].startsWith('--') || !known.includes(k)) die('unknown argument ' + a[i]);
  if (k === 'defaults') opt[k] = true;
  else { if (a[i + 1] === undefined) die('missing value for ' + a[i]); opt[k] = a[++i]; }
}

const html = fs.readFileSync(path.join(root, 'en.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const core = scripts.find(s => s.includes('G.STAADGEN = API')), page = scripts.find(s => /^const DEF = \{/m.test(s));
if (!core || !page) die('engine or defaults not found in en.html; the page structure has changed');
const mod = { exports: {} };
new Function('module', core)(mod);
const GEN = mod.exports;
const literal = name => {
  const m = page.match(new RegExp('^const ' + name + ' = (\\{[\\s\\S]*?^\\});', 'm'));
  if (!m) die(name + ' not found in en.html');
  return new Function('return (' + m[1] + ')')();
};
const DEF = literal('DEF'), PRESETS = literal('PRESETS');

if (opt.defaults) { console.log(JSON.stringify({ presets: PRESETS, defaults: DEF }, null, 2)); process.exit(0); }
const preset = opt.preset || 'hangar';
if (!Object.hasOwn(PRESETS, preset)) die('unknown preset ' + preset + '; use ' + Object.keys(PRESETS).join(', '));
const over = opt.input ? JSON.parse(fs.readFileSync(opt.input, 'utf8')) : {};
const bad = Object.keys(over).filter(k => !Object.hasOwn(DEF, k));
if (bad.length) die('unknown inputs: ' + bad.join(', ') + ' (see --defaults)');

GEN.setLang(opt.lang === 'en' ? 'en' : 'ar');
const r = GEN.build(Object.assign({}, DEF, PRESETS[preset], over)), s = r.sum;
if (opt.out) fs.writeFileSync(opt.out, r.std.replace(/\n/g, '\r\n'));
console.log(JSON.stringify({ out: opt.out || null, genId: s.genId, dims: s.dims, nodes: s.nodes, members: s.mems,
  weightKN: +s.weightKN.toFixed(1), combinations: { strength: s.uls, service: s.sls, cableASD: s.asd },
  wind: s.wind, seismic: s.seis, kirby: s.kirby, columnK: s.kz, warnings: r.warn }, null, 2));
