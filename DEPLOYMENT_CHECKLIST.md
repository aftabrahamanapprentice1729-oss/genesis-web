# Publication checklist

## Prepared locally

- Separate website source repository and path-tested production build for GitHub Pages.
- An explicit candidate asset inventory with SHA-256, byte counts, handoff origin or derivative type, JSON structure and PNG metadata. `node scripts/verify_public.mjs` rejects undeclared static files or content drift.
- Manual deployment workflow uses the official Pages artifact and deploy actions. Pull requests exercise build and browser tests. A deploy requires the selected GitHub environment, a manual publish choice and a manifest-specific owner approval record. [GitHub custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- A candidate research staging inventory, kept in website documentation as a review starting point. Original research Git index remains empty.

## Owner decisions

- Confirm the website’s GitHub owner, repository name and visibility. Inspect the target before connecting or pushing.
- Authorship is Mir Aftab Rahaman (Jackwardveni), © 2026 Mir Aftab Rahaman. Software and research data licensing require explicit owner approval.
- Choose explicit redistribution terms for the three numeric checkpoint derivatives and their parity fixtures. Review original checkpoint redistribution separately. Confirm the cover, icon, original brand mark and any intended legacy SVGs for publication.
- Confirm public Git author metadata before pushing. Recent commits use a local-only address.
- Review sanitized source and test archives in a clean research distribution, including any proposed nested archives or binary attachments and their provenance. Approve the exact asset hashes that will be served.

## After approval

1. Commit the approved license notices and a root `release-approval.json` with `approved: true`, `publicManifestSha256`, `repositoryVisibility`, `softwareLicense`, `dataLicense`, `modelExportTerms` and `approvedBy`. The manifest hash is the first field printed by `sha256sum docs/PUBLIC_ASSET_MANIFEST.json`. Refresh the manifest if public assets change.
2. From the website checkout, use the following for a new, owner-approved public website repository. Replace `OWNER/REPO` with the approved destination. For an existing repository, skip creation and use its reviewed default branch. Use `--method PUT` for the Pages command if Pages is already enabled.

   ```sh
   node scripts/verify_public.mjs --approved
   repo='OWNER/REPO'
   gh auth login
   gh repo create "$repo" --public
   git remote add origin "https://github.com/$repo.git"
   git push -u origin HEAD:main
   gh api --method POST "repos/$repo/pages" -f build_type=workflow
   gh workflow run pages.yml --repo "$repo" --ref main -f publish=true
   gh run list --repo "$repo" --workflow pages.yml --limit 1
   ```

3. Verify the Pages URL from the successful run, including social metadata, worker requests and downloads. The workflow uses the configured Pages URL for absolute share image links. [Pages configuration](https://docs.github.com/en/rest/pages/pages) · [Workflow dispatch](https://cli.github.com/manual/gh_workflow_run)
