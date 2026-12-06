const { chromium, devices } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png' };
const srv = http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, {'content-type': types[path.extname(f)] || 'application/octet-stream'}); res.end(d); });
}).listen(8765);
const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures.json')));
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const fails = [];
const check = (cond, msg) => { if (!cond) fails.push(msg); };
async function run(device, scheme, tag) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices[device], colorScheme: scheme, serviceWorkers: 'block', timezoneId: 'Europe/Lisbon' });
  const page = await ctx.newPage();
  if (!process.env.THROTTLE) await page.addInitScript(() => { window.__HB_NO_THROTTLE = true; });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  let OFF = false, slow = 0, busy = false, searchFail = false; const seen = []; const translations = [];
  await page.route('https://fonts.googleapis.com/**', r => { fails.push('google fonts requested'); r.abort(); });
  await page.route('https://world.openfoodfacts.org/**', async (route) => {
    if (OFF) return route.abort('internetdisconnected');
    if (slow) await new Promise(r => setTimeout(r, slow));
    seen.push(route.request().url());
    if (busy) return route.fulfill({ status: 429, body: '' });
    const u = new URL(route.request().url());
    const m = u.pathname.match(/api\/v3\/product\/(\d+)$/);
    if (m) { const p = fx[m[1]]; return route.fulfill({ status: p ? 200 : 404, contentType: 'application/json', body: JSON.stringify(p ? { status: 'success', product: p } : { status: 'failure', result: { id: 'product_not_found' } }) }); }
    if (u.pathname.includes('/search') && searchFail) return route.abort('failed');
    if (u.pathname.includes('/search')) return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ products: Object.values(fx) }) });
    route.fulfill({ status: 404, body: '' });
  });
  await page.route('**/images.openfoodfacts.org/**', (r) => {
    const u = r.request().url();
    if (u.endsWith('/843/009/430/8225/2.json')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ responses: [{ fullTextAnnotation: { text: 'Nutribén Innova 1\nIngredientes: leche desnatada, aceites vegetales (girasol, colza), lactosa, suero de leche, emulsionante (lecitina de soja), vitaminas.\n\nInformación nutricional' } }] }) });
    r.fulfill({ status: 404 });
  });
  await page.route('https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/**', (r) => r.fulfill({ status: 404 }));
  // Missing-product reports (Google Form). Record what would be sent.
  const reports = [];
  await page.route('https://docs.google.com/forms/**', (r) => { reports.push(Object.fromEntries(new URLSearchParams(r.request().postData() || ''))); r.fulfill({ status: 200, body: '' }); });
  // Machine translation of ingredient lists (MyMemory). Fake answer, and record what was sent.
  await page.route('https://api.mymemory.translated.net/**', (route) => {
    const u = new URL(route.request().url()); translations.push(u.searchParams.get('langpair'));
    const q = u.searchParams.get('q') || '';
    if (q.length < 30 && !q.includes(',')) return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ responseStatus: 200, responseData: { translatedText: q } }) }); // product names
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ responseStatus: 200, responseData: { translatedText: 'Sweetened condensed milk, glucose syrup, sugar, water, acidity regulator: sodium citrate, salt, gelling agent: fruit pectin.' } }) });
  });
  const shot = (n, full = true) => page.screenshot({ path: `${SHOTS}/${tag}-${n}.png`, fullPage: full });
  const go = async (h) => { await page.evaluate((h) => location.hash = h, h); await page.waitForTimeout(250); };
  await page.goto('http://localhost:8765/'); await page.waitForSelector('.intro'); await shot('01-intro', false);
  await page.click('#next'); await page.click('#next'); await page.click('#next');
  check(!(await page.$('.intro')), `${tag}: intro closes`);
  await shot('02-scan', false);
  // invalid manual code
  await page.click('#qType'); await page.fill('#codeInput', '123'); await page.click('#manual button[type=submit]');
  check(await page.isVisible('#codeErr'), `${tag}: short code error shown`);
  await page.fill('#codeInput', '3017624010701'); await page.click('#manual button[type=submit]');
  await page.waitForSelector('.verdict'); await page.waitForTimeout(1200); await shot('03-nutella');
  check((await page.textContent('[data-count]')) === '39', `${tag}: Nutella score 39, got ${await page.textContent('[data-count]')}`);
  // profile: nut allergy, kids
  await page.click('[data-tab=profile]'); await page.click('label:has([data-al=nuts])'); await page.click('label[for=kids]');
  await page.waitForTimeout(300); await shot('04-profile');
  const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('fc.profile')));
  check(prof.allergens.includes('nuts') && prof.kids, `${tag}: profile saved ${JSON.stringify(prof)}`);
  await go('#/p/3017624010701'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1200);
  check((await page.textContent('.verdict')).includes('Not for you'), `${tag}: allergen blocks`);
  await shot('05-nutella-allergic');
  await go('#/p/3274080005003'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1200); await shot('06-water');
  await go('#/p/4000000000006'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1200); await shot('07-gummies');
  // Regional versions (phone in Lisbon): American Coca-Cola is flagged, European Coca-Cola is the standard one.
  await go('#/p/0049000028904'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1200);
  check(((await page.textContent('#verPill').catch(() => '')) || '').includes('American version'), `${tag}: US Coca-Cola shows American version`);
  check(((await page.textContent('#verCard').catch(() => '')) || '').includes('high fructose corn syrup'), `${tag}: version card explains corn syrup`);
  await page.click('#verPill'); await page.click('#verCard details summary'); await page.waitForTimeout(400); await shot('07b-us-coke-version');
  await go('#/p/5449000000996'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1200);
  check(((await page.textContent('#verPill').catch(() => '')) || '').includes('Standard version'), `${tag}: EU Coca-Cola shows standard version`);
  await go('#/p/1234567890128'); await page.waitForSelector('.empty'); await shot('08-notfound', false);
  await go('#/p/1234567890123'); await page.waitForSelector('.empty');
  check((await page.textContent('.empty h2')).includes("doesn't look right"), `${tag}: invalid barcode message`);
  // compare
  await go('#/p/0000000000017'); await page.waitForSelector('.verdict');
  await page.click('text=Compare'); await page.waitForSelector('.list-item');
  await shot('09-pick', false);
  await page.click('.list-item >> nth=0'); await page.waitForSelector('.cmp-head'); await page.waitForTimeout(300); await shot('10-compare');
  // search
  await go('#/'); await page.click('#qSearch'); await page.fill('#nameInput', 'jam'); await page.press('#nameInput', 'Enter');
  await page.waitForSelector('.list-item'); await shot('11-search');
  // basic foods from official tables: Portugal's table first for a Lisbon phone, food page with credit, same food in other tables
  await go('#/search/banana'); await page.waitForSelector('a[href^="#/f/"]'); await shot('11b-search-foods');
  check((await page.getAttribute('a[href^="#/f/"] >> nth=0', 'href')) === '#/f/INSA%3A636', `${tag}: Portugal's table first for banana`);
  check((await page.textContent('#view')).includes('Packaged products'), `${tag}: products still listed below basic foods`);
  await page.click('a[href^="#/f/"] >> nth=0'); await page.waitForSelector('.nrow'); await page.waitForTimeout(200); await shot('11c-food');
  const ft = await page.textContent('#view');
  check(ft.includes('Instituto Nacional de Saúde Doutor Ricardo Jorge') && ft.includes('v 7.1 - 2026'), `${tag}: INSA credit shown on its food`);
  check(ft.includes('Same food, other countries') && ft.includes('Denmark (DTU)'), `${tag}: same food in other tables`);
  check(!ft.includes('Name in the table'), `${tag}: no translation note when the name is the same`);
  await go('#/f/' + encodeURIComponent('INSA:972')); await page.waitForSelector('.nrow');
  check((await page.textContent('#view')).includes('High'), `${tag}: salt is high`);
  searchFail = true; await go('#/search/arroz'); await page.waitForSelector('a[href^="#/f/"]');
  check((await page.textContent('#view')).includes('Rice'), `${tag}: Portuguese words find foods, and foods still show when product search fails`); searchFail = false;
  await go('#/data'); await page.waitForSelector('.credit'); await shot('11d-data');
  const dt = await page.textContent('#view');
  for (const w of ['Open Database License', 'Instituto Nacional de Saúde', 'Technical University of Denmark', 'CC BY 4.0']) check(dt.includes(w), `${tag}: data page credits ${w}`);
  // history + clear (two taps)
  await page.click('[data-tab=history]'); await page.waitForSelector('.list-item'); await shot('12-history');
  check((await page.textContent('#view')).includes('Not in database yet'), `${tag}: missing barcode listed in history`);
  check(await page.isVisible('#copyMissing'), `${tag}: send-missing button shown`);
  await page.click('[data-tab=about]'); await shot('13-about');
  // race: slow product then navigate away; old result must not overwrite
  slow = 1500; await go('#/p/5449000000996'); await page.click('[data-tab=history]'); await page.waitForTimeout(2000); slow = 0;
  check(await page.$('.verdict') === null, `${tag}: stale product render did not overwrite history`);
  // back button
  await go('#/p/3274080005003'); await page.waitForSelector('.verdict'); await page.click('#backBtn'); await page.waitForTimeout(300);
  check(!(await page.evaluate(() => location.hash)).startsWith('#/p/3274'), `${tag}: back works`);
  // offline: cached + queue
  await ctx.setOffline(true); OFF = true;
  await go('#/p/3274080005003'); await page.waitForSelector('.verdict');
  check((await page.textContent('#view')).includes('Offline'), `${tag}: offline cached copy`);
  await go('#/p/5000112546415'); await page.waitForSelector('.empty'); await shot('14-offline', false);
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('fc.queue'))).includes('5000112546415'), `${tag}: queued`);
  await ctx.setOffline(false); OFF = false; await page.waitForTimeout(1200);
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('fc.queue'))).length === 0, `${tag}: queue flushed`);
  // contaminant notes + sources
  await go('#/p/8410000000005'); await page.waitForSelector('.note-item');
  check((await page.textContent('.note-item')).includes('Arsenic'), `${tag}: arsenic note shown`);
  await page.click('.note-item summary'); await page.waitForTimeout(200); await shot('15-notes');
  check(await page.$$eval('.note-item .refs li', (l) => l.length) > 0, `${tag}: sources listed`);
  // app identification + API v3
  check(seen.some((u) => u.includes('/api/v3/product/') && u.includes('app_name=HonestBite')), `${tag}: v3 + app_name sent`);
  // alternatives: at most 3 searches the first time (same type here, same type anywhere, broader type), none when cached
  const before = seen.filter((u) => u.includes('/api/v2/search')).length;
  await go('#/p/3274080005003'); await page.waitForTimeout(700);
  const mid = seen.filter((u) => u.includes('/api/v2/search')).length;
  await go('#/p/3274080005003'); await page.waitForTimeout(500);
  const after = seen.filter((u) => u.includes('/api/v2/search')).length;
  check(mid - before <= 3 && after === mid, `${tag}: alternatives searches ${mid - before} then ${after - mid}`);
  check(seen.some((u) => u.includes('/api/v2/search') && u.includes('countries_tags=en%3Aportugal')), `${tag}: better choices ask for products sold in Portugal first`);

  // ---------- 0.5: Augusto's feedback ----------
  // Doce de leite: additives found in Portuguese text, ingredients translated, Green Dot explained
  await go('#/p/5601000000011'); await page.waitForSelector('.verdict'); await page.waitForTimeout(900);
  const adds = await page.textContent('#view');
  check(adds.includes('E331 · Sodium citrates') && adds.includes('E440 · Pectins'), `${tag}: doce de leite additives found in Portuguese`);
  check(!adds.includes('No additives. Nothing artificial added.'), `${tag}: no false "No additives"`);
  await page.click('#ingDetails summary'); await page.waitForSelector('#ingText');
  check((await page.textContent('#ingBody')).includes('Sweetened condensed milk') && (await page.textContent('#ingBody')).includes('Translated automatically from Portuguese'), `${tag}: ingredients translated and labelled`);
  check(translations.includes('pt|en'), `${tag}: translation asked pt -> en (${translations.join(',')})`);
  await page.click('#ingToggle'); check((await page.textContent('#ingText')).includes('Leite condensado'), `${tag}: show original works`);
  await page.click('.lab-item summary'); await page.waitForTimeout(200);
  check((await page.textContent('.lab-item .ex')).includes('does NOT mean'), `${tag}: Green Dot explained`);
  check(await page.$('.lab-item .ex a[href^="https://www.pro-e.org"]'), `${tag}: Green Dot official link`);
  // tap a Watch out line: no drop-down, it jumps to its explanation further down and opens it; a second part stays open too
  await page.click('.hl.bad button.hl-item >> nth=0'); await page.waitForTimeout(1500);
  const jump = await page.evaluate(() => { const d = document.querySelector('details.part[open], details.add[open]'); return d ? Math.round(d.getBoundingClientRect().top) : null; });
  check(jump != null && jump >= 0 && jump < 300, `${tag}: Watch out line jumps to its explanation and opens it (top ${jump})`);
  check(!(await page.$('.hl details')), `${tag}: Watch out lines are not drop-downs`);
  check(await page.isVisible('#returnBtn'), `${tag}: up arrow shown after the jump`);
  await page.click('#returnBtn'); await page.waitForTimeout(1200);
  const back = await page.evaluate(() => Math.round(document.querySelector('.hl.bad button.hl-item').getBoundingClientRect().top));
  check(back > 0 && back < 900 && !(await page.isVisible('#returnBtn')), `${tag}: up arrow takes you back to the Watch out line (top ${back})`);
  await shot('16a-returned', false);
  await page.click('details.part >> nth=2 >> summary'); await page.waitForTimeout(200);
  check(await page.$$eval('details.x[open] .ex .refs li', (l) => l.length) > 1, `${tag}: explanations show sources`);
  check(await page.$$eval('details.x[open]', (l) => l.length) >= 2, `${tag}: several panels open together`);
  await page.click('details.add >> nth=0 >> summary'); await page.waitForTimeout(250); await shot('16-doce-explained');
  check((await page.textContent('details.add[open] .ex')).match(/concern|Limit it/), `${tag}: additive explained`);
  // Piri-piri: high salt shows the daily reference and similar products
  await go('#/p/5601000000028'); await page.waitForSelector('.verdict'); await page.waitForTimeout(900);
  const saltIdx = await page.$$eval('.hl.bad button.hl-item', (l) => l.findIndex((d) => d.textContent.includes('High salt')));
  await page.click(`.hl.bad button.hl-item >> nth=${saltIdx}`); await page.waitForTimeout(900);
  const salt = await page.textContent('details.part[data-part="nutrition"][open] .ex');
  check(salt.includes("88% of an adult's daily amount"), `${tag}: High salt jumps to the salt explanation`);
  check((await page.textContent('#view')).includes('NOVA 4 · ultra-processed'), `${tag}: NOVA explained in plain words`);
  await shot('17-piri-salt');
  // Parmesan: egg allergen linked to lysozyme
  await go('#/p/5601000000035'); await page.waitForSelector('.verdict'); await page.waitForTimeout(700);
  check((await page.textContent('#view')).includes('E1105 · Lysozyme'), `${tag}: E1105 has a name`);
  // Coconut oil: one organic entry with LK-BIO-149 and the certifier; the oil isn't marked down for missing additives
  await go('#/p/3700000000042'); await page.waitForSelector('.verdict'); await page.waitForTimeout(700);
  const coco = await page.textContent('#view');
  check(coco.includes('LK-BIO-149') && (coco.match(/EU Organic/g) || []).length === 1, `${tag}: organic merged with control code`);
  check(!coco.includes('NO DATA') || !/Additives\s*NO DATA/.test(coco), `${tag}: oil additives not "no data"`);
  await page.click('.lab-item summary'); await page.waitForTimeout(200); await shot('18-coconut-organic');
  check(await page.$('.lab-item .ex a[href*="controlunion"], .lab-item .ex a[href*="agreco"]'), `${tag}: certifier link`);
  // Better choices failure shows Try again, which works
  searchFail = true; await page.evaluate(() => indexedDB.deleteDatabase('honestbite'));
  await go('#/p/8000000000001'); await page.waitForSelector('#altRetry', { timeout: 8000 }).catch(() => {});
  check(await page.$('#altRetry'), `${tag}: better choices offers Try again`);
  searchFail = false; if (await page.$('#altRetry')) { await page.click('#altRetry'); await page.waitForTimeout(800); }
  check(!(await page.$('#altRetry')), `${tag}: Try again reloads suggestions`);
  // country setting saved
  await page.click('[data-tab=profile]'); await page.selectOption('#country', 'spain'); await page.waitForTimeout(200);
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('fc.profile')).country)) === 'spain', `${tag}: country saved`);
  await page.selectOption('#country', 'portugal');
  // 429 busy
  busy = true; await go('#/p/8410000000029'); await page.waitForSelector('.empty');
  check((await page.textContent('.empty h2')).includes('busy'), `${tag}: busy message`); busy = false;
  // IndexedDB holds products, localStorage does not
  check(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fc.p.')).length) === 0, `${tag}: no products in localStorage`);
  // fonts are local
  check(await page.evaluate(() => document.fonts.check('800 20px "Plus Jakarta Sans"')), `${tag}: font loaded locally`);
  // Baby formula with no typed-in data: EU baby food rules, and the ingredient list read from a pack photo
  await go('#/p/8430094308225'); await page.waitForSelector('.verdict'); await page.waitForTimeout(2500);
  const nb = await page.textContent('#view');
  check(nb.includes('Strict pesticide limits') && nb.includes('Nutrients set by law'), `${tag}: baby formula gets EU baby food rules`);
  check(/Allergens\s*milk/i.test(nb.replace(/\s+/g, ' ')) || (await page.$$eval('.chip', (l) => l.map((x) => x.textContent))).some((t) => /milk/.test(t)), `${tag}: milk allergen found in photo text`);
  check(nb.includes('photo of the label'), `${tag}: ingredients read from a pack photo and labelled`);
  await shot('19-nutriben');
  // No category, no nutrition, no ingredients: type guessed from the name, typical values used
  await go('#/p/5600000000105'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1500);
  const mel = (await page.textContent('#view')).replace(/\s+/g, ' ');
  check(/Type guessed from the name: honeys/.test(mel), `${tag}: honey type guessed from its name`);
  await shot('20-guessed-honey');
  await go('#/p/5600000000112'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1500);
  const wine = (await page.textContent('#view')).replace(/\s+/g, ' ');
  check(/Type guessed from the name: (red )?wines/.test(wine) && wine.includes('No amount is safe for health'), `${tag}: wine guessed and flagged as alcohol`);
  check(/sulphites · likely/i.test(wine) && !/None listed/.test(wine), `${tag}: wine shows likely sulphites, not "None listed"`);
  // Title "Brand: Product" in English; pesticides and climate from sourced evidence
  await go('#/p/5600000000136'); await page.waitForSelector('.verdict'); await page.waitForTimeout(500);
  const stout = (await page.textContent('#view')).replace(/\s+/g, ' ');
  check(stout.includes('Super Bock: Stout'), `${tag}: title is "Super Bock: Stout"`);
  check(/Info only, not in the score/.test(stout), `${tag}: environment shown as info only`);
  check(/Barley in EU tests/.test(stout) && /lower climate impact than 84% of foods/.test(stout) && !/Assumed average/i.test(stout), `${tag}: stout uses residue tests and AGRIBALYSE, no "assumed average"`);
  // Not in any database: reported in the background, and the person can photograph the label (read on the phone)
  if (tag === 'light') {
    const lp = await ctx.newPage();
    const img = async (html) => { await lp.setContent(`<body style="margin:0;background:#fff"><div style="font:28px Arial;padding:30px;width:900px;line-height:1.5">${html}</div></body>`); return lp.screenshot({ type: 'png' }); };
    const frontPng = await img('<div style="font-size:64px;font-weight:bold">QUINTA TESTE</div><div style="font-size:48px">Bolachas de aveia</div>');
    const ingPng = await img('Ingredientes: farinha de trigo, flocos de aveia (25%), açúcar, óleo de girassol, xarope de glucose, sal, levedante: carbonato de sódio.<br><br>Declaração nutricional por 100 g<br>Energia 1950 kJ / 465 kcal<br>Lípidos 18 g<br>dos quais saturados 2,1 g<br>Hidratos de carbono 66 g<br>dos quais açúcares 22 g<br>Fibra 5,2 g<br>Proteínas 7,5 g<br>Sal 0,62 g');
    await lp.close();
    await go('#/p/5601234567892'); await page.waitForSelector('a[href="#/label/5601234567892"]', { timeout: 8000 });
    await page.waitForTimeout(300);
    check(await page.isVisible('#nfScan') && /We don't know this one yet/.test(await page.textContent('#view')) && /Add item/.test(await page.textContent('#nfAdd')), `${tag}: not-found message stays, with Continue scanning and Add item`);
    check(reports.some((r) => r['entry.62849325'] === '5601234567892' && r['entry.413678883'] === 'not found'), `${tag}: missing product reported in the background`);
    await page.click('a[href="#/label/5601234567892"]');
    await page.waitForSelector('#labelFile', { state: 'attached' });
    const h = await page.textContent('#view h2');
    check(/1 of 2: Photograph the ingredient list/.test(h), `${tag}: first photo is the ingredient list (${h})`);
    await page.setInputFiles('#labelFile', { name: 'ing.png', mimeType: 'image/png', buffer: ingPng });
    await page.waitForFunction(() => /2 of 2: Photograph the front/.test(document.querySelector('#view h2')?.textContent || ''), null, { timeout: 90000 });
    await page.setInputFiles('#labelFile', { name: 'front.png', mimeType: 'image/png', buffer: frontPng });
    await page.waitForSelector('#lbIngr', { timeout: 90000 });
    const ing = await page.inputValue('#lbIngr'); const sugar = await page.inputValue('input[data-k="sugars_100g"]'); const salt = await page.inputValue('input[data-k="salt_100g"]');
    check(/farinha de trigo/i.test(ing) && /aveia/i.test(ing), `${tag}: ingredients read from photo: ${ing.slice(0, 80)}`);
    check(sugar === '22' && salt === '0.62', `${tag}: nutrition read from photo: sugar ${sugar}, salt ${salt}`);
    await shot('21-label-review');
    check(/bolachas de aveia/i.test(await page.inputValue('#lbName')) && /quinta teste/i.test(await page.inputValue('#lbBrand')), `${tag}: name and brand read from the front photo: ${await page.inputValue('#lbBrand')} / ${await page.inputValue('#lbName')}`);
    await page.fill('#lbName', 'Bolachas de aveia');
    await page.click('#lbSave'); await page.waitForSelector('.verdict', { timeout: 10000 }); await page.waitForTimeout(1200);
    const lb = (await page.textContent('#view')).replace(/\s+/g, ' ');
    check(lb.includes('Bolachas de aveia') && lb.includes('your photo of the label'), `${tag}: product scored from the label photo`);
    check(reports.some((r) => r['entry.413678883'] === 'label photo' && /farinha/i.test(r['entry.661145581']) && /Brand: Quinta Teste/i.test(r['entry.661145581'])), `${tag}: label text reported`);
    const crashes = reports.filter((r) => r['entry.413678883'] === 'crash');
    check(!crashes.length, `${tag}: no crashes during the run${crashes.length ? ': ' + crashes.map((r) => r['entry.661145581']).join(' | ') : ''}`);
    check(reports.every((r) => Object.keys(r).every((k) => /^entry\.(62849325|902455777|413678883|296829935|661145581)$/.test(k))), `${tag}: reports carry only the five product fields`);
    await shot('22-label-product');
  }
  // Not in Open Food Facts: found in USDA's US products, with ingredients
  await go('#/p/020526048195'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1500);
  const us = (await page.textContent('#view')).replace(/\s+/g, ' ');
  check(us.includes('Gummy Sour Worms') && us.includes('USDA FoodData Central') && /High sugar/.test(us), `${tag}: US product found in USDA data`);
  // Types and labels in French and German read in English
  await go('#/p/5600000000129'); await page.waitForSelector('.verdict'); await page.waitForTimeout(1500);
  const fr = (await page.textContent('#view')).replace(/\s+/g, ' ');
  check(fr.includes('Organic') && fr.includes('Non-GMO'), `${tag}: French organic and German GMO-free labels understood`);
  // horizontal overflow check on every main screen
  for (const h of ['#/', '#/p/3017624010701', '#/p/5601000000011', '#/p/3700000000042', '#/history', '#/profile', '#/about', '#/data', '#/f/INSA%3A636', '#/f/SR%3A171688', '#/search/banana', '#/compare/3017624010701/3274080005003']) {
    await go(h); await page.waitForTimeout(500);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(ov <= 0, `${tag}: horizontal overflow ${ov}px on ${h}`);
  }
  check(errors.length === 0, `${tag}: page errors ${errors.join(' | ')}`);
  await b.close();
}
(async () => {
  await run('iPhone 13', 'light', 'light');
  await run('iPhone SE', 'dark', 'dark');
  await run('Pixel 7', 'light', 'android');
  // Pacing: 20 quick lookups must not send more than 14 product requests in the first few seconds.
  {
    const b = await chromium.launch(); const ctx = await b.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage();
    let count = 0;
    await page.route('https://world.openfoodfacts.org/**', (r) => { if (r.request().url().includes('/api/v3/product/')) count++; r.fulfill({ status: 404, body: '' }); });
    await page.addInitScript(() => localStorage.setItem('fc.introSeen', 'true'));
    await page.goto('http://localhost:8765/');
    for (let i = 0; i < 20; i++) { await page.evaluate((c) => (location.hash = '#/p/' + c), String(40000000 + i)); await page.waitForTimeout(40); }
    await page.waitForTimeout(3000);
    check(count <= 14, `pacing: ${count} product requests in ~4s`);
    console.log('pacing: product requests sent in first ~4s =', count);
    await b.close();
  }
  console.log(fails.length ? 'FAILURES:\n' + fails.join('\n') : 'ALL CHECKS PASSED');
  srv.close();
})();

