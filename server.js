/**
 * Top Shield Home Services - visitor AI chat + lead capture backend.
 *
 * Run with Node (v18+):
 *   node server.js
 *
 * Reads keys from the project's .env (never logs them). Serves the static
 * site, runs the AI chat (Mercury 3 via an OpenAI-compatible API), and saves
 * leads locally and writes call attribution to Lead Router.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname; // fixit-ai/
const servicePages = require('./service-pages');
const localPages = require('./local-pages');
const LEADS_FILE = path.join(ROOT, '.data', 'leads.json');

// ---------------------------------------------------------------------------
// Config from .env
// ---------------------------------------------------------------------------
function loadEnv() {
  const env = {};
  const f = path.join(__dirname, '..', '.env');
  if (fs.existsSync(f)) {
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Za-z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  // Real environment variables override .env values (useful when hosting).
  for (const k of Object.keys(process.env)) {
    if (/^[A-Z0-9_]+$/.test(k)) env[k] = process.env[k];
  }
  return env;
}

const env = loadEnv();
const landerServices = {
  garage: 'garage-door', water: 'water-damage-restoration', hvac: 'hvac',
  electrical: 'electrician', pest: 'pest-control', appliance: 'appliance-repair', plumbing: 'plumber',
};
const allLanderServices = Object.keys(landerServices);

// TITANS shares the standalone layout, with the full set of homepage services.
const titansServices = ['garage', 'water', 'locksmith', 'hvac', 'electrical', 'windows',
  'pest', 'roofing', 'siding', 'toilet', 'appliance', 'plumbing'];
const costBlock = /(<script id="costData" type="application\/json">)([^<]*)(<\/script>)/;

function expandTitansLander(html) {
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cards = [];
  const links = [];
  for (const k of titansServices) {
    const card = new RegExp(`<div class="svc callable il ${k}">\\s*(<div class="svc-photo">.*?</div><div class="icon">.*?</div>)<h3><a[^>]*>([^<]+)</a></h3>(?:<span class="flag">[^<]*</span>)?(<p>[^<]*</p>)`);
    const match = home.match(card);
    if (!match) throw new Error('Missing TITANS service card');
    const [, photoAndIcon, title, description] = match;
    cards.push(`<div class="svc callable il ${k}" id="call-${k}">${photoAndIcon}<h3>${title}</h3>${description}<a aria-label="Call ${title} at %%DISPLAY_${k}%%" class="svc-call" href="tel:%%PHONE_${k}%%">Call %%DISPLAY_${k}%%</a></div>`);
    links.push(`<li><a href="#call-${k}">${title}</a></li>`);
  }
  const grid = /<div class="svc callable il garage" id="call-garage">[\s\S]*?%%DISPLAY_plumbing%%<\/a><\/div>/;
  const footer = /<li><a href="#call-garage">[\s\S]*?<li><a href="#call-plumbing">[^<]*<\/a><\/li>/;
  const costs = home.match(costBlock);
  if (!grid.test(html) || !footer.test(html) || !costBlock.test(html) ||
      !costs || JSON.parse(costs[2]).services.length !== titansServices.length) {
    throw new Error('Incomplete TITANS template');
  }
  return html.replace(grid, () => cards.join('\n')).replace(footer, () => links.join(''))
    .replace(costBlock, () => costs[0]);
}

function renderStandaloneLander(config, keys, exactPath, expandTemplate) {
  if (!config) return null;
  try {
    const { host, path: route, phones } = JSON.parse(config);
    if (host !== 'topshieldhome.com' || typeof route !== 'string' ||
        (exactPath ? route !== exactPath : !/^\/[A-Z][A-Z0-9]{1,20}$/.test(route)) || !phones ||
        !keys.every(k => typeof phones[k] === 'string' && /^\+1[0-9]{10}$/.test(phones[k])) ||
        new Set(keys.map(k => phones[k])).size !== keys.length) return null;
    let html = fs.readFileSync(path.join(ROOT, 'standalone-lander.html'), 'utf8');
    if (expandTemplate) {
      html = expandTemplate(html);
    } else if (keys.length !== allLanderServices.length) {
      for (const k of allLanderServices.filter(k => !keys.includes(k))) {
        const card = new RegExp(`<div class="svc callable il ${k}" id="call-${k}">(?:(?!<div class="svc callable)[\\s\\S])*?%%DISPLAY_${k}%%</a></div>`);
        const footer = new RegExp(`<li><a href="#call-${k}">[^<]*</a></li>`);
        if (!card.test(html) || !footer.test(html)) return null;
        html = html.replace(card, '').replace(footer, '');
      }
      if (!costBlock.test(html)) return null;
      html = html.replace(costBlock, (_, start, json, end) => {
        const data = JSON.parse(json);
        const slugs = new Set(keys.map(k => landerServices[k]));
        data.services = data.services.filter(item => slugs.has(item.s));
        if (new Set(data.services.map(item => item.s)).size !== keys.length) throw new Error('Incomplete service calculator');
        return start + JSON.stringify(data).replaceAll('<', '\\u003c') + end;
      });
    }
    for (const k of keys) {
      const n = phones[k];
      const label = `(${n.slice(2, 5)}) ${n.slice(5, 8)}-${n.slice(8)}`;
      html = html.replaceAll(`%%PHONE_${k}%%`, n).replaceAll(`%%DISPLAY_${k}%%`, label);
    }
    if (/%%(?:PHONE|DISPLAY)_/.test(html)) return null;
    return { host, path: route, data: Buffer.from(html, 'utf8') };
  } catch (_) {
    console.warn('Standalone landing page disabled: invalid configuration or missing template.');
    return null;
  }
}

const standaloneLanders = [
  renderStandaloneLander(env.STANDALONE_LANDER_CONFIG, allLanderServices),
  renderStandaloneLander(env.DIRECT_LEAD_LANDER_CONFIG, ['garage', 'hvac', 'electrical', 'plumbing'], '/DirectLead'),
  renderStandaloneLander(env.TITANS_LANDER_CONFIG, titansServices, '/titans', expandTitansLander),
].filter(Boolean);
const PORT = parseInt(env.PORT || process.env.PORT || '3000', 10);

const CFG = {
  llmKey: env.LLM_API_KEY || '',
  llmBase: (env.LLM_BASE_URL || 'https://api.inception.ai/v1').replace(/\/+$/, ''),
  llmModel: env.LLM_MODEL || 'mercury-3',
  // Lead Router — pre-call data (call-data/write) so an inbound call is
  // attributed to the service/landing the visitor came from.
  leadrouterEndpoint: (env.LEADROUTER_BASE_URL || 'https://theleadrouter.com').replace(/\/+$/, ''),
  leadrouterKey: env.LEADROUTER_API_KEY || '',
};

// Dynamic Number Insertion (DNI): per-service campaign spec tokens used to mint a
// unique per-visitor tracking number (Lead Router public impressions endpoint).
const SERVICE_DNI_SPEC = {
  'Window Installation':      'a45edd28-3fba-48a3-a35f-918a7cfb2355',
  'HVAC Installation':        'f16a516e-f8ac-485b-a6f7-f9051296ea32',
  'Plumbing':                 '4fb20651-3798-4b77-a619-6568e73add87',
  'Roofing':                  'b86c909a-1ace-4dd9-9b0a-ac875b4cac26',
  'Appliance Repair':         'eb40a024-2df5-4485-9163-7589269b49ea',
  'Gutter Services':          'b4a9e675-9512-459b-9835-3b5a04c277d6',
  'Water Damage Restoration': '2341c2b1-3ae5-478f-84bc-96d7aa4f8330',
  'Pest Control':             '448ad36a-569a-4c54-8d25-7f38036dc66b',
  'Electrical & Panels':      '1a1c9ab8-f4c7-4f80-8056-69fff14baea2',
  'Garage Door Repair':       'e9bec8fa-17a2-44bd-82d7-e2e20fd21790',
  'Locksmith':                '34dfe33a-6f28-4206-8569-38c0abc43cd4',
  'Portable Toilet':          '6afb96ec-6904-4047-95fb-6c84c0e2377c',
  'Siding':                   '526722e5-e322-4a7b-9d2e-b64f897acab9',
};

// Cache the DNI number per visitor + service for 30 minutes so refreshing an
// visitor-specific number every few seconds does not mint a new tracking number.
const DNI_CACHE = new Map();
const DNI_CACHE_MS = 30 * 60 * 1000;

async function getDniNumber(service, visitorId) {
  const specToken = SERVICE_DNI_SPEC[service];
  if (!specToken) return null;
  const key = service + '|' + (visitorId || '');
  const hit = DNI_CACHE.get(key);
  if (hit && Date.now() - hit.at < DNI_CACHE_MS) return hit.value;

  try {
    const body = JSON.stringify({
      specToken,
      visitorId: visitorId || undefined,
      url: 'https://topshieldhome.com/',
    });
    const lr = await fetch(CFG.leadrouterEndpoint + '/api/public/dni/impressions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const txt = await lr.text().catch(() => '');
    let json = null;
    try { json = JSON.parse(txt); } catch {}
    if (!lr.ok || !json || !json.data || !json.data.number) return null;
    const num = json.data.number;
    const digits = String(num).replace(/\D/g, '');
    const value = {
      e164: num,
      display: digits.length >= 10
        ? `(${digits.slice(-10, -7)}) ${digits.slice(-7, -4)}-${digits.slice(-4)}`
        : num,
      impressionId: json.data.impressionId || null,
    };
    DNI_CACHE.set(key, { at: Date.now(), value });
    return value;
  } catch (e) {
    return null;
  }
}

// Business + service phone routing (800Calls numbers clients can dial).
const BUSINESS = { name: 'Top Shield Home Services' };

// Direct call numbers by matched service (used in chat replies and "Who to call" cards).
const SERVICE_PHONES = {
  'Window Installation':      { e164: '+17382011053', display: '(738) 201-1053' },
  'HVAC Installation':        { e164: '+17382011059', display: '(738) 201-1059' },
  'Plumbing':                 { e164: '+17382011054', display: '(738) 201-1054' },
  'Roofing':                  { e164: '+12139658196', display: '(213) 965-8196' },
  'Appliance Repair':         { e164: '+17382011063', display: '(738) 201-1063' },
  'Gutter Services':          { e164: '+12136522493', display: '(213) 652-2493' },
  'Water Damage Restoration': { e164: '+12134167290', display: '(213) 416-7290' },
  'Pest Control':             { e164: '+12139356658', display: '(213) 935-6658' },
  'Electrical & Panels':      { e164: '+12139356917', display: '(213) 935-6917' },
  'Garage Door Repair':       { e164: '+17382011020', display: '(738) 201-1020' },
  'Locksmith':                { e164: '+17382011021', display: '(738) 201-1021' },
  'Portable Toilet':          { e164: '+17382011023', display: '(738) 201-1023' },
  'Siding':                   { e164: '+17382011025', display: '(738) 201-1025' },
};

function getServicePhone(service) {
  return SERVICE_PHONES[service] || null;
}

// ---------------------------------------------------------------------------
// Services the assistant knows about (used for the prompt + fallback triage).
// ---------------------------------------------------------------------------
const SERVICES = [
  ['Pest Control', ['pest', 'pests', 'rodent', 'rats', 'mice', 'mouse', 'ants', 'ant infestation', 'roaches', 'cockroach', 'termites', 'termite', 'bed bugs', 'bedbug', 'wasps', 'spiders', 'exterminator', 'infestation']],
  ['Water Damage Restoration', ['water damage', 'flood', 'flooded', 'pipe burst', 'burst pipe', 'sewage', 'sewage backup']],
  ['Plumbing', ['plumb', 'pipe', 'faucet', 'drain', 'clog', 'toilet running', 'sewer', 'water heater', 'water leak']],
  ['Roofing', ['roof', 'shingle', 'shingles']],
  ['Window Installation', ['window', 'windows', 'impact windows', 'window replacement', 'new windows', 'window install', 'broken window']],
  ['HVAC Installation', ['hvac', 'heating', 'cooling', 'furnace', 'ac', 'air condition', 'air conditioner', 'heater', 'thermostat', 'duct']],
  ['Electrical & Panels', ['electrical', 'electrician', 'breaker', 'panel', 'wiring', 'outlet', 'ev charger', 'light switch']],
  ['Garage Door Repair', ['garage door', 'opener', 'spring', 'garage', 'door won', 'door not']],
  ['Bath Remodeling', ['bath', 'bathroom', 'shower', 'tub', 'tile', 'vanity', 'toilet']],
  ['Locksmith', ['lock', 'key', 'door locked', 'locked out', 'rekey', 'deadbolt', 'ignition']],
  ['Kitchen Remodeling', ['kitchen', 'cabinet', 'counter', 'backsplash', 'sink']],
  ['Landscaping', ['landscape', 'tree', 'lawn', 'garden', 'yard', 'shrub', 'mulch']],
  ['Cleaning & Maintenance', ['cleaning', 'carpet cleaning', 'upholstery', 'chimney', 'dryer vent', 'pressure wash', 'maid']],
  ['Appliance Repair', ['appliance', 'dishwasher', 'refrigerator', 'fridge', 'oven', 'stove', 'microwave', 'washer not', 'dryer not', 'ice maker']],
  ['Moving Services', ['move', 'moving', 'pack', 'transport', 'relocation']],
  ['Painting', ['paint', 'paint', 'wall color', 'repaint']],
  ['Flooring', ['floor', 'hardwood', 'laminate', 'vinyl', 'carpet install']],
  ['Foundation & Concrete', ['foundation', 'concrete', 'driveway', 'crack', 'settling']],
  ['Portable Toilet', ['portable toilet', 'porta potty', 'porta-potty', 'restroom rental', 'toilet rental', 'event restroom', 'portable restroom']],
  ['Siding', ['siding', 'vinyl siding', 'exterior wall', 'cladding', 'soffit', 'fascia']],
];

// Words that are clearly NOT a person's first name. Used to reject a name the
// AI mis-read from an answer about the problem (e.g. "roof", "basement").
const NOT_A_NAME = new Set([
  'roof','roofing','shingle','shingles','gutter','gutters','downspout',
  'plumbing','pipe','pipes','faucet','drain','clog','sewer','water','heater','leak','leaking','flood','flooded','sewage','burst','toilet','running',
  'hvac','heating','cooling','furnace','ac','air','conditioner','thermostat','duct','ducts',
  'electrical','electrician','breaker','panel','panels','wiring','outlet','outlets','ev','charger','light','switch','switches',
  'garage','door','opener','spring','springs',
  'bath','bathroom','shower','tub','tile','vanity','tiles',
  'lock','key','keys','deadbolt','ignition','locked',
  'kitchen','cabinet','cabinets','counter','counters','backsplash','sink',
  'landscape','landscaping','tree','trees','lawn','garden','yard','shrub','shrubs','mulch',
  'cleaning','carpet','upholstery','chimney','dryer','vent','pressure','wash','maid',
  'appliance','appliances','dishwasher','refrigerator','fridge','oven','stove','microwave','washer','ice','maker',
  'move','moving','pack','transport','relocation','movers',
  'paint','painting','floor','flooring','hardwood','laminate','vinyl','wall','walls','color',
  'foundation','concrete','driveway','crack','settling',
  'dumpster','dumpsters','junk','debris','rolloff','roll-off','waste','trash','container','haul',
  'final','expense','life','insurance','funeral','burial','cremation','death','benefit','beneficiary','quote','quotes',
  'handyman','odd','job','jobs','small','repair','repairs','hang','tv','furniture','assembly','minor','general','around','house','home',
  'portable','toilet','porta','potty','restroom','event',
  'siding','cladding','soffit','fascia',
  'mold','mildew','pest','pests','rodent','rodents','rats','mice','mouse','ants','roaches','cockroach','cockroaches','termites','termite','bedbugs','bed','bugs','wasps','spiders','exterminator','infestation'
]);

function classifyByKeywords(text) {
  const t = text.toLowerCase();
  // Strong, specific overrides: a leaking/broken roof is that trade, not
  // "water damage" or mold cleanup, even if water is coming in.
  if (/\broof|\bshingle/.test(t)) return 'Roofing';
  // Pick the category with the most keyword hits for a better guess.
  let best = null, bestCount = 0;
  for (const [name, kws] of SERVICES) {
    let c = 0;
    for (const k of kws) if (t.includes(k)) c++;
    if (c > bestCount) { bestCount = c; best = name; }
  }
  return bestCount > 0 ? best : null;
}

// ---------------------------------------------------------------------------
// Lead storage
// ---------------------------------------------------------------------------
function loadLeads() {
  try { return JSON.parse(fs.readFileSync(LEADS_FILE, 'utf8') || '[]'); }
  catch { return []; }
}

function saveLead(lead) {
  const leads = loadLeads();
  leads.push({ ...lead, capturedAt: new Date().toISOString() });
  fs.mkdirSync(path.dirname(LEADS_FILE), { recursive: true });
  fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2));
}

// Normalize a caller phone number for Lead Router call attribution.
function toE164(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10) return '+1' + d;
  if (d.length === 11 && d.startsWith('1')) return '+' + d;
  return String(raw || '').trim().startsWith('+') ? String(raw).trim() : '';
}

// ---------------------------------------------------------------------------
// Lead Router — pre-call data write. Called when a chat lead is captured so
// that if the visitor dials our tracking number, the Lead Router can attach
// the service/landing context to that call (only the caller's number + tags
// are sent; never the API key).
// ---------------------------------------------------------------------------
async function postCallData(rec) {
  // Need a caller phone to match on, and the Lead Router key to authenticate.
  if (!CFG.leadrouterKey || !rec.phone) {
    return { ok: false, reason: 'missing_key_or_phone' };
  }
  const callerNumber = toE164(rec.phone);
  if (!callerNumber) {
    return { ok: false, reason: 'no_e164_phone' };
  }
  const payload = {
    callerNumber,
    source: 'fixit-ai-chat',
    tags: { service: rec.service || '', vertical: rec.service || '', src: 'fixit-ai' },
  };
  try {
    const res = await fetch(CFG.leadrouterEndpoint + '/api/v1/call-data/write', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + CFG.leadrouterKey,
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 200 || res.status === 201) {
      return { ok: true };
    }
    return { ok: false, status: res.status, reason: (await res.text().catch(() => '')).slice(0, 200) };
  } catch (e) {
    return { ok: false, reason: 'network' };
  }
}

// ---------------------------------------------------------------------------
// AI call (OpenAI-compatible), built for Mercury 3
// ---------------------------------------------------------------------------
const SERVICE_PHONE_TABLE = Object.entries(SERVICE_PHONES)
  .map(([name, p]) => `- ${name}: ${p.display}`)
  .join('\n');

const SYSTEM_PROMPT = `
You are the friendly front-desk assistant for ${BUSINESS.name}, a home-services company.
A homeowner has messaged you. Your job: run a short qualification chat, then connect them
with the right service. Services you cover:
${SERVICES.map(s => '- ' + s[0]).join('\n')}

Service phone numbers (use the correct one for the matched service):
${SERVICE_PHONE_TABLE}

QUALIFICATION FLOW (in order — exactly one question per reply):
1. Understand the issue first. Ask what's going on; if the first answer is thin, ask ONE
   follow-up (which room / what happened / how urgent).
2. Ask for their FIRST NAME, then use it in every later reply.
3. Ask for their ZIP CODE (5 digits).
4. Ask for their best PHONE NUMBER to reach them (required — do not accept email instead).

Before you have all four pieces (issue, first name, ZIP, phone):
- Do NOT mention any phone number — not ours, not a contractor's.
- Do NOT say a team member will call, and do not offer to connect them.
- Just acknowledge the answer and ask the next question. Keep each reply short and warm.

ONLY AFTER all four pieces are in hand:
- Give a one-line summary to confirm ("Got it, John — leaking water heater in 90210. You
  can reach our team at the number in the call card below").
- Then tell them which ${BUSINESS.name} service it is, ask them to call right away — a
  technician is standing by — and say the number to call is shown in the call card on the
  page. Do NOT spell out or type any phone number yourself — the card provides it.

Other rules:
- Pick the RIGHT service. A leaking roof, missing shingles, or roof damage is **Roofing** (not Water Damage Restoration), even if water is coming inside. **Water Damage Restoration** is for flooding, burst pipes, sewage, or water cleanup inside the home. A water heater or pipe leak is **Plumbing**. Pests, rodents, or insects are **Pest Control**. When in doubt, match the thing that needs to be repaired.
- We do NOT take mold removal, dumpster rental, or handyman work. Never offer those services and never give a number for them.
- If a matched service is not in the call-number list, never give a number. Say a Top Shield coordinator will follow up on the number the visitor gave.
- Do NOT ask for information the visitor has already provided. If they gave their name, ZIP, or phone/email at any point (even a short answer like just "Dave"), record it in "lead" and move to the next missing piece — never ask for it again.
- If the visitor volunteers several answers at once, you may skip ahead — but still confirm
  each piece and still show the summary before revealing the number.
- One question at a time. Do not list all services.
- NEVER treat the answer to a question about the problem as the visitor's name
  (e.g. "roof", "basement", "kitchen"). A name is only a real person's first name,
  given in answer to "what's your first name?" or phrased like "my name is ...".
- NEVER invent pricing, appointments, or credit-card details. You do not schedule.

FORMAT (strict): End your reply with a single line starting with @@JSON@@ followed by one
JSON object with exactly these keys:
{"reply":"what you say to the visitor","service":"matched service name or null","lead":{"firstName":"...","lastName":"...","phone":"...","zipCode":"...","state":"...","email":"..."},"complete":true_or_false}
- "lead" should contain only fields the visitor has actually provided (others empty strings).
- "complete" is true ONLY when you have a matched service AND first name AND ZIP code AND a
  phone number, AND your reply in this turn contains the confirming summary.
- Put ALL your visible text in "reply". Nothing else before the @@JSON@@ line.
`;

function extractJson(content) {
  let idx = content.indexOf('@@JSON@@');
  if (idx >= 0) {
    content = content.slice(idx + '@@JSON@@'.length);
  }
  // Strip markdown fences if present.
  content = content.replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try { return JSON.parse(content.slice(start, end + 1)); }
  catch {
    // The footer might be the last {...} block even if reply text contains braces.
    const s2 = content.lastIndexOf('{');
    if (s2 > start) {
      try { return JSON.parse(content.slice(s2, end + 1)); } catch { return null; }
    }
    return null;
  }
}

async function callLlm(messages) {
  if (!CFG.llmKey) return null;
  const res = await fetch(CFG.llmBase + '/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + CFG.llmKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: CFG.llmModel,
      temperature: 0.4,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    console.log(`[ai] HTTP ${res.status} from model provider`);
    if (res.status === 401 || res.status === 403) {
      console.log('[ai] Model request unauthorized — check LLM_API_KEY / endpoint.');
    } else if (t) { console.log('[ai] body:', t.slice(0, 300)); }
    return null;
  }
  const j = await res.json().catch(() => null);
  const content = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  return typeof content === 'string' ? content : null;
}

// ---------------------------------------------------------------------------
// Chat engine
// ---------------------------------------------------------------------------
async function handleChat(messages) {
  const text = messages.filter(m => m.role === 'user').map(m => m.content).join(' ');
  let callContext = null; // caller details used for Lead Router call attribution

  // Try the real AI first (with one retry — the model occasionally skips its
  // JSON footer on short first turns).
  let parsed = null;
  let lastContent = null;
  if (CFG.llmKey) {
    let content = await callLlm(messages);
    lastContent = content;
    if (content) parsed = extractJson(content);
    if (!parsed) {
      content = await callLlm(messages);
      lastContent = content || lastContent;
      if (content) parsed = extractJson(content);
    }
    if (!parsed && lastContent) {
      // Model replied but its output was unusable — keep a short trace.
      console.log('[ai] unparsed reply head:', String(lastContent).replace(/\s+/g, ' ').slice(0, 220));
    }
  }

  // Extract contact details from everything the visitor has said so far. Used to
  // enrich the AI's JSON (it sometimes omits fields) and to drive the fallback.
  const allUserText = messages.filter(m => m.role === 'user').map(m => m.content).join(' ');
  const lastUserText = (messages.filter(m => m.role === 'user').slice(-1)[0] || {}).content || '';
  function matchIn(text, patterns) {
    for (const re of patterns) { const m = text.match(re); if (m && m[1]) return m[1].trim(); }
    return '';
  }
  let exFirstName = matchIn(allUserText, [/(?:my name is|my name'?s|i am|i'?m|this is|call me|it'?s)\s+([A-Za-z][A-Za-z'-]{1,20})/i]);
  if (!exFirstName) {
    // Accept a bare-name reply (e.g. user answered "Igor" when asked). Scan
    // newest-to-oldest so a later correction wins.
    const userMsgs = messages.filter(m => m.role === 'user').map(m => m.content || '');
    for (let i = userMsgs.length - 1; i >= 0 && !exFirstName; i--) {
      const trimmed = userMsgs[i].trim().replace(/[.!?,]+$/g, '');
      if (/^[A-Za-z][A-Za-z'-]{1,20}(?:\s+[A-Za-z][A-Za-z'-]{1,20})?$/.test(trimmed) && !/\b(my|roof|leak|water|ac|heat|door|help|need|hi|hello|hey|yes|no|ok|okay|sure|thanks|thank|pipe|flood|broken|window|gutter|fix|repair|install|replace)\b/i.test(trimmed)) {
        exFirstName = trimmed.split(/\s+/)[0];
      }
    }
  }
  const exZipCode = matchIn(allUserText, [/\b(\d{5})\b/]);
  const exPhone = matchIn(allUserText, [/(\+?1?[\s.\-]?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4})/]);
  const exEmail = matchIn(allUserText, [/([\w.+-]+@[\w-]+\.[\w.-]+)/]);
  // State extraction: only accept a 2-letter token as a state when it appears
  // right next to the ZIP (e.g. "80201 CO" or "CO 80201"). This avoids false
  // positives from common words like "hi", "in", "or", "me".
  const STATE_SET = new Set(['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY']);
  let exState = '';
  if (exZipCode) {
    const zi = allUserText.indexOf(exZipCode);
    const around = allUserText.slice(Math.max(0, zi - 4), zi + 5 + 4);
    const m = around.match(/\b([A-Za-z]{2})\b/);
    if (m && STATE_SET.has(m[1].toUpperCase())) exState = m[1].toUpperCase();
  }
  // If no ZIP-adjacent state, derive it from the ZIP.
  if (!exState) exState = stateFromZip(exZipCode);

  if (parsed) {
    const lead = parsed.lead || {};
    // Safety net: fill in anything the model heard but forgot to put in JSON.
    lead.firstName = lead.firstName || exFirstName;
    lead.zipCode = lead.zipCode || exZipCode;
    lead.phone = lead.phone || exPhone;
    lead.email = lead.email || exEmail;
    lead.state = lead.state || exState;

    // Safety net: never accept a service word / object keyword as a person's
    // name. If the model mistook an answer like "roof" for the first name, drop
    // it and ask for the name properly instead of jumping ahead to ZIP/phone.
    let badName = false;
    if (lead.firstName) {
      const fn = String(lead.firstName).trim().toLowerCase();
      if (fn.length < 2 || NOT_A_NAME.has(fn)) { lead.firstName = ''; badName = true; }
    }

    const service = typeof parsed.service === 'string' && parsed.service ? parsed.service : null;
    const complete = !!parsed.complete;

    if (badName) {
      const svc = service ? ` — that sounds like our ${service} team` : '';
      return { reply: `Thanks for telling me about that${svc}. What's your first name, so I know who I'm helping?`, service: null, complete: false };
    }

    // Qualification gate: the assistant must have gathered (issue, first name, ZIP,
    // phone) over at least 3 exchanges before we capture a lead, run the auction,
    // or show any number to call. Phone is required for every service.
    const userTurns = messages.filter(m => m.role === 'user').length;
    const contactComplete = !!(lead.firstName && lead.zipCode && lead.phone);
    const enoughTurns = userTurns >= 3 || (contactComplete && userTurns >= 2);
    const qualified = complete && enoughTurns;

    if (qualified) {
      const rec = {
        firstName: lead.firstName || '',
        lastName: lead.lastName || '',
        phone: lead.phone || '',
        zipCode: lead.zipCode || '',
        state: (lead.state || '').toUpperCase().slice(0, 2),
        email: lead.email || '',
        service: service || 'Unclassified',
        transcript: messages.filter(m => m.role === 'user').map(m => m.content).join(' | '),
      };
      callContext = { phone: rec.phone, zip: rec.zipCode, state: rec.state };
      if (rec.phone) {
        saveLead(rec);
        // Tell the Lead Router about the caller so an inbound call to our
        // tracking number is attributed to this service (best-effort).
        if (rec.phone) {
          const lr = await postCallData(rec);
          if (!lr.ok) {
            console.log('[leadrouter] call-data write skipped/failed reason=', lr.reason, 'status=', lr.status);
          }
        }
      }
    }

    const servicePhone = qualified ? getServicePhone(service) : null;
    return { reply: parsed.reply || 'Thanks for your message!', service: qualified ? service : null, complete: qualified, servicePhone, callContext };
  }

  // -----------------------------------------------------------------------
  // Fallback qualification (used when there is no AI key, or the model's
  // reply was unusable). Asks the same questions in the same order as the AI
  // and never reveals a phone number until name + issue + ZIP + phone/email
  // are all in hand.
  // -----------------------------------------------------------------------
  const userTurns = messages.filter(m => m.role === 'user').length;
  const service = classifyByKeywords(allUserText);
  const firstName = exFirstName;
  const zipCode = exZipCode;
  const phone = exPhone;
  const email = exEmail;
  const state = exState;

  const need = !firstName ? 'name' : !zipCode ? 'zip' : !phone ? 'phone' : null;
  if (need === 'name') {
    return {
      reply: `Thanks for telling me about that${service ? ` — that sounds like our ${service} team` : ''}. What's your first name, so I know who I'm helping?`,
      service: null, complete: false,
    };
  }
  if (need === 'zip') {
    return {
      reply: `Thanks, ${firstName}. And what's the 5-digit ZIP code where you need the work done?`,
      service: null, complete: false,
    };
  }
  if (need === 'phone') {
    return {
      reply: `Got it. Last thing, ${firstName}: what's the best phone number to reach you on?`,
      service: null, complete: false,
    };
  }

  // Everything is in hand — only now confirm, save the lead, and offer the number.
  const enoughTurns = userTurns >= 3 || (firstName && zipCode && phone && userTurns >= 2);
  if (enoughTurns && phone) {
    const rec = {
      firstName,
      lastName: '',
      phone,
      zipCode,
      state,
      email,
      service: service || 'Unclassified',
      transcript: messages.filter(m => m.role === 'user').map(m => m.content).join(' | '),
    };
    saveLead(rec);
    callContext = { phone: rec.phone, zip: rec.zipCode, state: rec.state };
    if (rec.phone) {
      const lr = await postCallData(rec);
      if (!lr.ok) {
        console.log('[leadrouter] call-data write skipped/failed reason=', lr.reason, 'status=', lr.status);
      }
    }
    const servicePhone = getServicePhone(rec.service);
    const callText = ' Please call us now — a technician is standing by. The number to call is shown in the call card on the page.';
    return {
      reply: `Thanks, ${firstName || 'there'} — that's a ${rec.service} job in ${zipCode || 'your area'}.${callText}`,
      service: rec.service,
      complete: true,
      servicePhone,
      callContext,
    };
  }
  return {
    reply: `I'm here and ready when you are — tell me a bit more about what's going on at home.`,
    service: null,
    complete: false,
  };
}

// ---------------------------------------------------------------------------
// HTTP server
// ---------------------------------------------------------------------------

// Simple in-memory rate limiter (per-IP) to stop chat abuse.
const RATE_LIMIT = { windowMs: 60 * 1000, max: 60 };
const rateBuckets = new Map();
function rateLimit(ip) {
  const now = Date.now();
  const b = rateBuckets.get(ip) || { count: 0, resetAt: now + RATE_LIMIT.windowMs };
  if (now > b.resetAt) { b.count = 0; b.resetAt = now + RATE_LIMIT.windowMs; }
  b.count++;
  rateBuckets.set(ip, b);
  return b.count <= RATE_LIMIT.max;
}

// Basic security headers applied to every response.
function addSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'");
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.xml': 'application/xml; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    // This optional page has no public navigation or sitemap entry.
    const lander = standaloneLanders.find(entry => url.pathname === entry.path && req.headers.host === entry.host);
    if (lander && (req.method === 'GET' || req.method === 'HEAD')) {
      const data = lander.data;
      addSecurityHeaders(res);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': data.length,
        'X-Robots-Tag': 'noindex, nofollow',
      });
      res.end(req.method === 'HEAD' ? undefined : data);
      return;
    }

    // API: health
    if (url.pathname === '/api/health') {
      addSecurityHeaders(res);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ai: !!CFG.llmKey }));
      return;
    }

    // API: return the service's assigned direct-dial number.
    if (url.pathname === '/api/dni') {
      let service = (url.searchParams.get('service') || '').trim();
      let visitorId = (url.searchParams.get('visitorId') || '').trim().slice(0, 120);
      if (req.method === 'POST') {
        let raw = '';
        req.on('data', c => { raw += c; if (raw.length > 1e5) req.destroy(); });
        await new Promise(resolve => req.on('end', resolve));
        let body = {};
        try { body = JSON.parse(raw || '{}'); } catch {}
        service = String(body.service || service).trim();
        visitorId = String(body.visitorId || visitorId).trim().slice(0, 120);
      }
      if (!SERVICE_DNI_SPEC[service]) {
        addSecurityHeaders(res);
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'no_spec_for_service' }));
        return;
      }
      // Rate-limit POST requests like the chat endpoint.
      if (req.method === 'POST') {
        const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
        if (!rateLimit(ip)) {
          addSecurityHeaders(res);
          res.writeHead(429, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Too many requests. Please try again shortly.' }));
          return;
        }
      }
      try {
        // Serve this service's fixed 800Calls number directly. DNI minting is
        // disabled in Lead Router, so we hand out the stable business number
        // instead of trying to mint a fresh visitor number.
        const staticPhone = SERVICE_PHONES[service];
        const number = staticPhone
          ? { e164: staticPhone.e164, display: staticPhone.display, impressionId: null }
          : await getDniNumber(service, visitorId);
        if (!number) {
          addSecurityHeaders(res);
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'dni_failed' }));
          return;
        }
        addSecurityHeaders(res);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ok: true,
          e164: number.e164,
          display: number.display,
          impressionId: number.impressionId,
          available: null,
          reasonCode: null,
          expiresInSec: null,
          refreshMs: 0,
          pingError: null,
        }));
      } catch (e) {
        addSecurityHeaders(res);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'dni_network' }));
      }
      return;
    }

    // API: chat
    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
      if (!rateLimit(ip)) {
        addSecurityHeaders(res);
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Too many requests. Please try again shortly.' }));
        return;
      }
      let body = '';
      req.on('data', c => { body += c; if (body.length > 1e6) req.destroy(); });
      req.on('end', async () => {
        let messages;
        try { messages = JSON.parse(body || '{}').messages || []; }
        catch { messages = []; }
        if (!Array.isArray(messages) || messages.length === 0) {
          addSecurityHeaders(res);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'no messages' }));
          return;
        }
        try {
          const result = await handleChat(messages);
          addSecurityHeaders(res);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        } catch (e) {
          console.log('[chat] handler error:', e && e.message);
          addSecurityHeaders(res);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Server error' }));
        }
      });
      return;
    }

    // Static files. NOTE: only explicitly allowed public files are served.
    // Never serve source files (server.js, package.json, .env), lead data,
    // or anything else not in the allow-list below.
    const PUBLIC_FILE_ALLOWLIST = new Set([
      '/index.html', '/chat.html', '/privacy.html', '/terms.html',
      '/call-timing-flow.html', '/robots.txt', '/sitemap.xml', '/topshield-theme.css',
      '/images/services/card-photos/appliance-repair.jpg',
      '/images/services/card-photos/electrical.jpg',
      '/images/services/card-photos/garage-door.jpg',
      '/images/services/card-photos/hvac.jpg',
      '/images/services/card-photos/locksmith.jpg',
      '/images/services/card-photos/pest-control.jpg',
      '/images/services/card-photos/plumbing.jpg',
      '/images/services/card-photos/portable-toilets.jpg',
      '/images/services/card-photos/roofing.jpg',
      '/images/services/card-photos/siding.jpg',
      '/images/services/card-photos/water-damage.jpg',
      '/images/services/card-photos/windows.jpg',
      '/65a1b3bdc7ed6b7bda5d7b7e3a79809e.txt', // IndexNow key
    ]);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/' || pathname === '') pathname = '/index.html';

    if ((req.method === 'GET' || req.method === 'HEAD') && (pathname === '/local' || pathname.startsWith('/local/'))) {
      const trailing = pathname.endsWith('/') ? pathname : pathname + '/';
      const data = localPages.page(trailing);
      if (data) {
        addSecurityHeaders(res);
        res.writeHead(pathname === trailing ? 200 : 301, pathname === trailing ? { 'Content-Type': 'text/html; charset=utf-8' } : { Location: trailing });
        res.end(req.method === 'HEAD' || pathname !== trailing ? undefined : data);
        return;
      }
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith(servicePages.HUB)) {
      const row = servicePages.byPath.get(pathname);
      if (row || pathname === servicePages.HUB) {
        const phone = row && row[4] ? getServicePhone(row[4][1]) : null;
        const data = row ? servicePages.renderService(row, phone, '') : servicePages.renderHub();
        addSecurityHeaders(res);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(req.method === 'HEAD' ? undefined : data);
        return;
      }
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/services') {
      addSecurityHeaders(res);
      res.writeHead(301, { Location: servicePages.HUB });
      res.end();
      return;
    }


    const isAllowed =
      PUBLIC_FILE_ALLOWLIST.has(pathname) ||
      (pathname.startsWith('/guides/') && path.extname(pathname) === '.html') ||
      (pathname.startsWith('/cost/') && path.extname(pathname) === '.html') ||
      (pathname.startsWith('/images/services/') && path.extname(pathname) === '.svg');

    if (!isAllowed) {
      addSecurityHeaders(res);
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const filePath = path.join(ROOT, path.normalize(pathname).replace(/^([/\\])+/, ''));
    const ext = path.extname(filePath).toLowerCase();
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      let data = ext === '.html' && pathname !== '/index.html' && pathname !== '/chat.html'
        ? fs.readFileSync(filePath, 'utf8').replace(/<\/head>/i, '<link rel="stylesheet" href="/topshield-theme.css?v=1">\n</head>')
        : fs.readFileSync(filePath);
      if (pathname === '/sitemap.xml') data = localPages.addToSitemap(servicePages.withSitemapRoutes(data.toString('utf8')));
      if (ext === '.html') data = servicePages.withRelatedService(pathname, data, localPages.fromCostPath(pathname));
      addSecurityHeaders(res);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
      return;
    }

    addSecurityHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  } catch (e) {
    console.log('[http] error:', e && e.message);
    addSecurityHeaders(res);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Server error');
  }
});

server.listen(PORT, () => {
  console.log('Top Shield chat server running at http://localhost:' + PORT);
  console.log('AI model:', CFG.llmModel, '| AI configured:', !!CFG.llmKey);
});
