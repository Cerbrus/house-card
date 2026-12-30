import { readFileSync } from "node:fs";

export function notesOf(changelog: string, version: string): string {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start < 0) return "";
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith("## "));
  return lines.slice(start + 1, length < 0 ? undefined : start + 1 + length).join("\n").trim();
}

if (process.argv[1]?.endsWith("notes.ts")) {
  const version = (process.argv[2] ?? "").replace(/^v/, "");
  const notes = notesOf(readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8"), version);
  if (!notes) {
    console.error(`CHANGELOG.md has no section "## ${version}"`);
    process.exit(1);
  }
  console.log(notes);
}
