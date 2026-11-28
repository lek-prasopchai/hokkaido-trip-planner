// แผนที่ทั้งหมดของเว็บ
// - ภาพแผนที่: OpenStreetMap (เปิดผ่าน http เท่านั้น: file:// ไม่ส่ง Referer แล้วโดนบล็อก) / Esri / GSI
// - ไม่มีเน็ต: วาดโครงร่างเกาะจาก data/outline.js แทน
// - เส้นทางขับรถตามถนนจริงจาก OSRM (มีเน็ตเท่านั้น เก็บไว้ในเบราว์เซอร์) ไม่งั้นลากเส้นตรง
const DAY_COLORS = ["#c8374a", "#2c6e9b", "#2f8a57", "#b7791f", "#7b4fb5", "#0f8b8d", "#d1495b", "#3d5a80", "#6a994e", "#bc6c25", "#8338ec", "#1d3557", "#e76f51", "#457b9d", "#588157"];
const TILE_SOURCES = { // ตัวแรก = ค่าเริ่มต้น: Esri มีป้ายอังกฤษคู่ญี่ปุ่น (OSM เป็นญี่ปุ่นล้วน)
  "แผนที่ (อังกฤษ)": ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", "Tiles &copy; Esri"],
  ...(location.protocol.startsWith("http") ? { "OpenStreetMap": ["https://tile.openstreetmap.org/{z}/{x}/{y}.png", '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'] } : {}),
  "ภาพถ่ายดาวเทียม": ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Imagery &copy; Esri"],
  "แผนที่ญี่ปุ่น (ป้ายญี่ปุ่น)": ["https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png", '<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル</a>'],
};
const TAG_ICON = { festival: "party-popper", nature: "mountain-snow", flower: "flower", onsen: "bath", snow: "snowflake", food: "soup", city: "building-2", culture: "landmark", animals: "paw-print" };
// ประเภทตามไอคอน (ละเอียดกว่าแท็ก) ใช้ทั้งหมุด คำอธิบายแผนที่ และตัวกรอง "ประเภท" — ลำดับนี้คือลำดับที่แสดง
const KINDS = {
  "party-popper": "เทศกาล/ไฟประดับ", "mountain-snow": "ธรรมชาติ/จุดชมวิว", ship: "ล่องเรือ", flower: "ทุ่งดอกไม้/สวนดอกไม้",
  bath: "ออนเซ็น", "cable-car": "ลานสกี", snowflake: "เล่นหิมะ/กิจกรรมหน้าหนาว", "paw-print": "สัตว์/อควาเรียม",
  torii: "ศาลเจ้า/วัด", landmark: "พิพิธภัณฑ์/ประวัติศาสตร์", "building-2": "เมือง/ตึก/สวนสนุก",
  store: "ช้อปปิ้ง/ตลาด/ของฝาก", palette: "งานฝีมือ/ลองทำเอง",
  soup: "ราเมน/แกงกะหรี่", fish: "ซูชิ/ซีฟู้ด", beef: "ปิ้งย่าง/เนื้อ/ไก่", utensils: "ร้านอาหารอื่น ๆ",
  coffee: "คาเฟ่", "cake-slice": "ขนม/ไอศกรีม/เบเกอรี่", beer: "บาร์/เบียร์", wine: "ไวน์",
  factory: "โรงงาน/โรงกลั่น", tractor: "ฟาร์ม/เก็บผลไม้",
};
const FOOD_RE = [ // ดูจากชื่อ ไล่ตามลำดับ อันแรกที่ตรงชนะ (ราเมนกุ้ง = ราเมน)
  ["soup", /ราเม|Ramen|แกงกะหรี่|ซุปแกง|Curry/i],
  ["fish", /ซูชิ|Sushi|ซีฟู้ด|Kaisen|ปู|Kani|หอยเม่น|Uni\b|ปลา|อิคุระ|หอย|กุ้ง|Ebi|ซาชิมิ|Sashimi|อาหารทะเล|Fisherman|โรบาตะ|Robata/i],
  ["beef", /จิงกิสข่าน|Jingisukan|ยากินิกุ|Yakiniku|สเต๊ก|Steak|ลิ้นวัว|Gyutan|ฮอร์โมน|สุกียากิ|Sukiyaki|ชาบู|เนื้อ|วัว|วากิว|Wagyu|หมู(?!่บ้าน)|Butadon|ทงคัตสึ|ไก่|ยากิโทริ|Yakitori|ซังกิ|Zangi|ไส้กรอก|Sausage/i],
];
const SWEET_RE = /ขนม|เค้ก|ไอศกรีม|Ice|เจลาโต้|Gelat|ซอฟต์ครีม|พาร์เฟต์|Parfait|ดังโงะ|ชูครีม|ทาร์ต|Patisserie|ปาติสเซอรี|บาวม์คูเฮน|ไดฟุกุ|โมนากะ|โดรายากิ|ลูกอม|มันหวาน|คาสเตลลา|Castella|ร็อกกะเต|ร็อกกาเต|LeTAO|เลอเตา|เบเกอรี่|Bakery|ขนมปัง|Kitakaro|คิตากาโร|Kinotoya|ริวเก็ตสึ/i;
function placeIcon(p) {
  if (p.icon) return p.icon;
  const t = p.type || "", k = p.tags[0], nm = p.name + " " + (p.en || "");
  if (k === "festival") return "party-popper";
  if (/ทำของ/.test(t)) return "palette";
  if (/^(ช้อปปิ้ง|ตลาด)/.test(t)) return "store";
  if (/^(ศาลเจ้า|วัด)/.test(t)) return "torii";
  if (/^สวน \/ (ดอกไม้|ซากุระ)/.test(t)) return "flower";
  if (/^ล่องเรือ/.test(t) && k !== "animals") return "ship";
  if (k === "food") {
    if (/^โรงงาน/.test(t)) return "factory";
    if (/^ฟาร์ม/.test(t)) return "tractor";
    if (/คาเฟ่/.test(t)) return SWEET_RE.test(nm) ? "cake-slice" : "coffee";
    return (FOOD_RE.find(([, re]) => re.test(nm)) || ["utensils"])[0];
  }
  if (k === "snow") return /^สกี/.test(t) ? "cable-car" : "snowflake";
  return TAG_ICON[k] || "map-pin";
}
const kindLegend = () => Object.entries(KINDS).map(([ic, v]) => `<span>${I(ic)} ${v}</span>`).join("");
const MAPS = []; // แผนที่ทุกอันในหน้า ใช้ปรับขนาดใหม่เมื่อเปิดหน้านั้น

