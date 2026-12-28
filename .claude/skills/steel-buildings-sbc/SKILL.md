---
name: steel-buildings-sbc
description: >-
  تصميم وتحليل المباني الحديدية حسب الكود السعودي SBC 301 وSBC 306 (AISC 360) وتوليد ملفات STAAD.Pro.
  Steel building design to the Saudi Building Code: loads and combinations (SBC 301), member design (SBC 306 /
  AISC 360), pre-engineered portal frames, hangars, warehouses, canopies, multi-storey frames, Kirby sections and
  STAAD.Pro .std files. Use for هنجر، مستودع، مظلة، جملون، منشأ حديدي، مبنى حديدي، أحمال رياح أو زلازل، ملف STAAD,
  for checking STAAD results, and for any change to the engineering rules of this app.
---

# Steel buildings to SBC 301 / SBC 306

The engine in `index.html` / `en.html` is the source of truth. Run it or read it; do not restate a coefficient from
memory. Reply in the user's language.

## Workflow

1. **Collect inputs:** type, span or grid, eave height, slope, bays, enclosure, city, exposure, risk category, site
   class, base fixity, roof and collateral loads, ceiling. Take a default where the user gave nothing, and list the
   defaults you used. Ask only for what changes the result a lot (type, main dimensions, location).
2. **Generate** (paths from the repository root; needs Node):
   ```bash
   node .claude/skills/steel-buildings-sbc/scripts/generate.cjs --defaults
   node .claude/skills/steel-buildings-sbc/scripts/generate.cjs --preset hangar --input in.json --out model.std
   ```
   Presets: `hangar` (Kirby RF), `sv`, `ss`, `canopy`, `office`. `in.json` holds only the inputs that differ.
   The script refuses invalid or out-of-range values and will not overwrite a file without `--force`. The app page
   still builds the file with a limited or fallback value and says so in its notes (`inputNotes` in the engine).
   Section depths are web heights hw in mm, not overall depths; lengths are in m, loads in kN/m².
3. **Read every item in `warnings`** and fix or report it. Never deliver a file and leave a warning unmentioned.
4. **Deliver** the `.std` with inputs, assumptions, wind and seismic summary, and what is not covered. The script does
   not analyse: PASS/FAIL and ratios exist only after the user runs STAAD.Pro. Never state that a member passes before.
5. **Results:** when the user gives the `.anl`, check that its GEN-ID matches the model, then report failing members,
   governing cases and drift. `parseAnl` and `planSizes` in the engine do this. SELECT does not re-analyse, so any new
   section needs another run.

## Rules this project follows

These differ from plain ASCE 7 or are easy to get wrong. The clause is what the engine cites; edition is SBC 301-18.

| Subject | Rule | Clause cited |
|---|---|---|
| Combination 2 | 1.4D + 1.7L + 0.5Lr; 1.2D + 1.6L only with approved special inspection | 2.3.2, Eq. 2-1, Exception 1 |
| Wind | Ultimate speed, 1.0W in strength; directional procedure, G = 0.85 | 2.3.2, Ch. 27 |
| Uplift | 0.9D leaves out superimposed and collateral load | engine choice |
| Minimum wind | 0.77 kN/m² on walls, strength only | ASCE 7-16 27.1.5 |
| Steel not detailed for seismic | R = 2.5 (ASCE 7 has 3), not permitted in SDC D to F | Table 12-1 H |
| Roof live reduction | 0.6 to 1.0 kN/m² by tributary area | 4.8.2 |
| Partitions | At least 0.75 kN/m², as live load | 4.3.2 |
| Deflection | Roof L/180, L/240, L/360 by ceiling; floor L/360; 0.42W; dead load zero for steel | Table 1-1 |
| Frame and storey wind drift | H/100 and h/400, engineering limits and not code limits | none |
| Stability | P-Delta, notional loads 0.002, column K from the alignment chart | AISC 360 App. 7 |
| Cable bracing | Tension from ASD wind combinations, compared with breaking force / 2.2 | 2.4.1, ASCE/SEI 19 |

Design with AISC 360-16 in STAAD: 360-22 is not confirmed there for tapered and built-up sections.
Kirby plate stock and proportion limits are in `KIRBY` and `kirbyIssues`.

## Values to verify, always say so

- Wind speed, Ss and S1. The Riyadh defaults (52 m/s, 0.10, 0.04) come from a digital copy of the maps and are not
  valid for another city. Take the site's values from the official code maps or the municipality.
- CN for obstructed flow under free roofs above 0° is not cross-checked.
- Which code edition the authority requires, if it is not SBC 301-18.

## Not covered

Connections, base plates, foundations, purlins and girts, cranes, end-wall columns, AISC 341 seismic detailing and the
direct analysis method. Say so when the task needs them; do not present them as done.
A licensed structural engineer must review the model and results before use.

## Changing the app

The engine is duplicated in `index.html` and `en.html`: make the same change in both, and keep the clause in a comment
beside each code value. A new input, limit or fallback also needs its row in `IN_FIELDS`. `sw.js` holds a build id (`V` and its comment) that must change when the pages change.
