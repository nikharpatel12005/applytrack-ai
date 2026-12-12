// ApplyTrack AI v3.5.4 — scheduled cloud email reminders.
// Vercel Serverless Function: GET /api/remind (called daily by Vercel Cron).
// Finds applications still "Applied" 3+ days after applying and emails
// each user ONE reminder listing them, via Resend (free tier).
// Secrets are NEVER in this file. They live in Vercel environment
// variables: RESEND_API_KEY, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET.
// Without the service key / Resend key, this returns 503
// REMIND_NOT_CONFIGURED and the browser reminders stay off.

var SUPABASE_URL_FALLBACK = 'https://pfxyvktwgjhmhurtmohr.supabase.co';
var APP_URL = 'https://applytrack-ai.vercel.app';
var RESEND_FROM = 'ApplyTrack AI <onboarding@resend.dev>';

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

  // Auth: Vercel Cron sends the secret as a Bearer token. If the secret
  // is not set yet, allow the call (manual test) but log a warning.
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
  var cutoff = threeDaysAgo();

  // 1) Applications still "Applied" and applied 3+ days ago.
  var appsRes;
  try {
    appsRes = await fetch(
      supabaseUrl + '/rest/v1/applications?select=id,user_id,company,role,applied_date,status' +
      '&status=eq.Applied&applied_date=lte.' + cutoff,
      {
        headers: {
          apikey: serviceKey,
          Authorization: 'Bearer ' + serviceKey,
          Accept: 'application/json'
        }
      }
    );
  } catch (e) {
    return send(res, 502, { error: 'REMIND_FAILED', reason: 'supabase_fetch_failed' });
  }
  if (!appsRes.ok) {
    var sbText = '';
    try { sbText = (await appsRes.text()).slice(0, 200); } catch (e) {}
    return send(res, 502, { error: 'REMIND_FAILED', reason: 'supabase_fetch_failed', supabaseStatus: appsRes.status, supabaseError: sbText });
  }
  var apps;
  try {
    apps = await appsRes.json();
  } catch (e) {
    return send(res, 502, { error: 'REMIND_FAILED', reason: 'supabase_fetch_failed' });
  }
  if (!Array.isArray(apps)) apps = [];

  // 2) Group by user.
  var byUser = {};
  var userOrder = [];
  apps.forEach(function (a) {
    if (!a || !a.user_id) return;
    if (!byUser[a.user_id]) { byUser[a.user_id] = []; userOrder.push(a.user_id); }
    byUser[a.user_id].push(a);
  });

  // 3) One email per user.
  var sent = 0;
  var skipped = 0;
  var adminStatus = 0;
  var adminError = '';
  var adminKeys = '';
  var adminHasEmail = false;
  var mailStatus = 0;
  var mailError = '';
  for (var i = 0; i < userOrder.length; i++) {
    var userId = userOrder[i];
    var userApps = byUser[userId];

    // Fetch the user's email via Supabase Auth Admin API.
    var email = '';
    try {
      var userRes = await fetch(
        supabaseUrl + '/auth/v1/admin/users/' + encodeURIComponent(userId),
        {
          headers: {
            apikey: serviceKey,
            Authorization: 'Bearer ' + serviceKey,
            Accept: 'application/json'
          }
        }
      );
      adminStatus = userRes.status;
      if (userRes.ok) {
        var userData = await userRes.json();
        try { adminKeys = Object.keys(userData || {}).join(','); } catch (e) {}
        adminHasEmail = !!(userData && userData.email);
        email = (userData && userData.email) || '';
      } else {
        try { adminError = (await userRes.text()).slice(0, 200); } catch (e) {}
      }
    } catch (e) {
      email = '';
    }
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

    try {
      var mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + resendKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: [email],
          subject: 'ApplyTrack AI: follow up on ' + userApps.length + ' application(s)',
          html: html
        })
      });
      mailStatus = mailRes.status;
      if (mailRes.ok) { sent++; } else { skipped++; try { mailError = (await mailRes.text()).slice(0, 300); } catch (e) {} }
    } catch (e) {
      skipped++;
    }
  }

  // Counts only — never emails, keys, or user IDs in the response.
  return send(res, 200, {
    sent: sent,
    users: sent,
    applications: apps.length,
    skipped: skipped,
    adminStatus: adminStatus,
    adminError: adminError,
    adminKeys: adminKeys,
    adminHasEmail: adminHasEmail,
    mailStatus: mailStatus,
    mailError: mailError
  });
}