function makeMap(el, { small = false } = {}) {
  const map = L.map(el, { zoomSnap: 0.25, zoomControl: !small, attributionControl: !small, scrollWheelZoom: !small, doubleClickZoom: !COARSE })
    .setView([43.4, 142.8], 6.25);
  touchGestures(map);
  const OFFLINE = { color: "#8aa4bb", weight: 1, fillColor: "#ffffff", fillOpacity: 1 };
  const outline = L.geoJSON({ type: "MultiPolygon", coordinates: HOKKAIDO_OUTLINE.map((r) => [r]) },
    { style: { weight: 0, fillOpacity: 0, className: "offline-land" }, interactive: false }).addTo(map);
  const offline = () => outline.setStyle(OFFLINE);
  if (navigator.onLine === false) offline();
  else {
    const bases = {};
    let errors = 0;
    for (const [name, [url, attribution]] of Object.entries(TILE_SOURCES)) {
      bases[name] = L.tileLayer(url, { maxZoom: 18, attribution, updateWhenZooming: false, className: url.includes("Imagery") ? "tl-sat" : "tl-map" }) // ระหว่างซูม ขยายภาพเดิม ปล่อยนิ้วแล้วค่อยโหลดภาพใหม่ครั้งเดียว
        .on("tileerror", () => { if (++errors === 6) { Object.values(bases).forEach((b) => map.removeLayer(b)); offline(); if (!small) toast("ไม่มีเน็ต ใช้แผนที่โครงร่างแทน"); } });
    }
    Object.values(bases)[0].addTo(map);
    if (!small) L.control.layers(bases, null, { position: "topright" }).addTo(map);
  }
  const M = { map, layer: L.layerGroup().addTo(map), bounds: null, sec: el.closest("section")?.dataset.sec };
  const btn = (pos, html, title, fn) => {
    const c = L.control({ position: pos });
    c.onAdd = () => {
      const d = L.DomUtil.create("div", "leaflet-bar");
      d.innerHTML = `<a href="#" role="button" class="map-btn" title="${title}" aria-label="${title}">${html}</a>`;
      L.DomEvent.disableClickPropagation(d);
      d.firstChild.onclick = (e) => { e.preventDefault(); fn(d.firstChild); };
      return d;
    };
    return c.addTo(map);
  };
  if (!small) { // ปุ่มตำแหน่งฉัน (จุดฟ้า)
    btn("topleft", I("navigation"), "ตำแหน่งฉัน", () => { toast("กำลังหาตำแหน่ง…"); map.locate({ setView: true, maxZoom: 15, enableHighAccuracy: true }); });
    map.on("locationfound", (e) => { M.me ? M.me.setLatLng(e.latlng) : (M.me = L.circleMarker(e.latlng, { radius: 8, color: "#fff", weight: 3, fillColor: "#1a73e8", fillOpacity: 1 }).bindTooltip("ตำแหน่งฉัน").addTo(map)); });
    map.on("locationerror", () => toast("หาตำแหน่งไม่ได้ ต้องอนุญาตตำแหน่งในเบราว์เซอร์ก่อน"));
  }
  // ขยายเต็มจอ: ใช้ CSS ทับทั้งหน้าจอ (iPhone ไม่รองรับ Fullscreen API กับแผนที่)
  const full = btn(small ? "topright" : "bottomright", I("maximize-2"), "ขยายเต็มจอ", (a) => MapFull.toggle(map, a));
  // หน้าวาดใหม่ระหว่างเต็มจอ (เช่น ใส่ในแผน/อยากไปจากป๊อปอัป): แผนที่อันใหม่ที่มาแทนต้องเต็มจอต่อ
  const old = MapFull.cur?.map.getContainer();
  if (el.id && old && !old.isConnected && old.id === el.id) MapFull.toggle(map, full.getContainer().firstChild);
  MAPS.push(M);
  return M;
}

