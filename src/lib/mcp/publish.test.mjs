import { test } from "node:test";
import assert from "node:assert/strict";
import { accountLabel, publishConfirmation } from "./publish.ts";

const account = { name: "Jamie", email: "jamie@example.com" };
const game = { title: "Deep Route", status: "draft", currentVersion: 3, publishedVersion: null, play: "https://x/g/deep-route", rightsConfirmed: true };

test("names the account", () => {
  assert.equal(accountLabel(account), "Jamie (jamie@example.com)");
});

test("a first publish says it goes public and asks for confirmation", () => {
  const c = publishConfirmation(game, account);
  assert.equal(c.published, false);
  assert.equal(c.account, "Jamie (jamie@example.com)");
  assert.match(c.effect, /makes the game public/);
  assert.match(c.next, /If they say yes in the chat instead, call publish_game again with confirmed: true/);
});

test("until the rights box is ticked, only the creator can publish", () => {
  const c = publishConfirmation({ ...game, rightsConfirmed: false }, account);
  assert.match(c.next, /tick a box/);
  assert.doesNotMatch(c.next, /confirmed: true/);
});

test("republishing a newer draft says which version it replaces", () => {
  const c = publishConfirmation({ ...game, status: "published", publishedVersion: 2 }, account);
  assert.equal(c.effect, "Version 2 is live now. Publishing replaces it with version 3.");
});

test("republishing the live version says nothing changes", () => {
  const c = publishConfirmation({ ...game, status: "published", publishedVersion: 3 }, account);
  assert.equal(c.effect, "Version 3 is already live, so publishing again changes nothing.");
});
