# ADR-0006: The repo is public under MIT, and installed through releases

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

For the trial on a real Home Assistant the built card has to reach it. The house and the old renderer reach it through the owner's public HomeAssistant repo; the card could have gone the same way, been copied over SSH, or been pulled from this repo with a deploy key. Asked which way, the owner chose to make this repo public, which also opens the Marketplace of Home Assistant (HACS).

Before that the repo and its whole history were searched for addresses, host names, entity ids, names and other data of the owner's house: none were found. One sentence in an early version of ADR-0003 said that the owner's Home Assistant can be reached from outside the home; the owner's public HomeAssistant repo documents that already, so the history was left as it is.

## Decision

The repo is public, under the MIT licence. Home Assistant gets the card from the Marketplace as a custom repository, from GitHub releases: pushing a tag `v*` runs the type check and the tests, builds `dist/house-card.js` and publishes it as a release.

## Alternatives considered

- **Copy over SSH**: private and simple, but every update is a manual copy.
- **The Pi pulls the private repo**: a deploy key and a second pull setup to maintain.
- **Through the public HomeAssistant repo**: the built card would be public anyway, without its source.
- **The built file in `dist/` on `master`**: no releases needed, but a file of 750 kB changes with every commit.
- **Apache-2.0, GPL-3.0 or no licence**: MIT is what Home Assistant cards and three.js use.

## Consequences

- Everything committed from now on is public at once, so the rule that no data of the owner's house enters this repo matters more than before. One exception, chosen by the owner on 2026-12-30: a 3D render of the ground floor in the evening, without labels or metadata, as the picture on top of the README (`docs/house.png`). It is linked by its full address, so the Marketplace shows it as well.
- A release is a publishing step: each one is asked for.
- Home Assistant shows the notes of a release with its update. They come from `CHANGELOG.md`, written for the person who looks at the map; the release fails when the version has no section there.
- three.js is bundled into the released file; its MIT notice stays in it.
- The commit history carries the owner's git name and e-mail address, as in the owner's other public repos.