const MapFull = {
  cur: null,
  toggle(map, a) {
    const el = map.getContainer(), on = !el.classList.contains("map-full");
    if (on && this.cur) this.toggle(this.cur.map, this.cur.a);
    el.classList.toggle("map-full", on);
    document.documentElement.classList.toggle("has-map-full", on);
    a.innerHTML = I(on ? "minimize-2" : "maximize-2");
    a.title = on ? "ย่อแผนที่" : "ขยายเต็มจอ"; a.setAttribute("aria-label", a.title);
    this.cur = on ? { map, a } : null;
    map._fsAt = Date.now(); // การแตะที่เพิ่งสลับเต็มจอ ไม่นับเป็นการแตะแผนที่
    if (on) map.dragging.enable();
    // วัดขนาดใหม่สองรอบ (บางเบราว์เซอร์จัดหน้าเสร็จช้า เช่นตอนแถบเลื่อนหาย) แล้วเอาหมุดที่ปักไว้มาไว้กลางจอ
    const fit = () => { map.invalidateSize(); if (map._pin) map.setView(map._pin.getLatLng(), map.getZoom(), { animate: false }); };
    setTimeout(fit, 0); setTimeout(fit, 350);
  },
};
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && MapFull.cur) MapFull.toggle(MapFull.cur.map, MapFull.cur.a); });

