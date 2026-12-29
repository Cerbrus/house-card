# ADR-0003: Load the house from files behind the login of Home Assistant

- **Status:** Superseded by [ADR-0006](0006-load-the-house-from-open-files-in-www.md): the media folder does not work (see Outcome)
- **Date:** 2026-12-29

## Context

The card loads the house, the models and the devices at runtime, so new furniture needs no new version of the card. Home Assistant offers two obvious places. Files in `www` are served at `/local` to anyone who can reach Home Assistant, without logging in, also from outside the home when Home Assistant is reachable from there. The dashboard configuration is only sent to logged-in users, but has to be pasted on every change and is limited to 4 MB.

The owner asked whether the files could be limited to the home network.

## Decision

The result files go in a media folder of Home Assistant, which only hands out files to logged-in users, and the card fetches them from there. The card also accepts a plain address and the content itself.

## Alternatives considered

- **`www`, open**: simplest, but floor plan and entity ids can be downloaded without login.
- **`www`, blocked from outside by the reverse proxy**: the card fetches through the address the browser uses, so the map would stay empty away from home.
- **Devices inside the dashboard, the rest in `www`**: hides the entity ids only, and keeps the pasting.
- **Everything inside the dashboard**: behind the login, but pasted on every change.

## Outcome of step 1

The media folder cannot be used. Home Assistant resolves a JSON file there to an address, but the view that serves it answers 404 for everything that is not audio, video or an image (`_validate_media_path` in `media_source/local_source.py`, read on 2026-12-29). No test on the real Home Assistant was needed, so no restart either.

Routes that keep the files behind the login, for the owner to choose from:

- **A dashboard in YAML mode that includes the files** (`house: !include house/house.json`): the card gets the content itself. Files are published with git, nothing is pasted, a change shows after a reload of the dashboard. The House dashboard is then defined in a file instead of in the interface.
- **A hidden dashboard in YAML mode that only holds the data**, which the card asks for over the connection of Home Assistant. The House dashboard stays as it is. Leans on the card asking for another dashboard's configuration, which Home Assistant offers but does not promise.
- The alternatives below.

Both need a line in `configuration.yaml` and one restart, and both are unverified on a real Home Assistant.

## Consequences

- It is not certain that Home Assistant serves JSON from a media folder to a card. Step 1 tests it; if it fails, the owner chooses again between the alternatives.
- Setting up the media folder needs one restart of Home Assistant, which the HomeAssistant agent asks the owner about.
- How a changed file reaches the browser without raising a number by hand is part of the same test.
