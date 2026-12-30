# ADR-0004: All code is TypeScript, the taken-over renderer included

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The renderer that is taken over is about 4,600 lines of JavaScript. The new card reads a file format with many optional keys, where a misspelled key shows as a wrong picture instead of an error.

## Decision

Everything in this repo is TypeScript. The renderer is converted while it is taken over. No framework.

## Alternatives considered

- **TypeScript for new code, the renderer stays JavaScript until touched** (the recommendation): the 3D port would be a move without changes, at the price of an untyped half.
- **All JavaScript**: as today, without checking of the format in the code.

## Consequences

- Taking over the renderer changes every file, so a difference can slip in. The picture comparison per floor and style, and the behaviour check, have to pass before the port counts as done.
- The types of the format and the JSON Schemas describe the same thing and must come from one source.

## State after step 4

The renderer (`src/render/`, taken from `tools/house-map/src` of the HomeAssistant repo at commit 213fcf4) was moved without changing a line of its drawing code, so that the pictures could be compared first: 24 views of a real house are equal in every pixel. Its files are TypeScript files that the compiler does not check yet (`@ts-nocheck`), and it still gets the house in the shape of the old card, made by `src/space/legacy.ts`. Typing it, and letting it read the format directly, is done file by file with the picture comparison as the guard.

Since then the numbers that fit one house (where the studs of its walls stand) moved from `section.ts` to `materials` in the house file; the card keeps standard sizes. The 24 views were compared again afterwards and are still equal in every pixel.
