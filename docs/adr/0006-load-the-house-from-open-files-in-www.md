# ADR-0006: Load the house from open files in `www`

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

[ADR-0003](0003-load-the-house-from-files-behind-the-login.md) wanted the house files behind the login of Home Assistant, in a media folder. Home Assistant does not serve JSON from there. What was left behind the login were two routes through a dashboard in YAML mode, each needing a change in `configuration.yaml`, a restart, and a test on the real Home Assistant.

## Decision

The result files (house, models, devices) go in the `www` folder of Home Assistant and the card fetches them from `/local`, without login. The owner chose this after seeing the routes that were left; the reason was not given. It is the simplest route and the only one known to work.

## Alternatives considered

- **A dashboard in YAML mode that includes the files**: behind the login and without pasting, but the House dashboard moves to a file, and it was not verified.
- **A hidden dashboard that only holds the data**: behind the login, but leans on behaviour Home Assistant does not promise.
- **Leave it open until the trial**: the card supports both an address and the content itself, so nothing forced a choice now.

## Consequences

- Anyone who can reach Home Assistant can download the floor plan, the models and the entity ids of the devices without logging in. For the owner's house that is nothing new: the current renderer with its models is served the same way, and the house and its entity ids are in a public repository.
- Publishing is a git push, as today; nothing is pasted and nothing restarts.
- The card fetches with revalidation, so a changed file shows after a reload of the page without raising a number by hand. To be confirmed at the trial.
- The card keeps accepting the content itself, so a route behind the login stays possible without a change to the card.
