// ApplyTrack AI v3.6.0 — real Gemini AI for the other 4 AI tools.
// Vercel Serverless Function: POST /api/ai
// Tools: 'gap' (Skill Gap Analysis), 'cover' (Cover Letter),
// 'interview' (Interview Prep Questions), 'followup' (Smart Follow-up).
// Same pattern as api/match.js (v3.4.4): the Gemini API key is NEVER in
// this file. It lives in the Vercel environment variable GEMINI_API_KEY
// (Dashboard > Settings > Environment Variables). Without it, this
// function returns 503 AI_NOT_CONFIGURED and the browser falls back to
// the keyword demo logic, clearly labelled as a demo.

var GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
var MODELS = ['gemini-4-hydrogen', 'gemini-3-flash', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
var TOOLS = ['gap', 'cover', 'interview', 'followup'];

// Ask Gemini which models actually exist for this key, and prefer a
// "flash" one. This adapts when Google renames models (e.g. Gemini 4),
// instead of hard-coding a name that may no longer exist.
async function discoverModels(apiKey) {
  try {
    var res = await fetch(GEMINI_BASE + '?key=' + encodeURIComponent(apiKey) + '&pageSize=50');
    if (!res.ok) return [];
    var data = await res.json();
    var names = (data.models || []).filter(function (m) {
      // Only models that can actually generate text content.
      var methods = m.supportedGenerationMethods || [];
      if (methods.length && methods.indexOf('generateContent') === -1) return false;
      var n = String(m.name || '').toLowerCase();
      // Skip speech/audio/image/embedding/live models — they cannot
      // answer a text prompt (a TTS model was picked once by mistake).
      if (n.indexOf('tts') !== -1 || n.indexOf('audio') !== -1 ||
          n.indexOf('image') !== -1 || n.indexOf('embedding') !== -1 ||
          n.indexOf('live') !== -1) return false;
      return true;
    }).map(function (m) {
      var n = String(m.name || '');
      return n.replace(/^models\//, '');
    }).filter(function (n) { return n; });
    var flash = names.filter(function (n) { return n.indexOf('flash') !== -1 && n.indexOf('preview') === -1; });
    var flashPreview = names.filter(function (n) { return n.indexOf('flash') !== -1 && n.indexOf('preview') !== -1; });
    var rest = names.filter(function (n) { return n.indexOf('flash') === -1; });
    return flash.concat(flashPreview, rest);
  } catch (e) {
    return [];
  }
}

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

async function callGemini(apiKey, model, prompt, useJsonMime) {
  var url = GEMINI_BASE + '/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);
  var config = { temperature: 0.3 };
  if (useJsonMime !== false) config.responseMimeType = 'application/json';
  var res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: config
    })
  });
  return res;
}

function buildPrompt(tool, input) {
  var skillsLine = 'Student skills: ' + (input.skills.length ? input.skills.join(', ') : 'none listed') + '.';
  var jobLine = 'Job description:\n' + (input.jobDescription || '(not given)') + '\n';
  var roleLine = 'Company: ' + (input.company || 'not given') + '. Role: ' + (input.role || 'not given') + '.\n';
  var head = 'You are a helpful career coach for a final-year BE IT student in India. ' + roleLine + skillsLine + '\n' + jobLine;
  var tail = '\nReply with STRICT JSON only, no other text, no markdown fences.';
  if (tool === 'gap') {
    return head + tail + '\n{"score": <0-100 integer, how well the student skills match this job>, ' +
      '"gaps": [{"skill": "<a skill from the job description the student does not have>", "learnNext": "<one short practical next step to learn it>"}], ' +
      '"matched": ["<skill the student already has that this job asks for>"], ' +
      '"summary": "<one or two short sentences explaining the score>"}';
  }
  if (tool === 'cover') {
    return head + tail + '\n{"letter": "<a full cover letter, 200-300 words, for a final-year BE IT student applying for this role. Use \\n for line breaks. Start with Dear Hiring Manager, end with Kind regards and [Your name]. Mention the student\'s real skills that match the job and one real project, ApplyTrack AI, a cloud-based job tracker built with Vercel and Supabase.>"}';
  }
  if (tool === 'interview') {
    return head + tail + '\n{"questions": ["<likely interview question 1, specific to this company, role and job description>", "<question 2>", "<question 3>", "<question 4>", "<question 5>"]}';
  }
  // followup
  var daysLine = (typeof input.daysSinceApplied === 'number')
    ? 'The student applied ' + input.daysSinceApplied + ' day(s) ago, on ' + (input.appliedDate || 'an unknown date') + '.'
    : 'The student applied on ' + (input.appliedDate || 'an unknown date') + '.';
  return 'You are a helpful career coach for a final-year BE IT student in India. ' + roleLine + daysLine + '\n' +
    'The application status is still "Applied".' + tail + '\n' +
    '{"needed": <true if a follow-up email is worth sending now (3 or more days since applying), otherwise false>, ' +
    '"text": "<if needed: a short polite follow-up email draft, 3-5 sentences, plus one line saying when to send it. If not needed: one or two sentences explaining why not and when to follow up.>"}';
}

