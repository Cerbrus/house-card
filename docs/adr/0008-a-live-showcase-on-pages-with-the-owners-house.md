# ADR-0008: A live showcase on GitHub Pages, with the owner's house fetched at deploy time

- **Status:** Accepted
- **Date:** 2027-01-01

## Context

The README shows one picture of the card. Someone who wants to try the card before installing it needs a Home Assistant and a house file first. The made-up example house is small, so it shows little of what the card can draw. The owner's house is large and detailed, and its built files (`www/house`) are already public in the owner's HomeAssistant repo, but this repo holds no data of that house ([ADR-0006](0006-public-under-mit-installed-through-releases.md)).

The owner asked for a live page with the whole house, on the Pages of this repo, without the house entering its git history.

## Decision

The workflow `.github/workflows/showcase.yml` publishes <https://cerbrus.github.io/house-card/>. At deploy time it builds the card from `master`, fetches `www/house` from `Cerbrus/HomeAssistant` (branch `master`), runs `tools/showcase.ts` over it and uploads the result as the Pages artifact. The house exists only in that artifact, never in a commit here.

`tools/showcase.ts` copies the house, its models and its images, and writes a new device file from nothing, field by field, so a new field in the house never reaches the page by accident:

- Every entity gets an invented id that keeps its kind (`switch.demo_1`, `cover.demo_2`), and a made-up state per kind: lamps and switches on, shutters open, the heating on, a sensor a reading that fits its icon. The weather is made up as well.
- Badges keep their icon, place, colours and label. Furniture, lamps and window shutters stay bound, under the invented ids.
- The actions of the house are dropped. A tap toggles a lamp, a switch, a shutter or a player, and shows a small panel with the made-up state for everything else.
- Alarm panels, cameras, pictures, locks and people are left out.
- The house can choose what is shown with a file `showcase.json` next to `house.json`: `{ "badges": { "<badge id>": { "name": "...", "state": "...", "attributes": { } } }, "rooms": { "<name in the house>": "<name shown>" } }`. With that file only the listed badges are shown, each with its own label and state where given; `{}` keeps what the house has. Without the file all badges are shown with their labels. A room listed under `rooms` is shown under the other name on every floor; a name no room has stops the build, so a rename is never lost without notice. The file itself is not published. It lives with the house because the owner of the house knows which labels are personal.

`showcase/index.html` is the page: stand-ins for the two Home Assistant elements the card uses (`ha-card`, and `ha-icon` drawing the Material Design Icons that the build picked from `@mdi/js`), a stand-in for Home Assistant's state that starts from the made-up states and toggles on a tap, a made-up place for the sun, and the panel that answers a tap for details.

The page `showcase/video/index.html` is published as <https://cerbrus.github.io/house-card/video>. It forwards to the current video on YouTube, whose id stands in one place there (`YOUTUBE_VIDEO`), so the README and the Marketplace keep one address when a new video is uploaded. Without an id it says the video is not online yet.

The workflow runs on every push to `master`, on a manual run, and once a day, so a changed house shows within a day. The page follows `master`, not the latest release. Both were chosen by the owner.

## Alternatives considered

- **The example house only**: no house data at all, but a small house that shows little.
- **The house committed in a `docs` folder**: simplest Pages setup, but the house would be in the history for good.
- **A separate repo**: exists as `Cerbrus/house-card-demo`, frozen at 0.2.4 as a fixed test case for a browser bug report. A frozen copy is not a showcase.
- **The latest release instead of `master`**: matches what people install, but new work shows only after a release.
- **A deploy started by the HomeAssistant repo**: at once after a house change, but needs a token with write access to this repo.

## Consequences

- The floor plan, room names, models and images of the owner's house are public under the card's name, as they already are in the HomeAssistant repo. What the page shows follows that repo: taking something out there takes it out here at the next deploy.
- A mistake on `master` shows on the page at once.
- A change in the house format or in the device file has to keep `tools/showcase.ts` working; the daily run fails visibly when it does not. A new field of a badge has to be added there before the page shows it.
- GitHub pauses a scheduled workflow after 60 days without activity in the repo; a push or a manual run starts it again.
- The rule stays: no data of the owner's house in a commit. Scratch copies of the house for a local try go in `build/`, which git ignores.
