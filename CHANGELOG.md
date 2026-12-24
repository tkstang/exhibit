# Changelog

These are reviewed release notes. A section here does not mean that version has
been published; check npm and GitHub Releases for publication status.

## [0.2.1]

### Fixed

- Keep all text inside raw inline HTML tags in Markdown. Text containing `<` inside a
  raw `<code>`, `<pre>`, `<kbd>` or `<script>` tag could disappear from the published
  page, and in rare cases so could everything after it. The tags and their text are now
  shown as written.
- Refuse Markdown nested so deeply that part of the page would be dropped, about 500
  list levels, with an `E_INPUT` error. Exhibit could publish an incomplete page before.

### Security

- Require `sanitize-html` 2.19.0 or later and `zod` 4.6.7 or later. They address
  sanitizer bypasses in `sanitize-html` and excessive memory use in `zod`.

### Migration

- Published pages do not change by themselves. If a page used raw inline tags around text
  containing `<`, check it and publish it again.

## [0.2.0]

### Added

- Forward the viewer page's query and hash to standalone HTML artifacts through
  an optional, versioned [location contract](docs/user-guide/artifact-location.md).
  Artifacts read the link at load from `window.name`, can post validated
  `exhibit-location` messages to update the address bar's query and hash without
  navigation, and receive later outer hash changes. It needs no injected script,
  so it works with artifacts that ship a strict meta CSP. Artifacts that ignore it
  are unaffected. Storage remains unavailable inside the sandbox.

### Changed

- Remove the `--public` publishing alias. Use `--no-encrypt` to deliberately
  publish plaintext; choose delivery routes independently with `--dir`.
- Label `--no-encrypt` artifacts "Unencrypted artifact" in the viewer toolbar and
  "unencrypted" in human-readable CLI output, instead of "Plaintext artifact" and
  "public". Encryption and delivery route are independent, so an unencrypted
  artifact behind a gated route was misread as public. JSON output is unchanged.

### Migration

- Replace any `--public` flag with `--no-encrypt`. The alias is removed, and choosing a
  delivery route remains a separate `--dir` decision.

## [0.1.1]

### Fixed

- Normalize the gzip operating-system header in newly prepared release archives
  so macOS and Linux builds produce matching bytes. Registry integrity checks
  remain exact; previously published archives and tags are unchanged.
- Compare complete macOS/Linux release outputs in pull-request checks before
  preparing a new release.

### Documentation

- Add npm and pnpm registry installation instructions to the user guide and
  bundled agent skills, retaining approved archive and source-install alternatives.
- Clarify the proposed gated-by-default hosting policy: only `/public/` descendants
  skip infrastructure authentication. Encryption remains on by default everywhere;
  `--no-encrypt` and its `--public` alias do not select a destination path.
- Describe the distinct CloudFront and shared-ALB response-header policies and
  their separate deployment checks.

### Limitations

- No CLI or configuration migration is required. Existing `0.1.0` archives remain
  authoritative; do not rewrite them with the new header normalization.
- The selected infrastructure changes are not yet merged or qualified. A route
  example is not proof of VPN, Basic Auth, or public-exception enforcement.
- Trusted publishing and automatic provenance require a successful live release;
  source checks and saved publisher settings do not establish that outcome.

## [0.1.0]

### Added

- Publish one Markdown or standalone HTML file to S3-compatible storage with
  browser-local decryption and password protection enabled by default.
- Use either `exhibit` or `xbt` for publication, listing, exact-object removal,
  configuration, and connection checks.
- Choose a destination with `--dir` independently of encryption. Use
  `--no-encrypt` only for deliberately unencrypted publication.
- Use conditional writes/deletes and local password receipts to handle conflicts
  and uncertain uploads without unconditional retries.
- Inspect retained local receipts with `receipts <slug>` and deliberately forget
  one exact digest only with explicit acknowledgement of password loss.
- Retain recovery receipts when deletion is only inferred from a provider listing,
  and provide human-readable local inventory and repair guidance.
- Keep fragment links inside Markdown and HTML viewers without relaxing isolation.
- Preserve warnings on failed operations, scan rendered titles and document bodies,
  and report dry-run remote checks as unperformed.
- Distribute publishing/setup skills as self-contained standalone or plugin
  bundles, with CLI availability checks and installation guidance.
- Configure private S3/CDN hosting using deployment guides, a new-bucket Terraform
  reference, and an organization wrapper example.

### Limitations

- Live target S3/CDN deployment and VPN/Basic Auth enforcement are not yet qualified.
- Agent-host plugin discovery, Windows permissions, and native mobile browsers
  have not been qualified. Directory names alone do not enforce access controls.
- Deletion cannot revoke downloaded copies or older retained object versions.
- Fragment navigation is a best-effort helper, not a full hash router. Malformed
  HTML and some authored event-handling patterns require source adaptation; see
  the packaged security-model documentation for supported behavior and limits.
