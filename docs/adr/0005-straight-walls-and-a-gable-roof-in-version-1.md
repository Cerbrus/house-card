# ADR-0005: Version 1 draws walls along x or y and one gable roof

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The slicing of walls, the merged walls of the Transparent style and the cut tops assume walls that run along `x` or `y`. The roof is one gable roof with its ridge along `x`. The owner's house needs nothing else.

## Decision

Version 1 keeps both limits. A house file with a slanted wall or another roof is refused with a clear message instead of drawn wrongly.

## Alternatives considered

- **Slanted walls**: extra work in the port of the renderer, for other houses only.
- **Slanted walls and other roofs**: the largest addition, for other houses only.

## Consequences

- The card fits fewer houses than its format suggests, which matters once the repo is public.
- The shader limits (26 lamps, 16 doors, 4 ramps) stay as well; a house that exceeds them is reported.
