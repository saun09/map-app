// For flagged places: Wikipedia search candidates (with coords), Wikidata coords, and OSM Nominatim.
const UA = { 'User-Agent': 'BharatExplorerDataCheck/0.1 (offline travel checklist; data verification script)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJSON(url) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.json(); } catch {}
    await sleep(2000 * (i + 1));
  }
  return null;
}
// [id, wikipedia search query, nominatim query]
const items = JSON.parse(process.argv[2]);
for (const [id, wq, nq] of items) {
  console.log(`\n### ${id}`);
  if (wq) {
    const j = await getJSON('https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrlimit=4&prop=coordinates|pageprops&ppprop=wikibase_item&gsrsearch=' + encodeURIComponent(wq));
    for (const p of (j?.query?.pages ?? []).sort((a, b) => a.index - b.index)) {
      let wdc = '';
      const q = p.pageprops?.wikibase_item;
      if (q) {
        const e = await getJSON(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${q}`);
        const v = e?.entities?.[q]?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
        if (v) wdc = ` | wikidata ${v.latitude.toFixed(4)},${v.longitude.toFixed(4)}`;
      }
      const c = p.coordinates?.[0];
      console.log(`  wiki: "${p.title}" ${c ? c.lat.toFixed(4) + ',' + c.lon.toFixed(4) : 'no-coords'}${wdc}`);
    }
  }
  if (nq) {
    await sleep(1100);
    const n = await getJSON('https://nominatim.openstreetmap.org/search?format=json&limit=3&countrycodes=in&q=' + encodeURIComponent(nq));
    for (const r of n ?? []) console.log(`  osm:  ${(+r.lat).toFixed(4)},${(+r.lon).toFixed(4)}  ${r.class}/${r.type}  ${r.display_name.slice(0, 90)}`);
    if (!n?.length) console.log('  osm:  (no result)');
  }
}
