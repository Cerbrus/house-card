# ADR-0003: Load the house from files behind the login of Home Assistant

- **Status:** Accepted, to be confirmed by the test in step 1 of the plan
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

## Consequences

- It is not certain that Home Assistant serves JSON from a media folder to a card. Step 1 tests it; if it fails, the owner chooses again between the alternatives.
- Setting up the media folder needs one restart of Home Assistant, which the HomeAssistant agent asks the owner about.
- How a changed file reaches the browser without raising a number by hand is part of the same test.
