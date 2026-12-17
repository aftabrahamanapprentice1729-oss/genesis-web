# Publication checklist

## Prepared locally

- Separate website source repository and path-tested production build for GitHub Pages.
- An explicit candidate asset inventory with SHA-256, byte counts, handoff origin or derivative type, JSON structure and PNG metadata. `node scripts/verify_public.mjs` rejects undeclared static files or content drift.
- Manual deployment workflow uses the official Pages artifact and deploy actions. Pull requests exercise build and browser tests. A deploy requires the selected GitHub environment, a manual publish choice and a manifest-specific owner approval record. [GitHub custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- A candidate research staging inventory, kept in website documentation as a review starting point. Original research Git index remains empty.

## Owner decisions

- Confirm the GitHub owner, repository names and visibility for both repositories. Inspect any existing remotes under those names before any push. The connected GitHub account responded. The local research checkout has no remote, and GitHub CLI was unavailable on PATH.
- Confirm copyright holders and authorship for the project. A permissive candidate for original software is MIT. For experiment data and explanatory text, CC BY 4.0 is an attribution-preserving candidate where the owner has the rights to grant it. CC0 is an alternative when the owner deliberately wants a public-domain dedication. [MIT](https://opensource.org/license/mit) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/)
- Choose explicit redistribution terms for the three numeric checkpoint derivatives and their parity fixtures. Review original checkpoint redistribution separately. Confirm the cover, icon, original brand mark and any intended legacy SVGs for publication.
- Confirm public Git author metadata before pushing. The local Git author uses a non-noreply address. An independently configured publication commit can retain a verified owner-selected public address.
- Review sanitized source and test archives in a clean research distribution, including any proposed nested archives or binary attachments and their provenance. Approve the exact asset hashes that will be served.

## After approval

1. Write the approved license notices and attribution. Refresh `docs/PUBLIC_ASSET_MANIFEST.json` if public bytes change. Review the Git source manifests separately from the Pages asset manifest.
2. Add a root `release-approval.json` with `approved: true`, `publicManifestSha256`, `repositoryVisibility`, `softwareLicense`, `dataLicense`, `modelExportTerms` and `approvedBy`. Run `node scripts/verify_public.mjs --approved`.
3. Create or connect the approved repositories. With owner-approved remote URLs already checked, `git remote add origin <approved-url>`, then `git push -u origin HEAD`. Verify the exact tree and artifacts at each remote.
4. Set GitHub Pages source to GitHub Actions, then dispatch **GENESIS GitHub Pages** with **publish** enabled and verify its recorded environment URL. Run the production browser checks against that URL and verify worker requests and downloads.
5. Add the approved release tag and checksummed release assets after validating both repositories.
