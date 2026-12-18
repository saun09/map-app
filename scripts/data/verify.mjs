// Resolve coordinates from Wikipedia, cross-check with Wikidata P625, and
// point-in-polygon test against DataMeet full-resolution state boundaries.
import { readFileSync, writeFileSync } from 'node:fs';
import { seed } from './seed.mjs';

const [, , statesPath, outPath] = process.argv;
const UA = { 'User-Agent': 'BharatExplorerDataCheck/0.1 (offline travel checklist; data verification script)' };

async function getJSON(url) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
  }
  throw new Error('fetch failed ' + url);
}

const titles = seed.map((s) => s[5]);
const wiki = {}; // input title -> {title, lat, lng, qid}
for (let i = 0; i < titles.length; i += 50) {
  const batch = titles.slice(i, i + 50);
  const u = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=coordinates|pageprops&ppprop=wikibase_item&colimit=max&titles=' +
    encodeURIComponent(batch.join('|'));
  const j = await getJSON(u);
  const map = {};
  for (const n of j.query.normalized ?? []) map[n.from] = n.to;
  for (const r of j.query.redirects ?? []) map[r.from] = r.to;
  const resolve = (t) => { let x = t; for (let k = 0; k < 3 && map[x]; k++) x = map[x]; return x; };
  const pages = Object.fromEntries(j.query.pages.map((p) => [p.title, p]));
  for (const t of batch) {
    const p = pages[resolve(t)];
    if (!p || p.missing) { wiki[t] = { missing: true }; continue; }
    const c = p.coordinates?.[0];
    wiki[t] = { title: p.title, lat: c?.lat, lng: c?.lon, qid: p.pageprops?.wikibase_item };
  }
}

const qids = [...new Set(Object.values(wiki).map((w) => w.qid).filter(Boolean))];
const wd = {};
for (let i = 0; i < qids.length; i += 50) {
  const j = await getJSON('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=' + qids.slice(i, i + 50).join('|'));
  for (const [id, e] of Object.entries(j.entities)) {
    const v = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
    if (v) wd[id] = { lat: v.latitude, lng: v.longitude };
  }
}

// point in polygon (ray casting) against DataMeet states
const states = JSON.parse(readFileSync(statesPath, 'utf8')).features;
function inRing(x, y, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function stateOf(lng, lat) {
  for (const f of states) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const p of polys) if (inRing(lng, lat, p[0]) && !p.slice(1).some((h) => inRing(lng, lat, h))) return f.properties.ST_NM;
  }
  return null;
}
function km(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const out = [];
for (const s of seed) {
  const [id, name, state, , , title] = s;
  const w = wiki[title];
  const rec = { id, name, state, title, resolved: w.title };
  if (w.missing) rec.issue = 'MISSING ARTICLE';
  else if (w.lat == null) rec.issue = 'NO WIKIPEDIA COORDS';
  else {
    rec.lat = +w.lat.toFixed(4); rec.lng = +w.lng.toFixed(4);
    const d = w.qid && wd[w.qid];
    rec.wikidataKm = d ? +km(w, d).toFixed(2) : null;
    rec.pipState = stateOf(w.lng, w.lat);
    const issues = [];
    if (rec.pipState !== state) issues.push(`STATE MISMATCH (polygon says ${rec.pipState})`);
    if (rec.wikidataKm == null) issues.push('NO WIKIDATA COORDS');
    else if (rec.wikidataKm > 2) issues.push(`WIKIDATA DIFFERS ${rec.wikidataKm} km`);
    if (issues.length) rec.issue = issues.join('; ');
  }
  out.push(rec);
}
writeFileSync(outPath, JSON.stringify(out, null, 1));
const bad = out.filter((r) => r.issue);
console.log(`checked ${out.length}, ok ${out.length - bad.length}, flagged ${bad.length}`);
for (const r of bad) console.log(`${r.id.padEnd(22)} [${r.title} -> ${r.resolved ?? '-'}] ${r.issue}${r.lat != null ? ` @ ${r.lat},${r.lng}` : ''}`);
