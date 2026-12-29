# Releasing Darkify

Pushing a version tag deploys to WordPress.org (`.github/workflows/deploy.yml`).
CI does not build anything. It ships the committed files, minus `.distignore`.

1. **Bump the version in three places first**, so the regenerated .pot carries the new version
   (the deploy fails if any of them differs from the tag):
   - `darkify.php` header `Version:`
   - `darkify.php` `DARKIFY_VERSION`
   - `README.txt` `Stable tag:` (plus a changelog entry)
2. **Build locally.**
   - React admin (only if `darkify-react/` changed): `cd darkify-react && npm ci && npm run build`
   - Gutenberg block (only if `src/Admin/blocks/src/` changed): `cd src/Admin/blocks && npm ci && npm run build`
   - Both folders use npm only (`package-lock.json`); there is no `yarn.lock`.
   - Plugin assets and .pot: `npm install && npm run build` (gulp; needs `wp-cli` for the .pot)
3. **Stage everything, including new built files.** gulp's `build/` folder and zip are gitignored and not shipped.
   ```bash
   git add -A
   ```
4. **Release.** Commit on a release branch and push it. `main` only takes pull requests, and only when `php72` is green. Open a pull request into `main` titled `Release X.Y.Z`, and merge it with a commit message that starts with `Release `:

   ```bash
   gh pr merge <number> --merge --subject "Release X.Y.Z"
   ```

   Wait until `php72` is green on `main` too, then tag that commit (no `v` prefix). Only the repository owner can push tags. Pushing the tag starts the release:

   ```bash
   git switch main && git pull
   git tag X.Y.Z && git push origin X.Y.Z
   ```

5. Watch the Actions tab. The GitHub Release is created as a **draft**; publish it when ready.
   Confirm the release email if Release Confirmation is on.

Between releases, changes to `README.txt` or `.wordpress-org/` (screenshots, banners, "Tested up to")
are pushed by `wporg-assets.yml`. It refuses to run if `main` has unreleased code, so release first.
Never change `Stable tag:` outside a release commit.

## This repository is public

Never commit customer details, passwords, server names, internal plans or private email addresses. Commit with GitHub's hidden `@users.noreply.github.com` address.
