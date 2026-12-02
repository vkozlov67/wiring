import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/wall-months.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { groupWallByMonth, wallPostedAt, wallYearMarker } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const at = (year, month, day) => Math.floor(Date.UTC(year, month, day, 12) / 1000);

test("wall posts group by month and mark a past year once", () => {
  const posts = [
    { id: 1, created_at: at(2026, 11, 20) },
    { id: 2, created_at: at(2026, 11, 2) },
    { id: 3, created_at: at(2026, 10, 15) },
    { id: 4, created_at: at(2025, 11, 15) },
    { id: 5, created_at: at(2025, 10, 15) },
  ];
  const groups = groupWallByMonth(posts);
  assert.deepEqual(groups.map((group) => [group.year, group.month, group.posts.map((post) => post.id)]), [
    [2026, 11, [1, 2]],
    [2026, 10, [3]],
    [2025, 11, [4]],
    [2025, 10, [5]],
  ]);
  const markers = groups.map((group, index) => wallYearMarker(group.year, index === 0 ? null : groups[index - 1].year, 2026));
  assert.deepEqual(markers, [false, false, true, false]);
});

test("a wall post shows the day and the clock, and the year only after it changes", () => {
  const now = new Date(Date.UTC(2026, 11, 2, 18));
  const recent = Math.floor(Date.UTC(2026, 11, 2, 16, 44) / 1000);
  const older = Math.floor(Date.UTC(2025, 11, 2, 16, 44) / 1000);
  const clock = (seconds) => new Date(seconds * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const today = wallPostedAt(recent, now, "ru-RU");
  const lastYear = wallPostedAt(older, now, "ru-RU");
  assert.equal(today.includes(clock(recent)), true);
  assert.equal(today.includes("2026"), false);
  assert.match(today, /2/);
  assert.equal(lastYear.includes(clock(older)), true);
  assert.match(lastYear, /2025/);
});
