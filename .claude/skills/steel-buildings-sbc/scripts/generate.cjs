#!/usr/bin/env node
/* Runs the STAAD engine embedded in this repository's page, so the skill and the app always give the same numbers.
   node generate.cjs --preset hangar [--input overrides.json] [--out model.std] [--lang ar|en] [--force]
   The engine silently falls back to defaults or clamps out-of-range values; this script refuses them instead.
   node generate.cjs --defaults        prints every input with its default, and the preset names */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../../..');
const die = m => { console.error('ERROR: ' + m); process.exit(1); };

const opt = {}, known = ['preset', 'input', 'out', 'lang', 'defaults', 'force'];
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) {
  const k = a[i].replace(/^--/, '');
  if (!a[i].startsWith('--') || !known.includes(k)) die('unknown argument ' + a[i]);
  if (k === 'defaults' || k === 'force') opt[k] = true;
  else { if (a[i + 1] === undefined) die('missing value for ' + a[i]); opt[k] = a[++i]; }
}

const html = fs.readFileSync(path.join(root, 'en.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const core = scripts.find(s => s.includes('G.STAADGEN = API')), page = scripts.find(s => /^const DEF = \{/m.test(s));
if (!core || !page) die('engine or defaults not found in en.html; the page structure has changed');
/* record every value the engine clamps, so it cannot change a dimension without being noticed */
const CLAMP = 'function clampN(v, d, lo, hi) { return';
if (core.split(CLAMP).length !== 2) die('clampN not found in the engine; update this script');
const clamped = [], onClamp = (v, d, lo, hi) => { const x = parseFloat(v); if (x < lo || x > hi) clamped.push(x + ' is outside ' + lo + ' to ' + hi); };
const mod = { exports: {} };
new Function('module', 'onClamp', core.replace(CLAMP, 'function clampN(v, d, lo, hi) { onClamp(v, d, lo, hi); return'))(mod, onClamp);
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

/* allowed choices come from the page's own menus */
const choices = {};
for (const m of html.matchAll(/<select[^>]*data-k="(\w+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const v = [...m[2].matchAll(/<option value="([^"]*)"/g)].map(o => o[1]);
  if (v.length) choices[m[1]] = v;
}
choices.type = [...html.matchAll(/type="radio"[^>]*value="(\w+)"[^>]*data-k="type"/g)].map(m => m[1]);
if (!choices.type.length || !choices.risk) die('menus not found in en.html; update this script');
choices.sys = Object.keys(GEN.SYS);
const pipes = GEN.PIPE_LIST.map(p => p.name);
['strutPipe', 'bracePipe', 'mBracePipe'].forEach(k => { choices[k] = pipes; });
const positive = ['span', 'eave', 'V', 'fy', 'fu', 'E', 'pipeFy', 'pipeFu', 'rodFy', 'rodFu', 'rodD', 'purlin', 'colTw', 'colBf', 'colTf', 'colD1', 'colD2',
  'mcD', 'mcBf', 'mcTw', 'mcTf', 'mbxD', 'mbxBf', 'mbxTw', 'mbxTf', 'mbzD', 'mbzBf', 'mbzTw', 'mbzTf'];
const blankOk = ['kz', 'mk', 'rho', 'rafLim', 'beamLim'], errs = [];
const isNum = v => v !== '' && typeof v !== 'boolean' && v !== null && !Array.isArray(v) && isFinite(Number(v));
const checkNum = (k, v, pos) => { if (!isNum(v)) errs.push(k + ': not a number'); else if (pos ? v <= 0 : v < 0) errs.push(k + (pos ? ': must be above zero' : ': cannot be negative')); };
for (const [k, v] of Object.entries(over)) {
  if (choices[k]) { if (!choices[k].includes(String(v))) errs.push(k + ': "' + v + '" is not one of ' + choices[k].join(', ')); }
  else if (typeof DEF[k] === 'boolean') { if (typeof v !== 'boolean') errs.push(k + ': must be true or false'); }
  else if (blankOk.includes(k)) { if (v !== '') checkNum(k, v, true); }
  else if (typeof DEF[k] === 'number' || k === 'f1') checkNum(k, v, positive.includes(k));
  else if (k === 'raf') {
    if (!Array.isArray(v) || !v.length) errs.push('raf: must be a list of segments');
    else v.forEach((r, i) => ['len', 'd1', 'd2', 'tw', 'bf', 'tf'].forEach(q => checkNum('raf[' + i + '].' + q, r && r[q], q !== 'len')));
  } else if (['bays', 'spX', 'spZ', 'stories'].includes(k)) {
    if (!/^\s*\d+(\.\d+)?(\s*@\s*\d+(\.\d+)?)?(\s*,\s*\d+(\.\d+)?(\s*@\s*\d+(\.\d+)?)?)*\s*$/.test(String(v))) errs.push(k + ': use a list such as "6@6" or "4, 2@3.5"');
  }
}
if (errs.length) die('invalid inputs:\n  ' + errs.join('\n  '));
if (opt.out && fs.existsSync(opt.out) && !opt.force) die(opt.out + ' exists; choose another name or add --force');

GEN.setLang(opt.lang === 'en' ? 'en' : 'ar');
const S = Object.assign({}, DEF, PRESETS[preset], over), r = GEN.build(S), s = r.sum;
if (clamped.length) die('the engine would change these values: ' + [...new Set(clamped)].join('; '));
/* these limits cut a list short without a warning */
const total = (k, max) => { const got = GEN.parseList(S[k]); if (got.length > max) die(k + ': ' + got.length + ' entries, the engine handles ' + max + ' at most'); };
if (S.type === 'multi') { total('spX', 20); total('spZ', 20); total('stories', 30); } else total('bays', 40);
if (/NaN|undefined|Infinity/.test(r.std)) die('the generated file holds an invalid number');
if (opt.out) fs.writeFileSync(opt.out, r.std.replace(/\n/g, '\r\n'));
console.log(JSON.stringify({ out: opt.out || null, genId: s.genId, dims: s.dims, nodes: s.nodes, members: s.mems,
  weightKN: +s.weightKN.toFixed(1), combinations: { strength: s.uls, service: s.sls, cableASD: s.asd },
  wind: s.wind, seismic: s.seis, kirby: s.kirby, columnK: s.kz, warnings: r.warn }, null, 2));