// จอสัมผัส:
// - นิ้วเดียวเลื่อนแผนที่ได้ แต่ระหว่างที่หน้าเว็บกำลังเลื่อนอยู่ (รวมช่วงไหลต่อหลังปัดนิ้ว) ปิดการลากแผนที่ชั่วคราว
//   นิ้วที่แตะลงบนแผนที่ตอนนั้นจึงเลื่อนหน้าเว็บต่อ ไม่ไปติดแผนที่
// - แตะสองครั้ง = ซูมเข้า • แตะสองครั้งแล้วค้างนิ้วลากลง/ขึ้น = ซูมเข้า/ออก (แบบ Google Maps) • สองนิ้ว = ซูม (ของ Leaflet)
const COARSE = matchMedia("(pointer: coarse)").matches;
let scrollIdle = null;
if (COARSE) addEventListener("scroll", () => {
  if (!scrollIdle) MAPS.forEach((M) => M.map.getContainer().classList.contains("map-full") || M.map.dragging.disable());
  clearTimeout(scrollIdle);
  scrollIdle = setTimeout(() => { scrollIdle = null; MAPS.forEach((M) => M.map.dragging.enable()); }, 350);
}, { passive: true });
function touchGestures(map) {
  if (!COARSE) return;
  const el = map.getContainer();
  let tap = null, z = null, swallowClick = false;
  const stop = (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || e.target.closest(".leaflet-control")) return;
    const now = Date.now();
    if (tap && now - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 35) {
      const r = el.getBoundingClientRect();
      const pt = L.point(e.clientX - r.left, e.clientY - r.top);
      z = { id: e.pointerId, y0: e.clientY, z0: map.getZoom(), p: pt, at: map.containerPointToLatLng(pt), moved: false };
      map._stop(); map.dragging.disable(); stop(e);
    } else z = null;
    tap = { t: now, x: e.clientX, y: e.clientY, down: now };
  }, true);
  el.addEventListener("pointermove", (e) => {
    if (!z || e.pointerId !== z.id) return;
    const dy = e.clientY - z.y0;
    if (!z.moved && Math.abs(dy) > 8) { z.moved = true; map._moveStart(true, false); }
    if (z.moved) {
      // ขยายภาพเดิมระหว่างลาก (แบบซูมสองนิ้วของ Leaflet) ไม่โหลดภาพใหม่ทุกขั้น ปล่อยนิ้วแล้วค่อยโหลดภาพชัด
      z.zoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z.z0 + dy / 90));
      z.center = map.unproject(map.project(z.at, z.zoom).subtract(z.p.subtract(map.getSize().divideBy(2))), z.zoom);
      if (!z.raf) z.raf = L.Util.requestAnimFrame(() => { if (!z) return; z.raf = null; map._move(z.center, z.zoom, { pinch: true, round: false }); });
    }
    stop(e);
  }, true);
  const end = (e) => {
    if (!z || e.pointerId !== z.id) { if (tap && Date.now() - tap.down > 250) tap = null; return; } // กดค้างนาน ไม่นับเป็นแตะ
    if (z.moved) {
      L.Util.cancelAnimFrame(z.raf);
      if (map.options.zoomAnimation) map._animateZoom(z.center, map._limitZoom(z.zoom), true, map.options.zoomSnap);
      else map._resetView(z.center, map._limitZoom(z.zoom));
    } else if (e.type === "pointerup") map.setZoomAround(z.at, Math.min(map.getMaxZoom(), z.z0 + 1));
    z = null; tap = null; swallowClick = true; setTimeout(() => (swallowClick = false), 400);
    if (!scrollIdle) map.dragging.enable();
    stop(e);
  };
  el.addEventListener("pointerup", end, true);
  el.addEventListener("pointercancel", end, true);
  el.addEventListener("touchmove", (e) => { if (z) stop(e); }, { capture: true, passive: false });
  el.addEventListener("click", (e) => { if (swallowClick) stop(e); }, true); // แตะครั้งที่สองไม่ปักหมุด/ไม่เปิดป๊อปอัป
}

const WISH_C = "#d9822b"; // หมุดที่อยากไป (ยังไม่ลงวัน)
function refitMap(M) {
  M.map.invalidateSize();
  if (M.bounds && M.bounds.length) M.map.fitBounds(M.bounds, { padding: [40, 40], maxZoom: 11 });
}
function refitSection(sec) {
  for (let i = MAPS.length - 1; i >= 0; i--) {
    if (!document.body.contains(MAPS[i].map.getContainer())) { MAPS[i].map.remove(); MAPS.splice(i, 1); continue; }
    if (MAPS[i].sec === sec) refitMap(MAPS[i]);
  }
}

// ---------- หมุด ----------
function pin(html, color, cls = "") {
  return L.divIcon({ className: "", iconSize: null, html: `<div class="pin ${cls}" style="--c:${color}">${html}</div>` });
}
function labelIcon(html, bg = "#142033") {
  return L.divIcon({ className: "", iconSize: null, html: `<div class="maplbl" style="background:${bg}">${html}</div>` });
}
function placePopup(p, extra = "") {
  const n = placeImgs(p).length, id = JSON.stringify(p.id ?? "");
  if (!p.stars) return `<div class="pop"><b>${esc(p.name)}</b>${extra}</div>`; // จุดของฉัน
  const meta = `${p.rv ? gmTxt(p) + " • " : ""}${esc(p.type)} • ${I("timer")} ${esc(p.dur)} • ${esc(p.fee)}`;
  return `<div class="pop">${p.img ? `<img src="${p.img}" alt="" loading="lazy" onclick='Lightbox.place(${id})' title="กดดูรูปใหญ่${n > 1 ? ` (${n} รูป)` : ""}">` : ""}
    <b>${nameHtml(p)}</b><div>${meta}</div>
    <div class="hl">${esc(p.highlight || p.signature || "")}</div>${extra}
    <a href="#" onclick='PlacesView.detail(${id});return false'>รายละเอียด</a> • <a href="${mapsUrl(p.ja || p.name)}" target="_blank" rel="noopener">Google Maps</a></div>`;
}

