// ApplyTrack AI v2 — modern UI + multiple AI tools (demo, keyword-based) + resume upload.
// Data is saved in Supabase, not in this browser. No browser storage is used.
// The key below is the Supabase PUBLISHABLE key — it is safe to use in a
// browser, and Row Level Security makes sure each user only sees their own
// applications. NEVER put the secret / service_role key here.
(function () {
  'use strict';

  var SUPABASE_URL = 'https://pfxyvktwgjhmhurtmohr.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_CerLT7j3Z6fVxNdex3nTkw_F4c7dpHE';

  var STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected'];

  // Default skills for the AI tools (editable in the UI).
  var DEFAULT_SKILLS = ['Python', 'JavaScript', 'SQL', 'AWS', 'React'];

  var LEARN_NEXT = {
    'Python': 'Learn Python basics, then build one small project — e.g. a to-do app or a tracker like this one.',
    'JavaScript': 'Learn JavaScript basics, then build one interactive web page with buttons and a list.',
    'SQL': 'Learn SQL basics — SELECT, WHERE, JOIN — then practise on a small database.',
    'AWS': 'Learn AWS basics — S3, Lambda and DynamoDB — then deploy one small project.',
    'React': 'Learn React basics — components and state — then rebuild one page of this app in React.'
  };

  var SAMPLE_DATA = [
    { company: 'Google', role: 'Software Engineer Intern', status: 'Applied', applied_date: '2026-12-10', deadline: '2026-12-22', notes: '' },
    { company: 'Microsoft', role: 'SDE Intern', status: 'Interview', applied_date: '2026-12-10', deadline: '2026-12-22', notes: '' },
    { company: 'Amazon', role: 'SDE Intern', status: 'Offer', applied_date: '2026-12-08', deadline: '2026-12-15', notes: '' }
  ];

  // ---------- Pure helpers (no Supabase, no DOM) — also exposed for tests ----------

  function parseSkills(text) {
    return String(text || '').split(',').map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0; });
  }

  function skillFound(jdLower, skill) {
    var aliases = [skill.toLowerCase()];
    if (skill.toLowerCase() === 'javascript') aliases.push('js');
    if (skill.toLowerCase() === 'aws') aliases.push('amazon web services');
    return aliases.some(function (a) { return jdLower.indexOf(a) !== -1; });
  }

  // Match score 0-100 + matched / missing skills.
  function computeMatch(jdText, skills) {
    var list = (skills && skills.length) ? skills : DEFAULT_SKILLS.slice();
    var jdLower = String(jdText || '').toLowerCase();
    var matched = list.filter(function (s) { return skillFound(jdLower, s); });
    var missing = list.filter(function (s) { return matched.indexOf(s) === -1; });
    var score = list.length ? Math.round((matched.length / list.length) * 100) : 0;
    return { score: score, matched: matched, missing: missing, skills: list };
  }

  function skillGap(jdText, skills) {
    var m = computeMatch(jdText, skills);
    var gaps = m.missing.map(function (s) {
      return { skill: s, learnNext: LEARN_NEXT[s] || ('Learn ' + s + ' basics, then build one small project using it.') };
    });
    return { score: m.score, matched: m.matched, missing: m.missing, gaps: gaps };
  }

  function generateCoverLetter(opts) {
    opts = opts || {};
    var company = (opts.company || 'the company').trim() || 'the company';
    var role = (opts.role || 'this role').trim() || 'this role';
    var m = computeMatch(opts.jdText || '', opts.skills);
    var matchedText = m.matched.length ? m.matched.join(', ') : 'my core skills';
    var jdLine = m.matched.length
      ? 'The role asks for ' + matchedText + ', which I have used in my projects and coursework.'
      : 'I am a quick learner, and I am keen to build the skills this role needs.';
    return 'Dear Hiring Manager at ' + company + ',\n\n' +
      'I am applying for the ' + role + ' position at ' + company + '. ' +
      'I am a final-year BE IT student, and I enjoy building real projects — including ApplyTrack AI, a cloud-based job application tracker I built with Vercel and Supabase.\n\n' +
      jdLine + '\n\n' +
      'I would love the chance to learn from your team and contribute to real work. ' +
      'Thank you for considering my application. I look forward to hearing from you.\n\n' +
      'Kind regards,\n[Your name]';
  }

  function generateInterviewQuestions(opts) {
    opts = opts || {};
    var company = (opts.company || 'this company').trim() || 'this company';
    var role = (opts.role || 'this role').trim() || 'this role';
    var m = computeMatch(opts.jdText || '', opts.skills);
    var firstSkill = m.matched[0] || (m.skills && m.skills[0]) || 'your main skill';
    var missingSkill = m.missing[0] || null;
    var qs = [
      'Tell me about yourself and why you want the ' + role + ' role at ' + company + '.',
      'You list ' + firstSkill + ' as a skill — tell me about a project where you used it, and what went wrong.',
      'Describe a time you had to learn something new quickly. How did you do it?',
      'Walk me through a project you built end to end — what did you choose, and why?',
      'Why ' + company + '? What do you know about the team and the work?'
    ];
    if (missingSkill) {
      qs[1] = 'You list ' + firstSkill + ' as a skill — tell me about a project where you used it, and what went wrong. (Note: this role also asks for ' + missingSkill + ' — be ready to talk about how you would learn it.)';
    }
    return qs;
  }

  // Smart follow-up: only for "Applied" applications 3+ days old.
  function followUpSuggestion(app, todayIso) {
    if (!app) return { needed: false, text: 'Pick an application first, or load sample data.' };
    if (app.status !== 'Applied') {
      return { needed: false, text: 'No follow-up needed yet — this application is "' + app.status + '", not "Applied".' };
    }
    var applied = new Date((app.applied_date || '') + 'T00:00:00');
    var today = todayIso ? new Date(todayIso + 'T00:00:00') : new Date();
    if (isNaN(applied.getTime())) return { needed: false, text: 'No follow-up needed yet — no applied date on this application.' };
    var days = Math.floor((today - applied) / (1000 * 60 * 60 * 24));
    if (days < 3) {
      return { needed: false, text: 'No follow-up needed yet — you applied ' + days + ' day(s) ago. Wait until 3 days have passed, then follow up.' };
    }
    return {
      needed: true, days: days,
      text: 'Hi, I applied for the ' + (app.role || 'role') + ' position at ' + (app.company || 'your company') + ' on ' +
        (app.applied_date || '') + ' (' + days + ' days ago). I wanted to check if there is any update on my application. ' +
        'Thank you for your time. Kind regards, [Your name]'
    };
  }

  function computeCounts(list) {
    var counts = { Total: list.length, Applied: 0, Interview: 0, Offer: 0, Rejected: 0 };
    list.forEach(function (a) {
      if (counts[a.status] !== undefined) counts[a.status] += 1;
    });
    return counts;
  }

  function sortByDeadline(list) {
    return list.filter(function (a) { return a.deadline; }).slice()
      .sort(function (a, b) { return a.deadline.localeCompare(b.deadline); });
  }

  function daysLeft(deadlineIso, todayIso) {
    var d = new Date(deadlineIso + 'T00:00:00');
    var today = todayIso ? new Date(todayIso + 'T00:00:00') : new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(d.getTime())) return null;
    return Math.round((d - today) / (1000 * 60 * 60 * 24));
  }

  // Expose pure helpers for testing (works even without a DOM).
  if (typeof window !== 'undefined') {
    window.__applytrack = {
      computeCounts: computeCounts, sortByDeadline: sortByDeadline,
      computeMatch: computeMatch, skillGap: skillGap, parseSkills: parseSkills,
      generateCoverLetter: generateCoverLetter,
      generateInterviewQuestions: generateInterviewQuestions,
      followUpSuggestion: followUpSuggestion, daysLeft: daysLeft,
      SAMPLE_SKILLS: DEFAULT_SKILLS.slice(), DEFAULT_SKILLS: DEFAULT_SKILLS.slice()
    };
  }

  // ---------- Browser / Supabase wiring (only if a DOM is present) ----------
  if (typeof document === 'undefined') return;

  var supabaseClient = null;
  if (typeof window !== 'undefined' && window.supabase && window.supabase.createClient) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  }

  var currentUser = null;
  var apps = [];
  var currentFilter = 'All';
  var searchText = '';
  var statusChart = null;

  function $(id) { return document.getElementById(id); }

  var authWrap = $('auth-wrap');
  var authForm = $('auth-form');
  var authError = $('auth-error');
  var authInfo = $('auth-info');
  var loggedInBox = $('logged-in');
  var userEmailEl = $('user-email');
  var tracker = $('tracker');
  var form = $('app-form');
  var formTitle = $('form-title');
  var submitBtn = $('submit-btn');
  var cancelEditBtn = $('cancel-edit');
  var editIdInput = $('edit-id');
  var formError = $('form-error');
  var appsList = $('apps');
  var emptyMsg = $('empty-msg');
  var deadlinesEl = $('deadlines');
  var searchInput = $('search');
  var sampleBtn = $('sample-btn');

  // Dark-mode toggle (in-memory only, no storage — resets on reload).
  var themeBtn = $('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var html = document.documentElement;
      var dark = html.getAttribute('data-theme') === 'dark';
      html.setAttribute('data-theme', dark ? 'light' : 'dark');
      themeBtn.textContent = dark ? '\u263E' : '\u2600';
    });
  }

  function showAuthError(msg) {
    if (!authError) return;
    authError.textContent = msg;
    authError.hidden = false;
    if (authInfo) authInfo.hidden = true;
  }

  function showAuthInfo(msg) {
    if (!authInfo) return;
    authInfo.textContent = msg;
    authInfo.hidden = false;
    if (authError) authError.hidden = true;
  }

  function friendlyAuthError(error) {
    if (!error) return 'Something went wrong. Please try again.';
    var m = String(error.message || error);
    if (/invalid login/i.test(m)) return 'Wrong email or password. Please try again.';
    if (/already registered|already exists/i.test(m)) return 'This email is already registered. Try logging in instead.';
    if (/email.*confirm/i.test(m)) return 'Please check your email and confirm your account, then log in. (Tip: in Supabase, turn OFF "Confirm email" under Authentication > Sign In / Providers > Email, then sign up again.)';
    if (/password/i.test(m)) return 'Password must be at least 6 characters.';
    return m;
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return 'No deadline';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function getFiltered() {
    var q = searchText.trim().toLowerCase();
    return apps.filter(function (a) {
      if (currentFilter !== 'All' && a.status !== currentFilter) return false;
      if (!q) return true;
      return [a.company, a.role, a.notes, a.status].join(' ').toLowerCase().indexOf(q) !== -1;
    });
  }

  function renderChart(counts) {
    var canvas = $('status-chart');
    var note = $('chart-note');
    if (!canvas) return;
    if (typeof window === 'undefined' || !window.Chart) { if (note) note.hidden = false; return; }
    if (note) note.hidden = true;
    var data = [counts.Applied, counts.Interview, counts.Offer, counts.Rejected];
    if (statusChart) statusChart.destroy();
    statusChart = new window.Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Applied', 'Interview', 'Offer', 'Rejected'],
        datasets: [{ data: data, backgroundColor: ['#3b82f6', '#f59e0b', '#22c55e', '#ef4444'], borderWidth: 2, borderColor: '#ffffff' }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
  }

  function renderDashboard() {
    var counts = computeCounts(apps);
    $('count-total').textContent = counts.Total;
    $('count-applied').textContent = counts.Applied;
    $('count-interview').textContent = counts.Interview;
    $('count-offer').textContent = counts.Offer;
    $('count-rejected').textContent = counts.Rejected;
    renderChart(counts);

    var withDeadlines = sortByDeadline(apps);
    if (withDeadlines.length === 0) {
      deadlinesEl.innerHTML = '<li>No deadlines yet — add a deadline when you add an application.</li>';
      return;
    }
    deadlinesEl.innerHTML = withDeadlines.map(function (a) {
      var left = daysLeft(a.deadline);
      var leftText = left === null ? '' : (left < 0 ? ' — overdue by ' + Math.abs(left) + ' day(s)' : left === 0 ? ' — due today' : ' — ' + left + ' day(s) left');
      var urgent = left !== null && left <= 3 ? ' urgent' : '';
      return '<li class="deadline-item' + urgent + '"><span>' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) +
        ' <span class="status status-' + a.status.toLowerCase() + '">' + escapeHtml(a.status) + '</span></span>' +
        '<span class="due">' + escapeHtml(formatDate(a.deadline)) + escapeHtml(leftText) + '</span></li>';
    }).join('');
  }

  function renderFollowupSelect() {
    var sel = $('followup-app');
    if (!sel) return;
    var current = sel.value;
    sel.innerHTML = '<option value="">— Use the oldest “Applied” application —</option>' +
      apps.map(function (a) {
        return '<option value="' + escapeHtml(a.id) + '">' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) + ' (' + escapeHtml(a.status) + ', ' + escapeHtml(a.applied_date || '') + ')</option>';
      }).join('');
    sel.value = current;
  }

  function renderList() {
    var filtered = getFiltered();
    emptyMsg.hidden = filtered.length !== 0;
    appsList.innerHTML = filtered.map(function (a) {
      var meta = 'Applied ' + escapeHtml(formatDate(a.applied_date)) +
        ' &middot; Deadline: ' + escapeHtml(formatDate(a.deadline));
      return '<li class="app-card">' +
        '<div class="app-top"><strong>' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) + '</strong>' +
        '<span class="status status-' + a.status.toLowerCase() + '">' + escapeHtml(a.status) + '</span></div>' +
        '<p class="app-meta">' + meta + '</p>' +
        (a.notes ? '<p class="app-notes">' + escapeHtml(a.notes) + '</p>' : '') +
        '<div class="app-actions">' +
        '<button type="button" class="btn small" data-edit="' + escapeHtml(a.id) + '">Edit</button>' +
        '<button type="button" class="btn small" data-ai="' + escapeHtml(a.id) + '">AI tools</button>' +
        '<button type="button" class="btn small danger-outline" data-delete="' + escapeHtml(a.id) + '">Delete</button>' +
        '</div></li>';
    }).join('');
    sampleBtn.disabled = apps.length !== 0;
    sampleBtn.textContent = apps.length === 0 ? 'Load sample data' : 'Sample data loaded';
    renderFollowupSelect();
  }

  function render() {
    renderDashboard();
    renderList();
  }

  function resetForm() {
    form.reset();
    editIdInput.value = '';
    formTitle.textContent = 'Add application';
    submitBtn.textContent = 'Add application';
    cancelEditBtn.hidden = true;
    formError.hidden = true;
  }

  function startEdit(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    editIdInput.value = a.id;
    $('company').value = a.company;
    $('role').value = a.role;
    $('status').value = a.status;
    $('applied-date').value = a.applied_date || '';
    $('deadline').value = a.deadline || '';
    $('notes').value = a.notes || '';
    formTitle.textContent = 'Edit application';
    submitBtn.textContent = 'Save changes';
    cancelEditBtn.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('company').focus();
  }

  function startAI(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    $('ai-company').value = a.company;
    $('ai-role').value = a.role;
    var jd = $('job-desc');
    if (jd && jd.value) $('ai-jd').value = jd.value;
    var panel = document.querySelector('.ai-card');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('ai-jd').focus();
  }

  async function deleteApp(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    if (!window.confirm('Delete ' + a.company + ' — ' + a.role + '?')) return;
    var res = await supabaseClient.from('applications').delete().eq('id', id);
    if (res.error) { alert('Could not delete: ' + res.error.message); return; }
    if (editIdInput.value === id) resetForm();
    await loadApps();
  }

  async function loadApps() {
    if (!currentUser) { apps = []; render(); return; }
    if (!supabaseClient) {
      formError.textContent = 'Supabase did not load. Check your internet connection and refresh the page.';
      formError.hidden = false;
      return;
    }
    var res = await supabaseClient.from('applications')
      .select('*').eq('user_id', currentUser.id).order('deadline');
    if (res.error) {
      formError.textContent = 'Could not load your applications: ' + res.error.message;
      formError.hidden = false;
      return;
    }
    apps = res.data || [];
    render();
  }

  function setLoggedIn(user) {
    currentUser = user;
    if (user) {
      if (authForm) authForm.hidden = true;
      if (loggedInBox) loggedInBox.hidden = false;
      if (userEmailEl) userEmailEl.textContent = user.email || '';
      if (authWrap) authWrap.hidden = true;
      if (tracker) tracker.hidden = false;
      var welcome = $('welcome-text');
      if (welcome) welcome.textContent = 'Welcome, ' + (user.email || 'friend');
      loadApps();
      checkResume();
    } else {
      if (authForm) authForm.hidden = false;
      if (loggedInBox) loggedInBox.hidden = true;
      if (authWrap) authWrap.hidden = false;
      if (tracker) tracker.hidden = true;
      apps = [];
    }
  }

  function doLogout() {
    if (supabaseClient) supabaseClient.auth.signOut();
    setLoggedIn(null);
  }

  // Auth: log in (submit) and sign up (button).
  if (authForm) authForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = $('auth-email').value.trim();
    var password = $('auth-password').value;
    if (!email || !password) return;
    if (!supabaseClient) { showAuthError('Supabase did not load. Check your internet connection and refresh the page.'); return; }
    var res = await supabaseClient.auth.signInWithPassword({ email: email, password: password });
    if (res.error) { showAuthError(friendlyAuthError(res.error)); return; }
    authError.hidden = true;
    authInfo.hidden = true;
    setLoggedIn(res.data.user);
  });

  var signupBtn = $('signup-btn');
  if (signupBtn) signupBtn.addEventListener('click', async function () {
    var email = $('auth-email').value.trim();
    var password = $('auth-password').value;
    if (!email || !password) { showAuthError('Enter your email and a password (at least 6 characters), then tap Sign up.'); return; }
    if (!supabaseClient) { showAuthError('Supabase did not load. Check your internet connection and refresh the page.'); return; }
    var res = await supabaseClient.auth.signUp({ email: email, password: password });
    if (res.error) { showAuthError(friendlyAuthError(res.error)); return; }
    if (res.data.user && !res.data.session) {
      showAuthInfo('Account created. Please check your email to confirm it, then log in.');
      return;
    }
    showAuthInfo('Account created — you are logged in.');
    setLoggedIn(res.data.user);
  });

  var logoutBtn = $('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', doLogout);
  var logoutBtn2 = $('logout-btn-2');
  if (logoutBtn2) logoutBtn2.addEventListener('click', doLogout);

  // Add / edit submit.
  if (form) form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!currentUser) return;
    var company = $('company').value.trim();
    var role = $('role').value.trim();
    var status = $('status').value;
    var appliedDate = $('applied-date').value;
    if (!company || !role || STATUSES.indexOf(status) === -1 || !appliedDate) return;
    var data = {
      company: company,
      role: role,
      status: status,
      applied_date: appliedDate,
      deadline: $('deadline').value || null,
      notes: $('notes').value.trim() || null
    };
    var res;
    if (editIdInput.value) {
      res = await supabaseClient.from('applications').update(data).eq('id', editIdInput.value);
    } else {
      data.user_id = currentUser.id;
      res = await supabaseClient.from('applications').insert(data);
    }
    if (res.error) {
      formError.textContent = 'Could not save: ' + res.error.message;
      formError.hidden = false;
      return;
    }
    resetForm();
    await loadApps();
  });

  if (cancelEditBtn) cancelEditBtn.addEventListener('click', resetForm);

  // Edit / delete / AI buttons (event delegation, list is re-rendered).
  if (appsList) appsList.addEventListener('click', function (e) {
    var editBtn = e.target.closest('[data-edit]');
    if (editBtn) { startEdit(editBtn.getAttribute('data-edit')); return; }
    var aiBtn = e.target.closest('[data-ai]');
    if (aiBtn) { startAI(aiBtn.getAttribute('data-ai')); return; }
    var delBtn = e.target.closest('[data-delete]');
    if (delBtn) deleteApp(delBtn.getAttribute('data-delete'));
  });

  // Search + status filters.
  if (searchInput) searchInput.addEventListener('input', function () {
    searchText = searchInput.value;
    renderList();
  });

  var filtersEl = $('filters');
  if (filtersEl) filtersEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-filter]');
    if (!btn) return;
    currentFilter = btn.getAttribute('data-filter');
    document.querySelectorAll('.filter-btn').forEach(function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderList();
  });

  // Load sample data (only when the user has 0 applications).
  if (sampleBtn) sampleBtn.addEventListener('click', async function () {
    if (!currentUser || apps.length !== 0) return;
    if (!window.confirm('Load the 3 sample applications (Google, Microsoft, Amazon)?')) return;
    var rows = SAMPLE_DATA.map(function (s) {
      return { user_id: currentUser.id, company: s.company, role: s.role, status: s.status, applied_date: s.applied_date, deadline: s.deadline, notes: s.notes };
    });
    var res = await supabaseClient.from('applications').insert(rows);
    if (res.error) { alert('Could not load sample data: ' + res.error.message); return; }
    await loadApps();
  });

  // ---------- AI Tools ----------
  function getAIInputs() {
    var jd = $('ai-jd').value;
    var hidden = $('match-text');
    if (hidden) hidden.value = jd;
    return {
      jdText: jd,
      skills: parseSkills($('skills-input').value),
      company: $('ai-company').value,
      role: $('ai-role').value
    };
  }

  function showResult(id, html) {
    var el = $(id);
    if (!el) return;
    el.hidden = false;
    el.innerHTML = html;
  }

  var matchBtn = $('match-btn');
  if (matchBtn) matchBtn.addEventListener('click', function () {
    var inp = getAIInputs();
    if (!inp.jdText.trim()) {
      showResult('match-result', '<p>Paste a job description first, then tap “Match score”.</p>');
      return;
    }
    var m = computeMatch(inp.jdText, inp.skills);
    showResult('match-result',
      '<p><span class="match-score">' + m.score + ' / 100</span></p>' +
      '<p><strong>Matched skills:</strong> ' + (m.matched.length ? escapeHtml(m.matched.join(', ')) : 'None') + '</p>' +
      '<p><strong>Missing skills:</strong> ' + (m.missing.length ? escapeHtml(m.missing.join(', ')) : 'None — all your skills found!') + '</p>' +
      '<p class="muted">Demo only — this compares against your skills list above, not Gemini yet.</p>');
  });

  var gapBtn = $('gap-btn');
  if (gapBtn) gapBtn.addEventListener('click', function () {
    var inp = getAIInputs();
    if (!inp.jdText.trim()) {
      showResult('gap-result', '<p>Paste a job description first, then tap “Skill gap analysis”.</p>');
      return;
    }
    var g = skillGap(inp.jdText, inp.skills);
    var html = '<p><strong>Match: ' + g.score + ' / 100</strong></p>';
    if (!g.gaps.length) {
      html += '<p>No skill gaps — the job description mentions all your skills.</p>';
    } else {
      html += '<p><strong>Missing skills — learn these next:</strong></p><ul>' +
        g.gaps.map(function (x) {
          return '<li><strong>' + escapeHtml(x.skill) + '</strong> — ' + escapeHtml(x.learnNext) + '</li>';
        }).join('') + '</ul>';
    }
    if (g.matched.length) html += '<p><strong>You already have:</strong> ' + escapeHtml(g.matched.join(', ')) + '</p>';
    showResult('gap-result', html);
  });

  var coverBtn = $('cover-btn');
  if (coverBtn) coverBtn.addEventListener('click', function () {
    var inp = getAIInputs();
    var letter = generateCoverLetter(inp);
    var box = $('cover-result');
    if (box) box.hidden = false;
    var out = $('cover-output');
    if (out) out.value = letter;
  });

  var copyCoverBtn = $('copy-cover-btn');
  if (copyCoverBtn) copyCoverBtn.addEventListener('click', function () {
    var out = $('cover-output');
    if (!out) return;
    out.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(out.value);
    } else if (document.execCommand) {
      document.execCommand('copy');
    }
  });

  var interviewBtn = $('interview-btn');
  if (interviewBtn) interviewBtn.addEventListener('click', function () {
    var inp = getAIInputs();
    var qs = generateInterviewQuestions(inp);
    showResult('interview-result',
      '<p><strong>5 likely interview questions' + (inp.company ? ' for ' + escapeHtml(inp.company) : '') + ':</strong></p><ol>' +
      qs.map(function (q) { return '<li>' + escapeHtml(q) + '</li>'; }).join('') + '</ol>' +
      '<p class="muted">Tip: answer each one with a real project example.</p>');
  });

  var followupBtn = $('followup-btn');
  if (followupBtn) followupBtn.addEventListener('click', function () {
    var sel = $('followup-app');
    var chosen = null;
    if (sel && sel.value) {
      chosen = apps.find(function (x) { return x.id === sel.value; });
    }
    if (!chosen) {
      var applied = apps.filter(function (x) { return x.status === 'Applied'; })
        .sort(function (a, b) { return (a.applied_date || '').localeCompare(b.applied_date || ''); });
      chosen = applied[0] || null;
    }
    if (!chosen && apps.length) {
      showResult('followup-result', '<p>No “Applied” application to follow up on — add one first, or load sample data.</p>');
      return;
    }
    var s = followUpSuggestion(chosen);
    showResult('followup-result',
      '<p><strong>' + (s.needed ? 'Follow up now' : 'No follow-up needed yet') + (chosen ? ' — ' + escapeHtml(chosen.company) + ' (' + escapeHtml(chosen.role) + ')' : '') + '</strong></p>' +
      '<p>' + escapeHtml(s.text) + '</p>');
  });

  // ---------- Resume upload ----------
  function resumeMsg(msg) {
    var el = $('resume-status');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }

  function resumeBucketError(error) {
    var m = String((error && error.message) || error || '');
    if (/bucket not found|not found|does not exist/i.test(m)) {
      return 'Resume storage is not set up yet — in Supabase, create a Storage bucket called \'resumes\' (private), then try again.';
    }
    return 'Could not upload your resume: ' + m;
  }

  async function checkResume() {
    if (!currentUser || !supabaseClient) return;
    try {
      var res = await supabaseClient.storage.from('resumes').list(currentUser.id, { limit: 1 });
      var btn = $('resume-download-btn');
      if (btn) btn.hidden = !(res.data && res.data.length > 0);
      if (res.data && res.data.length > 0) resumeMsg('Your resume is saved in Supabase Storage.');
    } catch (e) { /* bucket may not exist yet — upload will show the friendly message */ }
  }

  var resumeUploadBtn = $('resume-upload-btn');
  if (resumeUploadBtn) resumeUploadBtn.addEventListener('click', async function () {
    var fileInput = $('resume-file');
    var file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) { resumeMsg('Choose a PDF file first.'); return; }
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { resumeMsg('Only PDF files, please.'); return; }
    if (file.size > 5 * 1024 * 1024) { resumeMsg('That file is over 5 MB. Please choose a smaller PDF.'); return; }
    if (!currentUser || !supabaseClient) { resumeMsg('Log in first, then upload your resume.'); return; }
    resumeMsg('Uploading…');
    var path = currentUser.id + '/resume.pdf';
    var res = await supabaseClient.storage.from('resumes').upload(path, file, { upsert: true, contentType: 'application/pdf' });
    if (res.error) { resumeMsg(resumeBucketError(res.error)); return; }
    resumeMsg('Resume uploaded — saved privately in Supabase Storage.');
    var btn = $('resume-download-btn');
    if (btn) btn.hidden = false;
  });

  var resumeDownloadBtn = $('resume-download-btn');
  if (resumeDownloadBtn) resumeDownloadBtn.addEventListener('click', async function () {
    if (!currentUser || !supabaseClient) return;
    var res = await supabaseClient.storage.from('resumes').download(currentUser.id + '/resume.pdf');
    if (res.error) { resumeMsg(resumeBucketError(res.error)); return; }
    var url = URL.createObjectURL(res.data);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'resume.pdf';
    a.click();
    URL.revokeObjectURL(url);
  });

  // On load: check for an existing session.
  if (supabaseClient) {
    supabaseClient.auth.getSession().then(function (res) {
      setLoggedIn(res.data && res.data.session ? res.data.session.user : null);
    });
    supabaseClient.auth.onAuthStateChange(function (_event, session) {
      setLoggedIn(session ? session.user : null);
    });
  } else {
    showAuthError('Supabase did not load. Check your internet connection and refresh the page.');
  }
})();
