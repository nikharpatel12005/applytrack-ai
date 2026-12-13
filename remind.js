// ApplyTrack AI v3.5.5 — scheduled cloud email reminders (final, no diagnostics).
// Vercel Serverless Function: GET /api/remind (called daily by Vercel Cron, 9am IST).
// Finds applications still "Applied" 3+ days after applying and emails each
// user ONE reminder listing them, via Resend (free tier).
// Repeat guard: an application is reminded at most once every 7 days
// (applications.last_reminded_at), so the daily cron does not spam daily.
// Requires one SQL first:
//   alter table public.applications
//     add column if not exists last_reminded_at timestamptz;
// Secrets are NEVER in this file. They live in Vercel environment
// variables: RESEND_API_KEY, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET.

var SUPABASE_URL_FALLBACK = 'https://pfxyvktwgjhmhurtmohr.supabase.co';
var APP_URL = 'https://applytrack-ai.vercel.app';
var RESEND_FROM = 'ApplyTrack AI <onboarding@resend.dev>';
var REPEAT_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json');
  res.json(body);
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function threeDaysAgo() {
  var d = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD, UTC
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  }

  var cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    var auth = req.headers && (req.headers.authorization || req.headers.Authorization);
    if (auth !== 'Bearer ' + cronSecret) {
      return send(res, 401, { error: 'UNAUTHORIZED' });
    }
  } else {
    console.log('WARNING: CRON_SECRET is not set — /api/remind is unauthenticated.');
  }

  var serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  var resendKey = process.env.RESEND_API_KEY;
  if (!serviceKey || !resendKey) {
    return send(res, 503, { error: 'REMIND_NOT_CONFIGURED' });
  }
  var supabaseUrl = process.env.SUPABASE_URL || SUPABASE_URL_FALLBACK;
  var sbHeaders = {
    apikey: serviceKey,
    Authorization: 'Bearer ' + serviceKey,
    Accept: 'application/json'
  };

  // 1) Applications still "Applied", applied 3+ days ago, not reminded in 7 days.
  var appsRes;
  try {
    appsRes = await fetch(
      supabaseUrl + '/rest/v1/applications?select=id,user_id,company,role,applied_date,status,last_reminded_at' +
      '&status=eq.Applied&applied_date=lte.' + threeDaysAgo(),
      { headers: sbHeaders }
    );
  } catch (e) {
    return send(res, 502, { error: 'REMIND_FAILED', reason: 'supabase_fetch_failed' });
  }
  if (!appsRes.ok) {
    return send(res, 502, { error: 'REMIND_FAILED', reason: 'supabase_fetch_failed', supabaseStatus: appsRes.status });
  }
  var apps;
  try { apps = await appsRes.json(); } catch (e) {
    return send(res, 502, { error: 'REMIND_FAILED', reason: 'supabase_fetch_failed' });
  }
  if (!Array.isArray(apps)) apps = [];
  var now = Date.now();
  apps = apps.filter(function (a) {
    if (!a || !a.user_id) return false;
    if (!a.last_reminded_at) return true;
    var t = Date.parse(a.last_reminded_at);
    return isNaN(t) || (now - t) >= REPEAT_AFTER_MS;
  });

  // 2) Group by user.
  var byUser = {};
  var userOrder = [];
  apps.forEach(function (a) {
    if (!byUser[a.user_id]) { byUser[a.user_id] = []; userOrder.push(a.user_id); }
    byUser[a.user_id].push(a);
  });

  // 3) One email per user; stamp last_reminded_at after a successful send.
  var sent = 0;
  var skipped = 0;
  for (var i = 0; i < userOrder.length; i++) {
    var userApps = byUser[userOrder[i]];

    var email = '';
    try {
      var userRes = await fetch(
        supabaseUrl + '/auth/v1/admin/users/' + encodeURIComponent(userOrder[i]),
        { headers: sbHeaders }
      );
      if (userRes.ok) {
        var userData = await userRes.json();
        email = (userData && userData.email) || '';
      }
    } catch (e) { email = ''; }
    if (!email) { skipped++; continue; }

    var items = userApps.map(function (a) {
      return '<li><strong>' + escapeHtml(a.company) + ' — ' + escapeHtml(a.role) +
        '</strong> (applied ' + escapeHtml(a.applied_date || '') + ')</li>';
    }).join('');
    var html = '<p>Hi,</p>' +
      '<p>These applications are still marked <strong>Applied</strong> and you applied 3 or more days ago — time for a follow-up:</p>' +
      '<ul>' + items + '</ul>' +
      '<p><a href="' + APP_URL + '">Open ApplyTrack AI</a> to update their status or send a follow-up message.</p>' +
      '<p>— ApplyTrack AI</p>';

    var mailOk = false;
    try {
      var mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: [email],
          subject: 'ApplyTrack AI: follow up on ' + userApps.length + ' application(s)',
          html: html
        })
      });
      mailOk = mailRes.ok;
    } catch (e) { mailOk = false; }
    if (!mailOk) { skipped++; continue; }
    sent++;

    // Stamp so tomorrow's cron does not re-send the same reminder.
    try {
      var ids = userApps.map(function (a) { return a.id; }).filter(Boolean);
      if (ids.length) {
        await fetch(supabaseUrl + '/rest/v1/applications?id=in.(' + ids.join(',') + ')', {
          method: 'PATCH',
          headers: Object.assign({}, sbHeaders, {
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          }),
          body: JSON.stringify({ last_reminded_at: new Date(now).toISOString() })
        });
      }
    } catch (e) { console.log('last_reminded_at stamp failed'); }
  }

  // Counts only — never emails, keys, or user IDs in the response.
  return send(res, 200, {
    sent: sent,
    users: sent,
    applications: apps.length,
    skipped: skipped
  });
}
