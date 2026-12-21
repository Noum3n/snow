// Test logowania (auth.js) z prawdziwym supabase-js i udawanym Supabase w pamięci (wzór: gym-tracker tests/web).
// Uruchomienie: node tests/web/test_login.js  (Playwright; potrzebne public/data.json i public/places.json albo ścieżka DATA_DIR)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const { createFake } = require("./fake_supabase.js");
const PUB = path.resolve(__dirname, "../../public"), DATA = process.env.DATA_DIR || PUB;
const SHOTS = process.env.SHOTS || path.join(require("os").tmpdir(), "snow-login-shots");
fs.mkdirSync(SHOTS, { recursive: true });
const APP = "https://app.test/snow/", SB = "fake.supabase.co";
const fake = createFake();
const files = { "data.json.gz": zlib.gzipSync(fs.readFileSync(path.join(DATA, "data.json"))), "places.json.gz": zlib.gzipSync(fs.readFileSync(path.join(DATA, "places.json"))) };
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", svg: "image/svg+xml", webmanifest: "application/manifest+json", json: "application/json" };
let fails = 0, storageHits = 0, publicDataHits = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m) } else console.log("ok:", m) };
const uidOf = h => { try { return JSON.parse(Buffer.from(String(h.authorization || "").split(" ")[1].split(".")[1], "base64url")).sub } catch (e) { return null } };

const admin = fake.addUser("admin@example.com", "HasloAdmina1");
fake.db.members.push({ user_id: admin.id, display_name: "Admin", is_admin: true, blocked: false, invited_by: null, invites_left: 0, created_at: new Date().toISOString(), last_seen_at: null, admin_label: "" });
fake.addUser("obcy@example.com", "HasloObcego1");

async function ctx(browser, dsf) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dsf || 1, locale: "pl-PL", timezoneId: "Europe/Warsaw" });
  await c.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.host === "app.test") { let p = url.pathname.replace(/^\/snow\//, "") || "index.html";
      if (p === "data.json" || p === "places.json") publicDataHits++;
      if (p === "config.js") return route.fulfill({ status: 200, body: `window.GS_CFG={url:'https://${SB}',key:'sb_publishable_test'};`, headers: { "content-type": "text/javascript" } });
      const f = path.join(PUB, p); if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "nf" });
      return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "content-type": TYPES[p.split(".").pop()] || "application/octet-stream" } }); }
    if (url.host === SB) {
      const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      const h = req.headers();
      const sm = /^\/storage\/v1\/object\/(?:authenticated\/)?data\/(.+)$/.exec(url.pathname);
      if (sm) { const uid = uidOf(h), m = fake.db.members.find(x => x.user_id === uid);
        if (!m || m.blocked || !files[sm[1]]) return route.fulfill({ status: 400, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ statusCode: "404", error: "not_found", message: "Object not found" }) });
        storageHits++; return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/gzip" }, body: files[sm[1]] }); }
      let body = null; try { body = req.postData() ? JSON.parse(req.postData()) : null } catch (e) { }
      let r; try { r = fake.handle(req.method(), url, h, body) } catch (e) { console.log("FAKE ERROR", e); r = { status: 500, body: { message: String(e) } } }
      return route.fulfill({ status: r.status, headers: { ...cors, "content-type": "application/json" }, body: r.body == null ? "" : JSON.stringify(r.body) });
    }
    return route.abort();
  });
  const page = await c.newPage();
  page.on("pageerror", e => { fails++; console.log("PAGE ERROR:", e.message) });
  return { c, page };
}
const gateText = p => p.locator("#gbody").textContent();
const visible = (p, s) => p.locator(s).isVisible();

