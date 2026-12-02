# TechShift Digital publishing branch fix v5.3.1

This is a minimal source overlay for the current TechShift Digital repository. It fixes the web article publisher so a save is reported as successful only after the new commit is attached to the configured GitHub branch and GitHub confirms that branch now points to the commit.

## Important scope

- Apply this overlay to a fresh branch created from the current GitHub `main` branch.
- Copy the included files to their exact matching paths. Do not upload this parent folder as a nested directory.
- Do not replace article content, the article index, video JSON data, Cloudflare settings, or secrets.
- This package does **not** contain, restore, cherry-pick, or republish commit `2622b91` or the Riemann hypothesis article.
- After merging the source change, deploy the `techshift-publishing-api` Worker. A public-site build alone does not update the Worker.

Read `PUBLISHING-BRANCH-FIX-DEPLOYMENT.md` before applying the files.
