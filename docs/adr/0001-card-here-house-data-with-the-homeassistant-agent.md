# ADR-0001: The card is built here, the house data stays with the HomeAssistant agent

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The card replaces a map that lives in the owner's HomeAssistant repo, which has its own agent. This repo is private and may become public, so it must not hold the owner's house.

## Decision

This repo and its session build the card, its tools and a made-up house. The HomeAssistant agent keeps the real house, runs the converter and the build on it, makes pictures of it, and publishes to Home Assistant.

## Alternatives considered

- **The house data in this repo**: one place for everything, but the house would be in a repo that may become public.
- **This session also publishes**: one step less, but two agents would change the same Home Assistant.

## Consequences

- Tools in this repo take paths as arguments and write outside it when they work on the real house.
- Every look at the real house goes through a request to the HomeAssistant agent.
- Tests here cover only the made-up house, so it has to contain every kind of thing the format knows.