(async () => {
  const browser = await chromium.launch();
  // 1. niezalogowany: tylko ekran logowania, bez danych
  let { c, page } = await ctx(browser);
  await page.goto(APP); await page.waitForSelector("#gate form[data-g=login]");
  ok(await visible(page, "#gate"), "ekran logowania widoczny");
  ok(storageHits === 0 && publicDataHits === 0, "bez logowania nie pobiera danych");
  await page.screenshot({ path: path.join(SHOTS, "1-login.png") });
  // język EN
  await page.click("[data-lang=en]"); await page.waitForFunction(() => /Log in/.test(document.querySelector("#gbody").textContent)); ok(true, "przełącznik EN");
  await page.screenshot({ path: path.join(SHOTS, "1-login-en.png") });
  await page.click("[data-lang=pl]"); await page.waitForFunction(() => /Zaloguj się/.test(document.querySelector("#gbody").textContent)); ok(true, "powrót PL");
  // złe hasło
  await page.fill("input[name=email]", "admin@example.com"); await page.fill("input[name=password]", "zle");
  await page.click("form[data-g=login] [type=submit]"); await page.waitForSelector(".msg.err"); 
  ok(/Nieprawidłowy e-mail lub hasło/.test(await gateText(page)), "złe hasło: komunikat");
  // obcy bez zaproszenia
  await page.fill("input[name=email]", "obcy@example.com"); await page.fill("input[name=password]", "HasloObcego1");
  await page.click("form[data-g=login] [type=submit]"); await page.waitForSelector("form[data-g=redeem]");
  ok(/nie ma jeszcze dostępu/.test(await gateText(page)), "konto bez zaproszenia: brak dostępu");
  ok(storageHits === 0, "obcy nie pobrał danych");
  await page.click("[data-ga=logout]"); await page.waitForSelector("#gate form[data-g=login]");

  // 2. admin loguje się, widzi aplikację z danymi, tworzy zaproszenie
  await page.fill("input[name=email]", "admin@example.com"); await page.fill("input[name=password]", "HasloAdmina1");
  await page.click("form[data-g=login] [type=submit]");
  await page.waitForFunction(() => document.querySelector("#gate").hidden && /Dane z/.test(document.querySelector("#state").textContent), null, { timeout: 15000 });
  ok(storageHits === 2, "admin: dane z magazynu (" + storageHits + ")");
  ok(publicDataHits === 0, "admin: nic z publicznej strony");
  await page.screenshot({ path: path.join(SHOTS, "2-app.png") });
  await page.click("#acctBtn"); await page.click("[data-ac=admin]"); await page.waitForSelector("form[data-ad=invite]");
  await page.fill("form[data-ad=invite] input[name=note]", "dla Tomka"); await page.click("form[data-ad=invite] [type=submit]");
  await page.waitForSelector("#adbody .codebox");
  const code = (await page.locator("#adbody .codebox").innerText()).trim();
  ok(/^[A-Z0-9]{10}$/.test(code), "kod zaproszenia " + code);
  const txt = await page.locator("#adbody textarea").inputValue();
  ok(txt.includes(APP + "?zaproszenie=" + code), "tekst zaproszenia z linkiem");
  await page.screenshot({ path: path.join(SHOTS, "3-admin.png"), fullPage: true });
  await c.close();

  // 3. zaproszona osoba: link > konto > aplikacja
  ({ c, page } = await ctx(browser)); storageHits = 0;
  await page.goto(APP + "?zaproszenie=" + code.toLowerCase()); await page.waitForSelector("form[data-g=signup]");
  ok(!page.url().includes("zaproszenie"), "kod usunięty z paska adresu");
  await page.screenshot({ path: path.join(SHOTS, "4-signup.png") });
  await page.fill("input[name=name]", "Tomek"); await page.fill("input[name=email]", "tomek@example.com"); await page.fill("input[name=password]", "HasloTomka1");
  await page.click("form[data-g=signup] [type=submit]");
  await page.waitForFunction(() => document.querySelector("#gate").hidden && /Dane z/.test(document.querySelector("#state").textContent), null, { timeout: 15000 });
  ok(storageHits === 2, "nowe konto widzi dane");
  ok((await page.locator("#acctBtn").innerText()) === "Konto", "zwykłe konto: przycisk Konto");
  await page.click("#acctBtn"); ok(!(await page.locator("[data-ac=admin]").count()), "zwykłe konto bez panelu admina");
  await c.close();
  // ten sam kod drugi raz
  ({ c, page } = await ctx(browser));
  await page.goto(APP + "?zaproszenie=" + code); await page.waitForSelector(".msg.err");
  ok(/już wykorzystane/.test(await gateText(page)), "kod jednorazowy");
  await c.close();

  // 4. blokada: Tomek traci dostęp
  const tomek = fake.db.users.find(u => u.email === "tomek@example.com");
  fake.db.members.find(m => m.user_id === tomek.id).blocked = true;
  ({ c, page } = await ctx(browser)); storageHits = 0;
  await page.goto(APP); await page.waitForSelector("form[data-g=login]");
  await page.fill("input[name=email]", "tomek@example.com"); await page.fill("input[name=password]", "HasloTomka1");
  await page.click("form[data-g=login] [type=submit]"); await page.waitForSelector("#gate .msg.err");
  ok(/wstrzymany/.test(await gateText(page)) && storageHits === 0, "zablokowany: brak dostępu i danych");
  await c.close();
  // 5. cała aplikacja po angielsku
  ({ c, page } = await ctx(browser));
  await page.addInitScript(() => { if (!sessionStorage.getItem("x")) { sessionStorage.setItem("x", 1); localStorage.setItem("gs.lang", JSON.stringify("en")) } });
  await page.goto(APP); await page.waitForSelector("form[data-g=login]");
  await page.fill("input[name=email]", "admin@example.com"); await page.fill("input[name=password]", "HasloAdmina1");
  await page.click("form[data-g=login] [type=submit]");
  await page.waitForFunction(() => document.querySelector("#gate").hidden && /Data from/.test(document.querySelector("#state").textContent), null, { timeout: 15000 });
  const body = () => page.locator("body").innerText();
  await page.click("#langBtn"); await page.waitForFunction(() => /Dane z/.test(document.querySelector("#state").textContent), null, { timeout: 15000 }); await page.click("#langBtn"); await page.waitForFunction(() => /Data from/.test(document.querySelector("#state").textContent), null, { timeout: 15000 }); ok(true, "przycisk języka w nagłówku");
  ok(/Best in the next 72 h/.test(await body()) && /Resorts/.test(await body()) && /Answer/.test(await body()), "EN: Odpowiedź");
  await page.screenshot({ path: path.join(SHOTS, "5-en-answer.png") });
  await page.click("nav.tabs [data-v=tydz]"); ok(/New snow/.test(await body()) && !/Świeży/.test(await page.locator("#view").innerText()), "EN: Tydzień");
  await page.screenshot({ path: path.join(SHOTS, "5-en-week.png") });
  await page.evaluate(() => scrollTo(0, 0)); await page.click("#modes [data-mode=Skitury]"); await page.click("nav.tabs [data-v=odp]");
  await page.screenshot({ path: path.join(SHOTS, "5-en-tour.png") }); ok(/Avalanche bulletin/i.test(await body()), "EN: skitury z komunikatem");
  await page.click("#view [data-open]"); await page.waitForSelector("dialog[open]");
  const dlg = await page.locator("dialog").innerText();
  ok(/Hourly forecast/.test(dlg) && /When at this place/.test(dlg), "EN: karta miejsca");
  const pl = dlg.match(/[ąćęłńśźż]|Brak|śwież|pokryw/gi); ok(!pl || pl.every(x => /ł|ś|ę|ą|ń|ż|ź|ć/.test(x)), "EN: karta bez polskich zdań (nazwy miejsc mogą mieć polskie litery)");
  await page.screenshot({ path: path.join(SHOTS, "5-en-detail.png") });
  await page.keyboard.press("Escape");
  await page.click("#acctBtn"); await page.click("#acbody [data-lang=pl]");
  await page.waitForFunction(() => /Dane z/.test(document.querySelector("#state").textContent), null, { timeout: 15000 });
  ok(/Najlepiej/.test(await body()), "przełączenie z Konta na PL");
  await c.close();

  // 6. powiadomienia o opadach: ustawienia, ulubione w szczegółach miejsca, link z powiadomienia
  ({ c, page } = await ctx(browser, 2));
  await c.grantPermissions(["notifications"], { origin: "https://app.test" });
  // Chromium bez okna zgłasza powiadomienia jako zablokowane; udajemy stan jak w nowym iPhonie (jeszcze nie pytano)
  await page.addInitScript(() => { try { Object.defineProperty(Notification, "permission", { get: () => "default" }) } catch (e) { } });
  await page.goto(APP); await page.waitForSelector("form[data-g=login]");
  await page.fill("input[name=email]", "admin@example.com"); await page.fill("input[name=password]", "HasloAdmina1");
  await page.click("form[data-g=login] [type=submit]");
  await page.waitForFunction(() => document.querySelector("#gate").hidden && /Dane z/.test(document.querySelector("#state").textContent), null, { timeout: 15000 });
  ok(await page.locator("#alertBtn").isVisible(), "dzwonek w nagłówku");
  await page.click("#alertBtn"); await page.waitForSelector("#albody form[data-al=save]");
  const al = await page.locator("#albody").innerText();
  ok(/Opad w 48 h co najmniej/.test(al) && /Okolica/i.test(al) && /Ulubione miejsca/i.test(al) && /Włącz powiadomienia/.test(al), "okno ustawień powiadomień");
  ok(!/[\u2013\u2014]/.test(al), "bez pauz i półpauz");
  await page.screenshot({ path: path.join(SHOTS, "6-alerts-settings.png") });
  await page.selectOption("#albody select[name=threshold_cm]", "10"); await page.selectOption("#albody select[name=area_minutes]", "120");
  await page.click("#albody form[data-al=save] [type=submit]"); await page.waitForSelector("#albody .msg.ok");
  const st = fake.db.alert_settings[admin.id];
  ok(st.threshold_cm === 10 && st.area_minutes === 120, "próg i okolica zapisane");
  ok(Array.isArray(st.area_places) && st.area_places.length > 5 && !("origin" in st) && !JSON.stringify(st).includes("50.015"), "okolica jako lista " + (st.area_places || []).length + " nazw, bez adresu startu");
  await page.screenshot({ path: path.join(SHOTS, "6-alerts-saved.png") });
  await page.click("#alerts [data-close=alerts]");
  await page.click("#view [data-open]"); await page.waitForSelector("dialog[open] [data-alfav]");
  const nm = await page.locator("dialog [data-alfav]").getAttribute("data-alfav");
  await page.click("dialog [data-alfav]"); await page.waitForSelector("dialog [data-alfav][aria-pressed=true]");
  ok(fake.db.alert_settings[admin.id].favourites.includes(nm), "ulubione z karty miejsca: " + nm);
  await page.screenshot({ path: path.join(SHOTS, "6-place-favourite.png") });
  await page.keyboard.press("Escape");
  await page.goto(APP + "?miejsce=" + encodeURIComponent(nm) + "&dzien=" + new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }));
  await page.waitForSelector("dialog[open]", { timeout: 15000 });
  ok((await page.locator("#placeName").innerText()) === nm && /JUTRO/.test(await page.locator("dialog .hero").innerText()), "link z powiadomienia otwiera miejsce na właściwy dzień");
  ok(!page.url().includes("miejsce="), "link usunięty z paska adresu");
  await c.close();
  await browser.close();
  console.log(fails ? `\n${fails} FAIL` : "\nWszystkie testy logowania przeszły"); process.exit(fails ? 1 : 0);
})();
