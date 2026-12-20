'use strict';

const SITE = 'https://topshieldhome.com';
const BRAND = 'TopShield Home';
const HUB = '/services/';
// Slug, heading, cost slug, guide category, optional existing homepage photo/call, summary, and topic-specific hiring advice.
const SERVICES = [
  ['plumbing', 'Plumber & Plumbing Services', 'plumber', 'plumbing', ['plumbing', 'Plumbing'],
    'Compare options for drain cleaning, leaks, water heater repair and water heater replacement.',
    'For drain cleaning, tell the plumber whether one fixture or several are backing up. For water heater repair, note the fuel type, tank size, age and symptoms. If replacement is recommended, ask for a quote that lists the unit, labor, disposal and any permit separately.',
    'Searching for “plumber near me” or need an emergency plumber?', 'Tell the provider your ZIP code and whether water is still leaking. Ask about response time and after-hours fees. A local match and arrival time are not guaranteed.'],
  ['electrical', 'Electrician & Electrical Services', 'electrician', 'electrical', ['electrical', 'Electrical & Panels'],
    'Learn what to ask an electrician about breaker and panel work, troubleshooting and EV charger installation.',
    'For EV charger installation, share the charger model, parking location and distance from the panel. Ask whether the quote covers a load assessment, permits and any panel upgrade. If you need an emergency electrician, describe the symptom and ask about availability and call-out fees.',
    'Searching for an electrician near me?', 'Confirm the electrician works in your ZIP code and is licensed for the job where required. If there is active fire or smoke, leave the area and contact emergency services.'],
  ['locksmith', 'Locksmith Services', 'locksmith', 'locksmith', ['locksmith', 'Locksmith'],
    'Compare lockout help, rekeying and lock changes, and learn what to ask an emergency locksmith.',
    'Tell the locksmith whether the lock is on a house, business or vehicle. Ask what proof of access they need and what the full price includes: trip fee, after-hours labor and any parts or drilling.',
    'Searching for a locksmith near me?', 'Confirm your location, arrival estimate and total call-out price. Do not assume an emergency locksmith is available until the provider confirms it.'],
  ['dumpster-rental', 'Dumpster Rental', 'dumpster-rental', null, null,
    'Compare dumpster rental costs, container sizes and what a roll-off dumpster quote includes.',
    'A roll-off dumpster may suit renovation or cleanout debris. Ask which materials are allowed, how much weight is included, what overage costs and whether a street placement permit is needed. Check the driveway or delivery clearance before booking.',
    'Comparing “dumpsters near me” or “dumpster rental near me” results?', 'Give rental companies your delivery ZIP code, debris type and expected dates. Confirm pickup, disposal, rental length and any fees in the written quote.'],
  ['garage-door', 'Garage Door Repair & Installation', 'garage-door', 'garage-door-repair', ['garage-door', 'Garage Door Repair'],
    'Compare garage door repair and garage door installation for doors, openers, springs and panels.',
    'Tell a technician whether the door is stuck, uneven or opening manually. For garage door installation, ask whether the quote includes tracks, hardware, haul-away and the opener. Do not handle a broken spring yourself.',
    'What if I need emergency garage door repair or am searching for garage door repair near me?', 'Tell the provider whether the door is unsecured or blocking access. Ask for a response window, the after-hours fee and what the technician will inspect.'],
  ['hvac', 'HVAC Repair & Installation', 'hvac', 'hvac', ['hvac', 'HVAC Installation'],
    'Compare AC repair, furnace repair, HVAC repair and HVAC installation before speaking with a heating or cooling pro.',
    'For AC repair or furnace repair, collect the system model, age and symptoms. For HVAC installation, ask how the equipment will be sized and whether the quote includes ductwork, permits and disposal of the old system.',
    'Searching for AC repair near me?', 'Ask which equipment brands the provider services and whether the diagnostic fee is credited toward an approved repair. Confirm ZIP code coverage and current availability.'],
  ['pest-control', 'Pest Control & Exterminator Services', 'pest-control', 'pest-control', ['pest-control', 'Pest Control'],
    'Learn what to ask an exterminator about pest identification, treatment, follow-up and prevention.',
    'Note where you see pests, when they appear and whether pets or children use the area. Ask the exterminator what the inspection and treatment cover, whether follow-up is included and what preparation is required.',
    'Searching for “pest control near me” or “exterminator near me”?', 'Confirm the provider handles the specific pest in your ZIP code. Ask about treatment methods and re-entry instructions before agreeing to service.'],
  ['appliance-repair', 'Appliance Repair', 'appliance-repair', 'appliance-repair', ['appliance-repair', 'Appliance Repair'],
    'Plan washing machine repair, refrigerator repair and other appliance repairs with the model number, symptoms and warranty in hand.',
    'For washing machine repair, note whether it will fill, drain or spin. For Whirlpool washer repair, check the warranty and ask the technician whether they service your exact model and can get the parts. Brand-specific service is not guaranteed.',
    'Searching for appliance repair near me or refrigerator repair near me?', 'Share the model number, error code and ZIP code. For a refrigerator that is not cooling, say when cooling stopped. Confirm the diagnostic fee and whether it is applied to the repair.'],
  ['water-damage-restoration', 'Water Damage Restoration', 'water-damage-restoration', 'water-damage-restoration', ['water-damage', 'Water Damage Restoration'],
    'Understand water removal, drying and water damage repair, and ask what the restoration quote includes.',
    'Tell the provider when the damage started, where the water came from and which rooms were affected. Ask whether the quote covers moisture readings, extraction, drying equipment and restoration or only the first visit.',
    'Searching for water damage restoration near me or water damage repair near me?', 'Confirm how soon someone can assess the damage and whether drying and rebuilding are separate jobs. Stay out of standing water if it may be in contact with electricity.'],
  ['handyman', 'Handyman Services', 'handyman', null, null,
    'Compare handyman services for small household repairs, fixture swaps and punch-list work.',
    'Write a short list with photos, measurements and any parts you already have. Ask whether the handyman charges hourly or per task, has a minimum and can handle every item. Work that requires a licensed trade should go to the appropriate professional.',
    'Searching for a handyman near me?', 'Give the provider your ZIP code and task list. Confirm which jobs they accept, what materials are included and whether you need to be home.'],
  ['portable-toilet-rental', 'Portable Toilet Rental', 'portable-toilet-rental', null, ['portable-toilets', 'Portable Toilet'],
    'Compare portable toilet rental, also called porta potty rental, for an event or worksite.',
    'Share the date, expected attendance or crew size, and how long units are needed. Ask about accessible units, handwashing stations, cleaning frequency, delivery and pickup. Check where the delivery truck can approach and place the units.',
    'What affects the price of a porta potty rental?', 'Ask whether the quote includes delivery, waste handling, servicing and removal. Multi-day events and longer jobs may need different service schedules.'],
  ['roofing', 'Roof Repair & Roof Replacement', 'roofer', 'roofing', ['roofing', 'Roofing'],
    'Compare roof repair and roof replacement, and learn what to ask a roofing company before approving work.',
    'Note where you see leaks or missing shingles and when they appeared. Ask a roofing company to explain whether the problem is localized or more widespread. Compare written quotes for tear-off, decking, flashing, disposal and warranties.',
    'Searching for roof repair near me?', 'Confirm ZIP code coverage and whether the roofing company handles your roof material. For an active leak, ask about temporary protection and the first available inspection.'],
  ['mold-remediation', 'Mold Remediation & Mold Removal', 'mold-removal', 'mold-removal', null,
    'Learn how mold remediation and mold removal relate to finding and fixing the moisture source.',
    'Describe the affected area, moisture source if known and whether water damage is recent. Ask whether the work includes containment, removal of affected materials, drying and a plan to prevent the problem returning.',
    'Searching for mold remediation near me?', 'Ask what credentials the provider holds where required and whether assessment and cleanup are separate. Confirm what the written scope includes before agreeing to work.'],
  ['window-replacement', 'Window Replacement & Installation', 'window-installation', 'windows', ['windows', 'Window Installation'],
    'Compare window replacement options, from replacing an insert to removing the existing frame.',
    'Tell the installer how many openings you have and whether frames are damaged or leaking. Ask whether quotes cover labor, trim, disposal, permits and warranties. Compare the same frame and glazing options across quotes.',
    'Searching for replacement windows near me?', 'Confirm installation is included and ask which products and opening types the installer handles in your ZIP code. An exact price may need measurements.'],
  ['gutters', 'Gutter Installation & Cleaning', 'gutter-services', 'gutters', ['gutters', 'Gutter Services', 'Rain gutter along the edge of a shingled roof'],
    'Compare gutter installation and what to ask a gutter cleaning service about downspouts and drainage.',
    'For an installation quote, note the number of stories, approximate gutter length and any pooling around the foundation. Ask a gutter cleaning service whether it clears and tests downspouts and removes debris from the property.',
    'Do I need gutter cleaning or new gutters?', 'A pro can check for clogs, leaking joints, loose sections or damage. Ask for a clear scope before paying for a replacement.'],
  ['siding', 'Siding Contractors & Installation', 'siding', 'siding', ['siding', 'Siding'],
    'Compare siding contractors for siding installation or repairs, including vinyl and fiber cement.',
    'Ask siding contractors to list the material, tear-off, house wrap, flashing, trim and disposal. If the existing siding is damaged, ask whether a patch is practical and what happens if the crew finds moisture damage underneath.',
    'What should a siding installation quote include?', 'Compare the same material, coverage, prep work, labor and warranty. Confirm whether permits and any repairs beneath the siding are priced separately.'],
];

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const urlFor = row => HUB + row[0] + '/';
const byPath = new Map(SERVICES.map(row => [urlFor(row), row]));
const list = SERVICES.map(row => `<li><a href="${urlFor(row)}">${esc(row[1])}</a><p>${esc(row[5])}</p></li>`).join('\n');
const marketExamples = [['new-york-ny','New York, NY'], ['los-angeles-ca','Los Angeles, CA'], ['houston-tx','Houston, TX']];
const smallCSS = `
*{box-sizing:border-box}body{margin:0;line-height:1.6}a{text-underline-offset:.18em}.wrap{width:min(1080px,calc(100% - 40px));margin:auto}.topbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap}.brand{text-decoration:none}.topbar nav{display:flex;flex-wrap:wrap;gap:.8rem;font-weight:600;font-size:.92rem}.hero{padding:clamp(36px,7vw,88px) 0}.hero h1{margin:.45em 0 .25em;font-size:clamp(2.2rem,6vw,4.5rem);max-width:19ch}.lede{max-width:56ch;font-size:clamp(1.05rem,2.5vw,1.3rem);margin:0 0 1.1rem}.hero a.btn{text-decoration:none}.hero img{display:block;width:100%;max-width:440px;aspect-ratio:4/3;object-fit:cover;border-radius:20px}.hero-grid{display:grid;gap:1.3rem;align-items:center}main{padding:28px 0 56px}.copy{max-width:74ch}h2{line-height:1.2;font-size:clamp(1.35rem,3vw,1.9rem)}.service-list{padding:0;list-style:none;display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr))}.service-list li,.service-panel{padding:1.1rem 1.25rem;background:#f4f8f6;border:1px solid #dce6e0;border-radius:18px}.service-list a{font-weight:700}.service-list p{margin:.4em 0 0}.section{margin:2rem 0}.service-panel h2{margin-top:0}.service-panel ul{padding-left:1.4em}.site-foot{border-top:1px solid #dce6e0;padding:22px 0;background:#f5f7f6;font-size:.92rem}.site-foot p{margin:.25rem 0}@media(min-width:760px){.with-photo{grid-template-columns:1.1fr .9fr}}`;
const breadcrumb = (path, title, hub) => ({'@type':'BreadcrumbList',itemListElement:[
  ['Home','/'],['Home Services',HUB],...(hub ? [] : [[title,path]])
].map(([name, item], i) => ({'@type':'ListItem', position:i+1, name, item:SITE+item}))});
function shell(path, title, description, hero, body, hub=false, trail=null) {
  const structured = {'@context':'https://schema.org','@graph':[
    {'@type':hub?'CollectionPage':'WebPage',url:SITE+path,name:title,description,inLanguage:'en-US',publisher:{'@type':'Organization','@id':SITE+'/#organization',name:BRAND,url:SITE+'/'}},
    trail ? {'@type':'BreadcrumbList',itemListElement:trail.map(([name, item], i) => ({'@type':'ListItem',position:i+1,name,item:SITE+item}))} : breadcrumb(path,title,hub),
    ...(hub ? [{'@type':'ItemList',itemListElement:SERVICES.map((row,i)=>({'@type':'ListItem',position:i+1,name:row[1],url:SITE+urlFor(row)}))}] : []),
  ]};
  return `<!doctype html>
<html lang="en-US"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${BRAND}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE+path}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)} | ${BRAND}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${SITE+path}">
<script type="application/ld+json">${JSON.stringify(structured).replace(/</g,'\\u003c')}</script><style>${smallCSS}</style><link rel="stylesheet" href="/topshield-theme.css?v=1"></head><body>
<header class="topbar"><a class="brand" href="/">${BRAND}</a><nav aria-label="Main navigation"><a href="${HUB}">Services</a><a href="/local/">Cities</a><a href="/cost/index.html">Costs</a><a href="/guides/index.html">Guides</a></nav></header>
${hero}<main class="wrap">${body}</main>
<footer class="site-foot"><div class="wrap"><p><a href="/">${BRAND}</a> · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></p></div></footer></body></html>`;
}
function renderService(row, phone, imageAlt) {
  const [slug, title, cost, guide, photo, summary, tips, question, answer] = row;
  const photosrc = photo ? `/images/services/card-photos/${photo[0]}.jpg` : null;
  return shell(urlFor(row), title, summary,
    `<section class="hero"><div class="wrap hero-grid${photo ? ' with-photo' : ''}"><div><div class="eyebrow"><a href="/">Home</a> · <a href="${HUB}">Home Services</a></div><h1>${esc(title)}</h1><p class="lede">${esc(summary)}</p>${phone? `<a class="btn" href="tel:${esc(phone.e164)}">Call ${esc(phone.display)}</a>` : '<a class="btn" href="#cost-guides">See cost guides</a>'}</div>${photosrc?`<img src="${photosrc}" alt="${esc(imageAlt || photo[2] || '')}" width="440" height="330">`:''}</div></section>`,
    `<div class="copy"><section aria-labelledby="scope"><h2 id="scope">What to ask before you hire</h2><p>${esc(tips)}</p></section>
    <section class="section" aria-labelledby="local"><h2 id="local">${esc(question)}</h2><p>${esc(answer)}</p></section>
    <section class="service-panel" id="cost-guides"><h2>Cost estimates and guides</h2><p>These are planning estimates, not provider quotes or promises of availability.</p><ul>${marketExamples.map(([city,name])=>`<li><a href="/cost/${cost}-cost-in-${city}.html">${esc(title)} costs in ${esc(name)}</a></li>`).join('')}<li><a href="/cost/index.html">Browse cost guides by city</a></li>${guide?`<li><a href="/guides/${guide}/index.html">Browse related how-to guides</a></li>`:''}</ul></section>
    <p class="section">TopShield Home helps people find home-service information and connect with independent providers where available. The provider supplies the work and quote. <a href="/terms.html">See how the service works.</a></p><p><a href="${HUB}">Browse all home services</a></p></div>`);
}
function renderHub() {
  const title = 'Home Services';
  const description = 'Find home-service information by trade. Compare costs, learn what to ask before hiring, and find existing call options where listed.';
  return shell(HUB,title,description,`<section class="hero"><div class="wrap"><div class="eyebrow"><a href="/">Home</a> · Services</div><h1>${title}</h1><p class="lede">${description}</p></div></section>`,`<h2>Browse by service</h2><p><a href="/local/">Browse home services by city</a></p><ul class="service-list">${list}</ul>`,true);
}
// Keep the published sitemap in step with these application routes, including after a guide rebuild.
function withSitemapRoutes(xml) {
  const entries = [HUB, ...byPath.keys()].map(path => `  <url><loc>${SITE}${path}</loc></url>`).join('\n');
  return xml.replace(/^.*<loc>https:\/\/topshieldhome\.com\/chat\.html<\/loc>.*\n/m, '')
    .replace('</urlset>', `${entries}\n</urlset>`);
}

