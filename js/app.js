const uid = (p) => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const DB_KEY = 'CABS_DATA_V3', SESS_KEY = 'CABS_SESSION';
const hashPw = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return 'h_' + (h >>> 0).toString(16).padStart(8, '0'); };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const badge = (st) => `<span class="badge badge-${esc(st)}">${esc(st)}</span>`;
const byId = (arr, id) => arr.find(x => x.id === id);
const opts = (arr, lbl, all, selId) => (all ? `<option value="all">${all}</option>` : '') + arr.map(x => `<option value="${x.id}" ${x.id === selId ? 'selected' : ''}>${esc(x[lbl])}</option>`).join('');
const row = (c) => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`;
const tbl = (h, r) => `<div class="table-wrap"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.join('')}</tbody></table></div>`;
const btn = (c, a, t) => `<button type="button" class="btn btn-${c} btn-sm" ${a}>${t}</button>`;
const fld = (l, id, v = '', t = 'text', x = '') => `<div class="form-group"><label>${l}</label><input id="${id}" type="${t}" class="form-control" value="${esc(v)}" ${x}></div>`;
const txta = (l, id, v = '') => `<div class="form-group"><label>${l}</label><textarea id="${id}" class="form-control">${esc(v)}</textarea></div>`;
const isFuture = (d, t = '23:59') => new Date(`${d}T${t}:00`) > new Date();
const overlap = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
const dateStr = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const mkUser = (role, d) => ({ id: uid('usr'), role, passwordHash: '', createdAt: new Date().toISOString(), ...d, email: (d.email || '').trim().toLowerCase() });
const mkDoc = (d) => ({ active: true, workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], consultationHours: '09:00 - 17:00', ...mkUser('doctor', d), fee: +d.fee || 0, experienceYears: +d.experienceYears || 0, name: (d.name || '').trim(), bio: (d.bio || '').trim() });
const mkPat = (d) => ({ ...mkUser('patient', d), fullName: (d.fullName || '').trim(), phone: (d.phone || '').trim(), dateOfBirth: d.dateOfBirth || '' });

function seedDatabase() {
  const raw = JSON.parse($('#seed-data').textContent);
  const specialties = raw.specialties.map(([id, name, description]) => ({ id, name, description }));
  const doctors = raw.doctors.map(([id, name, email, specialtyId, experienceYears, fee, bio, consultationHours, active, pw]) =>
    mkDoc({ id, name, email, specialtyId, experienceYears, fee, bio, consultationHours, active, passwordHash: hashPw(pw) }));
  const patients = [...raw.patients, ...Array.from({ length: 20 }, (_, i) => [`pat_${i + 4}`, `Patient ${i + 4}`, `patient${i + 4}@test.com`, 'password123'])]
    .map(([id, fullName, email, pw], i) => mkPat({ id, fullName, email, passwordHash: hashPw(pw), phone: `+1 555-01${String(i + 1).padStart(2, '0')}`, dateOfBirth: `19${80 + (i % 20)}-0${(i % 9) + 1}-1${i % 9}` }));
  const administrators = raw.administrators.map(([id, name, email, pw]) => mkUser('admin', { id, name, email, passwordHash: hashPw(pw) }));
  const timeSlots = [], appointments = [];

  [-2, -1].forEach((off, i) => raw.past.forEach(([doctorId, startTime, endTime, sSt, patientId, aSt, notes], j) => {
    const d = dateStr(off), slotId = `sp_${i}_${j + 1}`;
    timeSlots.push({ id: slotId, doctorId, date: d, startTime, endTime, status: sSt });
    appointments.push({ id: `ap_${i}_${j}`, patientId, doctorId, slotId, date: d, startTime, endTime, status: i === 1 && j === 1 ? 'No-Show' : aSt, notes, createdAt: new Date().toISOString() });
  }));

  for (let day = 0; day < 14; day++) {
    const d = dateStr(day);
    doctors.filter(x => x.active).forEach((doc, di) => raw.times.forEach(([startTime, endTime], ti) => {
      const id = `s_${day}_${di}_${ti}`;
      let status = (ti === 4 && day % 2 === 0) ? 'Blocked' : 'Available';
      if ((doc.id === 'doc_sarah' && day === 0 && ti === 1) || (doc.id === 'doc_elena' && day === 2 && ti === 0)) {
        status = 'Booked';
        appointments.push({ id: `apt_seed_${day}_${di}`, patientId: 'pat_demo', doctorId: doc.id, slotId: id, date: d, startTime, endTime, status: 'Booked', notes: 'Scheduled consultation.', createdAt: new Date().toISOString() });
      }
      timeSlots.push({ id, doctorId: doc.id, date: d, startTime, endTime, status });
    }));
  }

  const db = { specialties, doctors, patients, administrators, timeSlots, appointments };
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  return db;
}

const DB = {
  get: () => {
    try {
      const d = JSON.parse(localStorage.getItem(DB_KEY) || 'null');
      if (d && d.administrators && d.doctors && d.patients && d.specialties && d.timeSlots && d.appointments) return d;
    } catch {}
    return seedDatabase();
  },
  save: (db) => localStorage.setItem(DB_KEY, JSON.stringify(db)),
  reset: () => seedDatabase(),
  findUser: (email) => {
    const e = (email || '').trim().toLowerCase(), db = DB.get();
    for (const [k, role] of [['administrators', 'admin'], ['doctors', 'doctor'], ['patients', 'patient']]) {
      const user = db[k].find(u => u.email.toLowerCase() === e);
      if (user) return { user, role };
    }
    return null;
  }
};

const toast = (msg, type = 'info') => {
  const el = Object.assign(document.createElement('div'), { className: `toast ${type}`, textContent: msg });
  $('#toast-box')?.appendChild(el); setTimeout(() => el.remove(), 3800);
};
let modalCb = null;
const openModal = (title, html, btnTxt = 'Confirm', cb = null) => {
  $('#modal-title').textContent = title; $('#modal-body').innerHTML = html;
  const b = $('#modal-confirm'); b.textContent = btnTxt; b.classList.toggle('hidden', !btnTxt);
  modalCb = cb; $('#cabs-modal').showModal();
};
$('#modal-confirm')?.addEventListener('click', () => { if (!modalCb || !modalCb()) $('#cabs-modal').close(); });

const Auth = {
  session: () => JSON.parse(sessionStorage.getItem(SESS_KEY) || 'null'),
  home: (r) => ({ patient: '#patient-dashboard', doctor: '#doctor-dashboard', admin: '#admin-dashboard' }[r] || '#home'),
  register({ fullName, email, phone, dateOfBirth, password }) {
    const e = (email || '').trim().toLowerCase();
    if (!fullName?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || !phone?.trim() || !dateOfBirth || (password || '').length < 6) return { ok: false, msg: 'Valid name, email, phone, DOB, and 6+ char password required.' };
    if (DB.findUser(e)) return { ok: false, msg: `Email "${e}" is already registered.` };
    const db = DB.get(); db.patients.push(mkPat({ fullName, email: e, phone, dateOfBirth, passwordHash: hashPw(password) })); DB.save(db);
    return { ok: true, msg: 'Registration saved! Please sign in.' };
  },
  login(email, password) {
    const f = DB.findUser(email);
    if (!f || f.user.passwordHash !== hashPw(password || '')) return { ok: false, msg: 'Invalid email or password.' };
    if (f.role === 'doctor' && !f.user.active) return { ok: false, msg: 'Doctor account is inactive.' };
    const sess = { userId: f.user.id, email: f.user.email, role: f.role, name: f.user.name || f.user.fullName };
    sessionStorage.setItem(SESS_KEY, JSON.stringify(sess));
    return { ok: true, sess };
  },
  logout() { sessionStorage.removeItem(SESS_KEY); location.hash = '#home'; }
};

const Service = {
  validateSlot(patientId, doctorId, slotId, excludeId = null) {
    const db = DB.get(), slot = byId(db.timeSlots, slotId);
    if (!slot || slot.doctorId !== doctorId) return { ok: false, msg: 'Invalid slot for chosen doctor.' };
    if (slot.status !== 'Available') return { ok: false, msg: `Slot is ${slot.status}.` };
    if (!isFuture(slot.date, slot.startTime)) return { ok: false, msg: 'Cannot book a past slot.' };
    const c = db.appointments.find(a => a.patientId === patientId && a.status === 'Booked' && a.date === slot.date && a.id !== excludeId && overlap(slot.startTime, slot.endTime, a.startTime, a.endTime));
    return c ? { ok: false, msg: `Schedule conflict on ${slot.date} (${c.startTime}-${c.endTime}).` } : { ok: true, slot };
  },
  book(patientId, doctorId, slotId, notes = '') {
    const ch = this.validateSlot(patientId, doctorId, slotId); if (!ch.ok) return ch;
    const db = DB.get(); if (!byId(db.doctors, doctorId)?.active) return { ok: false, msg: 'Doctor is inactive.' };
    byId(db.timeSlots, slotId).status = 'Booked';
    const apt = { id: uid('apt'), patientId, doctorId, slotId, date: ch.slot.date, startTime: ch.slot.startTime, endTime: ch.slot.endTime, status: 'Booked', notes: notes.trim(), createdAt: new Date().toISOString() };
    db.appointments.push(apt); DB.save(db); return { ok: true, msg: 'Appointment booked!', apt };
  },
  cancel(aptId) {
    const db = DB.get(), apt = byId(db.appointments, aptId);
    if (!apt || apt.status !== 'Booked' || !isFuture(apt.date, apt.startTime)) return { ok: false, msg: 'Only future Booked appointments can be cancelled.' };
    apt.status = 'Cancelled'; const s = byId(db.timeSlots, apt.slotId); if (s) s.status = 'Available';
    DB.save(db); return { ok: true, msg: 'Appointment cancelled.' };
  },
  reschedule(aptId, newSlotId) {
    const db = DB.get(), apt = byId(db.appointments, aptId), ns = byId(db.timeSlots, newSlotId);
    if (!apt || apt.status !== 'Booked' || !isFuture(apt.date, apt.startTime) || !ns) return { ok: false, msg: 'Cannot reschedule.' };
    const ch = this.validateSlot(apt.patientId, ns.doctorId, newSlotId, apt.id); if (!ch.ok) return { ok: false, msg: `Reschedule failed: ${ch.msg}` };
    const os = byId(db.timeSlots, apt.slotId); if (os) os.status = 'Available';
    ns.status = 'Booked'; Object.assign(apt, { doctorId: ns.doctorId, slotId: ns.id, date: ns.date, startTime: ns.startTime, endTime: ns.endTime });
    DB.save(db); return { ok: true, msg: `Rescheduled to ${ns.date} ${ns.startTime}.` };
  },
  setStatus(aptId, docId, status, notes = '') {
    const db = DB.get(), apt = byId(db.appointments, aptId);
    if (!apt || apt.doctorId !== docId || apt.status !== 'Booked') return { ok: false, msg: 'Cannot update.' };
    apt.status = status; if (notes.trim()) apt.notes = apt.notes ? `${apt.notes} | ${notes.trim()}` : notes.trim();
    DB.save(db); return { ok: true, msg: `Marked ${status}.` };
  },
  createSlot(docId, date, st, en) {
    if (!docId || !date || !st || !en || st >= en) return { ok: false, msg: 'Invalid slot time.' };
    const db = DB.get();
    if (db.timeSlots.some(s => s.doctorId === docId && s.date === date && overlap(st, en, s.startTime, s.endTime))) return { ok: false, msg: 'Overlaps with existing slot.' };
    db.timeSlots.push({ id: uid('slot'), doctorId: docId, date, startTime: st, endTime: en, status: 'Available' }); DB.save(db); return { ok: true, msg: 'Slot created.' };
  },
  toggleSlot(id) {
    const db = DB.get(), s = byId(db.timeSlots, id);
    if (!s || s.status === 'Booked') return { ok: false, msg: 'Cannot block a Booked slot.' };
    s.status = s.status === 'Available' ? 'Blocked' : 'Available'; DB.save(db); return { ok: true, msg: `Slot ${s.status}.` };
  },
  saveSpecialty(id, name, description) {
    const n = (name || '').trim(), db = DB.get();
    if (!n || db.specialties.some(s => s.id !== id && s.name.toLowerCase() === n.toLowerCase())) return { ok: false, msg: 'Name blank or duplicate.' };
    if (id) Object.assign(byId(db.specialties, id), { name: n, description: description.trim() });
    else db.specialties.push({ id: uid('spec'), name: n, description: description.trim() });
    DB.save(db); return { ok: true, msg: 'Specialty saved.' };
  },
  saveDoctor(id, data) {
    const db = DB.get(), e = (data.email || '').trim().toLowerCase(), ex = DB.findUser(e);
    if (!data.name?.trim() || !e || !data.specialtyId || (ex && ex.user.id !== id)) return { ok: false, msg: 'Invalid or duplicate doctor data.' };
    if (id) Object.assign(byId(db.doctors, id), { ...data, email: e, fee: +data.fee, experienceYears: +data.experienceYears });
    else db.doctors.push(mkDoc({ ...data, email: e, passwordHash: hashPw(data.password || 'doctor123') }));
    DB.save(db); return { ok: true, msg: 'Doctor saved.' };
  },
  toggleDoctor(id) {
    const db = DB.get(), d = byId(db.doctors, id); if (!d) return { ok: false, msg: 'Not found.' };
    d.active = !d.active; DB.save(db); return { ok: true, msg: `${d.name} ${d.active ? 'Active' : 'Inactive'}.` };
  }
};

function renderSlots(el, docId, date, mode, curId = null) {
  const slots = DB.get().timeSlots.filter(s => s.doctorId === docId && s.date === date).sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (!slots.length) return (el.innerHTML = `<p class="grid-full t-muted">No slots.</p>`);
  el.innerHTML = slots.map(s => {
    if (mode === 'manage') return `<button type="button" class="slot-btn ${s.status}" data-toggle-slot="${s.id}"><span>${s.startTime}-${s.endTime}</span>${badge(s.status)}</button>`;
    const cur = s.id === curId, past = !isFuture(s.date, s.startTime) && s.status === 'Available', ok = !cur && s.status === 'Available' && !past;
    return `<button type="button" class="slot-btn ${ok ? 'Available' : ''}" ${mode === 'resched' ? 'data-rs' : 'data-slot'}="${s.id}" ${ok ? '' : 'disabled'}><span>${mode === 'resched' ? s.startTime : `${s.startTime}-${s.endTime}`}</span>${badge(cur ? 'Current' : (past ? 'Past' : s.status))}</button>`;
  }).join('');
}

const ROUTES = {
  '#home': { pub: true, el: '#home', render: () => {} },
  '#login': { pub: true, el: '#login', render: () => { $('#t-auth-1').checked = true; $('#auth-err').classList.add('hidden'); } },
  '#register': { pub: true, el: '#login', render: () => { $('#t-auth-2').checked = true; $('#auth-err').classList.add('hidden'); } },
  '#doctors': { pub: true, el: '#doctors', render: () => {
    const db = DB.get(), sel = $('#doc-spec-filter');
    sel.innerHTML = opts(db.specialties, 'name', 'All Departments');
    const draw = () => {
      const q = $('#doc-search').value.trim().toLowerCase(), sp = sel.value;
      const docs = db.doctors.filter(d => d.active && (sp === 'all' || d.specialtyId === sp) && (!q || d.name.toLowerCase().includes(q) || d.bio.toLowerCase().includes(q)));
      $('#doctors-grid').innerHTML = docs.length ? docs.map(d => `<div class="card"><h3>${esc(d.name)}</h3><div class="t-spec">${esc(byId(db.specialties, d.specialtyId)?.name || '')}</div><p class="t-muted t-sm my-sm">${esc(d.bio)}</p><div class="row-between"><span>${d.experienceYears} yrs practice</span><strong>$${d.fee}</strong></div><div class="row-gap"><a href="#doctor-profile?id=${d.id}" class="btn btn-secondary btn-sm flex-1">Profile</a><a href="#book?doctorId=${d.id}" class="btn btn-primary btn-sm flex-1">Check Slots</a></div></div>`).join('') : `<div class="card grid-full t-center t-muted">No active doctors found.</div>`;
    };
    $('#doc-search').oninput = draw; sel.onchange = draw; draw();
  }},
  '#doctor-profile': { pub: true, el: '#doctor-profile', render: ({ id }) => {
    const db = DB.get(), d = id ? byId(db.doctors, id) : db.doctors.find(x => x.active);
    $('#doctor-profile-card').innerHTML = d ? `<h2>${esc(d.name)}</h2><p class="t-spec">${esc(byId(db.specialties, d.specialtyId)?.name || '')} · $${d.fee} visit fee · ${d.experienceYears} yrs</p><p class="my-md t-muted">Hours: ${esc(d.consultationHours)} | Days: ${d.workingDays.join(', ')}</p><p class="mb-lg">${esc(d.bio)}</p>${d.active ? `<a href="#book?doctorId=${d.id}" class="btn btn-primary">See Open Times</a>` : badge('Blocked')}` : `<p>Doctor not found.</p>`;
  }},
  '#patient-dashboard': { role: 'patient', el: '#patient-dashboard', render: () => {
    const sess = Auth.session(), db = DB.get(), mine = db.appointments.filter(a => a.patientId === sess.userId);
    const up = mine.filter(a => a.status === 'Booked' && isFuture(a.date, a.startTime)).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
    $('#pat-welcome').textContent = `Welcome back, ${sess.name}`;
    $('#pat-stats').innerHTML = [['Upcoming Visits', up.length], ['Past Visits', mine.length - up.length], ['Total Recorded', mine.length]].map(([l, v]) => `<div class="card"><div class="stat-lbl">${l}</div><div class="stat-val">${v}</div></div>`).join('');
    const n = up[0]; $('#pat-next-visit').innerHTML = n ? `<div class="card next-visit"><strong>Next Visit:</strong> ${esc(byId(db.doctors, n.doctorId)?.name)} · ${n.date} (${n.startTime}-${n.endTime}) ${badge(n.status)} <a href="#my-appointments" class="btn btn-outline btn-sm">Manage</a></div>` : `<div class="card">No upcoming visits. <a href="#doctors">Find a doctor</a>.</div>`;
  }},
  '#book': { role: 'patient', el: '#book', render: ({ doctorId }) => {
    const db = DB.get(), sel = $('#book-doc'), dateEl = $('#book-date'), grid = $('#book-slots');
    sel.innerHTML = opts(db.doctors.filter(d => d.active), 'name', '', doctorId);
    dateEl.min = dateStr(0); dateEl.max = dateStr(14); dateEl.value ||= dateStr(0);
    let chosen = null;
    const draw = () => { chosen = null; $('#book-summary').classList.add('hidden'); renderSlots(grid, sel.value, dateEl.value, 'book'); };
    grid.onclick = (e) => {
      const b = e.target.closest('[data-slot]:not(:disabled)'); if (!b) return;
      $$('.slot-btn', grid).forEach(x => x.classList.remove('selected')); b.classList.add('selected');
      chosen = byId(DB.get().timeSlots, b.dataset.slot);
      const doc = byId(DB.get().doctors, sel.value);
      $('#book-summary-info').innerHTML = `<strong>${esc(doc.name)}</strong> · ${chosen.date} · ${chosen.startTime}-${chosen.endTime} · <strong>$${doc.fee}</strong>`;
      $('#book-summary').classList.remove('hidden');
    };
    $('#btn-confirm-book').onclick = () => { if (!chosen) return; const r = Service.book(Auth.session().userId, sel.value, chosen.id, $('#book-notes').value); toast(r.msg, r.ok ? 'success' : 'error'); if (r.ok) location.hash = '#my-appointments'; else draw(); };
    sel.onchange = draw; dateEl.onchange = draw; draw();
  }},
  '#my-appointments': { role: 'patient', el: '#my-appointments', render: () => {
    $('#t-apt-1').checked = true;
    const db = DB.get(), all = db.appointments.filter(a => a.patientId === Auth.session().userId);
    const mk = (list, up) => list.length ? tbl(['Doctor', 'Department', 'Date', 'Time', 'Status', 'Notes', 'Actions'], list.map(a => {
      const d = byId(db.doctors, a.doctorId);
      return row([`<strong>${esc(d?.name)}</strong>`, esc(byId(db.specialties, d?.specialtyId)?.name), a.date, `${a.startTime}-${a.endTime}`, badge(a.status), esc(a.notes || '—'), up ? `${btn('outline', `data-resched="${a.id}"`, 'Reschedule')} ${btn('secondary', `data-cancel="${a.id}"`, 'Cancel')}` : '—']);
    })) : `<div class="card t-center t-muted">No appointments.</div>`;
    $('#my-apts-upcoming').innerHTML = mk(all.filter(a => a.status === 'Booked' && isFuture(a.date, a.startTime)), true);
    $('#my-apts-past').innerHTML = mk(all.filter(a => a.status !== 'Booked' || !isFuture(a.date, a.startTime)), false);
  }},
  '#doctor-dashboard': { role: 'doctor', el: '#doctor-dashboard', render: () => {
    const doc = byId(DB.get().doctors, Auth.session().userId), sd = $('#doc-sched-date'), sl = $('#doc-slot-date');
    $('#doc-portal-title').textContent = `${doc.name} — Schedule`; $('#doc-portal-sub').textContent = `Hours: ${doc.consultationHours}`;
    sd.value ||= dateStr(0); sl.value ||= dateStr(0);
    const draw = () => {
      const f = DB.get(), apts = f.appointments.filter(a => a.doctorId === doc.id && a.date === sd.value).sort((a, b) => a.startTime.localeCompare(b.startTime));
      $('#doc-sched-list').innerHTML = apts.length ? tbl(['Time', 'Patient', 'Notes', 'Status', 'Action'], apts.map(a => row([`<strong>${a.startTime}-${a.endTime}</strong>`, esc(byId(f.patients, a.patientId)?.fullName), esc(a.notes || '—'), badge(a.status), a.status === 'Booked' ? `${btn('outline', `data-visit="${a.id}|Completed"`, 'Completed')} ${btn('secondary', `data-visit="${a.id}|No-Show"`, 'No-Show')}` : 'Finalized']))) : `<div class="card">No appointments on ${sd.value}.</div>`;
      renderSlots($('#doc-slot-grid'), doc.id, sl.value, 'manage');
    };
    sd.onchange = draw; sl.onchange = draw; $('#doc-add-slot-btn').onclick = () => addSlotDlg(doc.id, sl.value, draw);
    window._redraw = draw; draw();
  }},
  '#admin-dashboard': { role: 'admin', el: '#admin-dashboard', render: () => {
    const db = DB.get();
    $('#adm-f-doc').innerHTML = opts(db.doctors, 'name', 'All');
    $('#adm-f-pat').innerHTML = opts(db.patients, 'fullName', 'All');
    $('#adm-s-doc').innerHTML = opts(db.doctors, 'name');
    $('#adm-s-date').value ||= dateStr(0);
    const draw = () => {
      const f = DB.get(), dt = $('#adm-f-date').value, dc = $('#adm-f-doc').value, pt = $('#adm-f-pat').value, st = $('#adm-f-st').value, q = $('#adm-pat-q').value.trim().toLowerCase();
      $('#adm-apt-tbl').innerHTML = tbl(['Date/Time', 'Patient', 'Doctor', 'Status', 'Action'], f.appointments.filter(a => (!dt || a.date === dt) && (dc === 'all' || a.doctorId === dc) && (pt === 'all' || a.patientId === pt) && (st === 'all' || a.status === st)).map(a => row([`${a.date} ${a.startTime}`, esc(byId(f.patients, a.patientId)?.fullName), esc(byId(f.doctors, a.doctorId)?.name), badge(a.status), a.status === 'Booked' ? btn('danger', `data-cancel="${a.id}"`, 'Cancel') : '—'])));
      $('#adm-doc-tbl').innerHTML = tbl(['Name', 'Department', 'Fee', 'Status', 'Actions'], f.doctors.map(d => row([`<strong>${esc(d.name)}</strong><br><small>${esc(d.email)}</small>`, esc(byId(f.specialties, d.specialtyId)?.name), `$${d.fee}`, badge(d.active ? 'Available' : 'Blocked'), `${btn('secondary', `data-edit-doc="${d.id}"`, 'Edit')} ${btn('outline', `data-toggle-doc="${d.id}"`, d.active ? 'Deactivate' : 'Reactivate')}`])));
      $('#adm-spec-tbl').innerHTML = tbl(['Department', 'Description', 'Action'], f.specialties.map(s => row([`<strong>${esc(s.name)}</strong>`, esc(s.description), btn('secondary', `data-edit-spec="${s.id}"`, 'Edit')])));
      renderSlots($('#adm-slot-grid'), $('#adm-s-doc').value, $('#adm-s-date').value, 'manage');
      $('#adm-pat-tbl').innerHTML = tbl(['Name', 'Email', 'Phone', 'DOB', 'History'], f.patients.filter(p => !q || p.fullName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || p.phone.includes(q)).map(p => row([`<strong>${esc(p.fullName)}</strong>`, esc(p.email), esc(p.phone), p.dateOfBirth, btn('secondary', `data-pat-rec="${p.id}"`, 'View')])));
    };
    ['#adm-f-date', '#adm-f-doc', '#adm-f-pat', '#adm-f-st', '#adm-s-doc', '#adm-s-date'].forEach(id => $(id).onchange = draw);
    $('#adm-pat-q').oninput = draw; $('#adm-add-slot-btn').onclick = () => addSlotDlg($('#adm-s-doc').value, $('#adm-s-date').value, draw);
    window._redraw = draw; draw();
  }}
};

function route() {
  const [hash, query] = (location.hash || '#home').split('?'), sess = Auth.session(), def = ROUTES[hash];
  if (!sess && (!def || !def.pub)) {
    if (hash === '#book' || hash === '#my-appointments' || hash === '#patient-dashboard') toast('Please sign in to reserve or manage a session.', 'warning');
    return (location.hash = '#login');
  }
  if (sess && (!def || (def.role && def.role !== sess.role) || hash === '#login' || hash === '#register')) return (location.hash = Auth.home(sess.role));
  if (sess) { document.body.dataset.role = sess.role; $('#user-pill').textContent = `${sess.role.toUpperCase()} · ${sess.name}`; }
  else { document.body.removeAttribute('data-role'); $('#user-pill').textContent = 'Guest'; }
  $$('.view').forEach(v => v.classList.remove('active')); $(def.el).classList.add('active');
  def.render(Object.fromEntries(new URLSearchParams(query || '')));
}

const addSlotDlg = (docId, date, cb) => openModal('Create Time Slot', `${fld('Date', 'm-s-d', date, 'date')}<div class="form-row">${fld('Start', 'm-s-st', '12:00', 'time')}${fld('End', 'm-s-en', '12:30', 'time')}</div>`, 'Create', () => {
  const r = Service.createSlot(docId, $('#m-s-d').value, $('#m-s-st').value, $('#m-s-en').value);
  toast(r.msg, r.ok ? 'success' : 'error'); if (r.ok && cb) cb(); return !r.ok;
});

document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.demo) { const [em, pw] = t.dataset.demo.split('|'); let r = Auth.login(em, pw); if (!r.ok) { DB.reset(); r = Auth.login(em, pw); } if (!r.ok) { $('#auth-err').textContent = r.msg; $('#auth-err').classList.remove('hidden'); return toast(r.msg, 'error'); } toast(`Signed in as ${r.sess.name}`, 'success'); location.hash = Auth.home(r.sess.role); }
  if (t.id === 'btn-logout') Auth.logout();
  if (t.id === 'btn-reset') openModal('Reset Demo Data', '<p>Reset all data back to initial demo seed?</p>', 'Reset', () => { DB.reset(); toast('Demo data reset.', 'success'); Auth.logout(); });
  if (t.dataset.cancel) openModal('Cancel Appointment', '<p>Cancel this appointment and free its time slot?</p>', 'Yes, Cancel', () => { const r = Service.cancel(t.dataset.cancel); toast(r.msg, r.ok ? 'success' : 'error'); route(); });
  if (t.dataset.resched) {
    const apt = byId(DB.get().appointments, t.dataset.resched); let picked = null;
    openModal('Reschedule', `${fld('New Date', 'm-r-d', apt.date, 'date', `min="${dateStr(0)}" max="${dateStr(14)}"`)}<div id="m-r-s" class="slot-grid"></div>`, 'Confirm', () => { if (!picked) return toast('Select a slot.', 'warning'), true; const r = Service.reschedule(apt.id, picked); toast(r.msg, r.ok ? 'success' : 'error'); if (r.ok) route(); return !r.ok; });
    const dEl = $('#m-r-d'), sEl = $('#m-r-s'), drawR = () => { picked = null; renderSlots(sEl, apt.doctorId, dEl.value, 'resched', apt.slotId); };
    dEl.onchange = drawR; sEl.onclick = (ev) => { const b = ev.target.closest('[data-rs]:not(:disabled)'); if (!b) return; $$('.slot-btn', sEl).forEach(x => x.classList.remove('selected')); b.classList.add('selected'); picked = b.dataset.rs; }; drawR();
  }
  if (t.dataset.visit) { const [id, st] = t.dataset.visit.split('|'); openModal(`Mark ${st}`, txta('Notes', 'm-vn'), 'Confirm', () => { const r = Service.setStatus(id, Auth.session().userId, st, $('#m-vn').value); toast(r.msg, r.ok ? 'success' : 'error'); window._redraw?.(); }); }
  if (t.dataset.toggleSlot) { const r = Service.toggleSlot(t.dataset.toggleSlot); toast(r.msg, r.ok ? 'success' : 'warning'); window._redraw?.(); }
  if ('editSpec' in t.dataset) { const s = byId(DB.get().specialties, t.dataset.editSpec); openModal(s ? 'Edit Department' : 'Add Department', fld('Name', 'm-sn', s?.name) + txta('Description', 'm-sd', s?.description), 'Save', () => { const r = Service.saveSpecialty(s?.id, $('#m-sn').value, $('#m-sd').value); toast(r.msg, r.ok ? 'success' : 'error'); if (r.ok) window._redraw?.(); return !r.ok; }); }
  if ('editDoc' in t.dataset) {
    const db = DB.get(), d = byId(db.doctors, t.dataset.editDoc);
    openModal(d ? 'Edit Doctor' : 'Add Doctor', `<div class="form-row">${fld('Name', 'm-dn', d?.name)}${fld('Email', 'm-de', d?.email, 'email')}</div><div class="form-row"><div class="form-group"><label>Department</label><select id="m-ds" class="form-control">${opts(db.specialties, 'name', '', d?.specialtyId)}</select></div>${fld('Fee ($)', 'm-df', d?.fee || 100, 'number')}</div><div class="form-row">${fld('Experience', 'm-dx', d?.experienceYears || 5, 'number')}${fld('Hours', 'm-dh', d?.consultationHours || '09:00 - 17:00')}</div>${txta('Bio', 'm-db', d?.bio)}`, 'Save', () => { const r = Service.saveDoctor(d?.id, { name: $('#m-dn').value, email: $('#m-de').value, specialtyId: $('#m-ds').value, fee: $('#m-df').value, experienceYears: $('#m-dx').value, consultationHours: $('#m-dh').value, bio: $('#m-db').value }); toast(r.msg, r.ok ? 'success' : 'error'); if (r.ok) window._redraw?.(); return !r.ok; });
  }
  if (t.dataset.toggleDoc) { const r = Service.toggleDoctor(t.dataset.toggleDoc); toast(r.msg, r.ok ? 'success' : 'error'); window._redraw?.(); }
  if (t.dataset.patRec) {
    const db = DB.get(), p = byId(db.patients, t.dataset.patRec), apts = db.appointments.filter(a => a.patientId === p.id);
    openModal(`Patient: ${p.fullName}`, `<p><strong>Email:</strong> ${esc(p.email)} | <strong>Phone:</strong> ${esc(p.phone)} | <strong>DOB:</strong> ${p.dateOfBirth}</p><hr class="my-md">${apts.length ? apts.map(a => `<p class="hist-item">${a.date} ${a.startTime} · ${esc(byId(db.doctors, a.doctorId)?.name)} · ${badge(a.status)}</p>`).join('') : '<p>No history.</p>'}`, '');
  }
});

$('#form-login')?.addEventListener('submit', (e) => { e.preventDefault(); const r = Auth.login($('#l-em').value, $('#l-pw').value); if (!r.ok) return ($('#auth-err').textContent = r.msg, $('#auth-err').classList.remove('hidden')); toast(`Welcome, ${r.sess.name}!`, 'success'); location.hash = Auth.home(r.sess.role); });
$('#form-reg')?.addEventListener('submit', (e) => { e.preventDefault(); const r = Auth.register({ fullName: $('#r-nm').value, email: $('#r-em').value, phone: $('#r-ph').value, dateOfBirth: $('#r-db').value, password: $('#r-pw').value }); if (!r.ok) return ($('#auth-err').textContent = r.msg, $('#auth-err').classList.remove('hidden')); $('#auth-err').classList.add('hidden'); $('#t-auth-1').checked = true; toast(r.msg, 'success'); location.hash = '#login'; });

DB.get();
['hashchange', 'pageshow', 'popstate'].forEach(ev => window.addEventListener(ev, route));
route();