function validate(tool, parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  if (tool === 'gap') {
    var score = Number(parsed.score);
    if (!isFinite(score)) return null;
    var gaps = Array.isArray(parsed.gaps) ? parsed.gaps.map(function (g) {
      g = g || {};
      return { skill: String(g.skill || '').slice(0, 200), learnNext: String(g.learnNext || '').slice(0, 500) };
    }).filter(function (g) { return g.skill; }).slice(0, 20) : [];
    var matched = Array.isArray(parsed.matched)
      ? parsed.matched.map(function (s) { return String(s); }).slice(0, 20) : [];
    return {
      source: 'gemini',
      score: Math.max(0, Math.min(100, Math.round(score))),
      gaps: gaps,
      matched: matched,
      summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 1000) : ''
    };
  }
  if (tool === 'cover') {
    if (typeof parsed.letter !== 'string' || parsed.letter.trim().length < 50) return null;
    return { source: 'gemini', letter: parsed.letter.slice(0, 5000) };
  }
  if (tool === 'interview') {
    if (!Array.isArray(parsed.questions)) return null;
    var qs = parsed.questions.map(function (q) { return String(q); })
      .filter(function (q) { return q.trim(); }).slice(0, 5);
    if (qs.length < 5) return null;
    return { source: 'gemini', questions: qs };
  }
  // followup
  if (typeof parsed.needed !== 'boolean') return null;
  if (typeof parsed.text !== 'string' || parsed.text.trim().length < 20) return null;
  return { source: 'gemini', needed: parsed.needed, text: parsed.text.slice(0, 2000) };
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

  var tool = String(body.tool || '');
  if (TOOLS.indexOf(tool) === -1) {
    return send(res, 400, { error: 'INVALID_TOOL' });
  }

  var jobDescription = String(body.jobDescription || '').slice(0, 8000);
  var skills = Array.isArray(body.skills)
    ? body.skills.map(function (s) { return String(s).trim(); }).filter(function (s) { return s; }).slice(0, 20)
    : [];
  var company = String(body.company || '').slice(0, 200);
  var role = String(body.role || '').slice(0, 200);
  var appliedDate = String(body.appliedDate || '').slice(0, 20);
  var daysSinceApplied = (typeof body.daysSinceApplied === 'number' && isFinite(body.daysSinceApplied))
    ? Math.max(0, Math.round(body.daysSinceApplied)) : null;

  if ((tool === 'gap' || tool === 'cover' || tool === 'interview') && !jobDescription.trim()) {
    return send(res, 400, { error: 'MISSING_JOB_DESCRIPTION' });
  }
  if (tool === 'followup' && !company && !role) {
    return send(res, 400, { error: 'MISSING_APPLICATION' });
  }

  var prompt = buildPrompt(tool, {
    jobDescription: jobDescription, skills: skills, company: company,
    role: role, appliedDate: appliedDate, daysSinceApplied: daysSinceApplied
  });

  // Try models in order; if a model is not found (404), try the next one.
  // Any other Gemini error is reported with its status code (no key leaked)
  // so the cause can be diagnosed: 400 = bad request, 403 = key/API not
  // enabled, 404 = model not found, 429 = free-tier quota used up.
  // First ask Gemini which models exist for this key, then fall back to
  // the hard-coded list.
  var discovered = await discoverModels(apiKey);
  var modelsToTry = [];
  discovered.concat(MODELS).forEach(function (m) {
    if (modelsToTry.indexOf(m) === -1) modelsToTry.push(m);
  });
  var lastStatus = 0;
  for (var i = 0; i < modelsToTry.length; i++) {
    var model = modelsToTry[i];
    var geminiRes;
    try {
      geminiRes = await callGemini(apiKey, model, prompt);
    } catch (e) {
      // Network / fetch failure talking to Gemini.
      return send(res, 502, { error: 'AI_FAILED' });
    }
    lastStatus = geminiRes.status;
    if (geminiRes.status === 404 && i < modelsToTry.length - 1) {
      continue; // Try the next model.
    }
    // Some newer models reject responseMimeType: 'application/json' with
    // a 400 — retry the same model once without it (we parse JSON from
    // the plain text reply instead).
    if (geminiRes.status === 400) {
      try {
        var retryRes = await callGemini(apiKey, model, prompt, false);
        if (retryRes.ok || retryRes.status !== 400) geminiRes = retryRes;
      } catch (e) { /* keep the original 400 response */ }
      lastStatus = geminiRes.status;
    }
    if (!geminiRes.ok) {
      var errText = '';
      try { errText = (await geminiRes.text()).slice(0, 300); } catch (e) { errText = ''; }
      console.log('Gemini error', model, geminiRes.status, errText);
      return send(res, 502, { error: 'AI_FAILED', geminiStatus: geminiRes.status, geminiError: errText });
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
    var out = validate(tool, parsed);
    if (!out) {
      return send(res, 502, { error: 'AI_FAILED' });
    }
    return send(res, 200, out);
  }
  // All models returned 404.
  return send(res, 502, { error: 'AI_FAILED', geminiStatus: lastStatus || 404 });
}
