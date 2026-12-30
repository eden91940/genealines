# Security

This software protects family data. Please report a flaw privately, through **Security → Report a vulnerability** on GitHub, not in a public issue.
Explain how to reproduce it with the example trees, without real data.

What the code guarantees, covered by tests (`outils/tester_acces.mjs`, `outils/tester_securite.mjs`):

- Without an invitation, only the entry page, the empty admin page, the interface text and the code they need are served, plus trees marked `public: true`.
- An invitation opens only its own trees. Revoking it signs out all its devices within ten seconds.
- Device tokens are stored only as SHA-256 hashes. Invitation codes are readable in the database, so that they can be sent again.
- Browsers refuse any script that is not one of the site's files or a declared library.

A public tree may contain no living person, unless it is marked as invented (`meta.fictif`). `npm test` checks this; deployment does not, so run the tests first.
