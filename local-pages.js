'use strict';

const fs = require('fs');
const path = require('path');
const {SERVICES, esc, urlFor, shell} = require('./service-pages');
const CITIES = require('./local-cities.json');
const BASE = 'https://topshieldhome.com';
const HUB = '/local/';
const CENSUS = 'https://www.census.gov/data/tables/time-series/demo/popest/2020s-total-cities-and-towns.html';
const ACS = 'https://www.census.gov/programs-surveys/acs/data/summary-file.2024.html';
const LICENSE = 'https://www.careeronestop.org/toolkit/training/find-licenses.aspx';
const LEAD = 'https://www.epa.gov/lead/lead-renovation-repair-and-painting-program';
const WINDOWS = 'https://www.energystar.gov/products/building_products/residential_windows_doors_and_skylights/climate_zone/search';
const TX = 'https://tsbpe.texas.gov/consumer-information/';
const DALLAS = 'https://dallascityhall.com/departments/sustainabledevelopment/guide/Pages/default.aspx';
const pCity = c => HUB + c.slug + '/';
const pService = (c, row) => pCity(c) + row[0] + '/';
const label = c => `${c.city}, ${c.state}`;
const link = (url, name) => `<a href="${esc(url)}">${esc(name)}</a>`;
const checks = lines => `<ul>${lines.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
const facts = (c, service) => ({
  plumbing: [
    `The ACS puts the median year built of housing units in ${c.city} at ${c.medianYear}. Age alone does not tell you what your pipes are made of.`,
    c.medianYear < 1980 ? 'Before getting quotes, identify the pipe material and ask how much wall or floor access the repair would need.' : 'Give providers the water heater or fixture model if known. Ask which shutoffs, fittings and any venting changes are included.'
  ],
  electrical: [
    `The median year built of housing units in ${c.city} is ${c.medianYear}. That is not the age or capacity of your electrical panel.`,
    c.medianYear < 1980 ? 'Mention any original wiring or an older panel before requesting a quote for a new circuit or EV charger.' : 'For an EV charger or added circuit, ask for a load check rather than assuming spare breaker space means the panel has capacity.'
  ],
  locksmith: [
    `About ${c.rentPct}% of occupied homes in ${c.city} are rented.`,
    c.rentPct >= 50 ? 'If you rent, contact the owner or building manager before authorizing a lock change. Ask about lockout help and approved key systems.' : 'For a shared entry or rental, check who can authorize the work. Ask whether the existing lock can be rekeyed rather than replaced.'
  ],
  'dumpster-rental': [
    `About ${c.detachedPct}% of housing units in ${c.city} are detached single-family homes. Confirm placement for your address, regardless of housing type.`,
    c.detachedPct < 50 ? 'If space is tight, give the rental firm both container space and truck-clearance measurements. Ask your building manager and city about using shared space or the street.' : 'Check driveway slope, surface and overhead clearance. If the container would sit on a street or sidewalk, check placement rules before ordering.'
  ],
  'garage-door': [
    `About ${c.detachedPct}% of housing units in ${c.city} are detached single-family homes. That figure does not measure the number that have garages.`,
    c.detachedPct < 50 ? 'For a shared garage, find out who controls the door and who can approve work. Include the door width and opener model in the request.' : 'For a private garage, note door dimensions, opener model and whether the problem affects access before asking for repair or installation estimates.'
  ],
  hvac: [
    `About ${c.gasPct}% of occupied homes in ${c.city} report utility gas as their main heating fuel, and about ${c.electricPct}% report electricity.`,
    c.electricPct >= c.gasPct ? 'Tell the technician if yours is a heat pump, electric furnace, or separate heating and cooling equipment. Ask whether they will check the outdoor unit as part of diagnosis.' : 'If yours is a gas furnace, share the model and describe the symptom. Check that the quote states which components are tested and what is excluded.'
  ],
  'pest-control': [
    `About ${c.multiPct}% of housing units in ${c.city} are in buildings with 20 or more units.`,
    c.multiPct >= 15 ? 'If your unit shares walls, ask whether the inspection needs to include nearby units or common areas, and check who can approve access.' : 'For a house, ask the exterminator whether prevention includes checking outside entry points or only treating the affected rooms.'
  ],
  'appliance-repair': [
    `About ${c.rentPct}% of occupied homes in ${c.city} are rented. That does not tell you who owns a specific appliance.`,
    c.rentPct >= 50 ? 'For a landlord-owned appliance, check who handles repairs before scheduling. For a shared laundry room, contact the property manager first.' : 'Check your warranty, model and proof of purchase before calling. If the appliance was supplied with a rental, confirm who is authorized to hire the technician.'
  ],
  'water-damage-restoration': [
    `The median year built of housing units in ${c.city} is ${c.medianYear}. Building age is not a flood-risk measure; check your address separately.`,
    c.medianYear < 1980 ? 'When comparing cleanup scopes, ask whether potentially hazardous materials will be assessed before walls or flooring are opened.' : 'Ask how the restoration company will document moisture in walls, floors and cabinets, and what can be dried without removal.'
  ],
  handyman: [
    `About ${c.rentPct}% of occupied homes in ${c.city} are rented.`,
    c.rentPct >= 50 ? 'If this is a rental, check owner approval for alterations. Give the handyman a task list and identify any job requiring a licensed trade before scheduling.' : 'Separate finish and maintenance tasks from jobs that may need a licensed trade. Ask if a bundle of small repairs is priced differently from separate visits.'
  ],
  'portable-toilet-rental': [
    `${label(c)} had an estimated ${c.pop.toLocaleString('en-US')} residents on July 1, 2025. City population is not the expected event attendance or a guide to unit counts.`,
    'Use your actual site address and event size. Ask the site manager about truck access, accessible placement and waste servicing; for public property start with the venue or city event office.'
  ],
  roofing: [
    `The median year built of housing units in ${c.city} is ${c.medianYear}. The age of an individual roof may differ substantially.`,
    c.medianYear < 1980 ? 'Tell roofers how many existing layers are known and ask how they price damaged decking found during tear-off.' : 'Ask for documentation of the last replacement if available. Compare repair and replacement quotes for flashing, underlayment and ventilation as well as shingles.'
  ],
  'mold-remediation': [
    `About ${c.multiPct}% of housing units in ${c.city} are in buildings with 20 or more units. Your moisture source needs its own assessment.`,
    c.multiPct >= 15 ? 'For a problem in a shared building, tell management and ask who can inspect common walls or adjoining spaces for a leak.' : 'Explain the suspected moisture source and which materials stayed wet. Ask who fixes the underlying leak or ventilation issue before the mold work is closed out.'
  ],
  'window-replacement': [
    `The median year built of housing units in ${c.city} is ${c.medianYear}. Look up the ENERGY STAR climate zone for your specific ZIP code.`,
    c.medianYear < 1980 ? 'If there are painted surfaces in a pre-1978 home, check EPA lead-safe guidance before work. Ask whether an insert or full-frame replacement is appropriate.' : 'Ask the installer to quote the same glazing and frame options, then review what trim, flashing and disposal are included.'
  ],
  gutters: [
    `About ${c.detachedPct}% of housing units in ${c.city} are detached single-family homes. The drainage layout and height of your building determine the work.`,
    c.detachedPct < 50 ? 'For a shared building, ask management who handles the roof edge and downspouts before hiring a gutter cleaning service.' : 'Measure or photograph downspout outlets and note any erosion or standing water. Ask whether the quote includes clearing and testing outlets.'
  ],
  siding: [
    `The median year built of housing units in ${c.city} is ${c.medianYear}. Ask the contractor to identify your exterior materials rather than inferring them from age.`,
    c.medianYear < 1980 ? 'For painted pre-1978 surfaces, check EPA lead-safe guidance. Ask how the contractor prices replacement of damaged material beneath the siding.' : 'Ask whether the scope includes wall drainage, window flashing and disposal, and whether the quote allows for work found after removal.'
  ],
})[service];
const customerInputs = {
  plumbing:['Fixture or water heater type','Where the issue began and whether water is still leaking','ZIP code, access and after-hours fee'],
  electrical:['Panel and equipment model','Which circuit or fixture is affected','License, load check and permit responsibility'],
  locksmith:['Door or vehicle type','Proof of authority to open or change the lock','Trip fee, parts and estimated arrival'],
  'dumpster-rental':['Debris type and volume','Delivery clearance and rental dates','Weight, overage, prohibited items and pickup'],
  'garage-door':['Door dimensions and opener model','Whether the door is stuck or unsecured','Replacement parts, safety test and haul-away'],
  hvac:['System type, fuel and model','Symptoms and time of last service','Diagnostic fee, parts and any sizing work'],
  'pest-control':['Pest and where it was seen','Pets, children and affected rooms','Treatment scope, re-entry and follow-up'],
  'appliance-repair':['Model and error codes','Warranty status and symptom','Diagnostic fee, availability of parts and labor'],
  'water-damage-restoration':['Water source and when it started','Affected materials and rooms','Drying scope, moisture records and rebuild costs'],
  handyman:['Task list, measurements and photos','Owner approval where necessary','Hourly minimum, materials and excluded work'],
  'portable-toilet-rental':['Event dates and expected attendance or crew size','Accessible units, placement and truck access','Delivery, pickup and servicing frequency'],
  roofing:['Roof material and where it leaks','Repair versus replacement scope','Flashing, decking, disposal and warranty'],
  'mold-remediation':['Where mold is visible and what stayed wet','Assessment, containment and moisture repairs','Credentials and cleanup scope'],
  'window-replacement':['Number of openings and their size','Insert versus full-frame replacement','Glass rating, trim and installation warranty'],
  gutters:['Number of stories and approximate length','Overflow, leaks and downspout outlets','Disposal, drainage test and materials'],
  siding:['Exterior material and damaged area','Work needed around windows and doors','Flashing, underlying repairs and disposal'],
};
const titles = {plumbing:'Find a Plumber',electrical:'Find an Electrician',locksmith:'Find a Locksmith', 'pest-control':'Find Pest Control',handyman:'Find a Handyman', roofing:'Find Roof Repair & Replacement',siding:'Find Siding Contractors'};
const licGroups = new Set(['plumbing','electrical','locksmith','pest-control','hvac','mold-remediation','roofing','handyman','siding']);
const weatherGroups = new Set(['hvac','water-damage-restoration','roofing','gutters','siding','portable-toilet-rental']);
const cityMap = new Map(CITIES.map(c=>[c.slug,c]));
const serviceMap = new Map(SERVICES.map(r=>[r[0],r]));
const routePaths = [HUB,...CITIES.flatMap(c=>[pCity(c),...SERVICES.map(r=>pService(c,r))])];
const existingCosts = new Set(fs.readdirSync(path.join(__dirname,'cost')).map(name=>name.replace(/\.html$/,'')));
const slugPattern = '[a-z0-9-]+';
const pathPattern = new RegExp(`^/local/(${slugPattern})/(?:(${slugPattern})/)?$`);
const frame = (pathname, title, desc, crumb, main, cta='', city=null) => shell(pathname,title,desc,
  `<section class="hero"><div class="wrap"><div class="eyebrow">${crumb}</div><h1>${esc(title)}</h1><p class="lede">${esc(desc)}</p>${cta}</div></section>`,main,false,[['Home','/'],['Cities',HUB],...(city?[city]:[]),...(pathname!==HUB&&(!city||city[1]!==pathname)?[[title,pathname]]:[])]);
function renderDirectory() {
  const title='Home Services by City';
  return frame(HUB,title,'Choose one of the 100 largest U.S. places by population to find project guides by service.',`${link('/','Home')} · Cities`,
    `<h2>Browse all 100 cities</h2><p>Ordered by the Census Bureau’s July 1, 2025 population estimates. ${link(CENSUS,'See the city ranking source')}.</p><ul class="service-list">${CITIES.map(c=>`<li>${link(pCity(c),label(c))}<p>#${c.rank} · ${c.pop.toLocaleString('en-US')} residents</p></li>`).join('')}</ul>`);
}
function renderCity(c) {
  const title=`Home Services in ${label(c)}`;
  return frame(pCity(c),title,`Choose a service in ${label(c)} to find local planning details and prepare a quote request. Availability depends on the provider and the job address.`,`${link('/','Home')} · ${link(HUB,'Cities')}`,
    `<h2>Browse ${esc(c.city)} services</h2><ul class="service-list">${SERVICES.map(row=>`<li>${link(pService(c,row),row[1])}<p>${esc(row[5])}</p></li>`).join('')}</ul><p><strong>Local housing snapshot:</strong> The median housing year built is ${c.medianYear}, and about ${c.rentPct}% of occupied homes are rented. <small>U.S. Census Bureau, ${link(ACS,'2020–2024 American Community Survey')}.</small></p>`);
}
function renderLocal(c,row) {
  const [slug,service,cost] = row;
  const title=`${titles[slug] || service} in ${label(c)}`;
  const desc=`What to ask before you hire or book in ${label(c)}. ${row[5]}`;
  const local=facts(c,slug);
  const costKey=`${cost}-cost-in-${c.slug}`;
  const costInfo=existingCosts.has(costKey) ? `<li>${link('/cost/'+costKey+'.html',`Use the ${c.city} cost calculator`)} for a planning estimate, not a provider quote.</li>` : '';
  const resources=[
    ...(licGroups.has(slug) ? [slug==='plumbing'&&c.state==='TX'?link(TX,'Check a Texas plumber’s license'):link(LICENSE,`Look up trade license requirements in ${c.stateName}`)] : []),
    ...(slug==='plumbing'&&c.slug==='dallas-tx'?[link(DALLAS,'City of Dallas planning and permit guide')]:[]),
    ...(slug==='water-damage-restoration'?[link('https://msc.fema.gov/portal/search?AddressQuery='+encodeURIComponent(label(c)),`Open FEMA’s flood map for ${c.city} and check your address`)]:[]),
    ...(weatherGroups.has(slug)?[link(`https://forecast.weather.gov/MapClick.php?lat=${c.lat}&lon=${c.lon}`,`Check the National Weather Service forecast near ${c.city}`)]:[]),
    ...(slug==='window-replacement'?[link(WINDOWS,'Look up the ENERGY STAR window criteria for your ZIP')]:[]),
    ...((slug==='siding'||slug==='window-replacement')&&c.medianYear<1985?[link(LEAD,'Check the EPA lead-safe renovation guidance')]:[]),
  ];
  return frame(pService(c,row),title,desc,`${link('/','Home')} · ${link(HUB,'Cities')} · ${link(pCity(c),label(c))}`,
    `<div class="copy"><section class="service-panel" aria-labelledby="local-housing"><h2 id="local-housing">What to check in ${esc(c.city)}</h2><p>${esc(local[0])} ${esc(local[1])}</p><p><small>Source: ${slug==='portable-toilet-rental'?link(CENSUS,'U.S. Census Bureau, July 2025 population estimates'):link(ACS,'U.S. Census Bureau, 2020–2024 American Community Survey housing tables')}.</small></p></section>
      <section class="section" aria-labelledby="request"><h2 id="request">Before you contact a provider</h2>${checks(customerInputs[slug])}<p>${esc(row[6])}</p></section>
      <section class="section service-panel" id="next-step"><h2>Check your options</h2><p>Ask any provider to confirm coverage for your address, availability and the full price. This page does not confirm a local provider or promise dispatch. Independent providers set their own terms.</p><ul>${resources.map(a=>`<li>${a}</li>`).join('')}${costInfo}<li>${link(urlFor(row),`See the ${service} service guide and any listed call option`)}</li><li>${link(pCity(c),`See all home services in ${c.city}`)}</li></ul></section></div>`,
    '<a class="btn" href="#next-step">Check your options</a>', [label(c),pCity(c)]);
}
function page(pathname) {
  if (pathname===HUB) return renderDirectory();
  const match=pathPattern.exec(pathname);
  if (!match) return null;
  const c=cityMap.get(match[1]); if(!c) return null;
  if (!match[2]) return renderCity(c);
  const s=serviceMap.get(match[2]); return s ? renderLocal(c,s) : null;
}
function addToSitemap(xml) {
  return xml.replace('</urlset>',routePaths.map(p=>`  <url><loc>${BASE+p}</loc></url>`).join('\n')+'\n</urlset>');
}
function fromCostPath(pathname) {
  const m=pathname.match(/^\/cost\/([a-z-]+)-cost-in-([a-z-]+)\.html$/); if(!m) return '';
  const c=cityMap.get(m[2]); const s=SERVICES.find(r=>r[2]===m[1]);
  return c&&s ? ` <span>·</span> ${link(pService(c,s),`Hiring guide for ${c.city}`)}` : '';
}
module.exports={page,addToSitemap,fromCostPath};
