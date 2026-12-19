# Pull Request Checklist

Use the applicable items for each change; explain checks that could not be performed.

- [ ] Changes are focused on the requested extension behavior or supporting documentation.
- [ ] Manifest entries, permissions, host access, and exposed resources match the implementation and are no broader than necessary.
- [ ] Messages, page content, and external inputs are handled safely; no secrets are included in the repository or extension package.
- [ ] Relevant existing tests, lint, and build checks pass, or their absence is noted.
- [ ] Changed extension behavior is tested in Chrome, including relevant permission and error paths.
- [ ] README and other affected documentation are updated, and the PR summarizes changes and validation.
