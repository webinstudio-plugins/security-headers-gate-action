# SecurityHeaders CI Gate Action (SecurityHeaders.com API Alternative)

[![Security Headers](https://webinstudio-web-asm-techstack-api.thenthenthen.workers.dev/badge/security-headers.svg?url=https://github.com)](https://webinstudio-plugins.github.io/webin-studio-products/securityheaders-api-alternative.html)

Drop-in GitHub Action replacing the discontinued `api.securityheaders.com` (April 2026 shutdown) inside CI/CD pipelines.

- Zero dependencies (`node20` native `fetch`, `< 10 KB` total)
- Grades all 6 canonical headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) plus server/framework version leaks (`X-Powered-By`)
- Free no-key mode (up to 2 URLs per job) or up to **20 URLs in one batch call** with a Webin Studio API key
- Prints a clean GitHub Job Summary table and a ready-to-paste live SVG README badge

## Quick Start (Zero Signup)

```yaml
name: Security Headers Gate
on: [push, pull_request]

jobs:
  headers:
    runs-on: ubuntu-latest
    steps:
      - name: Check production security headers
        uses: webinstudio-plugins/security-headers-gate-action@v1
        with:
          urls: 'https://your-site.example.com'
          min-grade: 'B'
```

## 20-URL Production Batch Gate

```yaml
      - name: Batch gate staging + production endpoints
        uses: webinstudio-plugins/security-headers-gate-action@v1
        with:
          urls: 'https://app.example.com,https://docs.example.com,https://api.example.com'
          min-grade: 'A'
          api-key: ${{ secrets.WEBIN_API_KEY }}
```

## Live Scanner & Docs

- Free interactive browser scanner & copy-paste Nginx/Cloudflare/Vercel/Next.js fixes:
  https://webinstudio-plugins.github.io/webin-studio-products/securityheaders-api-alternative.html
- Live SVG README badge:
  `https://webinstudio-web-asm-techstack-api.thenthenthen.workers.dev/badge/security-headers.svg?url=https://your-site.example.com`
- Free 25-call trial key (no card): `POST https://webinstudio-web-asm-techstack-api.thenthenthen.workers.dev/v1/trial-key`
- Flat `$19/mo` Pro key (all 122 Webin Studio APIs):
  https://buy.polar.sh/polar_cl_97McTbxJFyqKeW2kDPBGeaOxA2OtVDEKLjIZ00KV52K

MIT License — Built by Webin Studio (`support@webinstudio.co.kr`).
