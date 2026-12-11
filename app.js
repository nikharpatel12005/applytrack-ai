// ApplyTrack AI — Supabase version (login + real database).
// Data is saved in Supabase, not in this browser. No browser storage is used.
// The key below is the Supabase PUBLISHABLE key — it is safe to use in a
// browser, and Row Level Security makes sure each user only sees their own
// applications. NEVER put the secret / service_role key here.
(function () {
  'use strict';

  var SUPABASE_URL = 'https://pfxyvktwgjhmhurtmohr.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_CerLT7j3Z6fVxNdex3nTkw_F4c7dpHE';

  var STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected'];

  // Sample skills for the demo match score (not Bedrock/Gemini yet).
  var SAMPLE_SKILLS = [
    { name: 'Python', aliases: ['python'] },
    { name: 'JavaScript', aliases: ['javascript', 'js'] },
    { name: 'SQL', aliases: ['sql'] },
    { name: 'AWS', aliases: ['aws', 'amazon web services'] },
    { name: 'React', aliases: ['react'] }
  ];

  var SAMPLE_DATA = [
    { company: 'Google', role: 'Software Engineer Intern', status: 'Applied', applied_date: '2026-12-10', deadline: '2026-12-22', notes: '' },
    { company: 'Microsoft', role: 'SDE Intern', status: 'Interview', applied_date: '2026-12-10', deadline: '2026-12-22', notes: '' },
    { company: 'Amazon', role: 'SDE Intern', status: 'Offer', applied_date: '2026-12-08', deadline: '2026-12-15', notes: '' }
  ];

  var supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  var currentUser = null;
  var apps = [];
  var currentFilter = 'All';
  var searchText = '';

  // Elements.
  var authForm = document.getElementById('auth-form');
  var authError = document.getElementById('auth-error');
  var authInfo = document.getElementById('auth-info');
  var loggedInBox = document.getElementById('logged-in');
  var userEmailEl = document.getElementById('user-email');
  var tracker = document.getElementById('tracker');
  var form = document.getElementById('app-form');
  var formTitle = document.getElementById('form-title');
  var submitBtn = document.getElementById('submit-btn');
  var cancelEditBtn = document.getElementById('cancel-edit');
  var editIdInput = document.getElementById('edit-id');
  var formError = document.getElementById('form-error');
  var appsList = document.getElementById('apps');
  var emptyMsg = document.getElementById('empty-msg');
  var deadlinesEl = document.getElementById('deadlines');
  var searchInput = document.getElementById('search');
  var sampleBtn = document.getElementById('sample-btn');

  function showAuthError(msg) {
    authError.textContent = msg;
    authError.hidden = false;
    authInfo.hidden = true;
  }

  function showAuthInfo(msg) {
    authInfo.textContent = msg;
    authInfo.hidden = false;
    authError.hidden = true;
  }

  function friendlyAuthError(error) {
    if (!error) return 'Something went wrong. Please try again.';
    var m = String(error.message || error);
    if (/invalid login/i.test(m)) return 'Wrong email or password. Please try again.';
    if (/already registered|already exists/i.test(m)) return 'This email is already registered. Try logging in instead.';
    if (/email.*confirm/i.test(m)) return 'Please check your email and confirm your account, then log in.';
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

  function renderDashboard() {
    var counts = computeCounts(apps);
    document.getElementById('count-total').textContent = counts.Total;
    document.getElementById('count-applied').textContent = counts.Applied;
    document.getElementById('count-interview').textContent = counts.Interview;
    document.getElementById('count-offer').textContent = counts.Offer;
    document.getElementById('count-rejected').textContent = counts.Rejected;

    var withDeadlines = sortByDeadline(apps);
    if (withDeadlines.length === 0) {
      deadlinesEl.innerHTML = '<li>No deadlines yet — add a deadline when you add an application.</li>';
      return;
    }
    deadlinesEl.innerHTML = withDeadlines.map(function (a) {
      return '<li><span>' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) +
        ' <span class="status status-' + a.status.toLowerCase() + '">' + escapeHtml(a.status) + '</span></span>' +
        '<span class="due">' + escapeHtml(formatDate(a.deadline)) + '</span></li>';
    }).join('');
  }

  function renderList() {
    var filtered = getFiltered();
    emptyMsg.hidden = filtered.length !== 0;
    appsList.innerHTML = filtered.map(function (a) {
      var meta = 'Applied ' + escapeHtml(formatDate(a.applied_date)) +
        ' &middot; Deadline: ' + escapeHtml(formatDate(a.deadline));
      return '<li>' +
        '<div class="app-top"><strong>' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) + '</strong>' +
        '<span class="status status-' + a.status.toLowerCase() + '">' + escapeHtml(a.status) + '</span></div>' +
        '<p class="app-meta">' + meta + '</p>' +
        (a.notes ? '<p class="app-notes">' + escapeHtml(a.notes) + '</p>' : '') +
        '<div class="app-actions">' +
        '<button type="button" class="btn small" data-edit="' + escapeHtml(a.id) + '">Edit</button>' +
        '<button type="button" class="btn small danger-outline" data-delete="' + escapeHtml(a.id) + '">Delete</button>' +
        '</div></li>';
    }).join('');
    sampleBtn.disabled = apps.length !== 0;
    sampleBtn.textContent = apps.length === 0 ? 'Load sample data' : 'Sample data loaded';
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
    document.getElementById('company').value = a.company;
    document.getElementById('role').value = a.role;
    document.getElementById('status').value = a.status;
    document.getElementById('applied-date').value = a.applied_date || '';
    document.getElementById('deadline').value = a.deadline || '';
    document.getElementById('notes').value = a.notes || '';
    formTitle.textContent = 'Edit application';
    submitBtn.textContent = 'Save changes';
    cancelEditBtn.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('company').focus();
  }

  async function deleteApp(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    if (!window.confirm('Delete ' + a.company + ' — ' + a.role + '?')) return;
    var res = await supabase.from('applications').delete().eq('id', id);
    if (res.error) { alert('Could not delete: ' + res.error.message); return; }
    if (editIdInput.value === id) resetForm();
    await loadApps();
  }

  async function loadApps() {
    if (!currentUser) { apps = []; render(); return; }
    var res = await supabase.from('applications')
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
      authForm.hidden = true;
      loggedInBox.hidden = false;
      userEmailEl.textContent = user.email || '';
      tracker.hidden = false;
      loadApps();
    } else {
      authForm.hidden = false;
      loggedInBox.hidden = true;
      tracker.hidden = true;
      apps = [];
    }
  }

  // Auth: log in (submit) and sign up (button).
  authForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = document.getElementById('auth-email').value.trim();
    var password = document.getElementById('auth-password').value;
    if (!email || !password) return;
    var res = await supabase.auth.signInWithPassword({ email: email, password: password });
    if (res.error) { showAuthError(friendlyAuthError(res.error)); return; }
    authError.hidden = true;
    authInfo.hidden = true;
    setLoggedIn(res.data.user);
  });

  document.getElementById('signup-btn').addEventListener('click', async function () {
    var email = document.getElementById('auth-email').value.trim();
    var password = document.getElementById('auth-password').value;
    if (!email || !password) { showAuthError('Enter your email and a password (at least 6 characters), then tap Sign up.'); return; }
    var res = await supabase.auth.signUp({ email: email, password: password });
    if (res.error) { showAuthError(friendlyAuthError(res.error)); return; }
    if (res.data.user && !res.data.session) {
      showAuthInfo('Account created. Please check your email to confirm it, then log in.');
      return;
    }
    showAuthInfo('Account created — you are logged in.');
    setLoggedIn(res.data.user);
  });

  document.getElementById('logout-btn').addEventListener('click', async function () {
    await supabase.auth.signOut();
    setLoggedIn(null);
  });

  // Add / edit submit.
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!currentUser) return;
    var company = document.getElementById('company').value.trim();
    var role = document.getElementById('role').value.trim();
    var status = document.getElementById('status').value;
    var appliedDate = document.getElementById('applied-date').value;
    if (!company || !role || STATUSES.indexOf(status) === -1 || !appliedDate) return;
    var data = {
      company: company,
      role: role,
      status: status,
      applied_date: appliedDate,
      deadline: document.getElementById('deadline').value || null,
      notes: document.getElementById('notes').value.trim() || null
    };
    var res;
    if (editIdInput.value) {
      res = await supabase.from('applications').update(data).eq('id', editIdInput.value);
    } else {
      data.user_id = currentUser.id;
      res = await supabase.from('applications').insert(data);
    }
    if (res.error) {
      formError.textContent = 'Could not save: ' + res.error.message;
      formError.hidden = false;
      return;
    }
    resetForm();
    await loadApps();
  });

  cancelEditBtn.addEventListener('click', resetForm);

  // Edit / delete buttons (event delegation, list is re-rendered).
  appsList.addEventListener('click', function (e) {
    var editBtn = e.target.closest('[data-edit]');
    if (editBtn) { startEdit(editBtn.getAttribute('data-edit')); return; }
    var delBtn = e.target.closest('[data-delete]');
    if (delBtn) deleteApp(delBtn.getAttribute('data-delete'));
  });

  // Search + status filters.
  searchInput.addEventListener('input', function () {
    searchText = searchInput.value;
    renderList();
  });

  document.getElementById('filters').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-filter]');
    if (!btn) return;
    currentFilter = btn.getAttribute('data-filter');
    document.querySelectorAll('.filter-btn').forEach(function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderList();
  });

  // Load sample data (only when the user has 0 applications).
  sampleBtn.addEventListener('click', async function () {
    if (!currentUser || apps.length !== 0) return;
    if (!window.confirm('Load the 3 sample applications (Google, Microsoft, Amazon)?')) return;
    var rows = SAMPLE_DATA.map(function (s) {
      return { user_id: currentUser.id, company: s.company, role: s.role, status: s.status, applied_date: s.applied_date, deadline: s.deadline, notes: s.notes };
    });
    var res = await supabase.from('applications').insert(rows);
    if (res.error) { alert('Could not load sample data: ' + res.error.message); return; }
    await loadApps();
  });

  // Demo match score.
  document.getElementById('match-btn').addEventListener('click', function () {
    var text = document.getElementById('match-text').value.toLowerCase();
    var resultEl = document.getElementById('match-result');
    if (!text.trim()) {
      resultEl.hidden = false;
      resultEl.innerHTML = '<p>Paste a job description first, then tap “Check match score”.</p>';
      return;
    }
    var matched = SAMPLE_SKILLS.filter(function (skill) {
      return skill.aliases.some(function (alias) { return text.indexOf(alias) !== -1; });
    });
    var missing = SAMPLE_SKILLS.filter(function (skill) {
      return matched.indexOf(skill) === -1;
    });
    var score = Math.round((matched.length / SAMPLE_SKILLS.length) * 100);
    resultEl.hidden = false;
    resultEl.innerHTML =
      '<p><span class="match-score">' + score + ' / 100</span></p>' +
      '<p><strong>Matched skills:</strong> ' +
      (matched.length ? matched.map(function (s) { return escapeHtml(s.name); }).join(', ') : 'None') + '</p>' +
      '<p><strong>Missing skills:</strong> ' +
      (missing.length ? missing.map(function (s) { return escapeHtml(s.name); }).join(', ') : 'None — all sample skills found!') + '</p>' +
      '<p class="muted">Demo only — this compares against 5 sample skills (Python, JavaScript, SQL, AWS, React), not Bedrock/Gemini.</p>';
  });

  // Expose pure helpers for testing.
  window.__applytrack = { computeCounts: computeCounts, sortByDeadline: sortByDeadline, SAMPLE_SKILLS: SAMPLE_SKILLS };

  // On load: check for an existing session.
  supabase.auth.getSession().then(function (res) {
    setLoggedIn(res.data && res.data.session ? res.data.session.user : null);
  });
  supabase.auth.onAuthStateChange(function (_event, session) {
    setLoggedIn(session ? session.user : null);
  });
})();
