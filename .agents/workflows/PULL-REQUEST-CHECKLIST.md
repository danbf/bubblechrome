# Pull Request Checklist

Use the applicable items for each change; explain checks that could not be performed.

- [ ] Changes are focused on the requested extension behavior or supporting documentation.
- [ ] Product changes meet the applicable acceptance criteria in `.agents/requirements/PRODUCT_REQUIREMENTS.md`.
- [ ] Manifest entries and permissions match the implementation; retain only the product-required HTTP/HTTPS host access and do not add unrelated permissions.
- [ ] Messages, page content, and external inputs are handled safely; no secrets are included in the repository or extension package.
- [ ] Relevant existing tests, lint, and build checks pass, or their absence is noted.
- [ ] Changed extension behavior is tested in Chrome, including relevant permission and error paths.
- [ ] README and other affected documentation are updated, and the PR summarizes changes and validation.
- [ ] For release changes, the generated ZIP is verified, its version is higher than the last uploaded version, and store/privacy disclosures match the package.
- [ ] No release credentials, private signing material, or generated `dist/` artifacts are committed.
