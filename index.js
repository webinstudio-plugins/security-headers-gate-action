import fs from 'node:fs';

const GRADE_RANK = { 'A+': 7, A: 6, B: 5, C: 4, D: 3, E: 2, F: 1 };

export function parseUrls(raw) {
  return String(raw || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`));
}

export function meetsMinGrade(actual, minGrade) {
  const a = GRADE_RANK[String(actual || 'F').toUpperCase()] || 0;
  const m = GRADE_RANK[String(minGrade || 'B').toUpperCase()] || 5;
  return a >= m;
}

function appendOutput(key, value) {
  const outPath = process.env.GITHUB_OUTPUT;
  if (!outPath) return;
  fs.appendFileSync(outPath, `${key}=${String(value).replace(/\r?\n/g, ' ')}\n`, 'utf8');
}

function appendSummary(md) {
  const sumPath = process.env.GITHUB_STEP_SUMMARY;
  if (!sumPath) return;
  fs.appendFileSync(sumPath, `${md}\n`, 'utf8');
}

export async function runGate({
  urlsRaw = process.env.INPUT_URLS || '',
  minGrade = (process.env['INPUT_MIN-GRADE'] || 'B').trim().toUpperCase(),
  failOnBelow = String(process.env['INPUT_FAIL-ON-BELOW-GRADE'] || 'true').toLowerCase() !== 'false',
  apiKey = (process.env['INPUT_API-KEY'] || '').trim(),
  apiBaseUrl = (process.env['INPUT_API-BASE-URL'] || 'https://webinstudio-web-asm-techstack-api.thenthenthen.workers.dev').replace(/\/+$/, ''),
  fetchImpl = fetch,
} = {}) {
  const urls = parseUrls(urlsRaw);
  if (urls.length === 0) {
    throw new Error('Input "urls" must contain at least one HTTPS URL.');
  }

  let results = [];
  if (apiKey) {
    const res = await fetchImpl(`${apiBaseUrl}/v1/security-headers-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webin-Api-Key': apiKey,
        'User-Agent': 'webin-security-headers-gate-action/1.0.0',
      },
      body: JSON.stringify({ urls: urls.slice(0, 20), minGrade }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(`SecurityHeaders batch API error (${res.status}): ${json.message || json.error || 'Unknown error'}`);
    }
    results = (json.results || []).map((r) => ({
      url: r.url || r.finalUrl,
      grade: r.grade || 'F',
      score: r.score ?? 0,
      missing: (r.missingHeaders || []).map((h) => (typeof h === 'string' ? h : h.name || h.header)).filter(Boolean),
      passed: meetsMinGrade(r.grade, minGrade),
    }));
  } else {
    const freeUrls = urls.slice(0, 2);
    if (urls.length > 2) {
      console.log('::warning::Free no-key mode scans up to 2 URLs. Pass api-key (free 25-call trial or $19/mo Pro) to batch-gate up to 20 URLs.');
    }
    for (const u of freeUrls) {
      const res = await fetchImpl(`${apiBaseUrl}/v1/preview/security-headers-compat?url=${encodeURIComponent(u)}`, {
        headers: { 'User-Agent': 'webin-security-headers-gate-action/1.0.0' },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(`SecurityHeaders preview API error (${res.status}) for ${u}: ${json.message || json.error || 'Unknown error'}`);
      }
      const d = json.data || json;
      const missing = Object.entries(d.headers || {})
        .filter(([, v]) => v && (v.present === false || v.status === 'missing'))
        .map(([k]) => k);
      results.push({
        url: d.finalUrl || u,
        grade: d.grade || 'F',
        score: d.score ?? 0,
        missing,
        passed: meetsMinGrade(d.grade, minGrade),
      });
    }
  }

  const allPassed = results.every((r) => r.passed);
  const lowest = results.reduce(
    (acc, r) => ((GRADE_RANK[r.grade] || 0) < (GRADE_RANK[acc] || 99) ? r.grade : acc),
    'A+'
  );

  appendOutput('passed', String(allPassed));
  appendOutput('lowest-grade', lowest);
  appendOutput('results-json', JSON.stringify(results));

  const rows = results
    .map((r) => `| \`${r.url}\` | **${r.grade}** (${r.score}/100) | ${r.passed ? 'PASS' : `FAIL (< ${minGrade})`} | ${r.missing.length ? r.missing.join(', ') : 'None'} |`)
    .join('\n');

  const firstUrl = results[0]?.url || urls[0];
  const badgeUrl = `${apiBaseUrl}/badge/security-headers.svg?url=${encodeURIComponent(firstUrl)}`;
  const summary = [
    `### SecurityHeaders CI Gate (min-grade: \`${minGrade}\`)`,
    '',
    '| URL | Grade | Gate | Missing Headers |',
    '| :--- | :---: | :---: | :--- |',
    rows,
    '',
    `Live README badge: \`[![Security Headers](${badgeUrl})](https://webinstudio-plugins.github.io/webin-studio-products/securityheaders-api-alternative.html)\``,
  ].join('\n');
  appendSummary(summary);
  console.log(summary);

  if (!allPassed && failOnBelow) {
    throw new Error(`SecurityHeaders CI Gate failed: lowest grade ${lowest} is below required minimum ${minGrade}.`);
  }
  return { passed: allPassed, lowestGrade: lowest, results };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.env.GITHUB_ACTIONS === 'true') {
  runGate().catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
