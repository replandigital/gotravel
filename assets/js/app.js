/* جو ترافل: حجز أتوبيسات بخريطة كراسي، رحلات، عمرة. نسخة تجريبية: الحجوزات بتتحفظ في المتصفح بس ومش بتتبعت لأي حد. */
{
const D = window.GT;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const IMG = (id, w = 800) => { const m = innerWidth <= 640; return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${m ? Math.min(w, 800) : Math.min(w, 1600)}&q=${m ? 60 : 75}`; };
const egp = n => Math.round(n).toLocaleString('en-US') + ' ج.م';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('gt_' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('gt_' + k, JSON.stringify(v)); } catch (e) {} }};
const AR_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const AR_MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const fdate = iso => { const d = new Date(iso + 'T12:00'); return `${AR_DAYS[d.getDay()]} ${d.getDate()} ${AR_MON[d.getMonth()]}`; };
const t12 = hm => { let [h, m] = hm.split(':').map(Number); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const addH = (hm, hrs) => { const [h, m] = hm.split(':').map(Number); const t = h * 60 + m + Math.round(hrs * 60); return {hm: `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, next: t >= 1440}; };
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const rng = seed => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; };
let bookings = store.get('bookings', []);
document.documentElement.classList.add('js');

const hydrate = (root = document) => {
  $$('[data-bg]', root).forEach(el => el.style.setProperty('--bg', `url(${IMG(el.dataset.bg, 2000)})`));
  $$('img[data-src]', root).forEach(im => { im.src = IMG(im.dataset.src, +im.dataset.w || 700); im.loading = 'lazy'; im.removeAttribute('data-src'); });
};
let tt; const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('is-on'), 2600); };

