# Working in this project

Run the Matt Pocock setup skill once at project inception when available. Use these conventions directly when the plugin is absent. Update existing CLAUDE.md or AGENTS.md in place. Create AGENTS.md when neither exists.

## GlassKitPreset adoption

When implementing or reviewing a consumer, follow the [consumer design checklist](DEVELOPERS.md#consumer-design-checklist). Compare the rendered result with [the configurator](showcase/index.html) and its [styles](showcase/showcase.css). Use the files from the consumer's pinned release. A valid CDN link alone does not establish visual parity.

Do not override preset definitions in consumer code. Use shared classes and documented palette hooks. Keep application layout, content and behaviour local. For missing functionality, extend the smallest component needed and scope its styles to the new behaviour. Fix shared defects in GlassKitPreset or GlassKit.

On adoption and every upgrade, inspect winning styles in both themes. Remove redundant overrides, including inline styles and script assignments. Record any necessary adaptation and its regression test. Link the checklist from consumer project instructions so future agents see it even when the app uses only the CDN.

## Agent skills

### Issue tracker

Follow the existing tracker. Start new work locally in `.scratch/<feature>/` until the project has a verified tracker. [Choose a destination for each ticket](docs/agents/issue-tracker.md). Private work stays local even when Issues is enabled.

### Triage labels

Use the [five triage states](docs/agents/triage-labels.md). Labels and comments never authorize publication, access or deployment.

### Domain docs

Start with one glossary and decision log. Follow [domain guidance](docs/agents/domain.md) when the project has several contexts.

## Delivery

Follow the existing contributor or developer guide, such as `CONTRIBUTING.md` or `DEVELOPERS.md`, if present. Otherwise use the project’s documented commands and CI configuration where available.

Clarify ambiguous requirements, agree observable examples, split work into testable changes and reproduce bugs before fixing them. Verify through real interfaces. Follow the [handoff checklist](docs/agents/issue-tracker.md#finish-a-handoff) for delegated work. Review behavior separately from project standards. Report evidence, residual risk and recovery in the PR. Respect explicit holds and existing ownership.

Agree on observable tests before implementation. For repository tooling exercise the CLI in real temporary Git checkouts, verify generated workflows and Contractor drift, and run native compatibility tests on each supported OS. Keep project-specific tests with their owners.

For maintained originals, preview the GitHub baseline after the first push and verify approved changes. Include Trunk configuration and fixes in the next change. See the [launch checklist](docs/agents/issue-tracker.md#first-push).
