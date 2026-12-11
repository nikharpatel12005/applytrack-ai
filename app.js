// ApplyTrack AI — live demo (no backend).
// Data is stored in the browser only (localStorage). No login, no AWS yet.
(function () {
  'use strict';

  var STORAGE_KEY = 'applytrack-demo-v1';
  var STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected'];

  // Sample skills for the demo match score (not Bedrock yet).
  var SAMPLE_SKILLS = [
    { name: 'Python', aliases: ['python'] },
    { name: 'JavaScript', aliases: ['javascript', 'js'] },
    { name: 'SQL', aliases: ['sql'] },
    { name: 'AWS', aliases: ['aws', 'amazon web services'] },
    { name: 'React', aliases: ['react'] }
  ];

  var SEED = [
    {
      id: 'app-google',
      company: 'Google',
      role: 'Software Engineer Intern',
      status: 'Applied',
      appliedDate: '2026-12-10',
      deadline: '2026-12-22',
      notes: '',
      jobDescription: ''
    },
    {
      id: 'app-microsoft',
      company: 'Microsoft',
      role: 'SDE Intern',
      status: 'Interview',
      appliedDate: '2026-12-10',
      deadline: '2026-12-22',
      notes: '',
      jobDescription: ''
    },
    {
      id: 'app-amazon',
      company: 'Amazon',
      role: 'SDE Intern',
      status: 'Offer',
      appliedDate: '2026-12-08',
      deadline: '2026-12-15',
      notes: '',
      jobDescription: ''
    }
  ];

  var apps = load();
  var currentFilter = 'All';
  var searchText = '';

  var form = document.getElementById('app-form');
  var formTitle = document.getElementById('form-title');
  var submitBtn = document.getElementById('submit-btn');
  var cancelEditBtn = document.getElementById('cancel-edit');
  var editIdInput = document.getElementById('edit-id');
  var appsList = document.getElementById('apps');
  var emptyMsg = document.getElementById('empty-msg');
  var deadlinesEl = document.getElementById('deadlines');
  var searchInput = document.getElementById('search');

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(SEED));
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return JSON.parse(JSON.stringify(SEED));
      return parsed;
    } catch (e) {
      return JSON.parse(JSON.stringify(SEED));
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
  }

  function newId() {
    return 'app-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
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

  function renderDashboard() {
    var counts = { Total: apps.length, Applied: 0, Interview: 0, Offer: 0, Rejected: 0 };
    apps.forEach(function (a) {
      if (counts[a.status] !== undefined) counts[a.status] += 1;
    });
    document.getElementById('count-total').textContent = counts.Total;
    document.getElementById('count-applied').textContent = counts.Applied;
    document.getElementById('count-interview').textContent = counts.Interview;
    document.getElementById('count-offer').textContent = counts.Offer;
    document.getElementById('count-rejected').textContent = counts.Rejected;

    // Upcoming deadlines: soonest first, only applications with a deadline.
    var withDeadlines = apps
      .filter(function (a) { return a.deadline; })
      .slice()
      .sort(function (a, b) { return a.deadline.localeCompare(b.deadline); });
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
      var meta = 'Applied ' + escapeHtml(formatDate(a.appliedDate)) +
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
  }

  function startEdit(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    editIdInput.value = a.id;
    document.getElementById('company').value = a.company;
    document.getElementById('role').value = a.role;
    document.getElementById('status').value = a.status;
    document.getElementById('applied-date').value = a.appliedDate || '';
    document.getElementById('deadline').value = a.deadline || '';
    document.getElementById('notes').value = a.notes || '';
    document.getElementById('job-desc').value = a.jobDescription || '';
    formTitle.textContent = 'Edit application';
    submitBtn.textContent = 'Save changes';
    cancelEditBtn.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('company').focus();
  }

  function deleteApp(id) {
    var a = apps.find(function (x) { return x.id === id; });
    if (!a) return;
    if (!window.confirm('Delete ' + a.company + ' — ' + a.role + '?')) return;
    apps = apps.filter(function (x) { return x.id !== id; });
    if (editIdInput.value === id) resetForm();
    save();
    render();
  }

  // Add / edit submit.
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var company = document.getElementById('company').value.trim();
    var role = document.getElementById('role').value.trim();
    var status = document.getElementById('status').value;
    var appliedDate = document.getElementById('applied-date').value;
    if (!company || !role || STATUSES.indexOf(status) === -1 || !appliedDate) return;
    var data = {
      company: company,
      role: role,
      status: status,
      appliedDate: appliedDate,
      deadline: document.getElementById('deadline').value || '',
      notes: document.getElementById('notes').value.trim(),
      jobDescription: document.getElementById('job-desc').value.trim()
    };
    if (editIdInput.value) {
      var existing = apps.find(function (x) { return x.id === editIdInput.value; });
      if (existing) Object.assign(existing, data);
    } else {
      data.id = newId();
      apps.push(data);
    }
    save();
    resetForm();
    render();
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

  // Reset demo data.
  document.getElementById('reset-btn').addEventListener('click', function () {
    if (!window.confirm('Reset the demo? This deletes your changes and restores the 3 sample applications.')) return;
    apps = JSON.parse(JSON.stringify(SEED));
    save();
    resetForm();
    render();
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
      '<p class="muted">Demo only — this compares against 5 sample skills (Python, JavaScript, SQL, AWS, React), not Bedrock.</p>';
  });

  render();
})();
