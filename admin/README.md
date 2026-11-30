# TechShift owner dashboard

This static dashboard is designed for `admin.techshiftdigital.com`, behind the existing Cloudflare Access application.

- Build from the repository root with `npm run build:admin`.
- Create a separate Cloudflare Pages project whose output directory is `admin-dist`.
- Keep the Access application on the entire hostname, not only `/`.
- The editor calls `/api/articles`; the Worker route intercepts that path on the same hostname.
- Never put a GitHub token in `config.js` or any browser-delivered file.
