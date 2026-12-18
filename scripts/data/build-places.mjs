// Merge verified Wikipedia coords + manual overrides (from OSM cross-check) into places.json
import { readFileSync, writeFileSync } from 'node:fs';
import { seed } from './seed.mjs';

const [, , verifiedPath, statesPath, outPath] = process.argv;
const verified = Object.fromEntries(JSON.parse(readFileSync(verifiedPath, 'utf8')).map((r) => [r.id, r]));

// [lat, lng, source note]. Each one is confirmed by two sources unless marked single-source.
const overrides = {
  morgaon: [18.2781, 74.3175, 'OSM temple node; Wikipedia "Ganesha Temple, Morgaon" within 0.5 km'],
  siddhatek: [18.4444, 74.7264, 'OSM temple node; Wikidata within 0.1 km'],
  mahad: [18.8105, 73.3013, 'OSM temple node; OSM village within 0.2 km (Wikidata entry is wrong)'],
  ranjangaon: [18.7536, 74.2446, 'OSM village centre; Wikipedia "Ranjangaon Ganpati" within 1.3 km'],
  kedarnath: [30.7352, 79.0669, 'OSM temple node; Wikipedia town within 0.6 km'],
  'bhimashankar-assam': [26.0971, 91.6961, 'SINGLE SOURCE: Wikipedia/Wikidata "Bhimeswar Dham"'],
  shirdi: [19.7662, 74.477, 'Wikipedia "Shri Sai Baba Temple, Shirdi"; Shirdi town within 0.5 km'],
  'siddhivinayak-mumbai': [19.0169, 72.8304, 'Wikipedia; adjacent metro station within 0.1 km'],
  palolem: [15.0093, 74.0242, 'OSM beach'],
  'om-beach': [14.5191, 74.3254, 'OSM beach; Gokarna town 3.5 km'],
  tarkarli: [16.0147, 73.4895, 'OSM beach (Wikipedia point is the village)'],
  varkala: [8.7333, 76.7053, 'OSM beach'],
  marari: [9.6032, 76.298, 'OSM beach; Wikipedia within 0.3 km'],
  gopalpur: [19.2563, 84.9082, 'OSM beach; Wikipedia town within 2 km'],
  agatti: [10.8476, 72.1888, 'OSM island; Wikipedia within 0.3 km'],
  bangaram: [10.9404, 72.2872, 'OSM island; Wikipedia within 1 km'],
  chittorgarh: [24.8817, 74.6467, 'OSM fort'],
  shivneri: [19.1984, 73.8596, 'OSM fort'],
  sindhudurg: [16.0428, 73.4601, 'OSM fort; Wikipedia within 0.2 km'],
  chitradurga: [14.213, 76.3949, 'OSM fort path'],
  ziro: [27.5387, 93.8154, 'OSM town; Wikipedia within 0.4 km'],
  hampi: [15.3423, 76.4755, 'OSM Vijaya Vitthala Temple (Stone Chariot); Wikipedia Hampi 1.6 km'],
  'city-palace-udaipur': [24.5761, 73.6836, 'OSM palace'],
  sundarbans: [22.1242, 88.8303, 'Sajnekhali gateway: OSM and Wikipedia within 0.1 km'],
  tadoba: [20.267, 79.4945, 'OSM reserve; Wikipedia (coarse) within 10 km, inside reserve'],
};
const nameFix = { sundarbans: 'Sundarbans (Sajnekhali)' };

