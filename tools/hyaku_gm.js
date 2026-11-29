// ร้าน 百名店 (tools/hyakumeiten_hokkaido.json) ที่ยังไม่อยู่ใน data/places.js → เปิด Google Maps ทีละร้าน
// เก็บ จำนวนรีวิว/ดาว/ที่อยู่/เบอร์/เว็บ/เวลาเปิด/หมุด ลง tools/hyaku_gm.json (รันซ้ำได้ ทำต่อจากที่ค้าง) แล้วใช้ hyaku_add.js
// ต้องมี playwright-core (NODE_PATH) + Chromium ของ Playwright แบบมีหน้าต่าง (โหมดซ่อน Google ซ่อนจำนวนรีวิว)
// node tools/hyaku_gm.js            = ทุกร้านที่ยังไม่มีในแคช
// node tools/hyaku_gm.js 1000001,…  = เฉพาะ id Tabelog ที่ระบุ (ดึงใหม่)
const fs = require("fs");
const { chromium } = require("playwright-core");
const OUT = __dirname + "/hyaku_gm.json";
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
global.window = global;
require(__dirname + "/../data/places.js");
const N = (s) => (s || "").replace(/[\s・（）()　本店支店]/g, "");
const inCatalog = (s) => PLACES.some((p) => p.ja && (N(p.ja).includes(N(s.name)) || N(s.name).includes(N(p.ja))));
const shops = require(__dirname + "/hyakumeiten_hokkaido.json").shops.filter((s) => !inCatalog(s));
// จุดกลางค้นหาตามรหัสพื้นที่ Tabelog
const C = { A0101: [43.06, 141.35], A0104: [43.77, 142.36], A0112: [43.48, 144.46], A0105: [41.77, 140.73], A0108: [42.32, 140.97], A0107: [43.0, 141.7], A0106: [43.0, 140.7], A0111: [42.92, 143.2] };
const only = process.argv[2];
const list = shops.filter((s) => (only ? only.split(",").includes(s.tabelog) : !(s.tabelog in done)));
const city = (s) => (s.region === "A0101" ? "札幌" : s.area.replace(/駅$/, ""));
const CHROME = process.env.LOCALAPPDATA + "/ms-playwright/" + fs.readdirSync(process.env.LOCALAPPDATA + "/ms-playwright").filter((d) => /^chromium-\d/.test(d)).sort().pop() + "/chrome-win64/chrome.exe";

(async () => {
  const br = await chromium.launch({ executablePath: CHROME, headless: false });
  const page = await (await br.newContext({ locale: "ja-JP", viewport: { width: 1200, height: 900 } })).newPage();
  for (const s of list) {
    const q = `${s.name} ${city(s)}`, [la, ln] = C[s.region] || C.A0101;
    await page.goto(`https://www.google.com/maps/search/${encodeURIComponent(q)}/@${la},${ln},12z?hl=ja`, { waitUntil: "domcontentloaded" });
    if (/sorry|consent/.test(page.url())) { console.log("BLOCKED", s.tabelog); break; }
    await page.waitForSelector("h1.DUwDvf, a.hfpxzc", { timeout: 12000 }).catch(() => {});
    // ได้หน้ารายการ = เปิดผลแรก
    if (!(await page.$("h1.DUwDvf")) && (await page.$("a.hfpxzc"))) { await page.click("a.hfpxzc"); await page.waitForSelector("h1.DUwDvf", { timeout: 8000 }).catch(() => {}); }
    await page.waitForTimeout(1500);
    await page.waitForURL(/!3d/, { timeout: 5000 }).catch(() => {});
    const r = await page.evaluate(() => {
      const h1 = document.querySelector("h1.DUwDvf"); if (!h1) return null;
      const main = h1.closest("div[role=main]") || document.body, txt = main.innerText;
      const lab = (sel) => main.querySelector(sel)?.getAttribute("aria-label") || "";
      const labs = [...main.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label"));
      const cnt = labs.find((a) => /件のクチコミ/.test(a)) || (txt.match(/\d\.\d\s*\(([\d,]+)\)/) || [])[1] || "";
      const m = location.href.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
      return {
        gname: h1.textContent.trim(), n: +String(cnt).replace(/[^\d]/g, "") || null,
        g: +((main.querySelector("div.F7nice")?.innerText || txt).match(/\d\.\d/) || [0])[0] || null,
        cat: main.querySelector("button.DkEaL")?.textContent || "",
        addr: lab('button[data-item-id="address"]').replace(/^住所:\s*/, ""),
        phone: lab('button[data-item-id^="phone"]').replace(/^電話番号:\s*/, ""),
        web: main.querySelector('a[data-item-id="authority"]')?.href || "",
        hours: labs.filter((a) => /^.曜日、/.test(a)).map((a) => a.replace(/、営業時間をコピーします$/, "")).join(" | "),
        closed: /閉業|移転しました/.test(txt),
        ll: m ? [+(+m[1]).toFixed(5), +(+m[2]).toFixed(5)] : null,
      };
    });
    // บางร้านซ่อนเวลาไว้หลัง "詳しい営業時間を見る": กดที่ข้อความ (ไม่ใช่ [aria-label] ซึ่งเคยพาไปหน้าที่อื่น)
    // แผงที่เปิดมีหลายตาราง ตารางแรก = เวลาร้าน (ที่เหลือ = สั่งกลับบ้าน ฯลฯ) • ถ้าชื่อหน้าเปลี่ยน = ไม่ใช่ร้านเดิม ทิ้ง
    if (r && !r.hours && (await page.getByText("詳しい営業時間を見る").count())) {
      await page.getByText("詳しい営業時間を見る").first().click().catch(() => {});
      await page.waitForSelector("table tr td", { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1000);
      const t = await page.evaluate((name) => document.title.includes(name) ? [...(document.querySelector("table")?.querySelectorAll("tr") || [])]
        .map((tr) => [...tr.querySelectorAll("td")].map((td) => td.innerText.trim().replace(/\s+/g, "、")))
        .filter((c) => c.length >= 2 && /^.曜日/.test(c[0])).map(([d, h]) => `${d}、${h}`).join(" | ") : "", r.gname);
      if (t.split(" | ").length === 7) r.hours = t;
    }
    done[s.tabelog] = { q, ...(r || { gname: null }) };
    console.log(s.tabelog, q, "→", r ? `${r.gname} n=${r.n} g=${r.g} ${r.ll}` : "NONE");
    fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
    await page.waitForTimeout(2000 + Math.random() * 2000);
  }
  await br.close();
})();