// ---------- เส้นทางตามถนนจริง (OSRM) ----------
const Route = {
  KEY: "hokkaido-routes-v1",
  cache: (() => { try { return JSON.parse(localStorage.getItem("hokkaido-routes-v1")) || {}; } catch { return {}; } })(),
  pending: {},
  queue: Promise.resolve(), // ส่งทีละคำขอ ไม่ให้เซิร์ฟเวอร์ OSRM ตัดเพราะถี่เกิน
  key: (pts) => pts.map((p) => `${p.lng.toFixed(3)},${p.lat.toFixed(3)}`).join(";"),
  // คืนเส้นที่เคยโหลดไว้ หรือ null แล้วโหลดเบื้องหลังเรียก onReady เมื่อได้
  get(pts, onReady) {
    const k = this.key(pts);
    if (this.cache[k]) return this.cache[k];
    if (navigator.onLine === false || pts.length < 2) return null;
    if (!this.pending[k]) {
      const job = this.queue.then(() => fetch(`https://router.project-osrm.org/route/v1/driving/${k}?overview=simplified&geometries=geojson`));
      this.queue = job.catch(() => null);
      this.pending[k] = job
      .then((r) => r.json())
      .then((j) => {
        if (j.code !== "Ok") throw new Error(j.code);
        this.cache[k] = j.routes[0].geometry.coordinates.map(([x, y]) => [y, x]);
        try { localStorage.setItem(this.KEY, JSON.stringify(this.cache)); } catch { /* เต็มก็ไม่เป็นไร ใช้เส้นตรง */ }
        return this.cache[k];
      })
      .catch(() => null)
      .finally(() => delete this.pending[k]);
    }
    this.pending[k].then((g) => g && onReady(g));
    return null;
  },
};

// ลำดับจุดของวันนั้น (จุดเริ่ม → ที่เที่ยว → ที่พัก → ที่เที่ยวกลางคืน)
function dayPoints(e) {
  const pts = [point(e.from)];
  e.tl.filter((x) => x.kind === "move").forEach((x) => pts.push(point(x.to)));
  return pts;
}

