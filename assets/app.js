/* LIT Registry website. All figures are computed in the browser from data/data.js (= master_dataset.json). */
(function () {
  'use strict';
  var RAW = window.LIT_DATA;
  var LS_KEY = 'lit_registry_local_students_v1';
  var DEAN = 1.75;
  var memLocal = [];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(s) { if (!s) return ''; var p = s.slice(0, 10).split('-'); return +p[2] + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0]; }
  function fmtDT(s) { return s ? fmtDate(s) + ', ' + s.slice(11, 16) : ''; }
  function fmtGWA(g) { return g == null || g === '' ? 'Not posted' : Number(g).toFixed(2); }
  function fullName(s) { return s.LastName + ', ' + s.FirstName + (s.MiddleName ? ' ' + s.MiddleName.charAt(0) + '.' : ''); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function nowStamp() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2) + ' ' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':00';
  }

  /* label table cells so wide tables can stack as records on phones (CSS only shows labels at small widths) */
  function stackify(root) {
    $$('table', root || document).forEach(function (t) {
      var heads = $$('thead th', t).map(function (th) { return th.textContent; });
      if (heads.length < 3) return;
      t.classList.add('stack');
      $$('tbody tr', t).forEach(function (tr) {
        $$('td', tr).forEach(function (td, i) { if (heads[i]) td.setAttribute('data-label', heads[i]); });
      });
    });
  }

  /* ---------- browser-only additions (never change the master dataset) ---------- */
  function getLocal() {
    try { var v = JSON.parse(localStorage.getItem(LS_KEY)); return Array.isArray(v) ? v : []; } catch (e) { return memLocal; }
  }
  function setLocal(a) {
    memLocal = a;
    try { localStorage.setItem(LS_KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
  }

  /* ---------- model ---------- */
  function buildModel() {
    var local = getLocal();
    var m = {};
    m.programs = RAW.programs; m.sections = RAW.sections; m.terms = RAW.terms;
    m.students = RAW.students.concat(local.map(function (x) { var s = Object.assign({}, x.student); s._local = true; return s; }));
    m.enrollments = RAW.enrollments.concat(local.map(function (x) { var e = Object.assign({}, x.enrollment); e._local = true; return e; }));
    m.log = RAW.activity_log.concat(local.map(function (x) { return x.log; })).sort(function (a, b) { return a.LoggedAt < b.LoggedAt ? 1 : -1; });
    m.localCount = local.length;
    m.cur = m.terms.filter(function (t) { return t.IsCurrent === 'Yes'; })[0];
    m.prog = {}; m.programs.forEach(function (p) { m.prog[p.ProgramID] = p; });
    m.sec = {}; m.sections.forEach(function (s) { m.sec[s.SectionID] = s; });
    m.term = {}; m.terms.forEach(function (t) { m.term[t.TermID] = t; });
    m.rows = m.students.map(function (s) {
      var hist = m.enrollments.filter(function (e) { return e.StudentID === s.StudentID; })
        .sort(function (a, b) { return a.DateEnrolled < b.DateEnrolled ? 1 : -1; });
      var ce = hist.filter(function (e) { return e.TermID === m.cur.TermID; })[0] || null;
      return { s: s, prog: m.prog[s.ProgramID], ce: ce, sec: ce ? m.sec[ce.SectionID] : null, hist: hist,
        standing: ce ? ce.EnrollmentStatus : 'Not enrolled',
        gwa: ce && ce.EnrollmentStatus === 'Enrolled' && ce.GWA != null ? Number(ce.GWA) : null };
    });
    m.byId = {}; m.rows.forEach(function (r) { m.byId[r.s.StudentID] = r; });
    m.enrolled = m.rows.filter(function (r) { return r.standing === 'Enrolled'; });
    m.dean = m.enrolled.filter(function (r) { return r.gwa != null && r.gwa <= DEAN; }).sort(function (a, b) { return a.gwa - b.gwa; });
    return m;
  }
  var M = buildModel();

  /* ---------- shared chrome ---------- */
  var NAV = [['index.html', 'Overview', 'home'], ['students.html', 'Students', 'students'], ['programs.html', 'Programs', 'programs'],
    ['register.html', 'Register', 'register'], ['contact.html', 'Contact', 'contact'], ['about.html', 'About', 'about']];
  function chrome() {
    var page = document.body.getAttribute('data-page');
    var cur = page === 'student' ? 'students' : page;
    var cy = M.cur ? M.cur.AcademicYear.replace('-', '\u2013') + ' \u00B7 ' + M.cur.Semester : '';
    var h = '<a class="skip" href="#main">Skip to content</a><header class="top"><div class="util"><div class="wrap"><span>Office of the Registrar</span><span>' + esc(cy) + '</span></div></div>' +
      '<div class="mast"><div class="wrap"><a class="brand" href="index.html"><img src="assets/img/lit-logo.svg" alt="" width="52" height="52"><span class="bn"><small>Luntian Institute of Technology</small><b>LIT Registry</b></span></a></div></div></header>' +
      '<div class="navbar"><nav aria-label="Main"><ul>';
    NAV.forEach(function (n) { h += '<li><a href="' + n[0] + '"' + (n[2] === cur ? ' aria-current="page"' : '') + '>' + n[1] + '</a></li>'; });
    h += '</ul></nav></div>';
    document.body.insertAdjacentHTML('afterbegin', h);
    if (!$('link[rel=icon]')) document.head.insertAdjacentHTML('beforeend', '<link rel="icon" type="image/svg+xml" href="assets/img/favicon.svg">');
    var f = '<footer><div class="wrap fgrid"><div><p class="fb">LIT Registry</p><p>Luntian Institute of Technology (fictional institution). Student Information Management System.</p></div>' +
      '<div><h2 class="fh">Pages</h2><ul class="fl">';
    NAV.forEach(function (n) { f += '<li><a href="' + n[0] + '">' + n[1] + '</a></li>'; });
    f += '</ul></div><div><h2 class="fh">About the data</h2><p>CC 111 Final Project, Group 1, Section 1A. Data as of ' + fmtDate(RAW.meta.as_of) + '. All students, contacts and records are fictional.</p></div></div></footer>';
    document.body.insertAdjacentHTML('beforeend', f);
    var main = $('main'); if (main) main.id = 'main';
  }
  function localBanner(container) {
    if (!M.localCount) return;
    container.insertAdjacentHTML('afterbegin', '<p class="note info" role="status">' + M.localCount + ' student' + (M.localCount > 1 ? 's' : '') +
      ' added in this browser ' + (M.localCount > 1 ? 'are' : 'is') + ' included in the figures on this page. The master dataset is unchanged. <a href="register.html#local">Review or remove them</a>.</p>');
  }

  /* ---------- small components ---------- */
  function tag(status) {
    var c = { 'Active': 'ok', 'Enrolled': 'ok', 'Completed': 'done', 'Graduated': 'done', 'On Leave': 'neutral', 'Not enrolled': 'neutral', 'Withdrawn': 'bad', 'Dropped': 'bad' }[status] || 'neutral';
    return '<span class="tag ' + c + '">' + esc(status) + '</span>';
  }
  function initials(s) { return (s.FirstName.charAt(0) + s.LastName.charAt(0)).toUpperCase(); }
  function link(r) { return '<a href="student.html?id=' + encodeURIComponent(r.s.StudentID) + '">' + esc(fullName(r.s)) + '</a>'; }
  function fix2(x) { return (Math.round((x + 1e-9) * 100) / 100).toFixed(2); } // half-up, so 2.215 shows 2.22 as Excel does
  function avg(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }

  /* ---------- OVERVIEW ---------- */
  function pageOverview() {
    var total = M.rows.length;
    var cnt = function (st) { return M.rows.filter(function (r) { return r.standing === st; }).length; };
    var enrolled = cnt('Enrolled'), dropped = cnt('Dropped'), away = cnt('Not enrolled');
    var ay = M.cur.AcademicYear.replace('-', '\u2013');
    $('#term-title').innerHTML = 'AY ' + esc(ay) + '<br><em>' + esc(M.cur.Semester) + '</em>';
    $('#term-sentence').innerHTML = enrolled + ' of ' + total + ' registered students are enrolled this term. ' + dropped + ' dropped their enrollment and ' + away + ' ' + (away === 1 ? 'is' : 'are') + ' not enrolled (on leave).';
    localBanner($('#local-banner'));
    var gwAll = M.enrolled.filter(function (r) { return r.gwa != null; }).map(function (r) { return r.gwa; });
    $('#kpis').innerHTML =
      '<div class="kpi"><b>' + total + '</b><span class="k">Registered students</span><small>' + M.rows.filter(function (r) { return r.s.StudentStatus === 'Active'; }).length + ' with Active status</small></div>' +
      '<div class="kpi"><b>' + enrolled + '</b><span class="k">Enrolled this term</span><small>' + dropped + ' dropped, ' + away + ' not enrolled</small></div>' +
      '<div class="kpi"><b>' + (gwAll.length ? fix2(avg(gwAll)) : 'n/a') + '</b><span class="k">Average GWA</span><small>Enrolled students, 1.00 is best</small></div>' +
      '<div class="kpi gold"><b>' + M.dean.length + '</b><span class="k">Dean\'s List</span><small>GWA of ' + DEAN.toFixed(2) + ' or better</small></div>';

    // unit chart
    var order = { 'Enrolled': 0, 'Dropped': 1, 'Not enrolled': 2 };
    var h = '';
    M.programs.forEach(function (p) {
      var rs = M.rows.filter(function (r) { return r.s.ProgramID === p.ProgramID; })
        .sort(function (a, b) { return (order[a.standing] - order[b.standing]) || ((a.gwa == null ? 9 : a.gwa) - (b.gwa == null ? 9 : b.gwa)); });
      var en = rs.filter(function (r) { return r.standing === 'Enrolled'; }).length;
      h += '<div><h3>' + esc(p.ProgramCode) + '</h3><div class="n"><b>' + en + '</b> enrolled of ' + rs.length + ' registered</div><div class="cells">';
      rs.forEach(function (r) {
        var cls = r.standing === 'Enrolled' ? (r.gwa != null && r.gwa <= DEAN ? 'dean' : '') : (r.standing === 'Dropped' ? 'dropped' : 'away');
        h += '<a class="cell ' + cls + '" href="student.html?id=' + encodeURIComponent(r.s.StudentID) + '" title="' + esc(fullName(r.s)) + ', ' + r.standing + '" aria-label="' + esc(fullName(r.s) + ', ' + r.standing + (cls === 'dean' ? ", Dean's List" : '')) + '">' + esc(initials(r.s)) + '</a>';
      });
      h += '</div></div>';
    });
    $('#units').innerHTML = h;

    // enrollment by section
    var max = 0, rowsS = M.sections.map(function (s) {
      var n = M.enrolled.filter(function (r) { return r.sec && r.sec.SectionID === s.SectionID; }).length; if (n > max) max = n; return { s: s, n: n };
    });
    var b = '', lastP = '';
    rowsS.forEach(function (x) {
      if (x.s.ProgramID !== lastP) { if (lastP) b += '</div></div>'; lastP = x.s.ProgramID; b += '<div class="pg"><div class="grp">' + esc(M.prog[lastP].ProgramName) + '</div><div class="cols">'; }
      b += '<div class="bar"><b>' + x.n + '</b><div class="track" role="img" aria-label="' + x.n + ' enrolled"><div class="fill" style="height:' + (max ? x.n / max * 100 : 0) + '%"></div></div><span>' + esc(x.s.SectionCode) + '</span></div>';
    });
    b += '</div></div>';
    $('#by-section').innerHTML = b;

    // GWA range chart (SVG)
    var W = 640, L = 70, R = 20, rowH = 44, T = 28, H = T + rowH * M.programs.length + 30;
    var x = function (g) { return L + (g - 1) / 2 * (W - L - R); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-labelledby="gwa-t gwa-d"><title id="gwa-t">Average GWA by program</title><desc id="gwa-d">For each program, a dot shows the average GWA and a line shows the lowest to highest GWA among enrolled students. Lower is better. A vertical line marks the Dean\'s List cut-off of 1.75.</desc>';
    [1, 1.5, 2, 2.5, 3].forEach(function (g) {
      s += '<line x1="' + x(g) + '" x2="' + x(g) + '" y1="' + T - 8 + '" y2="' + (H - 26) + '" stroke="#C7BEA8"/><text x="' + x(g) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="#586376">' + g.toFixed(1) + '</text>';
    });
    s += '<line x1="' + x(DEAN) + '" x2="' + x(DEAN) + '" y1="' + (T - 14) + '" y2="' + (H - 26) + '" stroke="#A94D35" stroke-width="2" stroke-dasharray="5 4"/><text x="' + (x(DEAN) + 6) + '" y="' + (T - 14) + '" font-size="12" font-weight="700" fill="#8E3B26">Dean\'s List 1.75</text>';
    M.programs.forEach(function (p, i) {
      var g = M.enrolled.filter(function (r) { return r.s.ProgramID === p.ProgramID && r.gwa != null; }).map(function (r) { return r.gwa; });
      var y = T + i * rowH + 16;
      s += '<text x="0" y="' + (y + 4) + '" font-size="13" font-weight="700" fill="#14284B">' + esc(p.ProgramCode) + '</text>';
      if (g.length) {
        s += '<line x1="' + x(Math.min.apply(null, g)) + '" x2="' + x(Math.max.apply(null, g)) + '" y1="' + y + '" y2="' + y + '" stroke="#B8975A" stroke-width="6" opacity=".6"/>' +
          '<circle cx="' + x(avg(g)) + '" cy="' + y + '" r="8" fill="#14284B"/><text x="' + (x(avg(g)) + 13) + '" y="' + (y + 4) + '" font-size="12" font-weight="700" fill="#14284B" stroke="#FFFDF9" stroke-width="4" paint-order="stroke">' + fix2(avg(g)) + '</text>';
      }
    });
    $('#gwa-chart').innerHTML = s + '</svg>';

    // dean's list
    var d = '<table><caption>Current-term Enrolled students with GWA of 1.75 or better (assumed policy, see About).</caption><thead><tr><th>Student</th><th>Program and section</th><th class="num">GWA</th></tr></thead><tbody>';
    M.dean.forEach(function (r) { d += '<tr><td><span class="star"></span>' + link(r) + '<br><span class="sub">' + esc(r.s.StudentID) + '</span></td><td>' + esc(r.sec.SectionCode) + '</td><td class="num">' + fmtGWA(r.gwa) + '</td></tr>'; });
    $('#dean').innerHTML = d + '</tbody></table>';

    // recent updates
    var rec = M.rows.slice().sort(function (a, b) { return a.s.LastUpdated < b.s.LastUpdated ? 1 : -1; }).slice(0, 6);
    var t = '<table><caption>Six most recently updated student records.</caption><thead><tr><th>Student</th><th>Status</th><th>Updated</th></tr></thead><tbody>';
    rec.forEach(function (r) { t += '<tr><td>' + link(r) + '<br><span class="sub">' + esc(r.s.StudentID) + '</span></td><td>' + tag(r.s.StudentStatus) + '</td><td>' + fmtDT(r.s.LastUpdated) + '</td></tr>'; });
    $('#recent').innerHTML = t + '</tbody></table>';

    // activity log
    var l = '<table><caption>Sample activity entries for demonstration. Not produced by a running system.</caption><thead><tr><th>When</th><th>Action</th><th>Student</th><th>Role</th></tr></thead><tbody>';
    M.log.slice(0, 8).forEach(function (e) {
      var r = M.byId[e.StudentID];
      l += '<tr><td>' + fmtDT(e.LoggedAt) + '</td><td>' + esc(e.Action) + '</td><td>' + (r ? link(r) : '<span class="sub">System</span>') + '</td><td>' + esc(e.PerformedByRole) + '</td></tr>';
    });
    $('#activity').innerHTML = l + '</tbody></table>';

    // key figures list
    var gw = M.enrolled.filter(function (r) { return r.gwa != null; }).map(function (r) { return r.gwa; });
    $('#figures').innerHTML =
      '<tr><th scope="row">Registered students</th><td class="num">' + total + '</td></tr>' +
      '<tr><th scope="row">Active (student status)</th><td class="num">' + M.rows.filter(function (r) { return r.s.StudentStatus === 'Active'; }).length + '</td></tr>' +
      '<tr><th scope="row">Enrolled this term</th><td class="num">' + enrolled + '</td></tr>' +
      '<tr><th scope="row">Average GWA, enrolled</th><td class="num">' + (gw.length ? fix2(avg(gw)) : 'n/a') + '</td></tr>' +
      '<tr><th scope="row">Dean\'s List</th><td class="num">' + M.dean.length + '</td></tr>' +
      '<tr><th scope="row">Enrollment records, all terms</th><td class="num">' + M.enrollments.length + '</td></tr>';
    stackify($('#dean')); stackify($('#recent')); stackify($('#activity'));
  }

  /* ---------- DIRECTORY ---------- */
  function pageStudents() {
    localBanner($('#local-banner'));
    var f = { q: $('#q'), prog: $('#f-prog'), st: $('#f-status'), en: $('#f-enr'), yr: $('#f-year'), sort: $('#f-sort') };
    M.programs.forEach(function (p) { f.prog.insertAdjacentHTML('beforeend', '<option value="' + esc(p.ProgramCode) + '">' + esc(p.ProgramCode) + ', ' + esc(p.ProgramName) + '</option>'); });
    var qs = new URLSearchParams(location.search);
    if (qs.get('program')) f.prog.value = qs.get('program');
    if (qs.get('section')) f.q.value = qs.get('section');
    var cmp = {
      name: function (a, b) { return fullName(a.s).localeCompare(fullName(b.s)); },
      id: function (a, b) { return a.s.StudentID.localeCompare(b.s.StudentID); },
      gwa: function (a, b) { return (a.gwa == null ? 99 : a.gwa) - (b.gwa == null ? 99 : b.gwa); },
      updated: function (a, b) { return a.s.LastUpdated < b.s.LastUpdated ? 1 : -1; }
    };
    var shown = [];
    function render() {
      var q = f.q.value.trim().toLowerCase();
      shown = M.rows.filter(function (r) {
        if (f.prog.value && r.prog.ProgramCode !== f.prog.value) return false;
        if (f.st.value && r.s.StudentStatus !== f.st.value) return false;
        if (f.en.value && r.standing !== f.en.value) return false;
        if (f.yr.value && !(r.sec && String(r.sec.YearLevel) === f.yr.value)) return false;
        if (q) {
          var hay = (r.s.StudentID + ' ' + fullName(r.s) + ' ' + r.s.FirstName + ' ' + r.s.LastName + ' ' + r.s.Email + ' ' + (r.sec ? r.sec.SectionCode : '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      }).sort(cmp[f.sort.value]);
      $('#count').textContent = 'Showing ' + shown.length + ' of ' + M.rows.length + ' students';
      if (!shown.length) {
        $('#results').innerHTML = '<div class="empty"><strong>No students match these filters.</strong>Clear the search box or set a filter back to "All" to see more records.</div>';
        return;
      }
      var h = '<div class="tw"><table><caption class="sr">Student directory, one row per student, current term only</caption><thead><tr><th>Student ID</th><th>Name</th><th>Program</th><th>Section</th><th>Student status</th><th>This term</th><th class="num">GWA</th><th>Updated</th></tr></thead><tbody>';
      shown.forEach(function (r) {
        h += '<tr><td>' + esc(r.s.StudentID) + '</td><td>' + link(r) + (r.s._local ? ' <span class="tag neutral">Added here</span>' : '') + '</td><td>' + esc(r.prog.ProgramCode) + '</td><td>' + (r.sec ? esc(r.sec.SectionCode) : '<span class="sub">None</span>') +
          '</td><td>' + tag(r.s.StudentStatus) + '</td><td>' + tag(r.standing) + '</td><td class="num">' + (r.gwa != null ? r.gwa.toFixed(2) : '<span class="sub">n/a</span>') + '</td><td>' + fmtDate(r.s.LastUpdated) + '</td></tr>';
      });
      $('#results').innerHTML = h + '</tbody></table></div>';
      stackify($('#results'));
    }
    Object.keys(f).forEach(function (k) { f[k].addEventListener(f[k].tagName === 'INPUT' ? 'input' : 'change', render); });
    $('#reset').addEventListener('click', function () { f.q.value = ''; f.prog.value = ''; f.st.value = ''; f.en.value = ''; f.yr.value = ''; f.sort.value = 'name'; render(); f.q.focus(); });
    $('#export').addEventListener('click', function () {
      var csv = ['StudentID,LastName,FirstName,Program,Section,StudentStatus,CurrentTermStatus,GWA'];
      shown.forEach(function (r) {
        csv.push([r.s.StudentID, r.s.LastName, r.s.FirstName, r.prog.ProgramCode, r.sec ? r.sec.SectionCode : '', r.s.StudentStatus, r.standing, r.gwa != null ? r.gwa.toFixed(2) : '']
          .map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','));
      });
      var blob = new Blob([csv.join('\r\n')], { type: 'text/csv' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'lit_registry_directory.csv'; document.body.appendChild(a); a.click(); a.remove();
    });
    render();
  }

  /* ---------- PROFILE ---------- */
  function pageStudent() {
    var id = new URLSearchParams(location.search).get('id');
    var r = id && M.byId[id];
    var box = $('#profile');
    if (!r) {
      box.innerHTML = '<div class="empty"><strong>Student not found.</strong>No record has the ID "' + esc(id || '') + '". Return to the <a href="students.html">student directory</a> and choose a student from the list.</div>';
      return;
    }
    var s = r.s;
    document.title = fullName(s) + ' | LIT Registry';
    var h = '<header class="rec"><div><p class="kicker">Student record &middot; ' + esc(s.StudentID) + (s._local ? ', added in this browser' : '') + '</p><h1>' + esc(s.FirstName + ' ' + s.LastName) + '</h1>' +
      '<p class="chips">' + tag(s.StudentStatus) + ' ' + tag(r.standing) + ' <span class="sub-line">' + esc(r.prog.ProgramName) + (r.sec ? ', section ' + esc(r.sec.SectionCode) : '') + '</span></p></div><div class="mono" aria-hidden="true">' + esc(initials(s)) + '</div></header>';
    h += '<div class="rec-body"><section class="rec-side"><h2 class="mini">Personal details</h2><dl class="facts">' +
      fact('Full name', s.FirstName + ' ' + (s.MiddleName || '') + ' ' + s.LastName) + fact('Sex', s.Sex) + fact('Birth date', fmtDate(s.BirthDate)) + fact('Address', s.Address) +
      fact('Mobile', s.MobileNo) + fact('E-mail', s.Email) + fact('Guardian', s.GuardianName) + '<div><dt>Guardian contact</dt><dd><span id="gc" data-full="' + esc(s.GuardianContact) + '">' + esc(s.GuardianContact.slice(0, -4).replace(/\d/g, '\u2022') + s.GuardianContact.slice(-4)) + '</span> <button type="button" class="ghost sm" id="gc-btn" aria-pressed="false">Show</button></dd></div>' +
      fact('Registered', fmtDate(s.DateRegistered)) + fact('Last updated', fmtDT(s.LastUpdated)) + '</dl></section><div class="rec-main"><section><h2 class="mini">Enrollment history</h2><p class="sub">One enrollment per term. The current term is marked.</p>' +
      '<div class="tw"><table><caption class="sr">Enrollment records for ' + esc(fullName(s)) + '</caption><thead><tr><th>Record</th><th>Term</th><th>Section</th><th>Status</th><th class="num">Units</th><th class="num">GWA</th><th>Enrolled on</th></tr></thead><tbody>';
    if (!r.hist.length) h += '<tr><td colspan="7">No enrollment records.</td></tr>';
    r.hist.forEach(function (e) {
      var t = M.term[e.TermID];
      h += '<tr><td>' + esc(e.EnrollmentID) + '</td><td>' + esc(t.AcademicYear.replace('-', '\u2013') + ', ' + t.Semester) + (t.IsCurrent === 'Yes' ? ' <span class="tag ok">Current</span>' : '') + '</td><td>' + esc(M.sec[e.SectionID].SectionCode) + '</td><td>' + tag(e.EnrollmentStatus) + '</td><td class="num">' + e.UnitsEnrolled + '</td><td class="num">' + fmtGWA(e.GWA) + '</td><td>' + fmtDate(e.DateEnrolled) + '</td></tr>';
    });
    h += '</tbody></table></div>';
    if (r.standing === 'Not enrolled') h += '<p class="note" style="margin-top:16px">This student has no enrollment record for the current term (approved leave).</p>';
    h += '</section>';
    var lg = M.log.filter(function (e) { return e.StudentID === id; });
    h += '<section><h2 class="mini">Activity</h2><p class="sub">Sample log entries for this student.</p>';
    if (!lg.length) h += '<p class="sub">No logged activity for this student.</p>';
    else { h += '<div class="tw"><table><caption class="sr">Activity log</caption><thead><tr><th>When</th><th>Action</th><th>Role</th></tr></thead><tbody>'; lg.forEach(function (e) { h += '<tr><td>' + fmtDT(e.LoggedAt) + '</td><td>' + esc(e.Action) + '</td><td>' + esc(e.PerformedByRole) + '</td></tr>'; }); h += '</tbody></table></div>'; }
    h += '</section></div></div>';
    var all = M.rows.slice().sort(function (a, b) { return a.s.StudentID.localeCompare(b.s.StudentID); });
    var i = all.indexOf(r), pv = all[i - 1], nx = all[i + 1];
    h += '<div class="pager"><span class="pv">' + (pv ? '<a href="student.html?id=' + encodeURIComponent(pv.s.StudentID) + '">Previous: ' + esc(pv.s.StudentID) + '</a>' : '') + '</span><a href="students.html">Back to directory</a><span class="nx">' + (nx ? '<a href="student.html?id=' + encodeURIComponent(nx.s.StudentID) + '">Next: ' + esc(nx.s.StudentID) + '</a>' : '') + '</span></div>';
    box.innerHTML = h;
    stackify(box);
    var gb = $('#gc-btn');
    if (gb) gb.addEventListener('click', function () {
      var sp = $('#gc'), shown = gb.getAttribute('aria-pressed') === 'true', full = sp.getAttribute('data-full');
      sp.textContent = shown ? full.slice(0, -4).replace(/\d/g, '\u2022') + full.slice(-4) : full;
      gb.setAttribute('aria-pressed', shown ? 'false' : 'true'); gb.textContent = shown ? 'Show' : 'Hide';
    });
  }
  function fact(k, v) { return '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>'; }

  /* ---------- PROGRAMS ---------- */
  function pageProgramsPage() {
    localBanner($('#local-banner'));
    var h = '';
    M.programs.forEach(function (p) {
      var rs = M.rows.filter(function (r) { return r.s.ProgramID === p.ProgramID; });
      var en = rs.filter(function (r) { return r.standing === 'Enrolled'; });
      var g = en.filter(function (r) { return r.gwa != null; }).map(function (r) { return r.gwa; });
      h += '<section class="prog" id="prog-' + esc(p.ProgramCode) + '"><div class="prog-a"><h3><span class="code">' + esc(p.ProgramCode) + '</span><span class="pname">' + esc(p.ProgramName) + '</span></h3><p class="dept">' + esc(p.Department) + '</p>' +
        '<dl class="pstats"><div><dt>Registered</dt><dd>' + rs.length + '</dd></div><div><dt>Enrolled</dt><dd>' + en.length + '</dd></div><div><dt>Average GWA</dt><dd>' + (g.length ? fix2(avg(g)) : 'n/a') + '</dd></div></dl></div>' +
        '<div class="tw prog-b"><table><caption class="sr">Sections of ' + esc(p.ProgramCode) + '</caption><thead><tr><th>Section</th><th>Year level</th><th class="num">Enrolled</th><th class="num">Dropped</th><th>Students</th></tr></thead><tbody>';
      M.sections.filter(function (s) { return s.ProgramID === p.ProgramID; }).forEach(function (s) {
        var inS = rs.filter(function (r) { return r.sec && r.sec.SectionID === s.SectionID; });
        h += '<tr><td>' + esc(s.SectionCode) + '</td><td>Year ' + s.YearLevel + '</td><td class="num">' + inS.filter(function (r) { return r.standing === 'Enrolled'; }).length + '</td><td class="num">' + inS.filter(function (r) { return r.standing === 'Dropped'; }).length +
          '</td><td><a href="students.html?section=' + encodeURIComponent(s.SectionCode) + '">View in directory</a></td></tr>';
      });
      h += '</tbody></table></div></section>';
    });
    $('#programs').innerHTML = h;
    $('#jump').innerHTML = '<span>Jump to</span>' + M.programs.map(function (p) { return '<a href="#prog-' + esc(p.ProgramCode) + '">' + esc(p.ProgramCode) + '</a>'; }).join('');
    var t = '<table><caption class="sr">Academic terms</caption><thead><tr><th>Term</th><th>Starts</th><th>Ends</th><th>Records</th><th>Status</th></tr></thead><tbody>';
    M.terms.forEach(function (x) {
      t += '<tr><td>' + esc(x.AcademicYear.replace('-', '\u2013') + ', ' + x.Semester) + '</td><td>' + fmtDate(x.StartDate) + '</td><td>' + fmtDate(x.EndDate) + '</td><td>' + M.enrollments.filter(function (e) { return e.TermID === x.TermID; }).length + '</td><td>' + (x.IsCurrent === 'Yes' ? '<span class="tag ok">Current</span>' : '<span class="tag neutral">Past</span>') + '</td></tr>';
    });
    $('#terms').innerHTML = t + '</tbody></table>';
    stackify($('#programs')); stackify($('#terms'));
  }

  /* ---------- REGISTER ---------- */
  function pageRegister() {
    var form = $('#reg'), prog = $('#r-prog'), sec = $('#r-sec');
    M.programs.forEach(function (p) { prog.insertAdjacentHTML('beforeend', '<option value="' + p.ProgramID + '">' + esc(p.ProgramCode + ', ' + p.ProgramName) + '</option>'); });
    function fillSections() {
      sec.innerHTML = '<option value="">Choose a section</option>';
      M.sections.filter(function (s) { return s.ProgramID === prog.value; }).forEach(function (s) { sec.insertAdjacentHTML('beforeend', '<option value="' + s.SectionID + '">' + esc(s.SectionCode + ' (Year ' + s.YearLevel + ')') + '</option>'); });
      preview();
    }
    function nextId(year) {
      var mx = 0; M.students.forEach(function (s) { var p = s.StudentID.split('-'); if (p[1] === String(year) && +p[2] > mx) mx = +p[2]; });
      return 'LIT-' + year + '-' + pad(mx + 1, 4);
    }
    function idFor() { var s = M.sec[sec.value]; return s ? nextId(s.YearLevel === 1 ? 2026 : 2025) : ''; }
    function preview() { var v = idFor(); $('#r-id').textContent = v || 'Choose a section to see the next Student ID'; $('#r-id').className = v ? '' : 'ph'; }
    prog.addEventListener('change', fillSections); sec.addEventListener('change', preview);
    var rules = {
      'r-last': function (v) { return v.trim() ? '' : 'Enter the last name.'; },
      'r-first': function (v) { return v.trim() ? '' : 'Enter the first name.'; },
      'r-sex': function (v) { return v ? '' : 'Choose Female or Male.'; },
      'r-birth': function (v) { if (!v) return 'Enter the birth date.'; var d = new Date(v), n = new Date(RAW.meta.as_of); var age = (n - d) / 31557600000; return age < 15 || age > 60 || isNaN(age) ? 'Birth date must give an age between 15 and 60.' : ''; },
      'r-addr': function (v) { return v.trim().length < 10 ? 'Enter a full address (at least 10 characters).' : ''; },
      'r-mobile': function (v) { return /^09\d{2}-\d{3}-\d{4}$/.test(v) ? '' : 'Use the format 0917-555-1234.'; },
      'r-email': function (v) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid e-mail address.';
        return M.students.some(function (s) { return s.Email.toLowerCase() === v.toLowerCase(); }) ? 'This e-mail is already registered to another student.' : '';
      },
      'r-guard': function (v) { return v.trim() ? '' : 'Enter the guardian name.'; },
      'r-gcontact': function (v) { return /^09\d{2}-\d{3}-\d{4}$/.test(v) ? '' : 'Use the format 0917-555-1234.'; },
      'r-prog': function (v) { return v ? '' : 'Choose a program.'; },
      'r-sec': function (v) { return v ? '' : 'Choose a section.'; },
      'r-units': function (v) { return v ? '' : 'Choose the units enrolled.'; }
    };
    function check(id) {
      var el = $('#' + id), msg = rules[id](el.value), e = $('#e-' + id);
      el.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (e) e.textContent = msg; return !msg;
    }
    Object.keys(rules).forEach(function (id) { $('#' + id).addEventListener('blur', function () { check(id); }); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ok = true, first = null;
      Object.keys(rules).forEach(function (id) { if (!check(id)) { ok = false; if (!first) first = id; } });
      var dupe = M.students.some(function (s) { return s.LastName.toLowerCase() === $('#r-last').value.trim().toLowerCase() && s.FirstName.toLowerCase() === $('#r-first').value.trim().toLowerCase() && (s.MiddleName || '').toLowerCase() === $('#r-mid').value.trim().toLowerCase(); });
      if (ok && dupe) { ok = false; first = 'r-last'; $('#e-r-last').textContent = 'A student with this full name is already registered.'; $('#r-last').setAttribute('aria-invalid', 'true'); }
      if (!ok) { $('#' + first).focus(); $('#msg').innerHTML = '<p class="note" role="alert">Some fields need attention. Fix the highlighted fields and save again.</p>'; return; }
      var sid = idFor(), stamp = nowStamp(), today = stamp.slice(0, 10);
      var nextEnr = 0; M.enrollments.forEach(function (e) { var n = +e.EnrollmentID.split('-')[1]; if (n > nextEnr) nextEnr = n; });
      var rec = {
        student: { StudentID: sid, LastName: $('#r-last').value.trim(), FirstName: $('#r-first').value.trim(), MiddleName: $('#r-mid').value.trim(), Sex: $('#r-sex').value, BirthDate: $('#r-birth').value, Address: $('#r-addr').value.trim(), MobileNo: $('#r-mobile').value, Email: $('#r-email').value.trim(), GuardianName: $('#r-guard').value.trim(), GuardianContact: $('#r-gcontact').value, ProgramID: prog.value, StudentStatus: 'Active', DateRegistered: today, LastUpdated: stamp },
        enrollment: { EnrollmentID: 'ENR-' + pad(nextEnr + 1, 4), StudentID: sid, SectionID: sec.value, TermID: M.cur.TermID, EnrollmentStatus: 'Enrolled', UnitsEnrolled: +$('#r-units').value, GWA: null, DateEnrolled: today },
        log: { LogID: 'LOG-L' + Date.now(), LoggedAt: stamp, Action: 'Registered new student', StudentID: sid, PerformedByRole: 'Registrar' }
      };
      var saved = setLocal(getLocal().concat([rec]));
      M = buildModel(); form.reset(); fillSections(); renderLocal();
      $('#msg').innerHTML = '<p class="toast" role="status">Saved ' + esc(rec.student.FirstName + ' ' + rec.student.LastName) + ' as ' + esc(sid) + ' in ' + esc(M.sec[rec.enrollment.SectionID].SectionCode) + (saved ? '' : '. Browser storage is blocked, so this entry lasts until you close the page') + '. <a href="student.html?id=' + encodeURIComponent(sid) + '">Open the record</a>.</p>';
      $$('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid'); });
    });
    function renderLocal() {
      var l = getLocal(), box = $('#local-list');
      if (!l.length) { box.innerHTML = '<p class="sub">No students have been added in this browser yet.</p>'; return; }
      var h = '<div class="tw"><table><caption class="sr">Students added in this browser</caption><thead><tr><th>Student ID</th><th>Name</th><th>Section</th><th></th></tr></thead><tbody>';
      l.forEach(function (x, i) { h += '<tr><td>' + esc(x.student.StudentID) + '</td><td><a href="student.html?id=' + encodeURIComponent(x.student.StudentID) + '">' + esc(fullName(x.student)) + '</a></td><td>' + esc(M.sec[x.enrollment.SectionID].SectionCode) + '</td><td><button type="button" class="ghost" data-rm="' + i + '">Remove</button></td></tr>'; });
      box.innerHTML = h + '</tbody></table></div><p style="margin-top:12px"><button type="button" class="ghost" id="rm-all">Remove all added students</button></p>';
      stackify(box);
      $$('[data-rm]', box).forEach(function (b) { b.addEventListener('click', function () { var a = getLocal(); a.splice(+b.getAttribute('data-rm'), 1); setLocal(a); M = buildModel(); renderLocal(); preview(); }); });
      $('#rm-all').addEventListener('click', function () { setLocal([]); M = buildModel(); renderLocal(); preview(); });
    }
    fillSections(); renderLocal();
  }


  /* ---------- CONTACT (sample form; nothing is sent) ---------- */
  function pageContact() {
    var I = RAW.institution;
    $('#c-info').innerHTML = '<dl class="facts"><div><dt>Address</dt><dd>' + esc(I.address) + '</dd></div><div><dt>E-mail</dt><dd><a href="mailto:' + esc(I.email) + '">' + esc(I.email) + '</a></dd></div><div><dt>Telephone</dt><dd>' + esc(I.phone) + '</dd></div><div><dt>Registrar\'s Office hours</dt><dd>Monday to Friday, 8:00 to 17:00</dd></div></dl>';
    var rules = {
      'c-name': function (v) { return v.trim().length < 2 ? 'Enter your name.' : ''; },
      'c-email': function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid e-mail address.'; },
      'c-topic': function (v) { return v ? '' : 'Choose a topic.'; },
      'c-msg': function (v) { var n = v.trim().length; return n < 10 ? 'Write at least 10 characters.' : (n > 500 ? 'Keep the message under 500 characters.' : ''); }
    };
    function check(id) { var el = $('#' + id), msg = rules[id](el.value); el.setAttribute('aria-invalid', msg ? 'true' : 'false'); $('#e-' + id).textContent = msg; return !msg; }
    Object.keys(rules).forEach(function (id) { $('#' + id).addEventListener('blur', function () { check(id); }); });
    $('#c-msg').addEventListener('input', function () { $('#c-count').textContent = this.value.length + ' of 500 characters'; });
    $('#contact').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ok = true, first = null;
      Object.keys(rules).forEach(function (id) { if (!check(id)) { ok = false; if (!first) first = id; } });
      if (!ok) { $('#' + first).focus(); $('#c-status').innerHTML = '<p class="note" role="alert">Some fields need attention. Fix the highlighted fields and send again.</p>'; return; }
      $('#c-status').innerHTML = '<p class="toast" role="status">Thank you, ' + esc($('#c-name').value.trim()) + '. This is a sample form, so your message was checked but not sent. Use the e-mail address above to contact the Registrar.</p>';
      this.reset(); $('#c-count').textContent = '0 of 500 characters'; $$('[aria-invalid]', this).forEach(function (x) { x.removeAttribute('aria-invalid'); });
    });
  }

  /* ---------- boot ---------- */
  function init() {
    chrome();
    var page = document.body.getAttribute('data-page');
    var fn = { home: pageOverview, students: pageStudents, student: pageStudent, programs: pageProgramsPage, register: pageRegister, contact: pageContact }[page];
    if (fn) fn();
  }
  window.LITRegistry = { model: function () { return M; }, DEAN: DEAN };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
