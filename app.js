// ApplyTrack AI v3.6.0 — purple design, REAL separate pages.
// No hidden views: each page is its own HTML file.
// Modern login + sidebar dashboard, 5 AI tools — ALL real Gemini AI
// (Match Score via /api/match, the other 4 via /api/ai); each falls back
// to the keyword demo, honestly labelled, if Gemini is unavailable. Resume upload.
// Data is saved in Supabase, not in this browser. No browser storage is used.
// The key below is the Supabase PUBLISHABLE key — safe to use in a browser,
// and Row Level Security makes sure each user only sees their own applications.
// NEVER put the secret / service_role key here.
(function () {
  'use strict';

  var SUPABASE_URL = 'https://pfxyvktwgjhmhurtmohr.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_CerLT7j3Z6fVxNdex3nTkw_F4c7dpHE';

  var STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected'];
  var DEFAULT_SKILLS = ['Python', 'JavaScript', 'SQL', 'AWS', 'React'];
  var TOP_COMPANIES = ['Google', 'Microsoft', 'Amazon', 'Meta', 'Netflix'];
  var INITIAL_COLOURS = ['#6d28d9', '#2563eb', '#16a34a', '#ea580c', '#db2777', '#0891b2', '#7c3aed', '#ca8a04'];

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

  function computeMatch(jdText, skills) {
    var list = (skills && skills.length) ? skills : DEFAULT_SKILLS.slice();
    var jdLower = String(jdText || '').toLowerCase();
    var matched = list.filter(function (s) { return skillFound(jdLower, s); });
    var missing = list.filter(function (s) { return matched.indexOf(s) === -1; });
    var score = list.length ? Math.round((matched.length / list.length) * 100) : 0;
    return { score: score, matched: matched, missing: missing, skills: list };
  }

  // ---------- Real AI Match Score (v3.4, serverless Gemini) ----------
  // Calls the Vercel Serverless Function /api/match, which holds the
  // Gemini API key in the Vercel env var GEMINI_API_KEY. The key is
  // NEVER in this file or in the browser. On any failure this throws
  // an Error whose message is the API error code (e.g. AI_NOT_CONFIGURED
  // or AI_FAILED), and the caller falls back to the keyword demo score.
  async function fetchRealMatch(opts) {
    opts = opts || {};
    var res = await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobDescription: String(opts.jdText || ''),
        skills: opts.skills || [],
        company: opts.company || '',
        role: opts.role || ''
      })
    });
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || !data || data.source !== 'gemini') {
      throw new Error((data && data.error) || 'AI_FAILED');
    }
    return data;
  }

  // ---------- Real AI for the other 4 tools (v3.6.0, serverless Gemini) ----------
  // Calls the Vercel Serverless Function /api/ai, which holds the
  // Gemini API key in the Vercel env var GEMINI_API_KEY. The key is
  // NEVER in this file or in the browser. On any failure this throws
  // an Error whose message is the API error code (e.g. AI_NOT_CONFIGURED
  // or AI_FAILED), and the caller falls back to the keyword demo logic.
  async function fetchRealAI(tool, payload) {
    payload = payload || {};
    var res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: tool,
        jobDescription: String(payload.jdText || ''),
        skills: payload.skills || [],
        company: payload.company || '',
        role: payload.role || '',
        appliedDate: payload.appliedDate || '',
        daysSinceApplied: (typeof payload.daysSinceApplied === 'number' ? payload.daysSinceApplied : null)
      })
    });
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || !data || data.source !== 'gemini') {
      throw new Error((data && data.error) || 'AI_FAILED');
    }
    return data;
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

  // Dashboard stats for the purple reference layout.
  // Shortlisted = Interview + Offer. In Progress = Applied + Interview.
  function computeDashboardStats(list, todayIso) {
    var counts = computeCounts(list);
    var shortlisted = counts.Interview + counts.Offer;
    var inProgress = counts.Applied + counts.Interview;
    var total = counts.Total;
    var successRate = total ? Math.round((shortlisted / total) * 100) : 0;
    var today = todayIso ? new Date(todayIso + 'T00:00:00') : new Date();
    today.setHours(0, 0, 0, 0);
    var weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    function addedThisWeek(a) {
      var d = a.created_at ? new Date(a.created_at) : (a.applied_date ? new Date(a.applied_date + 'T00:00:00') : null);
      return d && !isNaN(d.getTime()) && d >= weekAgo;
    }
    var weekly = { Total: 0, Shortlisted: 0, InProgress: 0, Rejected: 0 };
    list.forEach(function (a) {
      if (!addedThisWeek(a)) return;
      weekly.Total += 1;
      if (a.status === 'Interview' || a.status === 'Offer') weekly.Shortlisted += 1;
      if (a.status === 'Applied' || a.status === 'Interview') weekly.InProgress += 1;
      if (a.status === 'Rejected') weekly.Rejected += 1;
    });
    function pct(n) { return total ? Math.round((n / total) * 100) : 0; }
    return {
      counts: counts, total: total, shortlisted: shortlisted, inProgress: inProgress,
      rejected: counts.Rejected, successRate: successRate, weekly: weekly,
      shortlistedPct: pct(shortlisted), inProgressPct: pct(inProgress), rejectedPct: pct(counts.Rejected)
    };
  }

  function mostCommonRole(list) {
    var tally = {};
    list.forEach(function (a) { if (a.role) tally[a.role] = (tally[a.role] || 0) + 1; });
    var best = null, bestN = 0;
    Object.keys(tally).forEach(function (r) { if (tally[r] > bestN) { best = r; bestN = tally[r]; } });
    return best;
  }

  // 3 AI Insights, computed from the user's real applications.
  function generateInsights(list) {
    var role = mostCommonRole(list);
    var companies = list.map(function (a) { return (a.company || '').toLowerCase(); });
    var notTried = TOP_COMPANIES.filter(function (c) { return companies.indexOf(c.toLowerCase()) === -1; });
    var insight1 = role
      ? 'You\'re most likely to get hired for ' + role + ' roles.'
      : 'Add your first application — then your insights will appear here.';
    var insight2 = notTried.length
      ? 'Consider applying to top tech companies like ' + notTried.slice(0, 2).join(', ') + '.'
      : 'You\'ve already applied to the top tech companies — try a startup next.';
    return [
      { icon: '\uD83D\uDCA1', text: insight1 },
      { icon: '\uD83D\uDCC8', text: insight2 },
      { icon: '\u2B50', text: 'Improve your resume by adding more project experience.' }
    ];
  }

  // Upcoming tasks from real deadlines.
  function buildTasks(list, todayIso) {
    var upcoming = sortByDeadline(list).slice(0, 3);
    if (!upcoming.length) {
      return [{ title: 'Update resume', dueText: 'Due — add an application with a deadline first' }];
    }
    var tasks = upcoming.map(function (a) {
      var left = daysLeft(a.deadline, todayIso);
      var due = left === null ? 'Due ' + (a.deadline || '') : left < 0 ? 'Overdue by ' + Math.abs(left) + ' day(s) — ' + a.deadline : left === 0 ? 'Due Today — ' + a.deadline : 'Due in ' + left + ' day(s) — ' + a.deadline;
      var title = a.status === 'Interview' ? 'Prepare for interview: ' + a.company
        : a.status === 'Applied' ? 'Follow up: ' + a.company
        : 'Deadline: ' + a.company + ' — ' + a.role;
      return { title: title, dueText: due, company: a.company, deadline: a.deadline };
    });
    return tasks;
  }

  function buildSuggestions(list) {
    var role = mostCommonRole(list) || 'Software Engineer Intern';
    var companies = list.map(function (a) { return (a.company || '').toLowerCase(); });
    var fresh = TOP_COMPANIES.filter(function (c) { return companies.indexOf(c.toLowerCase()) === -1; });
    var picks = fresh.length ? fresh.slice(0, 3) : TOP_COMPANIES.slice(0, 3);
    return picks.map(function (c) {
      return { company: c, role: role, reason: 'Matches the ' + role + ' roles you have applied for.' };
    });
  }

  function displayNameFromEmail(email) {
    if (!email) return { full: 'Nikhar Patel', first: 'Nikhar' };
    var local = String(email).split('@')[0] || '';
    var parts = local.split(/[\.\_\-]+/).filter(function (s) { return s; });
    if (!parts.length) return { full: 'Nikhar Patel', first: 'Nikhar' };
    var words = parts.map(function (p) { return p.replace(/\d+$/, ''); })
      .filter(function (p) { return p; })
      .map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); });
    if (!words.length) return { full: 'Nikhar Patel', first: 'Nikhar' };
    return { full: words.join(' '), first: words[0] };
  }

  // Expose pure helpers for testing (works even without a DOM).
  if (typeof window !== 'undefined') {
    window.__applytrack = {
      computeCounts: computeCounts, sortByDeadline: sortByDeadline,
      computeMatch: computeMatch, skillGap: skillGap, parseSkills: parseSkills,
      fetchRealMatch: fetchRealMatch,
      generateCoverLetter: generateCoverLetter,
      generateInterviewQuestions: generateInterviewQuestions,
      followUpSuggestion: followUpSuggestion, daysLeft: daysLeft,
      computeDashboardStats: computeDashboardStats, generateInsights: generateInsights,
      buildTasks: buildTasks, buildSuggestions: buildSuggestions,
      displayNameFromEmail: displayNameFromEmail,
      SAMPLE_SKILLS: DEFAULT_SKILLS.slice(), DEFAULT_SKILLS: DEFAULT_SKILLS.slice()
    };
  }

  // ---------- Browser / Supabase wiring (only if a DOM is present) ----------
  // v3.3: REAL separate pages. This one app.js is shared by all pages.
  // It detects the page from <body data-page="..."> and only renders the
  // parts that exist on that page. Every element lookup is guarded:
  // a missing element must NEVER break the page or the sidebar links
  // (which are plain <a href="..."> links and work even if JS fails).
  if (typeof document === 'undefined') return;

  var PAGE = (document.body && document.body.getAttribute('data-page')) || 'index';

  var supabaseClient = null;
  if (typeof window !== 'undefined' && window.supabase && window.supabase.createClient) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  }

  var currentUser = null;
  var apps = [];
  var currentFilter = 'All';
  var searchText = '';
  var statusChart = null;
  var authMode = 'login'; // 'login' or 'signup'
  var urlParamsApplied = false;

  function $(id) { return document.getElementById(id); }
  function params() {
    try { return new URLSearchParams(window.location.search || ''); } catch (e) { return { get: function () { return null; } }; }
  }

  var authForm = $('auth-form');
  var authError = $('auth-error');
  var authInfo = $('auth-info');
  var loginBtn = $('login-btn');
  var authTitle = $('auth-title');
  var authSubtitle = $('auth-subtitle');
  var modeToggle = $('mode-toggle');
  var switchText = $('switch-text');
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
  var topSearch = $('top-search');
  var sampleBtn = $('sample-btn');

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
  function oauthNotReady(provider) {
    showAuthInfo(provider + ' login is not set up yet — use email + password for now.');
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
    if (!iso) return 'No date';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function initialColour(name) {
    var code = (name || '?').charCodeAt(0) || 0;
    return INITIAL_COLOURS[code % INITIAL_COLOURS.length];
  }

  function getFiltered() {
    var q = searchText.trim().toLowerCase();
    return apps.filter(function (a) {
      if (currentFilter !== 'All' && a.status !== currentFilter) return false;
      if (!q) return true;
      return [a.company, a.role, a.notes, a.status].join(' ').toLowerCase().indexOf(q) !== -1;
    });
  }

  function renderChart(stats) {
    var canvas = $('status-chart');
    var note = $('chart-note');
    if (!canvas) return;
    if (typeof window === 'undefined' || !window.Chart) { if (note) note.hidden = false; return; }
    if (note) note.hidden = true;
    var data = [stats.shortlisted, stats.inProgress, stats.rejected];
    if (statusChart) statusChart.destroy();
    statusChart = new window.Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Shortlisted', 'In Progress', 'Rejected'],
        datasets: [{ data: data, backgroundColor: ['#6d28d9', '#3b82f6', '#d1d5db'], borderWidth: 3, borderColor: '#ffffff', cutout: '72%' }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: true } } }
    });
  }

  function setChange(id, n) {
    var el = $(id);
    if (!el) return;
    el.textContent = n > 0 ? '\u2191 +' + n + ' this week' : '';
  }

  function insightsHtml() {
    return generateInsights(apps).map(function (x) {
      return '<li><span class="ico" aria-hidden="true">' + x.icon + '</span><span>' + escapeHtml(x.text) + '</span></li>';
    }).join('');
  }

  // Dashboard page only (dashboard.html). Returns immediately elsewhere.
  function renderDashboard() {
    var totalEl = $('count-total');
    if (!totalEl) return;
    var stats = computeDashboardStats(apps);
    totalEl.textContent = stats.total;
    var sEl = $('count-shortlisted'); if (sEl) sEl.textContent = stats.shortlisted;
    var pEl = $('count-inprogress'); if (pEl) pEl.textContent = stats.inProgress;
    var rEl = $('count-rejected'); if (rEl) rEl.textContent = stats.rejected;
    setChange('change-total', stats.weekly.Total);
    setChange('change-shortlisted', stats.weekly.Shortlisted);
    setChange('change-inprogress', stats.weekly.InProgress);
    setChange('change-rejected', stats.weekly.Rejected);
    var srEl = $('success-rate'); if (srEl) srEl.textContent = stats.successRate + '%';
    renderChart(stats);
    var legend = $('progress-legend');
    if (legend) {
      legend.innerHTML =
        '<li><span class="dot" style="background:#6d28d9"></span> Shortlisted <span class="pct">' + stats.shortlistedPct + '%</span></li>' +
        '<li><span class="dot" style="background:#3b82f6"></span> In Progress <span class="pct">' + stats.inProgressPct + '%</span></li>' +
        '<li><span class="dot" style="background:#d1d5db"></span> Rejected <span class="pct">' + stats.rejectedPct + '%</span></li>';
    }
    var insightsEl = $('ai-insights-list');
    if (insightsEl) insightsEl.innerHTML = insightsHtml();
    var tasksEl = $('tasks-list');
    if (tasksEl) {
      tasksEl.innerHTML = buildTasks(apps).map(function (t) {
        return '<li><span class="task-dot" aria-hidden="true"></span><div><strong>' + escapeHtml(t.title) + '</strong><br><span class="task-due">' + escapeHtml(t.dueText) + '</span></div></li>';
      }).join('');
    }
    var bell = $('bell-count');
    if (bell) {
      var soon = apps.filter(function (a) {
        var left = daysLeft(a.deadline || '');
        return left !== null && left <= 7;
      }).length;
      bell.textContent = String(soon);
      bell.hidden = soon === 0;
    }
    var rowsEl = $('recent-rows');
    var recentEmpty = $('recent-empty');
    if (rowsEl) {
      var recent = apps.slice().sort(function (a, b) {
        return (b.applied_date || '').localeCompare(a.applied_date || '');
      }).slice(0, 5);
      if (recentEmpty) recentEmpty.hidden = recent.length !== 0;
      rowsEl.innerHTML = recent.map(function (a) {
        var initial = (a.company || '?').charAt(0).toUpperCase();
        return '<tr><td><span class="company-cell"><span class="company-initial" style="background:' + initialColour(a.company) + '">' + escapeHtml(initial) + '</span>' + escapeHtml(a.company) + '</span></td>' +
          '<td>' + escapeHtml(a.role) + '</td>' +
          '<td><span class="status status-' + a.status.toLowerCase() + '">' + escapeHtml(a.status) + '</span></td>' +
          '<td>' + escapeHtml(formatDate(a.applied_date)) + '</td>' +
          '<td><a class="link-btn" href="applications.html?edit=' + encodeURIComponent(a.id) + '">View &rarr;</a></td></tr>';
      }).join('');
    }
  }

  // Job Suggestions page only (suggestions.html).
  function renderSuggestions() {
    var suggEl = $('suggestions-list');
    if (!suggEl) return;
    suggEl.innerHTML = buildSuggestions(apps).map(function (s) {
      return '<div class="suggestion"><strong>' + escapeHtml(s.role) + '</strong><br><span class="muted">' + escapeHtml(s.company) + '</span>' +
        '<p class="muted">' + escapeHtml(s.reason) + '</p>' +
        '<a class="btn small primary" href="applications.html?company=' + encodeURIComponent(s.company) + '&role=' + encodeURIComponent(s.role) + '">Apply here &rarr;</a></div>';
    }).join('');
  }

  // Applications page only (applications.html): deadlines timeline.
  function renderDeadlines() {
    if (!deadlinesEl) return;
    var withDeadlines = sortByDeadline(apps);
    if (withDeadlines.length === 0) {
      deadlinesEl.innerHTML = '<li>No deadlines yet — add a deadline when you add an application.</li>';
    } else {
      deadlinesEl.innerHTML = withDeadlines.map(function (a) {
        var left = daysLeft(a.deadline);
        var leftText = left === null ? '' : (left < 0 ? ' — overdue by ' + Math.abs(left) + ' day(s)' : left === 0 ? ' — due today' : ' — ' + left + ' day(s) left');
        var urgent = left !== null && left <= 3 ? ' urgent' : '';
        return '<li class="deadline-item' + urgent + '"><span>' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) +
          ' <span class="status status-' + a.status.toLowerCase() + '">' + escapeHtml(a.status) + '</span></span>' +
          '<span class="due">' + escapeHtml(formatDate(a.deadline)) + escapeHtml(leftText) + '</span></li>';
      }).join('');
    }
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

  // Applications page only (applications.html): the full list.
  function renderList() {
    if (!appsList) return;
    var filtered = getFiltered();
    if (emptyMsg) emptyMsg.hidden = filtered.length !== 0;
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
        '<a class="btn small" href="ai.html?company=' + encodeURIComponent(a.company) + '&role=' + encodeURIComponent(a.role) + '">AI tools</a>' +
        '<button type="button" class="btn small danger-outline" data-delete="' + escapeHtml(a.id) + '">Delete</button>' +
        '</div></li>';
    }).join('');
    if (sampleBtn) {
      sampleBtn.disabled = apps.length !== 0;
      sampleBtn.textContent = apps.length === 0 ? 'Load sample data' : 'Sample data loaded';
    }
    renderFollowupSelect();
  }

  // Profile page only (profile.html).
  function renderProfile() {
    var el = $('profile-summary');
    if (!el || !currentUser) return;
    var stats = computeDashboardStats(apps);
    el.textContent = stats.total + ' application(s) — ' + stats.shortlisted + ' shortlisted, ' + stats.inProgress + ' in progress, ' + stats.rejected + ' rejected. Success rate ' + stats.successRate + '%.';
  }

  // AI Insights page only (ai.html): the insights card.
  function renderAIInsights() {
    var el = $('ai-insights-list-2');
    if (el) el.innerHTML = insightsHtml();
    var el2 = $('ai-insights-list');
    if (el2 && PAGE === 'ai') el2.innerHTML = insightsHtml();
  }

  function render() {
    renderDashboard();
    renderList();
    renderDeadlines();
    renderSuggestions();
    renderFollowupSelect();
    renderProfile();
    renderAIInsights();
  }

  function resetForm() {
    if (!form) return;
    form.reset();
    if (editIdInput) editIdInput.value = '';
    if (formTitle) formTitle.textContent = 'Add application';
    if (submitBtn) submitBtn.textContent = 'Add application';
    if (cancelEditBtn) cancelEditBtn.hidden = true;
    if (formError) formError.hidden = true;
  }

  function fillForm(a) {
    if (!form) return;
    if (editIdInput) editIdInput.value = a.id;
    var c = $('company'); if (c) c.value = a.company;
    var r = $('role'); if (r) r.value = a.role;
    var s = $('status'); if (s) s.value = a.status;
    var ad = $('applied-date'); if (ad) ad.value = a.applied_date || '';
    var dl = $('deadline'); if (dl) dl.value = a.deadline || '';
    var n = $('notes'); if (n) n.value = a.notes || '';
    if (formTitle) formTitle.textContent = 'Edit application';
    if (submitBtn) submitBtn.textContent = 'Save changes';
    if (cancelEditBtn) cancelEditBtn.hidden = false;
  }

  function startEdit(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    if (PAGE !== 'applications') {
      window.location.href = 'applications.html?edit=' + encodeURIComponent(id);
      return;
    }
    fillForm(a);
    var c = $('company'); if (c) c.focus();
  }

  function startAI(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    window.location.href = 'ai.html?company=' + encodeURIComponent(a.company) + '&role=' + encodeURIComponent(a.role);
  }

  // Prefill from ?edit= / ?company= / ?role= / ?q= in the URL (after data loads).
  function applyUrlParams() {
    if (urlParamsApplied) return;
    urlParamsApplied = true;
    var q = params();
    if (PAGE === 'applications') {
      var editId = q.get('edit');
      if (editId) { startEdit(editId); return; }
      var company = q.get('company');
      var role = q.get('role');
      var c = $('company'); if (c && company) c.value = company;
      var r = $('role'); if (r && role) r.value = role;
      var query = q.get('q');
      if (query) {
        searchText = query;
        if (searchInput) searchInput.value = query;
        if (topSearch) topSearch.value = query;
        renderList();
      }
    }
    if (PAGE === 'ai') {
      var ac = $('ai-company'); if (ac && q.get('company')) ac.value = q.get('company');
      var ar = $('ai-role'); if (ar && q.get('role')) ar.value = q.get('role');
    }
  }

  async function deleteApp(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    if (!window.confirm('Delete ' + a.company + ' — ' + a.role + '?')) return;
    if (!supabaseClient) return;
    var res = await supabaseClient.from('applications').delete().eq('id', id);
    if (res.error) { alert('Could not delete: ' + res.error.message); return; }
    if (editIdInput && editIdInput.value === id) resetForm();
    await loadApps();
  }

  async function loadApps() {
    if (!currentUser) { apps = []; render(); return; }
    if (!supabaseClient) {
      if (formError) {
        formError.textContent = 'Supabase did not load. Check your internet connection and refresh the page.';
        formError.hidden = false;
      }
      return;
    }
    var res = await supabaseClient.from('applications')
      .select('*').eq('user_id', currentUser.id).order('deadline');
    if (res.error) {
      if (formError) {
        formError.textContent = 'Could not load your applications: ' + res.error.message;
        formError.hidden = false;
      }
      return;
    }
    apps = res.data || [];
    render();
    applyUrlParams();
  }

  function setUserBits(user) {
    if (!user) return;
    var name = displayNameFromEmail(user.email || '');
    var userNameEl = $('user-name');
    if (userNameEl) userNameEl.textContent = name.full;
    var avatarEl = $('user-avatar');
    if (avatarEl) avatarEl.textContent = name.first.charAt(0).toUpperCase();
    var welcomeEl = $('welcome-name');
    if (welcomeEl) welcomeEl.textContent = name.first;
    var profileEmail = $('profile-email');
    if (profileEmail) profileEmail.textContent = user.email || '';
  }

  function setLoggedIn(user) {
    currentUser = user || null;
    if (user) {
      setUserBits(user);
      if (PAGE === 'index') {
        // Already logged in: go to the real dashboard page.
        window.location.href = 'dashboard.html';
        return;
      }
      loadApps();
      if (PAGE === 'profile') checkResume();
    } else {
      apps = [];
      if (PAGE !== 'index') {
        // Not logged in: this page needs a login first.
        window.location.href = 'index.html';
      }
    }
  }

  async function doLogout() {
    // BUG FIX (v3.5.6): signOut() is async. The old code did NOT wait for
    // it — it redirected to index.html immediately, while the session was
    // still in the browser. index.html then saw the session and sent the
    // user straight back to dashboard.html, so logout looked broken.
    try {
      if (supabaseClient) await supabaseClient.auth.signOut();
    } catch (e) {}
    // Safety net: remove any leftover Supabase session from this browser.
    try {
      Object.keys(window.localStorage).forEach(function (k) {
        if (k.indexOf('sb-') === 0 && k.indexOf('-auth-token') !== -1) window.localStorage.removeItem(k);
      });
    } catch (e) {}
    currentUser = null;
    window.location.replace('index.html');
  }

  function setAuthMode(mode) {
    authMode = mode;
    if (!authTitle) return;
    if (mode === 'signup') {
      authTitle.textContent = 'Create Account!';
      if (authSubtitle) authSubtitle.textContent = 'Sign up to start tracking your applications';
      if (loginBtn) loginBtn.textContent = 'Create Account \u2192';
      if (switchText) switchText.textContent = 'Already have an account?';
      if (modeToggle) modeToggle.textContent = 'Log In';
    } else {
      authTitle.textContent = 'Welcome Back!';
      if (authSubtitle) authSubtitle.textContent = 'Sign in to continue to ApplyTrack AI';
      if (loginBtn) loginBtn.textContent = 'Sign In \u2192';
      if (switchText) switchText.textContent = 'Don\u2019t have an account?';
      if (modeToggle) modeToggle.textContent = 'Sign Up';
    }
    if (authError) authError.hidden = true;
    if (authInfo) authInfo.hidden = true;
  }

  // Auth: submit = Log in or Sign up, depending on the mode. (index.html only)
  if (authForm) authForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    var emailEl = $('auth-email');
    var passEl = $('auth-password');
    var email = emailEl ? emailEl.value.trim() : '';
    var password = passEl ? passEl.value : '';
    if (!email || !password) { showAuthError('Enter your email and a password (at least 6 characters).'); return; }
    if (!supabaseClient) { showAuthError('Supabase did not load. Check your internet connection and refresh the page.'); return; }
    if (authMode === 'signup') {
      var sign = await supabaseClient.auth.signUp({ email: email, password: password });
      if (sign.error) { showAuthError(friendlyAuthError(sign.error)); return; }
      if (sign.data.user && !sign.data.session) {
        showAuthInfo('Account created. Please check your email to confirm it, then log in.');
        return;
      }
      showAuthInfo('Account created — you are logged in.');
      setLoggedIn(sign.data.user);
      return;
    }
    var res = await supabaseClient.auth.signInWithPassword({ email: email, password: password });
    if (res.error) { showAuthError(friendlyAuthError(res.error)); return; }
    if (authError) authError.hidden = true;
    if (authInfo) authInfo.hidden = true;
    setLoggedIn(res.data.user);
  });

  if (modeToggle) modeToggle.addEventListener('click', function () {
    setAuthMode(authMode === 'login' ? 'signup' : 'login');
  });

  // Show / hide password (eye button on the login page).
  var togglePw = $('toggle-password');
  if (togglePw) togglePw.addEventListener('click', function () {
    var passEl = $('auth-password');
    if (!passEl) return;
    var show = passEl.type === 'password';
    passEl.type = show ? 'text' : 'password';
    togglePw.textContent = show ? '\uD83D\uDE48' : '\uD83D\uDC41';
    togglePw.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    togglePw.title = show ? 'Hide password' : 'Show password';
  });

  // Forgot password: real Supabase reset email. The link goes to
  // reset-password.html, where the user sets a new password.
  var forgotBtn = $('forgot-btn');
  if (forgotBtn) forgotBtn.addEventListener('click', async function () {
    var emailEl = $('auth-email');
    var email = emailEl ? emailEl.value.trim() : '';
    if (!email || email.indexOf('@') === -1) {
      showAuthError('Type your email in the Email box above first, then click Forgot Password.');
      return;
    }
    if (!supabaseClient) { showAuthError('Supabase did not load. Check your internet connection and refresh the page.'); return; }
    var res = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: 'https://applytrack-ai.vercel.app/reset-password.html'
    });
    if (res.error) { showAuthError(friendlyAuthError(res.error)); return; }
    showAuthInfo('Reset link sent to ' + email + ' — check your inbox (and spam), then open the link to set a new password.');
  });

  // Google / GitHub login: real Supabase OAuth. This works only after the
  // provider is turned ON in Supabase (Authentication > Sign In / Providers)
  // with its Client ID + Secret. Until then Supabase returns an error and
  // we show a plain message instead of crashing.
  function oauthLogin(provider, label) {
    if (!supabaseClient) { showAuthError('Supabase did not load. Check your internet connection and refresh the page.'); return; }
    supabaseClient.auth.signInWithOAuth({
      provider: provider,
      options: { redirectTo: 'https://applytrack-ai.vercel.app/dashboard.html' }
    }).then(function (res) {
      if (res && res.error) showAuthInfo(label + ' login is not enabled yet in Supabase — use email + password for now.');
    }).catch(function () {
      showAuthInfo(label + ' login is not enabled yet in Supabase — use email + password for now.');
    });
  }
  var googleBtn = $('google-btn');
  if (googleBtn) googleBtn.addEventListener('click', function () { oauthLogin('google', 'Google'); });
  var githubBtn = $('github-btn');
  if (githubBtn) githubBtn.addEventListener('click', function () { oauthLogin('github', 'GitHub'); });

  var logoutNav = $('logout-nav');
  if (logoutNav) logoutNav.addEventListener('click', doLogout);
  var logoutBtn2 = $('logout-btn-2');
  if (logoutBtn2) logoutBtn2.addEventListener('click', doLogout);
  var logoutBtn3 = $('logout-btn-3');
  if (logoutBtn3) logoutBtn3.addEventListener('click', doLogout);

  // Theme toggle (settings.html; in-memory only, resets on reload).
  var themeBtn = $('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var html = document.documentElement;
    var dark = html.getAttribute('data-theme') === 'dark';
    html.setAttribute('data-theme', dark ? 'light' : 'dark');
    themeBtn.textContent = dark ? 'Toggle dark mode' : 'Toggle light mode';
  });

  // Add / edit submit. (applications.html only)
  if (form) form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!currentUser) return;
    var companyEl = $('company');
    var roleEl = $('role');
    var statusEl = $('status');
    var appliedEl = $('applied-date');
    var company = companyEl ? companyEl.value.trim() : '';
    var role = roleEl ? roleEl.value.trim() : '';
    var status = statusEl ? statusEl.value : '';
    var appliedDate = appliedEl ? appliedEl.value : '';
    if (!company || !role || STATUSES.indexOf(status) === -1 || !appliedDate) return;
    var deadlineEl = $('deadline');
    var notesEl = $('notes');
    var data = {
      company: company, role: role, status: status,
      applied_date: appliedDate, deadline: deadlineEl && deadlineEl.value ? deadlineEl.value : null,
      notes: notesEl && notesEl.value.trim() ? notesEl.value.trim() : null
    };
    var res;
    if (editIdInput && editIdInput.value) {
      res = await supabaseClient.from('applications').update(data).eq('id', editIdInput.value);
    } else {
      data.user_id = currentUser.id;
      res = await supabaseClient.from('applications').insert(data);
    }
    if (res.error) {
      if (formError) {
        formError.textContent = 'Could not save: ' + res.error.message;
        formError.hidden = false;
      }
      return;
    }
    resetForm();
    await loadApps();
  });

  if (cancelEditBtn) cancelEditBtn.addEventListener('click', resetForm);

  // Edit / delete buttons in the applications list (event delegation).
  if (appsList) appsList.addEventListener('click', function (e) {
    var editBtn = e.target.closest('[data-edit]');
    if (editBtn) { startEdit(editBtn.getAttribute('data-edit')); return; }
    var delBtn = e.target.closest('[data-delete]');
    if (delBtn) deleteApp(delBtn.getAttribute('data-delete'));
  });

  // Search: list search (applications.html) filters in place;
  // top-bar search goes to applications.html?q=... from other pages.
  function applySearch(value) {
    searchText = value;
    if (searchInput && searchInput.value !== value) searchInput.value = value;
    if (topSearch && topSearch.value !== value) topSearch.value = value;
    renderList();
  }
  if (searchInput) searchInput.addEventListener('input', function () { applySearch(searchInput.value); });
  if (topSearch) {
    topSearch.addEventListener('input', function () {
      if (PAGE === 'applications') applySearch(topSearch.value);
    });
    topSearch.addEventListener('change', function () {
      if (PAGE !== 'applications' && topSearch.value.trim()) {
        window.location.href = 'applications.html?q=' + encodeURIComponent(topSearch.value.trim());
      }
    });
  }

  var filtersEl = $('filters');
  if (filtersEl) filtersEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-filter]');
    if (!btn) return;
    currentFilter = btn.getAttribute('data-filter');
    document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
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

  // ---------- AI Tools (ai.html only) ----------
  function getAIInputs() {
    var jdEl = $('ai-jd');
    var jd = jdEl ? jdEl.value : '';
    var hidden = $('match-text');
    if (hidden) hidden.value = jd;
    var skillsEl = $('skills-input');
    var companyEl = $('ai-company');
    var roleEl = $('ai-role');
    return { jdText: jd, skills: parseSkills(skillsEl ? skillsEl.value : ''), company: companyEl ? companyEl.value : '', role: roleEl ? roleEl.value : '' };
  }
  function showResult(id, html) {
    var el = $(id);
    if (!el) return;
    el.hidden = false;
    el.innerHTML = html;
  }
  function renderDemoMatch(inp) {
    var m = computeMatch(inp.jdText, inp.skills);
    showResult('match-result',
      '<p><span class="match-score">' + m.score + ' / 100</span></p>' +
      '<p><strong>Matched skills:</strong> ' + (m.matched.length ? escapeHtml(m.matched.join(', ')) : 'None') + '</p>' +
      '<p><strong>Missing skills:</strong> ' + (m.missing.length ? escapeHtml(m.missing.join(', ')) : 'None — all your skills found!') + '</p>' +
      '<p class="muted">Demo score — keyword-based (Gemini not set up / unavailable). It only checks whether your listed skills appear in the job description.</p>');
  }
  var matchBtn = $('match-btn');
  if (matchBtn) matchBtn.addEventListener('click', async function () {
    var inp = getAIInputs();
    if (!inp.jdText.trim()) { showResult('match-result', '<p>Paste a job description first, then tap “Match score”.</p>'); return; }
    showResult('match-result', '<p>Checking with Gemini AI…</p>');
    try {
      var real = await fetchRealMatch(inp);
      var html = '<p><span class="match-score">' + real.score + ' / 100</span> <span class="ai-tag">Real AI &bull; Gemini</span></p>';
      if (real.summary) html += '<p>' + escapeHtml(real.summary) + '</p>';
      html += '<p><strong>Missing skills:</strong> ' + (real.missingSkills && real.missingSkills.length ? escapeHtml(real.missingSkills.join(', ')) : 'None — Gemini found all your skills in this job.') + '</p>';
      if (real.suggestions && real.suggestions.length) {
        html += '<p><strong>What to do next:</strong></p><ul>' +
          real.suggestions.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('') + '</ul>';
      }
      showResult('match-result', html);
    } catch (e) {
      // Gemini not set up, failed, or no network — fall back to the
      // keyword demo score, and label it honestly as a demo.
      renderDemoMatch(inp);
    }
  });
  function renderDemoGap(inp) {
    var g = skillGap(inp.jdText, inp.skills);
    var html = '<p><strong>Match: ' + g.score + ' / 100</strong></p>';
    if (!g.gaps.length) {
      html += '<p>No skill gaps — the job description mentions all your skills.</p>';
    } else {
      html += '<p><strong>Missing skills — learn these next:</strong></p><ul>' +
        g.gaps.map(function (x) { return '<li><strong>' + escapeHtml(x.skill) + '</strong> — ' + escapeHtml(x.learnNext) + '</li>'; }).join('') + '</ul>';
    }
    if (g.matched.length) html += '<p><strong>You already have:</strong> ' + escapeHtml(g.matched.join(', ')) + '</p>';
    html += '<p class="muted">Demo — keyword-based (Gemini not set up / unavailable). It only checks whether your listed skills appear in the job description.</p>';
    showResult('gap-result', html);
  }
  var gapBtn = $('gap-btn');
  if (gapBtn) gapBtn.addEventListener('click', async function () {
    var inp = getAIInputs();
    if (!inp.jdText.trim()) { showResult('gap-result', '<p>Paste a job description first, then tap “Skill gap analysis”.</p>'); return; }
    showResult('gap-result', '<p>Checking with Gemini AI…</p>');
    try {
      var real = await fetchRealAI('gap', inp);
      var html = '<p><strong>Match: ' + real.score + ' / 100</strong> <span class="ai-tag">Real AI &bull; Gemini</span></p>';
      if (real.summary) html += '<p>' + escapeHtml(real.summary) + '</p>';
      if (!real.gaps.length) {
        html += '<p>No skill gaps — Gemini found all the skills this job asks for.</p>';
      } else {
        html += '<p><strong>Missing skills — learn these next:</strong></p><ul>' +
          real.gaps.map(function (x) { return '<li><strong>' + escapeHtml(x.skill) + '</strong> — ' + escapeHtml(x.learnNext) + '</li>'; }).join('') + '</ul>';
      }
      if (real.matched.length) html += '<p><strong>You already have:</strong> ' + escapeHtml(real.matched.join(', ')) + '</p>';
      showResult('gap-result', html);
    } catch (e) {
      // Gemini not set up, failed, or no network — fall back to the
      // keyword demo, and label it honestly as a demo.
      renderDemoGap(inp);
    }
  });
  function setCoverSource(real) {
    var label = document.querySelector('label[for="cover-output"]');
    if (!label) return;
    label.innerHTML = real
      ? '<strong>Your cover letter</strong> — Real AI &bull; Gemini — edit it, then copy it.'
      : '<strong>Your cover letter</strong> — demo (keyword-based, Gemini not set up / unavailable) — edit it, then copy it.';
  }
  var coverBtn = $('cover-btn');
  if (coverBtn) coverBtn.addEventListener('click', async function () {
    var inp = getAIInputs();
    var box = $('cover-result');
    if (box) box.hidden = false;
    var out = $('cover-output');
    if (!out) return;
    out.value = 'Writing with Gemini AI…';
    try {
      var real = await fetchRealAI('cover', inp);
      out.value = real.letter;
      setCoverSource(true);
    } catch (e) {
      // Gemini not set up, failed, or no network — fall back to the
      // keyword demo letter, and label it honestly as a demo.
      out.value = generateCoverLetter(inp);
      setCoverSource(false);
    }
  });
  var copyCoverBtn = $('copy-cover-btn');
  if (copyCoverBtn) copyCoverBtn.addEventListener('click', function () {
    var out = $('cover-output');
    if (!out) return;
    out.select();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value);
    else if (document.execCommand) document.execCommand('copy');
  });
  function renderDemoInterview(inp) {
    var qs = generateInterviewQuestions(inp);
    showResult('interview-result',
      '<p><strong>5 likely interview questions' + (inp.company ? ' for ' + escapeHtml(inp.company) : '') + ':</strong></p><ol>' +
      qs.map(function (q) { return '<li>' + escapeHtml(q) + '</li>'; }).join('') + '</ol>' +
      '<p class="muted">Demo — keyword-based (Gemini not set up / unavailable). Tip: answer each one with a real project example.</p>');
  }
  var interviewBtn = $('interview-btn');
  if (interviewBtn) interviewBtn.addEventListener('click', async function () {
    var inp = getAIInputs();
    showResult('interview-result', '<p>Checking with Gemini AI…</p>');
    try {
      var real = await fetchRealAI('interview', inp);
      showResult('interview-result',
        '<p><strong>5 likely interview questions' + (inp.company ? ' for ' + escapeHtml(inp.company) : '') + ':</strong> <span class="ai-tag">Real AI &bull; Gemini</span></p><ol>' +
        real.questions.map(function (q) { return '<li>' + escapeHtml(q) + '</li>'; }).join('') + '</ol>' +
        '<p class="muted">Tip: answer each one with a real project example.</p>');
    } catch (e) {
      // Gemini not set up, failed, or no network — fall back to the
      // keyword demo questions, and label them honestly as a demo.
      renderDemoInterview(inp);
    }
  });
  function renderDemoFollowup(chosen, s) {
    showResult('followup-result',
      '<p><strong>' + (s.needed ? 'Follow up now' : 'No follow-up needed yet') + (chosen ? ' — ' + escapeHtml(chosen.company) + ' (' + escapeHtml(chosen.role) + ')' : '') + '</strong></p>' +
      '<p>' + escapeHtml(s.text) + '</p>' +
      '<p class="muted">Demo — keyword-based (Gemini not set up / unavailable).</p>');
  }
  var followupBtn = $('followup-btn');
  if (followupBtn) followupBtn.addEventListener('click', async function () {
    var sel = $('followup-app');
    var chosen = null;
    if (sel && sel.value) chosen = apps.find(function (x) { return x.id === sel.value; });
    if (!chosen) {
      var applied = apps.filter(function (x) { return x.status === 'Applied'; })
        .sort(function (a, b) { return (a.applied_date || '').localeCompare(b.applied_date || ''); });
      chosen = applied[0] || null;
    }
    if (!chosen && apps.length) {
      showResult('followup-result', '<p>No “Applied” application to follow up on — add one first, or load sample data.</p>');
      return;
    }
    showResult('followup-result', '<p>Checking with Gemini AI…</p>');
    try {
      var days = null;
      if (chosen && chosen.applied_date) {
        var appliedMs = new Date(chosen.applied_date + 'T00:00:00').getTime();
        if (!isNaN(appliedMs)) days = Math.floor((Date.now() - appliedMs) / (1000 * 60 * 60 * 24));
      }
      var real = await fetchRealAI('followup', {
        jdText: '', skills: [], company: chosen ? chosen.company : '',
        role: chosen ? chosen.role : '', appliedDate: chosen ? (chosen.applied_date || '') : '',
        daysSinceApplied: days
      });
      showResult('followup-result',
        '<p><strong>' + (real.needed ? 'Follow up now' : 'No follow-up needed yet') + (chosen ? ' — ' + escapeHtml(chosen.company) + ' (' + escapeHtml(chosen.role) + ')' : '') + '</strong> <span class="ai-tag">Real AI &bull; Gemini</span></p>' +
        '<p>' + escapeHtml(real.text) + '</p>');
    } catch (e) {
      // Gemini not set up, failed, or no network — fall back to the
      // keyword demo suggestion, and label it honestly as a demo.
      renderDemoFollowup(chosen, followUpSuggestion(chosen));
    }
  });

  // ---------- Resume upload (profile.html only) ----------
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
    a.href = url; a.download = 'resume.pdf'; a.click();
    URL.revokeObjectURL(url);
  });

  // On load: check for an existing session.
  // - index.html: logged in -> go to dashboard.html; logged out -> stay.
  // - every other page: logged out -> go to index.html; logged in -> load data.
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
