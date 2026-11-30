# Upload to GitHub

Do not upload only `dist`. Upload this complete repository so Cloudflare can rebuild articles from `content/articles/`.

1. Back up or tag the current `main` branch.
2. Review `DEPLOYMENT-v5.2.1.md` and `SECURITY.md`.
3. Confirm that no GitHub or Turnstile secret appears in a tracked file.
4. Replace the repository contents with this package.
5. Run `npm run check && npm run build && npm run verify:dist && npm run build:admin`.
6. Commit the complete v5.2.1 source and push once.
7. Let the existing public Cloudflare project publish `dist`.
8. Configure and deploy the admin project and Worker separately as documented.

This package has not been deployed by Copilot.
