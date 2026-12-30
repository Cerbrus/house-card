import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { notesOf } from "../tools/notes.ts";

const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

describe("the changelog", () => {
  it("has notes for the version that would be released", () => {
    const { version } = JSON.parse(read("package.json")) as { version: string };
    expect(notesOf(read("CHANGELOG.md"), version)).not.toBe("");
  });

  it("gives the section of one version, without its heading and without the next", () => {
    const text = "# Changelog\n\n## 0.2.0\n\n- new\n\n## 0.1.0\n\nFirst.\n";
    expect(notesOf(text, "0.2.0")).toBe("- new");
    expect(notesOf(text, "0.1.0")).toBe("First.");
    expect(notesOf(text, "0.3.0")).toBe("");
    expect(notesOf(text, "0.1")).toBe("");
  });
});
