// เพิ่มร้าน 百名店 ที่คัดแล้วลง data/places.js: tools/hyaku_picks.json (ข้อความไทยเขียนเอง ทีละร้าน)
// + tools/hyaku_gm.json (จาก hyaku_gm.js) + tools/hyakumeiten_hokkaido.json (ประเภท/ปี) • จากนั้นรัน node tools/mapcodes.js
// hyaku_picks.json: [{ tb, name, en, area, hub, region, type?, fee, feeYen, dur, hours, highlight, best?, caution?, icon?, ja? }]
const fs = require('fs'), D = __dirname, F = D + '/../data/places.js';
const picks = JSON.parse(fs.readFileSync(D + '/hyaku_picks.json', 'utf8')), g = JSON.parse(fs.readFileSync(D + '/hyaku_gm.json', 'utf8'));
const tb = Object.fromEntries(require(D + '/hyakumeiten_hokkaido.json').shops.map((s) => [s.tabelog, s]));
// ปีล่าสุดของแต่ละรายการ (จาก <title> ของ award.tabelog.com/hyakumeiten/<list> พ.ย. 2026) ร้านอยู่หลายรายการ = ปีล่าสุด
const YEAR = { bar: 2022, french_east: 2025, sushi_east: 2025, ramen_hokkaido: 2025, yakiniku_east: 2026, sweets_east: 2026, curry_east: 2026, ice_gelato: 2026, izakaya_east: 2026, soba_east: 2025, yoshoku_east: 2025, wagashi_east: 2026, italian_east: 2025, japanese_east: 2025, steak_east: 2025, gyoza: 2024, bread_east: 2026, sukiyaki_shabushabu: 2026, shokudo: 2026, pizza: 2025, asia_ethnic_east: 2026, toriryori: 2025, tempura: 2025, chinese_east: 2026, creative_innovative: 2025, yakitori_east: 2026, spanish: 2026 };
const DAY = { 日: 'อาทิตย์', 月: 'จันทร์', 火: 'อังคาร', 水: 'พุธ', 木: 'พฤหัส', 金: 'ศุกร์', 土: 'เสาร์' }, ORD = 'จันทร์ อังคาร พุธ พฤหัส ศุกร์ เสาร์ อาทิตย์'.split(' ');
const t = (h, m) => `${+h}:${m}`;
function hours(s) {
  if (!s) return { open: 'ตรวจเวลาเปิด (Google Maps)', closed: 'ตรวจ', evening: false };
  const per = s.split(' | ').map((x) => [x[0], x.slice(x.indexOf('、') + 1)]);
  const off = per.filter(([, v]) => /定休日/.test(v)).map(([d]) => DAY[d]).sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b));
  const on = per.filter(([, v]) => !/定休日/.test(v)).map(([, v]) => /24 時間営業|24時間営業/.test(v) ? '24 ชม.' : v.split('、').map((r) => r.replace(/(\d+)時(\d+)分～(\d+)時(\d+)分/, (_, a, b, c, d2) => `${t(a, b)}-${t(c, d2)}`)).join(', '));
  if (!on.length) return { open: 'ตรวจเวลาเปิด (Google Maps)', closed: 'ตรวจ', evening: false };
  const cnt = {}; on.forEach((v) => (cnt[v] = (cnt[v] || 0) + 1));
  const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
  const ends = main.split(', ').map((r) => r.split('-')).filter((r) => r.length === 2).map(([a, b]) => { const [h1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); return h2 < h1 ? 24 + h2 : h2 + m2 / 60; });
  return { open: '≈' + main + (Object.keys(cnt).length > 1 ? ' (บางวันต่างกัน)' : ''), closed: off.length ? off.join(', ') : 'ไม่มีวันหยุดประจำ (ตรวจ)', evening: main === '24 ชม.' || ends.some((e) => e >= 20) };
}
const round2 = (n) => { const k = 10 ** Math.max(0, String(n).length - 2); return Math.round(n / k) * k; };
const src = fs.readFileSync(F, 'utf8'), i = src.indexOf('window.PLACES = ') + 16, j = src.lastIndexOf(';');
const P = JSON.parse(src.slice(i, j));
let id = Math.max(...P.map((p) => p.id));
const out = [];
for (const k of picks) {
  const s = tb[k.tb], x = g[k.tb];
  if (!s || !x?.ll) throw new Error('missing ' + k.tb);
  // ชื่อบน Google ไม่คล้ายชื่อ Tabelog = อาจดึงผิดร้าน (เคยได้บริษัทโฆษณามาแทนร้านราเมน) ตรวจด้วยตาก่อนใช้
  const nn = (t) => String(t || '').normalize('NFKC').replace(/[\s・()（）「」【】。.、★〜~-]/g, '').toLowerCase();
  const overlap = [...nn(s.name)].filter((c) => nn(x.gname).includes(c)).length / nn(s.name).length;
  if (overlap < 0.5) console.warn('CHECK name', k.tb, s.name, '→', x.gname, x.cat);
  if (P.some((p) => p.ja === (k.ja || x.gname))) throw new Error('dup ' + k.tb);
  const h = hours(x.hours);
  const p = {
    id: ++id, region: k.region, area: k.area, hub: k.hub, name: k.name, stars: 1, pop: x.n >= 2000 ? 'ดัง' : 'คนรู้จักน้อย',
    type: k.type || 'อาหาร', tags: ['food'], open: h.open, closed: h.closed, fee: k.fee, feeYen: k.feeYen, dur: k.dur, hours: k.hours,
    highlight: k.highlight, caution: 'เวลาเปิดจาก Google Maps (พ.ย. 2026) ตรวจก่อนไป' + (k.caution ? ' • ' + k.caution : ''),
    best: k.best || (h.evening && /^≈1[6-9]/.test(h.open) ? 'ค่ำ' : 'เที่ยง'), parking: '', evening: h.evening,
    ja: k.ja || x.gname, en: k.en, lat: x.ll[0], lng: x.ll[1], acc: 'จากหมุด Google Maps',
    addrJa: (x.addr || '').replace(/^日本、/, '').replace(/^〒\d{3}-\d{4}\s*/, '').replace(/^北海道/, '').trim(),
    phone: (x.phone || '').trim().replace(/^\+81\s*/, '0'), url: x.web || undefined, checked: '2026-11',
    rv: round2(x.n), gr: x.g || undefined, hyaku: Math.max(...s.lists.map((l) => YEAR[l])),
  };
  if (k.icon) p.icon = k.icon;
  out.push(p);
}
P.push(...out);
fs.writeFileSync(F, src.slice(0, i) + JSON.stringify(P, null, 1) + src.slice(j));
console.log('added', out.length, out.map((p) => `${p.id} ${p.name} | ${p.open} | ${p.closed} | ev=${p.evening} | ${p.hyaku}`).join('\n'));
