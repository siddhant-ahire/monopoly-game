# World boards

In a new room or in solo settings, choose **Change board**, then a country and region. Leave **Entire region** selected or choose a city. Search works inside the selected country. The host selects one edition for everyone. Mumbai is the default for existing saves and rooms without an edition.

## Advertising links

Use **Share URL** in the board picker or below the selected board. **Copy URL** copies a landing page link. Devices with native sharing also offer **Share**. For public campaigns, generate links from the deployed site. The link uses the current origin and excludes room codes, login details and tracking parameters.

To build a link manually, append the location to the site root, for example `/?city=Tokyo`, `/?country=CN&city=Beijing`, `/?country=India&state=Maharashtra&city=Jalgaon`, `/?state=Maharashtra` or `/?country=Japan`. Use the English country name or its two-letter code. State and city names accept the local or English spelling from the picker. The region parameter is an alias for state. Include the country and state when city names overlap.

The landing page shows the matching edition and selects it for room creation. Existing rooms keep their own board. Invalid or ambiguous locations fall back to World Tycoon. Tracking parameters such as utm_source are ignored by the board resolver. The trailer stays the same.

## Catalogue scope

The checked-in release has 195 country entries, 3,492 first-level administrative entries, two country-wide boards (Singapore and Vatican City) and 3,795 city entries. The server creates 193 additional country boards from regional places for a total of 7,482 selectable IDs. Overlapping administrative areas and cities can share places. The country list is a game selection. The exclusions are explicit in the generator. It does not cover every territory or every municipality.

* Cities come from the largest settlement in each region with at least 5,000 people, settlements with at least 500,000 people (150,000 in India), listed national capitals and selected featured cities.
* The original Mumbai board stays in data.js. featured.json supplies curated starting lists including 36 names each for Pune, Delhi, Chennai, Beijing and New York City. A shared set of procedural 3D buildings illustrates the boards. Individual buildings are stylized.
* Regional candidates are weighted by population and feature type. City boards favor landmarks and nearby places within roughly 24 km. Sparse boards can also include nearby same-country features within approximately 35 km across administrative boundaries. Names are deduplicated by English label. Among the 7,289 stored editions there are 6,977 packs with all 36 place slots populated. The other 312 can use explicitly numbered game plots, including one city with only numbered plots. The picker previews the count. A 4×4 board needs only four properties.
* Local labels use GeoNames alternate names when available. English labels may be romanized. Language defaults follow the country with selected regional overrides, including Indian states. Coverage varies across board spaces, commands and event cards. Missing translations fall back to English. The launcher and some setup controls retain Marathi and English. Place spellings and translations have not all had native-speaker review.
* Prices, rent, loan amounts and bonuses stay identical across editions. Local currency symbols or codes denote game money. There is no exchange-rate calculation.

## Data and attribution

Geographic data © [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptations include filtering, ranking, pairing localized names, adding game art categories and combining with hand-selected places. Keep the attribution in the board picker and this notice with redistributed data.

The runtime reads committed JSON files and needs no external geographic service. To update, use a fresh directory for each snapshot. From the [GeoNames dump](https://download.geonames.org/export/dump/), put countryInfo.txt and admin1CodesASCII.txt in that directory. Extract cities500.txt from cities500.zip. Save allCountries.zip as all.zip and alternateNamesV2.zip as names.zip. Use Python 3 to run `python3 tools/build-world.py /path/to/snapshot` from the repository root. The script caches intermediate JSON in the input directory. Use an empty cache when inputs or extraction rules change. Updated dumps may change counts and IDs. Review the diff, featured IDs, picker text and catalogue tests before publishing.

## Serving and testing

Ship world/*.json, world-server.mjs and languages.js alongside the application server. The Dockerfile includes them. The country index comes from /api/world, the region and city list from /api/world/IN and a single edition from /api/world/IN:1259229 for Pune. The server caches up to eight country packs and validates room choices by ID. Clients receive the board on session load. Subsequent state events omit the place list. Offline saves include the selected edition. Browsing uncached boards requires reaching the game server.

Run `npm run test:rules` for the catalogue matrix and cross-room checks. Run `npm test` for browser coverage including solo board changes, mobile selection, online joining and reloading.
