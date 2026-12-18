import tsParser from "@typescript-eslint/parser";
import { Linter } from "eslint";
import { expect, test } from "vitest";

import plugin from "../src/index.js";

// Some parsers (e.g. astro-eslint-parser) include trailing comments in
// the range of a semicolonless final statement. Model that range here
// without requiring another parser as a test dependency.
function lint(code, rule) {
  const linter = new Linter();
  linter.defineRule(rule, plugin.rules[rule]);
  linter.defineParser("extended-range", {
    parseForESLint(text, options) {
      const result = tsParser.parseForESLint(text, options);
      const lastNode = result.ast.body[result.ast.body.length - 1];
      const lastComment = result.ast.comments[result.ast.comments.length - 1];
      if (lastComment != null && lastComment.range[0] >= lastNode.range[1]) {
        lastNode.range[1] = lastComment.range[1];
        lastNode.loc.end = lastComment.loc.end;
      }
      return result;
    },
  });
  return linter.verifyAndFix(code, {
    parser: "extended-range",
    parserOptions: { ecmaVersion: 2022, sourceType: "module" },
    rules: { [rule]: "error" },
  });
}

test("keeps a comment below an already sorted import chunk", () => {
  const code = 'import a from "a"\n// trailing comment\n';
  expect(lint(code, "imports")).toEqual({
    fixed: false,
    messages: [],
    output: code,
  });
});

test("keeps an inline comment attached to its import and a following comment in place", () => {
  const code = 'import b from "b"\nimport a from "a" // for a\n/* after */\n';
  expect(lint(code, "imports")).toEqual({
    fixed: true,
    messages: [],
    output: 'import a from "a" // for a\nimport b from "b"\n/* after */\n',
  });
});

test("keeps trailing comments when sorting export declarations", () => {
  const code = 'export * from "b"\nexport * from "a"\n// trailing comment\n';
  expect(lint(code, "exports")).toEqual({
    fixed: true,
    messages: [],
    output: 'export * from "a"\nexport * from "b"\n// trailing comment\n',
  });
});
