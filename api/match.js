// ApplyTrack AI v3.4.1 — serverless Gemini AI (Match Score only).
// Vercel Serverless Function: POST /api/match
// The Gemini API key is NEVER in this file. It lives in the Vercel
// environment variable GEMINI_API_KEY (Dashboard > Settings > Environment
// Variables). Without it, this function returns 503 AI_NOT_CONFIGURED
// and the browser falls back to the keyword demo score.

var GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
var MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json');
  res.json(body);
}

function stripFences(text) {
  var t = String(text || '').trim();
  // Remove ```json ... ``` or ``` ... ``` fences if the model added them.
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return t;
}

async function callGemini(apiKey, model, prompt) {
  var url = GEMINI_BASE + '/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);
  var res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
    })
  });
  return res;
}

function buildPrompt(jobDescription, skills, company, role) {
  return 'You are a job match analyser for a final-year BE IT student. ' +
    'Company: ' + (company || 'not given') + '. Role: ' + (role || 'not given') + '.\n' +
    'Student skills: ' + (skills.length ? skills.join(', ') : 'none listed') + '.\n' +
    'Job description:\n' + jobDescription + '\n\n' +
    'Reply with STRICT JSON only, no other text, no markdown fences:\n' +
    '{"score": <0-100 integer, how well the student skills match this job>, ' +
    '"missingSkills": ["<skill from the job description the student does not have>", ...], ' +
    '"suggestions": ["<one short, practical tip>", ...], ' +
    '"summary": "<one or two short sentences explaining the score>"}';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  }

  var apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return send(res, 503, { error: 'AI_NOT_CONFIGURED' });
  }

  var body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};

  var jobDescription = String(body.jobDescription || '').slice(0, 8000);
  var skills = Array.isArray(body.skills)
    ? body.skills.map(function (s) { return String(s).trim(); }).filter(function (s) { return s; }).slice(0, 20)
    : [];
  var company = String(body.company || '').slice(0, 200);
  var role = String(body.role || '').slice(0, 200);

  if (!jobDescription.trim()) {
    return send(res, 400, { error: 'MISSING_JOB_DESCRIPTION' });
  }

  var prompt = buildPrompt(jobDescription, skills, company, role);

  // Try models in order; if a model is not found (404), try the next one.
  // Any other Gemini error is reported with its status code (no key leaked)
  // so the cause can be diagnosed: 400 = bad request, 403 = key/API not
  // enabled, 404 = model not found, 429 = free-tier quota used up.
  var lastStatus = 0;
  for (var i = 0; i < MODELS.length; i++) {
    var model = MODELS[i];
    var geminiRes;
    try {
      geminiRes = await callGemini(apiKey, model, prompt);
    } catch (e) {
      // Network / fetch failure talking to Gemini.
      return send(res, 502, { error: 'AI_FAILED' });
    }
    lastStatus = geminiRes.status;
    if (geminiRes.status === 404 && i < MODELS.length - 1) {
      continue; // Try the next model.
    }
    if (!geminiRes.ok) {
      console.log('Gemini error', model, geminiRes.status);
      return send(res, 502, { error: 'AI_FAILED', geminiStatus: geminiRes.status });
    }
    var data;
    try {
      data = await geminiRes.json();
    } catch (e) {
      return send(res, 502, { error: 'AI_FAILED' });
    }
    var text = '';
    try {
      text = data.candidates[0].content.parts[0].text;
    } catch (e) {
      text = '';
    }
    if (!text) {
      return send(res, 502, { error: 'AI_FAILED' });
    }
    var parsed;
    try {
      parsed = JSON.parse(stripFences(text));
    } catch (e) {
      return send(res, 502, { error: 'AI_FAILED' });
    }
    var score = Number(parsed.score);
    if (!isFinite(score)) {
      return send(res, 502, { error: 'AI_FAILED' });
    }
    score = Math.max(0, Math.min(100, Math.round(score)));
    var missingSkills = Array.isArray(parsed.missingSkills)
      ? parsed.missingSkills.map(function (s) { return String(s); }).slice(0, 20) : [];
    var suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions.map(function (s) { return String(s); }).slice(0, 10) : [];
    var summary = typeof parsed.summary === 'string' ? parsed.summary.slice(0, 1000) : '';
    return send(res, 200, {
      source: 'gemini',
      score: score,
      missingSkills: missingSkills,
      suggestions: suggestions,
      summary: summary
    });
  }
  // All models returned 404.
  return send(res, 502, { error: 'AI_FAILED', geminiStatus: lastStatus || 404 });
}
