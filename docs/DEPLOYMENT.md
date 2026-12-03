# Public deployment boundary

GitHub Pages receives a staged artifact, not the repository root. The source repository remains public and retains tests, maintenance documentation and build tools. This is deployment hygiene, not confidentiality or removal from Git history.

The workflow runs on pushes to main and manual dispatch, tests the artifact boundary, and stages only tracked root HTML, robots.txt, sitemap.xml, optional CNAME, .nojekyll, and runtime assets/data/team/rivalry directories. Google verification HTML, aliases, data shards and404 are retained byte-for-byte. Untracked files, development tools, package manifests and documentation are excluded. Missing required public files, symbolic links or a non-empty output directory stop staging. Staging never deletes output.

Official GitHub actions are pinned to commits. Build permissions are read-only; only deployment receives Pages and identity-token write permissions. The github-pages environment and serialized deployment group are retained. Hosting, domain and public URLs remain GitHub Pages.

A push is not proof of publication. Check the Deploy public site workflow conclusion and its exact commit, then compare deployed runtime files and confirm development URLs return404. Existing browser/data tests still run before publishing; the workflow's boundary test is not a substitute for them.

Recovery: keep the last successful live deployment if a candidate workflow fails. Fix the workflow on main and re-run. If emergency restoration to legacy main/root deployment is required, use the saved Pages configuration receipt under the shared publication guard; that fallback re-exposes development files, so record it explicitly. Never force-push an old site snapshot over newer research.

Source: [GitHub's custom Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