function withRelatedService(pathname, html, localLink="") {
  const costSlug = pathname.match(/^\/cost\/([a-z-]+)-cost-in-[a-z-]+\.html$/)?.[1];
  const guideSlug = pathname.match(/^\/guides\/([a-z-]+)\/index\.html$/)?.[1];
  const row = SERVICES.find(item => (costSlug && item[2] === costSlug) || (guideSlug && item[3] === guideSlug));
  if (pathname === '/guides/index.html' || guideSlug) {
    if (Buffer.isBuffer(html)) html = html.toString('utf8');
    if (!/<link[^>]*rel="canonical"/i.test(html)) {
      html = html.replace(/<\/head>/i, `<link rel="canonical" href="${SITE}${esc(pathname)}">\n</head>`);
    }
  }
  if (!row) return html;
  if (costSlug) {
    // These pages give modeled price estimates, not local offers. Drop the legacy
    // Service node that presented the same roofing telephone as every provider.
    html = html.replace(/<script type="application\/ld\+json">([^<]*)<\/script>/g, (tag, json) => {
      try { return JSON.parse(json)['@type'] === 'Service' ? '' : tag; } catch { return tag; }
    });
  }
  const related = `<p><a href="${urlFor(row)}">${esc(row[1])}: what to ask before hiring</a>${localLink}</p>\n`;
  return html.replace(/(<main[^>]*>(?:\s*<div class="wrap">)?)/i, `$1\n${related}`);
}
module.exports = {SERVICES,esc,urlFor,shell,HUB,byPath,renderService,renderHub,withSitemapRoutes,withRelatedService};