// ระยะ (กม.) จากจุด p ถึงเส้นตรง a→b • shortcut: ใช้เส้นตรงไม่ใช่เส้นถนนจริง ถนนอ้อมมากค่อยเทียบกับ geometry ของ Route
const NEAR_KM = 10;
function segKm(p, a, b) {
  const kx = 111.32 * Math.cos(p.lat * Math.PI / 180), ky = 110.57;
  const ax = (a.lng - p.lng) * kx, ay = (a.lat - p.lat) * ky, bx = (b.lng - p.lng) * kx, by = (b.lat - p.lat) * ky;
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
console.assert(Math.abs(segKm({ lat: 43, lng: 141.1 }, { lat: 43, lng: 141 }, { lat: 43, lng: 141.2 })) < 0.01 && segKm({ lat: 43.09, lng: 141 }, { lat: 43, lng: 141 }, { lat: 43, lng: 141.2 }) > 9.9);

function drawDayRoute(M, e, color, { faded = false, weight = 4 } = {}) {
  const pts = dayPoints(e);
  if (pts.length < 2) return;
  const style = { color, weight, opacity: faded ? 0.25 : 0.9, dashArray: e.mode === "transit" ? "2 9" : null, lineCap: "round" };
  const line = L.polyline(pts.map((p) => [p.lat, p.lng]), style).bindTooltip(`วันที่ ${e.i + 1}: ${pname(e.from).split(" ")[0]} → ${pname(e.to).split(" ")[0]}`, { sticky: true }).addTo(M.layer);
  if (e.mode === "car") {
    const geo = Route.get(pts, (g) => { if (M.map.hasLayer(line)) line.setLatLngs(g); });
    if (geo) line.setLatLngs(geo);
  }
}

function drawDayStops(M, e, color, { faded = false, dot = false } = {}) {
  let n = 0;
  e.tl.filter((x) => x.kind === "visit").forEach((x) => {
    const p = point(x.id);
    n++;
    if (!p.lat) return;
    (dot ? L.circleMarker([p.lat, p.lng], { radius: 6, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 })
      : L.marker([p.lat, p.lng], { icon: pin(x.night ? I("moon") : n, color, "num" + (faded ? " faded" : "")), zIndexOffset: faded ? 0 : 500 }))
      .bindPopup(placePopup(p, `<div class="mute">วันที่ ${e.i + 1} • จุดที่ ${n} • ${fmtT(x.t)}</div>`), { maxWidth: 260 }).addTo(M.layer);
    M.bounds.push([p.lat, p.lng]);
  });
}

const TripMap = {
  // แผนที่ใหญ่หน้าวางแผน: focus = เลขวัน หรือ null = ทั้งทริป
  // keep = แก้แผนแล้ววาดใหม่: ไม่ซูม/เลื่อนแผนที่กลับ (ผู้ใช้อาจซูมดูอยู่)
  drawPlan(M, evals, focus = null, keep = false) {
    M.drawn = true; M.drawnFocus = focus; // ทุกทางที่วาด (เลือกวันบนแผนที่ด้วย): แก้แผนครั้งถัดไปจะรู้ว่ามุมมองนี้วาดแล้ว ไม่ซูมกลับ
    M.layer.clearLayers();
    M.bounds = [];
    const inPlan = new Set(evals.flatMap((e) => e.stops));
    // ที่อื่นที่ยังไม่อยู่ในแผน ใกล้เส้นทาง ≤ NEAR_KM: หมุดไอคอนประเภทสีจาง • ทั้งทริป = ปุ่มหาวันให้เอง • ดูรายวัน = ปุ่มใส่ท้ายวันนั้น
    const iso = evals[0]?.iso || S.trip.start;
    const fIso = focus === null ? null : evals[focus]?.iso || addDays(iso, focus);
    const segs = (focus === null ? evals : evals.filter((e) => e.i === focus)).flatMap((e) => {
      const ps = dayPoints(e).filter((p) => p.lat);
      return ps.slice(1).map((b, k) => [ps[k], b]);
    });
    const near = L.markerClusterGroup({ maxClusterRadius: 38, showCoverageOnHover: false, spiderfyOnMaxZoom: true,
      iconCreateFunction: (c) => L.divIcon({ html: `<div><span>+${c.getChildCount()}</span></div>`, className: "marker-cluster near-cl", iconSize: L.point(34, 34) }) }).addTo(M.layer);
    const mks = [];
    for (const p of PLACES) {
      if (!p.lat || p.gone || inPlan.has(p.id)) continue;
      if (fIso ? !inSeason(p, fIso) : !inSeason(p, iso) && !inSeason(p, addDays(iso, evals.length - 1))) continue;
      if (!segs.some(([a, b]) => segKm(p, a, b) <= NEAR_KM)) continue;
      const btn = fIso ? `PlanView.addTo(${p.id},${focus})">+ ใส่วันที่ ${focus + 1}` : `PlanView.quickAdd(${p.id})">+ เพิ่มเข้าแผน`;
      mks.push(L.marker([p.lat, p.lng], { icon: pin(I(placeIcon(p)), "#8a96a3", "emo near") })
        .bindTooltip(esc(pname(p.id)), { direction: "top", offset: [0, -10] })
        .bindPopup(() => placePopup(p, `<button class="btn small" style="margin:4px 0" onclick="${btn}</button>`), { maxWidth: 260 }));
    }
    near.addLayers(mks); // ใส่ทีเดียวทั้งชุด: ใส่ทีละหมุดกลุ่มจะคำนวณใหม่ทุกครั้ง (มือถือช้าหน่วงวินาทีกว่า)
    evals.forEach((e) => {
      const on = focus === null || focus === e.i;
      const color = DAY_COLORS[e.i % DAY_COLORS.length];
      if (!on && focus !== null) { drawDayRoute(M, e, color, { faded: true, weight: 3 }); return; }
      drawDayRoute(M, e, color);
      drawDayStops(M, e, color, { dot: focus === null }); // ทั้งทริป: จุดเล็กไม่มีเลข (เลขซ้ำทุกวันแล้วซ้อนกัน)
      dayPoints(e).forEach((p) => M.bounds.push([p.lat, p.lng]));
    });
    // ที่พัก + จำนวนคืน
    const nights = {};
    S.plan.bases.forEach((b, i) => (nights[Planner.nightId(i)] ||= []).push(i + 1));
    Object.entries(nights).forEach(([id, ns]) => {
      const h = point(id);
      L.marker([h.lat, h.lng], { icon: labelIcon(`${I("hotel")} ${esc(short(id))} <small>${ns.length} คืน</small>`), zIndexOffset: 1000 })
        .bindTooltip(`${h.hotel ? esc(h.hotel) + " · " : ""}คืนที่ ${ns.join(", ")}`).addTo(M.layer);
      if (focus === null) M.bounds.push([h.lat, h.lng]);
    });
    [...new Set([S.trip.arrive, S.trip.depart])].forEach((id) => {
      const a = AIR[id];
      L.marker([a.lat, a.lng], { icon: labelIcon(`${I("plane")} ${id}`, "#c8374a"), zIndexOffset: 1000 }).bindTooltip(a.name).addTo(M.layer);
      if (focus === null) M.bounds.push([a.lat, a.lng]);
    });
    if (!keep) refitMap(M);
  },


  // keep = { c, z }: คงมุมมองเดิม (ใส่/เอาออกจากแผนแล้วไม่ต้องซูมหาใหม่)
  drawPlaces(M, list, keep) {
    M.layer.clearLayers();
    M.bounds = [];
    M.markers = {};
    const inPlan = new Set(S.plan ? S.plan.days.flatMap((d) => d.items.map((it) => it.id)) : []), wish = new Set(S.plan?.wish || []);
    // หมุดใกล้กันรวมเป็นกลุ่มบอกจำนวน ซูมเข้าแล้วแยกออก
    const group = L.markerClusterGroup({ maxClusterRadius: 38, showCoverageOnHover: false, spiderfyOnMaxZoom: true }).addTo(M.layer);
    const pw = Math.max(140, Math.min(260, M.map.getSize().x - 125)); // จอแคบ: ป๊อปอัปไม่กว้างเกินแผนที่ (หักที่ปุ่มซูม 52 + ขอบป๊อปอัป ~60 + เว้นขวา)
    for (const p of list) {
      if (!p.lat) continue;
      const border = inPlan.has(p.id) ? "#2f8a57" : wish.has(p.id) ? WISH_C : RV_C[rvTier(p) - 1];
      const ic = I(placeIcon(p)), st = rvTier(p);
      M.markers[p.id] = L.marker([p.lat, p.lng], { icon: pin(ic, border, "emo s" + st), zIndexOffset: st * 100 })
        .bindPopup(placePopup(p, S.plan && !inPlan.has(p.id) ? `<div class="pop-add">${addSelect(p.id)}</div>` : ""), { maxWidth: pw, minWidth: Math.min(200, pw), autoPanPaddingTopLeft: L.point(52, 58), autoPanPaddingBottomRight: L.point(10, 50) }).addTo(group);
      M.bounds.push([p.lat, p.lng]);
    }
    M.group = group; M.drawn = true;
    if (keep) M.map.setView(keep.c, keep.z, { animate: false });
    else refitMap(M);
  },

};

// ---------- ช่องตำแหน่ง: วางลิงก์/พิกัด ค้นชื่อ แตะบนแผนที่ หรือปุ่มตำแหน่งฉันในแผนที่ ----------
// มือถือ: ลิงก์แชร์ของ Google Maps เป็นลิงก์สั้นไม่มีพิกัด จึงต้องมีทางปักหมุดในเว็บเอง
const LocPick = {
  // ปักหมุดบนแผนที่ของช่องนี้ (zoom 0 = ไม่เลื่อนแผนที่)
  drop(box, lat, lng, zoom = 15) {
    const el = box.querySelector(".lp-map"), m = el._m;
    el._mk ? el._mk.setLatLng([lat, lng]) : (el._mk = m._pin = L.marker([lat, lng], { icon: pin(I("map-pin"), "#c8374a") }).addTo(m));
    if (zoom) m.setView([lat, lng], zoom);
  },
  // ค้นชื่อ: สถานที่ในเว็บก่อน (ได้ทั้งชื่อไทย) แล้วต่อด้วย Photon (OpenStreetMap, ฟรี ไม่ต้องใช้คีย์ รับแค่อังกฤษ/ญี่ปุ่น) จำกัดในฮอกไกโด เรียงใกล้จุดกลางแผนที่ก่อน
  async find(box) {
    const q = box.querySelector(".lp-find input").value.trim(), res = box.querySelector(".lp-res");
    if (!q) return;
    const btn = (lat, lng, name, sub) => `<button type="button" class="btn" data-lp="res" data-ll="${lat},${lng}" data-name="${esc(name)}"><b>${esc(name)}</b><small>${esc(sub)}</small></button>`;
    const t = q.toLowerCase(), own = PLACES.filter((p) => p.lat && [p.name, p.en, p.ja].some((n) => n?.toLowerCase().includes(t))).slice(0, 4).map((p) => btn(p.lat, p.lng, names(p)[0], p.area || "")).join("");
    if (navigator.onLine === false) { res.innerHTML = own; return own || toast("ค้นหาต้องใช้เน็ต ใช้แตะบนแผนที่แทน"); }
    res.innerHTML = `${own}<p class="mute small">กำลังค้นหา…</p>`;
    const c = box.querySelector(".lp-map")._m.getCenter();
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lat=${c.lat}&lon=${c.lng}&bbox=139,41,146,46`);
      const F = (await r.json()).features || [];
      res.innerHTML = own + F.map((f) => { const p = f.properties, [lng, lat] = f.geometry.coordinates;
        return btn(lat, lng, p.name || p.street || q, [p.street && p.name ? p.street : "", p.district, p.city || p.county].filter(Boolean).join(", ")); }).join("")
        || `<p class="mute small">ไม่เจอ ชื่อไทยค้นได้เฉพาะสถานที่ที่มีในเว็บ: ลองพิมพ์ชื่ออังกฤษ/ญี่ปุ่น หรือแตะบนแผนที่แทน</p>`;
    } catch { res.innerHTML = own || `<p class="mute small">ค้นหาไม่ได้ตอนนี้ ใช้แตะบนแผนที่แทน</p>`; }
  },
  // attrs = แอตทริบิวต์ของ input (id/data-*), c = จุดกลางแผนที่ถ้ายังไม่มีพิกัด
  html(label, attrs, value = "", c = null) {
    return `<div class="lp"${c ? ` data-c="${c.lat},${c.lng}"` : ""}><label class="f">${label}<input type="text" data-clear ${attrs} value="${esc(value)}" placeholder="ลิงก์ Google Maps หรือ 43.06, 141.35"></label>
      <div class="row lp-btns"><button type="button" class="btn small" data-lp="map">${I("map-pin")} เลือกบนแผนที่</button></div>
      <div class="lp-pick" hidden><div class="lp-find"><input type="search" placeholder="ชื่อร้าน/สถานที่/ที่อยู่ (อังกฤษ/ญี่ปุ่น)" enterkeyhint="search"><button type="button" class="btn small" data-lp="find">${I("search")}</button></div>
        <div class="lp-res"></div><div class="lp-map"></div></div></div>`;
  },
};
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-lp]");
  if (!b) return;
  const box = b.closest(".lp"), inp = box.querySelector("input");
  const set = (lat, lng) => { inp.value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`; inp.dispatchEvent(new Event("change", { bubbles: true })); };
  if (b.dataset.lp === "find") return LocPick.find(box);
  if (b.dataset.lp === "res") { const [lat, lng] = b.dataset.ll.split(",").map(Number); LocPick.drop(box, lat, lng, 16); set(lat, lng);
    const nm = box.closest(".modal-body")?.querySelector("#cName"); if (nm && !nm.value) nm.value = b.dataset.name;
    box.querySelector(".lp-res").innerHTML = ""; return; }
  const pick = box.querySelector(".lp-pick"), el = box.querySelector(".lp-map");
  pick.hidden = !pick.hidden;
  if (pick.hidden) return box.dispatchEvent(new Event("lp-done", { bubbles: true })); // ปิดแผนที่แล้ว ให้หน้าวาดค่าใหม่
  if (!el._m) {
    const ll = parseLatLng(inp.value), [cLat, cLng] = (box.dataset.c || "43.0618,141.3545").split(",").map(Number);
    const M = makeMap(el), m = M.map;
    m.setView(ll ? [ll.lat, ll.lng] : [cLat, cLng], ll ? 15 : 12);
    // ปุ่มตำแหน่งฉันในแผนที่: เจอแล้วปักหมุดตรงนั้นเลย
    m.on("locationfound", (e) => {
      if (!parseLatLng(`${e.latlng.lat}, ${e.latlng.lng}`)) return toast("ตำแหน่งตอนนี้อยู่นอกฮอกไกโด แตะบนแผนที่แทน");
      LocPick.drop(box, e.latlng.lat, e.latlng.lng, 0); set(e.latlng.lat, e.latlng.lng); toast("ปักหมุดที่ตำแหน่งตอนนี้แล้ว");
    });
    el._m = m;
    if (ll) LocPick.drop(box, ll.lat, ll.lng);
    m.on("click", (e) => {
      if (Date.now() - (m._fsAt || 0) < 600 || e.originalEvent?.target?.closest?.(".leaflet-control")) return; // แตะปุ่มบนแผนที่ ไม่ใช่ปักหมุด
      if (!parseLatLng(`${e.latlng.lat}, ${e.latlng.lng}`)) return toast("จุดนี้อยู่นอกฮอกไกโด");
      LocPick.drop(box, e.latlng.lat, e.latlng.lng, 0);
      set(e.latlng.lat, e.latlng.lng);
    });
  }
  setTimeout(() => el._m.invalidateSize(), 0);
});
// ช่องค้นหาไม่ใช่ข้อมูล: change ตอนเลิกพิมพ์ห้ามถึงตัวจัดการของหน้า (หน้าข้อมูลทริปวาดใหม่ แผนที่+ผลค้นหาหาย)
document.addEventListener("change", (ev) => { if (ev.target.closest?.(".lp-find")) ev.stopPropagation(); }, true);
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target.closest(".lp-find")) { ev.preventDefault(); LocPick.find(ev.target.closest(".lp")); }
});