/* ---------- search tabs ---------- */
$$('.stabs button').forEach(b => b.onclick = () => {
  $$('.stabs button').forEach(x => x.classList.toggle('is-on', x === b));
  $$('.spane').forEach(p => p.classList.toggle('is-on', p.dataset.pane === b.dataset.tab));
});
const cityOpts = sel => Object.entries(D.cities).map(([k, c]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${c.n}</option>`).join('');
$('#bFrom').innerHTML = cityOpts('cai'); $('#bTo').innerHTML = cityOpts('dhb');
$('#bDate').min = todayISO(); $('#bDate').value = (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
$('#bSwap').onclick = () => { const a = $('#bFrom').value; $('#bFrom').value = $('#bTo').value; $('#bTo').value = a; };
$('#busForm').onsubmit = e => { e.preventDefault(); openBusResults($('#bFrom').value, $('#bTo').value, $('#bDate').value, +$('#bPax').value); };
const destNames = [...new Set(D.trips.filter(t => t.cat !== 'abroad').map(t => t.dest))];
$('#tDest').insertAdjacentHTML('beforeend', destNames.map(n => `<option>${n}</option>`).join(''));
$('#tripForm').onsubmit = e => { e.preventDefault(); tripFilter = {cat: $('#tCat').value, dest: $('#tDest').value}; renderTrips(); $('#trips').scrollIntoView({behavior: 'smooth'}); };
$('#umForm').onsubmit = e => { e.preventDefault(); umFilter = $('#uLvl').value; renderUmrah(); $('#umrah').scrollIntoView({behavior: 'smooth'}); };
$('#abForm').onsubmit = e => { e.preventDefault(); $('#abroad').scrollIntoView({behavior: 'smooth'}); };

/* ---------- route cards ---------- */
$('#routes').innerHTML = Object.entries(D.routes).map(([k, [h, pr, times]]) => `
  <button class="route" data-route="${k}"><span class="r-ic"><svg class="ic"><use href="#i-bus"/></svg></span>
    <span class="r-m"><b>القاهرة ← ${D.cities[k].n}</b><small>${times.length} رحلات يوميًا · ${h} ساعة تقريبًا</small></span>
    <span class="r-p"><small>من</small><b>${egp(pr[0])}</b></span></button>`).join('');

/* ---------- destinations ---------- */
const DEST = [['دهب', 'غطس وجبال وهدوء', '1628238452386-b916aa9e4443'], ['سيوة', 'بحيرات ملح وواحة', '1753488819968-756a12153bae'], ['شرم الشيخ', 'شعاب مرجانية', '1755545414327-36524febb5b6'], ['الأقصر وأسوان', 'نيل وآثار', '1648139209977-61e0e6ed68b9'], ['الغردقة', 'بحر ومنتجعات', '1722264234164-a63fb75b6dce'], ['دبي', 'تسوق وأبراج', '1784285571900-fdd73d3c161a']];
$('#dests').innerHTML = DEST.map(([n, s, img]) => `<button class="dest" data-dest="${n}" style="--bg:url(${IMG(img, 600)})"><span><b>${n}</b><small>${s}</small></span><i><svg class="ic"><use href="#i-arrow"/></svg></i></button>`).join('');

/* ---------- trips ---------- */
let tripFilter = {cat: '', dest: ''};
const CATS = [['', 'الكل'], ['beach', 'بحر وشواطئ'], ['desert', 'صحرا وسفاري'], ['nile', 'نيل وآثار']];
const tripCard = t => `
  <article class="tc" data-trip="${t.id}" tabindex="0">
    <div class="tc-img"><img src="${IMG(t.img, 600)}" alt="" loading="lazy">${t.hot ? '<span class="hot">الأكتر طلبًا</span>' : ''}<span class="days">${t.days} أيام</span></div>
    <div class="tc-b"><small class="dim"><svg class="ic"><use href="#i-pin"/></svg>${t.dest}</small><h3>${t.t}</h3>
      <ul class="tc-l"><li><svg class="ic"><use href="#${t.cat === 'abroad' ? 'i-plane' : 'i-bus'}"/></svg>${t.by}</li><li><svg class="ic"><use href="#i-hotel"/></svg>${t.hotel}</li><li><svg class="ic"><use href="#i-cal"/></svg>أقرب ميعاد: ${fdate(t.dates.find(d => d >= todayISO()) || t.dates[t.dates.length - 1])}</li></ul>
      <div class="tc-f"><span><small>للفرد من</small><b>${egp(t.p3)}</b></span><span class="btn btn-y btn-sm">احجز</span></div></div>
  </article>`;
const renderTrips = () => {
  $('#tripChips').innerHTML = CATS.map(([v, n]) => `<button class="chip ${tripFilter.cat === v ? 'is-on' : ''}" data-tcat="${v}">${n}</button>`).join('') + (tripFilter.dest ? `<button class="chip chip-x" data-tdest-clear>${tripFilter.dest} <svg class="ic"><use href="#i-x"/></svg></button>` : '');
  const list = D.trips.filter(t => t.cat !== 'abroad' && (!tripFilter.cat || t.cat === tripFilter.cat) && (!tripFilter.dest || t.dest.includes(tripFilter.dest) || tripFilter.dest.includes(t.dest)));
  $('#tripGrid').innerHTML = list.map(tripCard).join(''); $('#tripEmpty').hidden = !!list.length;
};
$('#abGrid').innerHTML = D.trips.filter(t => t.cat === 'abroad').map(tripCard).join('');

/* ---------- umrah + hajj ---------- */
let umFilter = '';
const renderUmrah = () => {
  $('#umGrid').innerHTML = D.umrah.filter(u => !umFilter || u.lvl === umFilter).map(u => `
    <article class="uc"><div class="uc-img"><img src="${IMG(u.img, 600)}" alt="" loading="lazy"><span class="lvl">${u.lvl}</span>${u.hot ? '<span class="hot">الأكتر طلبًا</span>' : ''}</div>
      <div class="uc-b"><h3>${u.t}</h3><p><svg class="ic"><use href="#i-hotel"/></svg>${u.stay}</p><p><svg class="ic"><use href="#${u.lvl.includes('بري') ? 'i-bus' : 'i-plane'}"/></svg>${u.fly}</p>
        <table class="rooms"><tr><th>رباعي</th><th>ثلاثي</th><th>ثنائي</th></tr><tr><td>${egp(u.p4)}</td><td>${egp(u.p3)}</td><td>${egp(u.p2)}</td></tr></table>
        <button class="btn btn-y btn-full" data-umrah="${u.id}">احجز البرنامج</button></div></article>`).join('') || '<p class="empty">مفيش برامج بالاختيار ده.</p>';
};
$('#hajjRows').innerHTML = D.hajj.map(([n, p]) => `<tr><td>${n}</td><td>${egp(p)}</td></tr>`).join('');
$('#hajjForm').onsubmit = e => {
  e.preventDefault(); const o = $('#hOut'), n = $('#hName').value.trim(), ph = $('#hPhone').value.replace(/\D/g, '');
  const err = n.length < 3 ? 'اكتب الاسم بالكامل' : !/^01[0125]\d{8}$/.test(ph) ? 'رقم الموبايل لازم 11 رقم ويبدأ بـ 01' : '';
  o.className = 'msg ' + (err ? 'is-err' : 'is-ok'); o.textContent = err || `تمام يا ${n.split(' ')[0]}، سجّلناك. هنكلمك أول ما يفتح التسجيل لموسم 1449هـ.`; if (!err) e.target.reset();
};

/* ---------- sheet ---------- */
const sheet = $('#sheet'), scrim = $('#scrim'); let lastFocus;
const open = (html, wide) => { lastFocus = lastFocus || document.activeElement; sheet.innerHTML = html; sheet.classList.toggle('wide', !!wide); sheet.classList.add('is-open'); scrim.classList.add('is-open'); document.body.classList.add('lock'); sheet.scrollTop = 0; setTimeout(() => sheet.querySelector('button,input,select')?.focus(), 50); };
const close = () => { sheet.classList.remove('is-open'); scrim.classList.remove('is-open'); document.body.classList.remove('lock'); lastFocus?.focus?.(); lastFocus = null; };
scrim.onclick = close; document.addEventListener('keydown', e => e.key === 'Escape' && close());
const head = (t, s = '', back) => `<div class="sh-h">${back ? `<button class="xbtn" data-back="${back}" aria-label="رجوع"><svg class="ic" style="transform:scaleX(-1)"><use href="#i-arrow"/></svg></button>` : ''}<div><h3>${t}</h3>${s ? `<small>${s}</small>` : ''}</div><button class="xbtn" data-close aria-label="إغلاق"><svg class="ic"><use href="#i-x"/></svg></button></div>`;

/* ---------- bus search + seats ---------- */
let bus = null; // current bus booking draft
const tripsFor = (from, to, date) => {
  const city = from === 'cai' ? to : to === 'cai' ? from : null; if (!city || from === to) return null;
  const [hrs, prices, times] = D.routes[city];
  const now = new Date(), isToday = date === todayISO();
  const out = [];
  times.forEach(tm => D.classes.forEach(c => {
    if (!prices[c.id]) return;
    if (isToday) { const [h, m] = tm.split(':').map(Number); if (h * 60 + m < now.getHours() * 60 + now.getMinutes() + 60) return; }
    const r = rng(`${from}${to}${date}${tm}${c.id}`); const taken = new Set();
    const fill = .35 + r() * .5; for (let s = 1; s <= c.seats; s++) if (r() < fill) taken.add(s);
    const extra = [...bookings.filter(b => b.kind === 'bus' && b.key === `${from}|${to}|${date}|${tm}|${c.id}`).flatMap(b => b.seats)]; extra.forEach(s => taken.add(s));
    out.push({tm, c, price: prices[c.id], hrs, taken, key: `${from}|${to}|${date}|${tm}|${c.id}`});
  }));
  return out;
};
const openBusResults = (from, to, date, pax) => {
  if (!date) { toast('اختار تاريخ السفر'); return; }
  const list = tripsFor(from, to, date);
  const title = `${D.cities[from].n} ← ${D.cities[to].n}`;
  if (!list) { open(head(title, fdate(date)) + `<div class="sh-body"><div class="blank"><svg class="ic"><use href="#i-bus"/></svg><b>${from === to ? 'اختار مدينتين مختلفتين' : 'الخط ده مش متاح'}</b><p class="dim">حاليًا خطوطنا كلها من القاهرة وإليها. لو رايح بين محافظتين تانيين كلّمنا ونظبطلك.</p></div></div>`); return; }
  bus = {from, to, date, pax};
  open(head(title, `${fdate(date)} · ${pax} ${pax > 1 ? 'ركاب' : 'راكب'}`) + `<div class="sh-body">
    <div class="days-strip">${[-1, 0, 1, 2].map(o => { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + o); const iso = d.toISOString().slice(0, 10); return iso < todayISO() ? '' : `<button class="${o === 0 ? 'is-on' : ''}" data-redate="${iso}">${fdate(iso)}</button>`; }).join('')}</div>
    ${list.length ? list.map((t, i) => { const left = t.c.seats - t.taken.size, a = addH(t.tm, t.hrs); return `
      <div class="bres ${left < pax ? 'full' : ''}"><div class="br-t"><b>${t12(t.tm)}</b><span class="line"><i></i><small>${t.hrs} ساعة</small><i></i></span><b>${t12(a.hm)}${a.next ? '<sup>+1</sup>' : ''}</b></div>
        <div class="br-m"><span class="cls cls-${t.c.id}">${t.c.n}</span><small>${t.c.d}</small><small class="${left < 8 ? 'red' : 'dim'}">${left ? `فاضل ${left} كرسي` : 'كامل العدد'}</small></div>
        <div class="br-p"><b>${egp(t.price)}</b><small>للكرسي</small><button class="btn btn-y btn-sm" data-pick="${i}" ${left < pax ? 'disabled' : ''}>اختار الكراسي</button></div></div>`; }).join('')
      : '<div class="blank"><b>مفيش رحلات فاضلة في اليوم ده</b><p class="dim">جرّب يوم تاني من فوق.</p></div>'}
  </div>`, true);
  bus.list = list;
};
const seatMap = t => {
  const vip = t.c.layout === '2+1'; const n = t.c.seats; const rows = [];
  let s = 1;
  if (vip) { while (s <= n) { rows.push([s, s + 1, null, s + 2]); s += 3; } }
  else { const lastRow = 5, normal = n - lastRow; while (s <= normal) { rows.push([s, s + 1, null, s + 2, s + 3]); s += 4; } rows.push([s, s + 1, s + 2, s + 3, s + 4]); }
  return `<div class="coach ${vip ? 'vip' : ''}"><div class="front"><span class="drv"><svg class="ic"><use href="#i-wheel"/></svg>السواق</span><span class="door">الباب</span></div>
    ${rows.map(r => `<div class="srow">${r.map(x => x === null ? '<span class="aisle"></span>' : x > n ? '<span class="aisle"></span>' : `<button class="seat ${t.taken.has(x) ? 'taken' : ''} ${bus.seats.includes(x) ? 'sel' : ''}" data-seat="${x}" ${t.taken.has(x) ? 'disabled aria-label="كرسي ' + x + ' محجوز"' : `aria-label="كرسي ${x}" aria-pressed="${bus.seats.includes(x)}"`}>${x}</button>`).join('')}</div>`).join('')}</div>`;
};
const openSeats = i => {
  const t = bus.list[i]; bus.trip = t; bus.seats = bus.seats && bus.key === t.key ? bus.seats : []; bus.key = t.key;
  const draw = () => {
    open(head('اختار كراسيك', `${t12(t.tm)} · ${t.c.n} · ${D.cities[bus.from].n} ← ${D.cities[bus.to].n}`, 'results') + `<div class="sh-body seats-body">
      <div class="legend"><span><i class="seat"></i>فاضي</span><span><i class="seat sel"></i>اختيارك</span><span><i class="seat taken"></i>محجوز</span></div>
      ${seatMap(t)}
      <p class="dim sm center">اختار ${bus.pax} ${bus.pax > 1 ? 'كراسي' : 'كرسي'} · الكراسي جنب الشباك بالأرقام الطرفية</p></div>
      <div class="sh-foot"><div class="tot"><span>${bus.seats.length ? 'كراسي: ' + bus.seats.sort((a, b) => a - b).join('، ') : 'لسه ما اخترتش'}</span><b>${egp(t.price * bus.seats.length)}</b></div>
      <button class="btn btn-y btn-full" id="toPax" ${bus.seats.length !== bus.pax ? 'disabled' : ''}>كمّل لبيانات الركاب</button></div>`, true);
    $$('.seat[data-seat]', sheet).forEach(b => b.onclick = () => {
      const x = +b.dataset.seat, k = bus.seats.indexOf(x);
      if (k > -1) bus.seats.splice(k, 1); else if (bus.seats.length < bus.pax) bus.seats.push(x); else { bus.seats.shift(); bus.seats.push(x); }
      draw(); sheet.querySelector(`[data-seat="${x}"]`)?.focus();
    });
    $('#toPax').onclick = openPax;
  };
  draw();
};
const openPax = () => {
  const t = bus.trip, prof = store.get('profile', {}), stops = D.cities[bus.from].stops;
  const total = t.price * bus.pax, fee = 10 * bus.pax;
  open(head('بيانات الركاب', `${bus.pax} ${bus.pax > 1 ? 'ركاب' : 'راكب'} · كراسي ${bus.seats.join('، ')}`, 'seats') + `<form class="sh-body" id="paxForm" novalidate>
    ${bus.seats.map((s, k) => `<label class="fl"><span>اسم الراكب على كرسي ${s} *</span><input class="pname" value="${k === 0 ? esc(prof.name || '') : ''}" autocomplete="${k === 0 ? 'name' : 'off'}"></label>`).join('')}
    <div class="row2"><label class="fl"><span>رقم الموبايل *</span><input id="pPhone" type="tel" dir="ltr" value="${esc(prof.phone || '')}" placeholder="01xxxxxxxxx" autocomplete="tel"></label>
    <label class="fl"><span>هتركب منين؟ *</span><select id="pStop">${stops.map(s => `<option>${s}</option>`).join('')}</select></label></div>
    <h4>الدفع</h4>
    <div class="pays"><label class="pay"><input type="radio" name="pay" value="fawry" checked><span><b>ادفع في أي فرع أو فوري</b><small>الحجز بيتثبت 3 ساعات لحد ما تدفع</small></span></label>
      <label class="pay"><input type="radio" name="pay" value="card"><span><b>كارت فيزا / ميزة</b><small>مش متاح في النسخة التجريبية</small></span></label></div>
    <p class="demo" id="pNote" hidden>الدفع بالكارت مقفول في النسخة التجريبية ومفيش أي بيانات بنكية بتتطلب. اختار "ادفع في فرع أو فوري".</p>
    <div class="sum"><div><span>${bus.pax} × ${egp(t.price)}</span><b>${egp(total)}</b></div><div><span>رسوم الحجز</span><b>${egp(fee)}</b></div><div class="grand"><span>الإجمالي</span><b>${egp(total + fee)}</b></div></div>
    <p class="msg" id="pOut" role="alert"></p></form>
    <div class="sh-foot"><button class="btn btn-y btn-full" form="paxForm" id="pBtn">أكّد الحجز · ${egp(total + fee)}</button></div>`, true);
  $('#paxForm').onchange = e => { if (e.target.name === 'pay') { $('#pNote').hidden = e.target.value !== 'card'; $('#pBtn').disabled = e.target.value === 'card'; } };
  $('#paxForm').onsubmit = e => {
    e.preventDefault(); const names = $$('.pname').map(i => i.value.trim()), ph = $('#pPhone').value.replace(/\D/g, ''), o = $('#pOut');
    const err = names.some(n => n.length < 3) ? 'اكتب اسم كل راكب بالكامل' : !/^01[0125]\d{8}$/.test(ph) ? 'رقم الموبايل لازم 11 رقم ويبدأ بـ 01' : '';
    if (err) { o.className = 'msg is-err'; o.textContent = err; return; }
    store.set('profile', {name: names[0], phone: ph});
    const a = addH(t.tm, t.hrs);
    const b = {kind: 'bus', code: 'GT' + String(Date.now()).slice(-7), at: Date.now(), key: t.key, from: D.cities[bus.from].n, to: D.cities[bus.to].n, date: bus.date, dep: t.tm, arr: a.hm, cls: t.c.n, seats: [...bus.seats], names, phone: ph, stop: $('#pStop').value, total: total + fee};
    bookings.unshift(b); store.set('bookings', bookings); badge(); bus.seats = []; openTicket(b.code, true);
  };
};

/* ---------- trip / umrah booking ---------- */
const openTripBook = (id, isUmrah) => {
  const t = isUmrah ? D.umrah.find(u => u.id === id) : D.trips.find(x => x.id === id); if (!t) return;
  const rooms = isUmrah ? [['p4', 'رباعي'], ['p3', 'ثلاثي'], ['p2', 'ثنائي']] : [['p2', 'دبل'], ['p3', 'تريبل'], ['p1', 'سنجل']];
  const dates = t.dates.filter(d => d >= todayISO()); const prof = store.get('profile', {});
  const st = {room: rooms[0][0], ad: isUmrah ? +$('#uPax').value || 2 : +$('#tPax').value || 2, ch: 0, date: dates[0]};
  open(`<div class="tb-img" style="--bg:url(${IMG(t.img, 1000)})"><button class="xbtn" data-close aria-label="إغلاق"><svg class="ic"><use href="#i-x"/></svg></button><div><span class="lvl">${isUmrah ? t.lvl : t.dest}</span><h3>${t.t}</h3></div></div>
    <form class="sh-body" id="tbForm" novalidate>
      ${isUmrah ? `<p class="inf"><svg class="ic"><use href="#i-hotel"/></svg>${t.stay}</p><p class="inf"><svg class="ic"><use href="#i-plane"/></svg>${t.fly}</p><p class="inf"><svg class="ic"><use href="#i-check"/></svg>شامل تأشيرة العمرة والتنقلات بين مكة والمدينة ومزارات</p>`
        : `<ul class="inc">${t.inc.map(x => `<li><svg class="ic"><use href="#i-check"/></svg>${x}</li>`).join('')}</ul>`}
      <h4>ميعاد السفر</h4>
      <div class="dchips">${dates.length ? dates.map((d, k) => `<label><input type="radio" name="date" value="${d}" ${k === 0 ? 'checked' : ''}><span>${fdate(d)}</span></label>`).join('') : '<p class="dim">المواعيد الحالية خلصت، كلّمنا للمواعيد الجاية.</p>'}</div>
      <h4>نوع الغرفة</h4>
      <div class="dchips">${rooms.map(([k, n], i) => `<label><input type="radio" name="room" value="${k}" ${i === 0 ? 'checked' : ''}><span>${n}<small>${egp(t[k])}</small></span></label>`).join('')}</div>
      <h4>الأفراد</h4>
      <div class="counters"><div><span>كبار</span><div class="qty"><button type="button" data-c="ad" data-d="-1" aria-label="أقل">−</button><b id="cAd">${st.ad}</b><button type="button" data-c="ad" data-d="1" aria-label="أكتر">+</button></div></div>
        <div><span>أطفال (6–11 سنة) <small>75% من السعر</small></span><div class="qty"><button type="button" data-c="ch" data-d="-1" aria-label="أقل">−</button><b id="cCh">0</b><button type="button" data-c="ch" data-d="1" aria-label="أكتر">+</button></div></div></div>
      <p class="dim sm">الأطفال أقل من 6 سنين مجانًا من غير سرير${isUmrah ? '، ماعدا تذكرة الطيران والتأشيرة' : ''}.</p>
      ${!isUmrah && t.cat !== 'abroad' ? `<label class="fl"><span>نقطة التجمّع</span><select id="tbStop">${D.cities.cai.stops.map(s => `<option>${s}</option>`).join('')}</select></label>` : ''}
      <h4>بيانات الحجز</h4>
      <div class="row2"><label class="fl"><span>الاسم بالكامل *</span><input id="tbName" value="${esc(prof.name || '')}" autocomplete="name"></label><label class="fl"><span>الموبايل *</span><input id="tbPhone" type="tel" dir="ltr" value="${esc(prof.phone || '')}" placeholder="01xxxxxxxxx" autocomplete="tel"></label></div>
      ${isUmrah || t.cat === 'abroad' ? '<p class="hint"><svg class="ic"><use href="#i-shield"/></svg>هنحتاج صورة الباسبور (ساري 6 شهور على الأقل) وصورتين خلفية بيضا بعد الحجز.</p>' : ''}
      <div class="sum" id="tbSum"></div><p class="msg" id="tbOut" role="alert"></p>
    </form>
    <div class="sh-foot"><button class="btn btn-y btn-full" form="tbForm" id="tbBtn" ${dates.length ? '' : 'disabled'}>احجز وادفع العربون</button></div>`, true);
  const calc = () => { const p = t[st.room]; const tot = p * st.ad + Math.round(p * .75) * st.ch; const dep = Math.round(tot * .25 / 10) * 10;
    $('#tbSum').innerHTML = `<div><span>${st.ad} كبار × ${egp(p)}</span><b>${egp(p * st.ad)}</b></div>${st.ch ? `<div><span>${st.ch} أطفال × ${egp(p * .75)}</span><b>${egp(Math.round(p * .75) * st.ch)}</b></div>` : ''}<div class="grand"><span>الإجمالي</span><b>${egp(tot)}</b></div><div class="ok"><span>عربون الحجز (25%)</span><b>${egp(dep)}</b></div>`;
    $('#tbBtn').textContent = `احجز وادفع عربون ${egp(dep)}`; return {tot, dep}; };
  $('#tbForm').onchange = e => { if (e.target.name === 'room') st.room = e.target.value; if (e.target.name === 'date') st.date = e.target.value; calc(); };
  $$('[data-c]', sheet).forEach(b => b.onclick = () => { const k = b.dataset.c; st[k] = Math.max(k === 'ad' ? 1 : 0, Math.min(8, st[k] + +b.dataset.d)); $('#cAd').textContent = st.ad; $('#cCh').textContent = st.ch; calc(); });
  calc();
  $('#tbForm').onsubmit = e => {
    e.preventDefault(); const n = $('#tbName').value.trim(), ph = $('#tbPhone').value.replace(/\D/g, ''), o = $('#tbOut');
    const err = n.length < 3 ? 'اكتب الاسم بالكامل' : !/^01[0125]\d{8}$/.test(ph) ? 'رقم الموبايل لازم 11 رقم ويبدأ بـ 01' : '';
    if (err) { o.className = 'msg is-err'; o.textContent = err; return; }
    store.set('profile', {name: n, phone: ph}); const {tot, dep} = calc();
    const b = {kind: isUmrah ? 'umrah' : 'trip', code: 'GT' + String(Date.now()).slice(-7), at: Date.now(), title: t.t, img: t.img, date: st.date, room: rooms.find(r => r[0] === st.room)[1], ad: st.ad, ch: st.ch, name: n, phone: ph, stop: $('#tbStop')?.value || '', total: tot, deposit: dep};
    bookings.unshift(b); store.set('bookings', bookings); badge(); openTicket(b.code, true);
  };
};

/* ---------- bookings ---------- */
const badge = () => { const n = bookings.length; $('#bkBadge').textContent = n; $('#bkBadge').classList.toggle('is-on', n > 0); };
const openTicket = (code, fresh) => {
  const b = bookings.find(x => x.code === code); if (!b) return;
  const deadline = new Date(b.at + (b.kind === 'bus' ? 3 : 48) * 3600e3);
  const dl = `${deadline.getDate()} ${AR_MON[deadline.getMonth()]} الساعة ${t12(deadline.toTimeString().slice(0, 5))}`;
  open(head(fresh ? 'تم الحجز 🎉' : 'تفاصيل الحجز', `رقم الحجز ${b.code}`) + `<div class="sh-body">
    <div class="ticket">
      ${b.kind === 'bus' ? `<div class="tk-r"><div><small>من</small><b>${b.from}</b><span>${t12(b.dep)}</span></div><svg class="ic"><use href="#i-bus"/></svg><div><small>إلى</small><b>${b.to}</b><span>${t12(b.arr)}</span></div></div>
        <div class="tk-g"><div><small>التاريخ</small><b>${fdate(b.date)}</b></div><div><small>الدرجة</small><b>${b.cls}</b></div><div><small>الكراسي</small><b>${b.seats.join('، ')}</b></div><div><small>الركوب من</small><b>${b.stop}</b></div></div>
        <div class="tk-n">${b.names.map((n, i) => `<span>كرسي ${b.seats[i]}: ${esc(n)}</span>`).join('')}</div>`
      : `<div class="tk-r"><div><small>${b.kind === 'umrah' ? 'برنامج' : 'رحلة'}</small><b>${b.title}</b></div></div>
        <div class="tk-g"><div><small>السفر</small><b>${fdate(b.date)}</b></div><div><small>الغرفة</small><b>${b.room}</b></div><div><small>الأفراد</small><b>${b.ad} كبار${b.ch ? ` + ${b.ch} أطفال` : ''}</b></div>${b.stop ? `<div><small>التجمّع</small><b>${b.stop}</b></div>` : ''}</div>`}
      <div class="tk-code"><span class="bars" aria-hidden="true"></span><b dir="ltr">${b.code}</b></div>
    </div>
    <div class="pay-box"><b>${b.kind === 'bus' ? `ادفع ${egp(b.total)}` : `ادفع العربون ${egp(b.deposit)} من إجمالي ${egp(b.total)}`}</b><span>في أي فرع لجو ترافل أو بكود فوري <b dir="ltr">${b.code.slice(2)}</b> قبل ${dl}، وبعدها الحجز بيتلغي تلقائي.</span></div>
    <p class="dim sm">نسخة تجريبية: الحجز ده محفوظ على جهازك بس ومش بيتبعت لأي حد.</p>
  </div><div class="sh-foot two"><button class="btn btn-line-d" data-open="bookings">كل حجوزاتي</button><a class="btn btn-y" href="#top" data-close>تمام</a></div>`, true);
};
const openBookings = () => {
  open(head('حجوزاتي') + (bookings.length ? `<div class="sh-body">${bookings.map(b => `<button class="bk" data-ticket="${b.code}"><span class="bk-ic"><svg class="ic"><use href="#${b.kind === 'bus' ? 'i-bus' : b.kind === 'umrah' ? 'i-kaaba' : 'i-palm'}"/></svg></span><span class="bk-m"><b>${b.kind === 'bus' ? `${b.from} ← ${b.to}` : b.title}</b><small>${fdate(b.date)}${b.kind === 'bus' ? ` · ${t12(b.dep)} · كراسي ${b.seats.join('، ')}` : ''}</small></span><span class="bk-p"><b>${egp(b.total)}</b><small class="pill">مستني الدفع</small></span></button>`).join('')}</div>`
    : `<div class="sh-body"><div class="blank"><svg class="ic"><use href="#i-ticket"/></svg><b>مفيش حجوزات لسه</b><p class="dim">احجز كرسي في أتوبيس أو رحلة وهتلاقيها هنا.</p><a href="#buses" class="btn btn-y" data-close>احجز أتوبيس</a></div></div>`));
};

/* ---------- clicks ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-close]')) { close(); return; }
  const r = t.closest('[data-route]'); if (r) { openBusResults('cai', r.dataset.route, $('#bDate').value, +$('#bPax').value); return; }
  const rd = t.closest('[data-redate]'); if (rd) { $('#bDate').value = rd.dataset.redate; openBusResults(bus.from, bus.to, rd.dataset.redate, bus.pax); return; }
  const pk = t.closest('[data-pick]'); if (pk) { openSeats(+pk.dataset.pick); return; }
  const bk = t.closest('[data-back]'); if (bk) { bk.dataset.back === 'results' ? openBusResults(bus.from, bus.to, bus.date, bus.pax) : openSeats(bus.list.indexOf(bus.trip)); return; }
  const um = t.closest('[data-umrah]'); if (um) { openTripBook(um.dataset.umrah, true); return; }
  const tr = t.closest('[data-trip]'); if (tr) { openTripBook(tr.dataset.trip); return; }
  const ds = t.closest('[data-dest]'); if (ds) { const n = ds.dataset.dest; if (n === 'دبي') { $('#abroad').scrollIntoView({behavior: 'smooth'}); return; } tripFilter = {cat: '', dest: n}; renderTrips(); $('#trips').scrollIntoView({behavior: 'smooth'}); return; }
  const tc = t.closest('[data-tcat]'); if (tc) { tripFilter.cat = tc.dataset.tcat; renderTrips(); return; }
  if (t.closest('[data-tdest-clear]')) { tripFilter.dest = ''; $('#tDest').value = ''; renderTrips(); return; }
  const tk = t.closest('[data-ticket]'); if (tk) { openTicket(tk.dataset.ticket); return; }
  if (t.closest('[data-open="bookings"]')) { setMenu(false); openBookings(); return; }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-trip]')) openTripBook(e.target.dataset.trip); });

/* ---------- menu, whatsapp, header ---------- */
$('#mnav').innerHTML = $('#nav').innerHTML + '<button data-open="bookings">حجوزاتي</button>';
const drawer = $('#drawer'), ovl = $('#ovl');
function setMenu(on) { drawer.classList.toggle('is-open', on); ovl.classList.toggle('is-open', on); drawer.setAttribute('aria-hidden', !on); }
$('#burger').onclick = () => setMenu(true); ovl.onclick = () => setMenu(false);
drawer.addEventListener('click', e => { if (e.target.closest('a,[data-close]')) setMenu(false); });
const wa = 'https://wa.me/201001234567?text=' + encodeURIComponent('أهلًا جو ترافل، عايز أستفسر عن رحلة');
$('#waBtn').href = wa; $('#waFloat').href = wa; $('#waBtn').target = $('#waFloat').target = '_blank'; $('#waBtn').rel = $('#waFloat').rel = 'noopener';
addEventListener('scroll', () => $('#hd').classList.toggle('is-stuck', scrollY > 30), {passive: true});
$('#yr').textContent = new Date().getFullYear();

renderTrips(); renderUmrah(); hydrate(); badge();
}
