import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTokenFiles, cssVariables, colorset } from "../build-tokens.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const tokens = JSON.parse(
  readFileSync(join(root, "design", "tokens.json"), "utf8"),
);
const read = (path) => readFileSync(join(root, path), "utf8");

test("cssVariables writes one --token-color-* variable per colour, light then dark", () => {
  const css = cssVariables({
    colors: { bg: { light: "#fff8f0", dark: "#141815" } },
    radii: { card: 12 },
  });
  assert.match(css, /:root \{[^}]*--token-color-bg: #fff8f0;/);
  assert.match(css, /--token-radius-card: 12px;/);
  assert.match(
    css,
    /prefers-color-scheme: dark[\s\S]*:root:not\(\[data-theme='light'\]\)[\s\S]*--token-color-bg: #141815;/,
  );
  assert.match(
    css,
    /:root\[data-theme='dark'\] \{[^}]*--token-color-bg: #141815;/,
  );
});

test("colorset gives Xcode a universal and a dark appearance", () => {
  const set = JSON.parse(colorset({ light: "#2f7d4f", dark: "#74c995" }));
  assert.equal(set.colors[0].idiom, "universal");
  assert.deepEqual(set.colors[0].color.components, {
    alpha: "1.000",
    red: "0x2F",
    green: "0x7D",
    blue: "0x4F",
  });
  assert.deepEqual(set.colors[1].appearances, [
    { appearance: "luminosity", value: "dark" },
  ]);
  assert.equal(set.colors[1].color.components.red, "0x74");
});

test("colorset rejects anything that is not a #rrggbb colour", () => {
  assert.throws(() => colorset({ light: "red", dark: "#000000" }), /#rrggbb/);
});

test("buildTokenFiles names the CSS file and one colorset per colour", () => {
  const files = buildTokenFiles(tokens);
  assert.ok("design/generated/tokens.css" in files);
  assert.ok(
    "ios/Ingre/Assets.xcassets/TokenBackground.colorset/Contents.json" in files,
  );
  assert.ok(
    "ios/Ingre/Assets.xcassets/TokenPrimary.colorset/Contents.json" in files,
  );
  assert.equal(
    Object.keys(files).length,
    1 + Object.keys(tokens.colors).length,
  );
});

test("generation snapshot: committed files equal a fresh build", () => {
  for (const [path, contents] of Object.entries(buildTokenFiles(tokens))) {
    assert.equal(
      read(path),
      contents,
      path + " is stale: run npm run build:tokens",
    );
  }
});

test("tokens.json matches the web theme (client/src/styles/theme.css)", () => {
  const css = read("client/src/styles/theme.css");
  const lightBlock = css.slice(
    0,
    css.indexOf("@media (prefers-color-scheme: dark)"),
  );
  const darkBlock = css.slice(css.indexOf(":root[data-theme='dark']"));
  const value = (block, name) =>
    new RegExp("--" + name + ":\\s*([^;]+);")
      .exec(block)?.[1]
      .replace(/\s+/g, "")
      .trim();
  const resolve = (block, raw) => {
    const ref = /^var\(--([a-z-]+)\)$/.exec(raw ?? "");
    return ref ? value(block, ref[1]) : raw;
  };
  for (const [name, { web, light, dark }] of Object.entries(tokens.colors)) {
    assert.equal(
      resolve(lightBlock, value(lightBlock, web)),
      light,
      name + " light",
    );
    assert.equal(
      resolve(darkBlock, value(darkBlock, web)),
      dark,
      name + " dark",
    );
  }
});

test("radii match the web theme", () => {
  const css = read("client/src/styles/theme.css");
  for (const [name, px] of Object.entries(tokens.radii)) {
    assert.match(css, new RegExp("--radius-" + name + ": " + px + "px;"), name);
  }
});
