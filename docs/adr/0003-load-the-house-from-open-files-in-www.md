# ADR-0003: Load the house from open files in `www`

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The card loads the house, the models and the devices at runtime, so new furniture needs no new version of the card. Home Assistant offers two obvious places. Files in `www` are served at `/local` to anyone who can reach Home Assistant, without logging in, also from outside the home when Home Assistant is reachable from there. The dashboard configuration is only sent to logged-in users, but has to be pasted on every change and is limited to 4 MB.

The owner first wanted the files behind the login. The route planned for that, a media folder, does not work: Home Assistant resolves a JSON file there to an address, but the view that serves it answers 404 for everything that is not audio, video or an image (`_validate_media_path` in `media_source/local_source.py`, read on 2026-12-29).

## Decision

The result files (house, models, devices) go in the `www` folder of Home Assistant and the card fetches them from `/local`, without login. The owner chose this after seeing the routes that were left; the reason was not given. It is the simplest route and the only one known to work.

## Alternatives considered

- **A media folder, behind the login**: does not serve JSON, see above.
- **A dashboard in YAML mode that includes the files** (`house: !include house/house.json`): behind the login and without pasting, but the House dashboard moves to a file, it needs a line in `configuration.yaml` and a restart, and it was not verified.
- **A hidden dashboard in YAML mode that only holds the data**, which the card asks for: behind the login, same setup, and it leans on behaviour Home Assistant does not promise.
- **`www`, blocked from outside by the reverse proxy**: the card fetches through the address the browser uses, so the map would stay empty away from home.
- **Everything inside the dashboard**: behind the login, but pasted on every change.

## Consequences

- Anyone who can reach Home Assistant can download the floor plan, the models and the entity ids of the devices without logging in. For the owner's house that is nothing new: the current renderer with its models is served the same way, and the house and its entity ids are in a public repository.
- Publishing is a git push, as today; nothing is pasted and nothing restarts.
- The card fetches with revalidation, but that does not get past Home Assistant's service worker: it answers a `/local` file from its own store and fetches the new one for the next visit, as the trial showed. So the card's configuration has a `version`, which the build prints and the card adds to every address; it changes with the files.
- The card also accepts the content itself, so a route behind the login stays possible without a change to the card.
