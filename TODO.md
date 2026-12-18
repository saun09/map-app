# Data TODO / open questions

All 118 places in `src/data/places.json` have coordinates taken from Wikipedia and checked against
Wikidata and/or OpenStreetMap (Nominatim). Every point was also tested against the full-resolution
DataMeet state polygons, to confirm it falls in the state the data says. The scripts are in `scripts/data/`.

## Needs a human check
- [ ] **Bhimashankar (Kamrup, Assam)**, `bhimashankar-assam`. **Single source.** Coordinates come from the
      Wikipedia/Wikidata article "Bhimeswar Dham" (26.0971, 91.6961). OSM has no matching node.
      Confirm that this is the shrine claimed as the Bhimashankar Jyotirlinga (often described as Pamohi, Guwahati).
- [ ] **UNESCO tag on Maratha forts** (Raigad, Pratapgad, Shivneri, Sindhudurg). Tagged as part of
      "Maratha Military Landscapes of India" (inscribed 2025). Sinhagad is deliberately *not* tagged.
      Confirm the inscription list.

## Approximate points (fine for a map pin, not a precise location)
- [ ] `ranjangaon`: OSM village centre, because the temple itself has no OSM node. Within 1.3 km of the Wikipedia point.
- [ ] `tadoba`, `corbett`, `kanha`, `bandhavgarh`, `ranthambore`, `kaziranga`, `gir`, `periyar`, `bandipur`:
      points for whole parks. Tadoba's Wikipedia and OSM points are 10 km apart; both are inside the reserve.
- [ ] `sundarbans`: pinned at the Sajnekhali gateway, not the middle of the park.
- [ ] `chitradurga`: OSM footpath inside the fort.

## Known data quirks
- Wikidata's coordinates for Varadvinayak (Mahad) are wrong (they point near Shirdi), so the OSM temple node is used instead.
- The Wikipedia "Kedarnath Temple" article has no coordinates, so the OSM temple node is used, cross-checked against the town.
- Six coastal points fall just outside the coastline polygon, which is expected for beaches and an island fort:
  palolem, om-beach, tarkarli, marari, gopalpur, sindhudurg.
- The simplified map keeps 8 of Lakshadweep's 35 raw polygons and 76 of the Andaman & Nicobar's 220.
  The tiny islets are dropped. Agatti and Bangaram pins still sit on visible land.

## Disputed Jyotirlingas (all claimants are on the map, and each slot counts once via `countsAs`)
- Vaidyanath: Deoghar (Jharkhand), Parli (Maharashtra)
- Nageshwar: Dwarka (Gujarat), Aundha (Maharashtra), Jageshwar (Uttarakhand)
- Bhimashankar: Pune district (Maharashtra), Kamrup (Assam)

## Not yet tested on a real device
Everything below passed in headless Chrome (desktop and a 390×844 phone viewport), but still needs checking on hardware:
- [ ] Camera capture on Android Chrome and iOS Safari, including iPhone HEIC photos. iOS normally converts them to
      JPEG on upload; unreadable formats show an error message.
- [ ] Backup download on iOS Safari (the `download` attribute) and importing a `.zip` from the Files app.
- [ ] Installing the app to the home screen on iOS and Android, then using it in airplane mode.
- [ ] How long iOS keeps the data. Safari may clear site data after weeks without use, so remind iPhone users to
      export backups.