const blurbs = {
  morgaon: 'The first and foremost of the Ashtavinayak shrines, where pilgrims traditionally begin and end the circuit.',
  siddhatek: 'Ashtavinayak shrine on the banks of the Bhima, known for its right-trunked Ganesha.',
  pali: 'The only Ashtavinayak Ganesha named after a devotee, Ballal.',
  mahad: 'Ashtavinayak shrine near Khopoli with a lamp said to have burned continuously for over a century.',
  theur: 'Ashtavinayak shrine near Pune, associated with the Peshwa Madhavrao I.',
  lenyadri: 'The only Ashtavinayak shrine inside a Buddhist rock-cut cave, reached by a climb of about 300 steps.',
  ozar: 'Ashtavinayak shrine on the Kukadi river, with a gilded dome and spire.',
  ranjangaon: 'Ashtavinayak shrine where Ganesha is worshipped as Mahaganapati, the most powerful form.',
  somnath: 'Traditionally the first of the twelve Jyotirlingas, on the Saurashtra coast; rebuilt many times through history.',
  srisailam: 'A Jyotirlinga and Shakti Peetha in the Nallamala hills above the Krishna river.',
  mahakaleshwar: 'Jyotirlinga in Ujjain famous for its dawn Bhasma Aarti; the lingam faces south.',
  omkareshwar: 'Jyotirlinga on an Om-shaped island in the Narmada.',
  kedarnath: 'High Himalayan shrine at about 3,580 m: both a Jyotirlinga and one of the Chota Char Dham. Open roughly May to November.',
  bhimashankar: 'Jyotirlinga in the Sahyadri forests, source of the Bhima river. Another claimed site is in Kamrup, Assam.',
  'bhimashankar-assam': 'Hill shrine near Guwahati that is claimed as the Bhimashankar Jyotirlinga. The more widely accepted site is near Pune.',
  'kashi-vishwanath': 'Jyotirlinga on the western ghats of the Ganga in Varanasi.',
  trimbakeshwar: 'Jyotirlinga near the source of the Godavari, unusual for its three-faced lingam.',
  baidyanath: 'Deoghar\'s Jyotirlinga and the destination of the Shravani Mela kanwar pilgrimage. Parli in Maharashtra is also claimed as Vaidyanath.',
  'parli-vaijnath': 'Temple in Beed district claimed as the Vaidyanath Jyotirlinga; Deoghar is the other main claimant.',
  nageshwar: 'Temple near Dwarka claimed as the Nageshwar Jyotirlinga, known for its large seated Shiva statue. Aundha and Jageshwar are also claimed.',
  'aundha-nagnath': 'Hemadpanti-style stone temple in Hingoli district claimed as the Nageshwar Jyotirlinga.',
  jageshwar: 'A cluster of over 100 stone temples in a deodar forest in Kumaon; one of the claimed Nageshwar sites.',
  rameswaram: 'Jyotirlinga on Pamban Island, known for having one of the longest temple corridors in India.',
  grishneshwar: 'The twelfth Jyotirlinga, a short walk from the Ellora Caves.',
  yamunotri: 'The first of the Chota Char Dham, near the source of the Yamuna.',
  gangotri: 'Chota Char Dham shrine to the goddess Ganga; the glacier source lies further up at Gaumukh.',
  badrinath: 'Chota Char Dham shrine to Vishnu, between the Nar and Narayan ranges on the Alaknanda.',
  'golden-temple': 'Harmandir Sahib, the holiest gurdwara of Sikhism, with a langar that serves free meals to tens of thousands daily.',
  meenakshi: 'Madurai\'s great temple to Meenakshi and Sundareswarar, ringed by towering painted gopurams.',
  tirumala: 'Hilltop temple to Lord Venkateswara and one of the most visited pilgrimage sites in the world.',
  jagannath: 'Home of the annual Rath Yatra chariot festival.',
  'vaishno-devi': 'Cave shrine in the Trikuta hills, reached by a trek of about 12 km from Katra.',
  padmanabhaswamy: 'Temple to Vishnu reclining on the serpent Ananta, in the heart of Thiruvananthapuram.',
  brihadeeswara: 'The Chola emperor Rajaraja I\'s granite masterpiece, completed in 1010 CE. Part of the "Great Living Chola Temples" UNESCO site.',
  kamakhya: 'A major Shakti Peetha on Nilachal Hill, centre of the Ambubachi Mela.',
  shirdi: 'The samadhi shrine of Sai Baba of Shirdi.',
  sabarimala: 'Forest hill shrine to Ayyappa, visited during the Mandala season after a 41-day vow.',
  dilwara: 'Jain temples renowned for astonishingly fine white-marble carving.',
  'siddhivinayak-mumbai': 'Mumbai\'s best-known Ganesha temple, in Prabhadevi.',
  'akshardham-delhi': 'Vast modern temple complex of carved pink sandstone and marble on the Yamuna floodplain.',
  palolem: 'Crescent-shaped beach in South Goa, fringed with palms.',
  calangute: 'One of North Goa\'s busiest beaches.',
  'om-beach': 'Gokarna beach shaped like the Om symbol.',
  tarkarli: 'Konkan beach known for clear water, snorkelling and views of Sindhudurg fort.',
  ganpatipule: 'Konkan beach village with a seaside Ganesha temple.',
  varkala: 'Beach beneath dramatic laterite cliffs.',
  kovalam: 'Trio of crescent beaches near Thiruvananthapuram, with a lighthouse.',
  marari: 'Quiet fishing-village beach north of Alappuzha.',
  marina: 'One of the longest urban beaches in the world.',
  'rk-beach': 'Visakhapatnam\'s main seafront.',
  gopalpur: 'Old port town turned quiet beach retreat on the Bay of Bengal.',
  promenade: 'Rocky seafront of Puducherry\'s French Quarter.',
  radhanagar: 'Long white-sand beach on Swaraj Dweep (Havelock Island).',
  agatti: 'The Lakshadweep island with the territory\'s airstrip, ringed by a lagoon.',
  bangaram: 'Tear-drop island in the Lakshadweep lagoons.',
  amber: 'Hilltop palace-fort above Maota Lake; one of the UNESCO Hill Forts of Rajasthan.',
  mehrangarh: 'Massive fort on a rocky outcrop above Jodhpur\'s blue city.',
  chittorgarh: 'One of the largest forts in India, famous for tales of Rajput valour; a UNESCO Hill Fort of Rajasthan.',
  kumbhalgarh: 'Fort whose walls run for some 36 km; a UNESCO Hill Fort of Rajasthan.',
  jaisalmer: 'The "Golden Fort", a living fort still home to residents; a UNESCO Hill Fort of Rajasthan.',
  raigad: 'Chhatrapati Shivaji Maharaj\'s capital, where he was crowned in 1674.',
  sinhagad: 'Hill fort near Pune, site of Tanaji Malusare\'s legendary 1670 assault.',
  pratapgad: 'Fort near Mahabaleshwar, site of the 1659 battle between Shivaji and Afzal Khan.',
  shivneri: 'Birthplace of Chhatrapati Shivaji Maharaj.',
  sindhudurg: 'Sea fort on an island off Malvan, built under Shivaji.',
  'red-fort': 'Shah Jahan\'s red sandstone fort-palace in Delhi, where the Prime Minister speaks on Independence Day.',
  'agra-fort': 'Mughal fort on the Yamuna, within sight of the Taj Mahal.',
  'fatehpur-sikri': 'Akbar\'s short-lived red sandstone capital, with the Buland Darwaza.',
  golconda: 'Qutb Shahi fort on a granite hill, famous for its acoustics and diamond trade.',
  daulatabad: 'Hill fort once called Devagiri, briefly Muhammad bin Tughluq\'s capital.',
  bidar: 'Bahmani-era fort with fine tile work.',
  chitradurga: 'Stone fort of seven concentric walls in the boulder hills of Karnataka.',
  shimla: 'Former summer capital of British India.',
  manali: 'Mountain town at the head of the Kullu valley.',
  leh: 'High-altitude capital of Ladakh, at about 3,500 m.',
  darjeeling: 'Tea-garden hill town with views of Kangchenjunga.',
  gulmarg: 'Meadow resort and ski destination in Kashmir.',
  nainital: 'Lake town in Kumaon.',
  mussoorie: 'Ridge-top hill station above Dehradun.',
  ooty: 'Udhagamandalam, the "Queen of Hill Stations" in the Nilgiris.',
  munnar: 'Rolling tea estates in the Western Ghats of Kerala.',
  kodaikanal: 'Lake hill station in the Palani hills.',
  madikeri: 'Main town of Kodagu (Coorg), known for coffee.',
  mahabaleshwar: 'Strawberry-growing hill station in the Sahyadris.',
  shillong: 'Capital of Meghalaya, set among pine-covered hills.',
  sohra: 'Cherrapunji, among the wettest places on Earth, with living root bridges nearby.',
  tawang: 'Home of the large Tawang Monastery, near the Himalayan crest.',
  gangtok: 'Capital of Sikkim, with views of Kangchenjunga.',
  ziro: 'Apatani valley of pine hills and rice fields.',
  'taj-mahal': 'Shah Jahan\'s white-marble mausoleum for Mumtaz Mahal.',
  konark: '13th-century temple built as the Sun god\'s chariot, with great carved stone wheels.',
  ellora: 'Rock-cut Buddhist, Hindu and Jain caves, including the monolithic Kailasa temple.',
  hampi: 'Ruins of Vijayanagara; the Stone Chariot stands in the Vijaya Vitthala temple courtyard.',
  'rani-ki-vav': 'Intricately carved 11th-century stepwell in Patan.',
  sanchi: 'Great Stupa first commissioned by Ashoka, with richly carved gateways.',
  khajuraho: 'Chandela-era temples famous for their sculpture.',
  ajanta: 'Rock-cut Buddhist caves with ancient murals.',
  'qutub-minar': 'Soaring 13th-century minaret in Delhi.',
  mahabodhi: 'Temple at the site of the Buddha\'s enlightenment.',
  mahabalipuram: 'Pallava-era shore temple on the Coromandel coast, part of the UNESCO site.',
  elephanta: 'Island caves in Mumbai harbour with the great three-headed Shiva sculpture.',
  'mysore-palace': 'Royal palace of the Wodeyars, lit up with thousands of bulbs on Sundays and festivals.',
  'hawa-mahal': 'Jaipur\'s honeycomb "Palace of Winds" facade.',
  'city-palace-udaipur': 'Palace complex rising above Lake Pichola.',
  'gateway-of-india': 'Mumbai\'s waterfront arch, completed in 1924.',
  'victoria-memorial': 'White-marble memorial hall and museum in Kolkata.',
  charminar: 'Four-minaret monument at the heart of old Hyderabad.',
  'india-gate': 'War memorial arch on Kartavya Path, New Delhi.',
  corbett: 'India\'s oldest national park, established in 1936.',
  ranthambore: 'Tiger reserve around an old fort and lakes.',
  kaziranga: 'Home to most of the world\'s one-horned rhinos.',
  bandhavgarh: 'Tiger reserve known for high tiger density.',
  kanha: 'Sal and meadow tiger reserve, home of the hard-ground barasingha.',
  sundarbans: 'Mangrove delta, home of swimming tigers; UNESCO-listed.',
  gir: 'The last home of the Asiatic lion.',
  periyar: 'Tiger reserve around Periyar lake, known for elephants.',
  tadoba: 'Maharashtra\'s oldest and largest tiger reserve.',
  bandipur: 'Tiger reserve in the Nilgiri Biosphere.',
};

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

const places = [];
const problems = [];
for (const [id, name, state, category, subcategories, , countsAs] of seed) {
  let lat, lng;
  if (overrides[id]) [lat, lng] = overrides[id];
  else { const v = verified[id]; if (v.issue) problems.push(`${id}: unresolved ${v.issue}`); lat = v.lat; lng = v.lng; }
  const pip = stateOf(lng, lat);
  if (pip !== state) problems.push(`${id}: polygon says ${pip}, data says ${state} @ ${lat},${lng}`);
  if (!blurbs[id]) problems.push(`${id}: no blurb`);
  const p = { id, name: nameFix[id] ?? name, state, lat, lng, category, subcategories };
  if (countsAs) p.countsAs = countsAs;
  if (blurbs[id]) p.blurb = blurbs[id];
  places.push(p);
}
writeFileSync(outPath, JSON.stringify(places, null, 1) + '\n');
console.log(`wrote ${places.length} places`);
console.log(problems.join('\n') || 'no problems');
