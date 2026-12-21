import { test } from "node:test";
import assert from "node:assert/strict";
import { signup, login, logout, userForToken, hashPassword, verifyPassword, resetAuthForTests } from "../lib/auth.mjs";

test("auth: scrypt hashing, demo login, session lifecycle", () => {
  resetAuthForTests();
  const { salt, hash } = hashPassword("demo1234");
  assert.ok(verifyPassword("demo1234", salt, hash));
  assert.ok(!verifyPassword("wrong", salt, hash));
  const { user, token } = login({ email: "nadia@9atra.demo", password: "demo1234" });
  assert.equal(user.role, "coordinator");
  assert.ok(!("hash" in user) && !("salt" in user), "hash never leaves the server");
  assert.equal(userForToken(token).email, "nadia@9atra.demo");
  logout(token);
  assert.equal(userForToken(token), null, "logout kills the session");
  assert.throws(() => login({ email: "nadia@9atra.demo", password: "nope" }), /incorrect/);
  assert.throws(() => login({ email: "ghost@9atra.demo", password: "demo1234" }), /incorrect/, "same error, no account oracle");
});

test("auth: signup donor/public only, coordinator never self-claimed", () => {
  resetAuthForTests();
  const { user, token } = signup({ name: "Sara Test", email: "sara@test.ma", password: "password8", role: "donor", bloodType: "A+", area: "Agdal" });
  assert.equal(user.role, "donor");
  assert.equal(userForToken(token).bloodType, "A+");
  assert.throws(() => signup({ name: "Eve", email: "eve@test.ma", password: "password8", role: "coordinator" }), /coordinateur/);
  assert.throws(() => signup({ name: "Sara", email: "sara@test.ma", password: "password8", role: "public" }), /existe déjà/);
  assert.throws(() => signup({ name: "X", email: "bad", password: "short", role: "public" }), /Nom|Email|Mot de passe/);
  assert.throws(() => signup({ name: "No Blood", email: "nb@test.ma", password: "password8", role: "donor" }), /Groupe/);
  assert.equal(userForToken("f".repeat(64)), null);
  assert.equal(userForToken(null), null);
});
