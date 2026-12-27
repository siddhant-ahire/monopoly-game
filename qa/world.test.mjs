import {propertyArt} from "../landmarks.js";
import { boardLink } from "../board-link.js";
import test from "node:test";
import assert from "node:assert/strict";
import { catalogue, editionFor, resolveBoard } from "../world-server.mjs";
import { boardFor, sizes, viewBoard, money } from "../data.js";

test("World catalogue · all boards keep the Mumbai economy at all nine sizes", () => {
  let national = 0, regions = 0,
    cities = 0;
  assert.equal(catalogue().length, 195);
  for (const [cc] of catalogue()) {
    const { list, data } = catalogue(cc);
    for (const [key, parent] of list) {
      assert(Object.hasOwn(data, parent));
      if (key === cc + ".ALL") national++;
      else if (key === parent) regions++;
      else cities++;
      const edition = editionFor(cc + ":" + key);
      assert(edition);
      for (const rows of [list, []]) {
        const link = new URL(boardLink("https://example.org/?solo&code=private", edition, rows));
        assert.equal(resolveBoard(link.searchParams)?.id, edition.id, link.href);
        assert(!link.searchParams.has("code") && !link.searchParams.has("solo"));
      }
      for (const size of sizes) {
        const board = boardFor({ size, edition }),
          base = boardFor({ size });
        assert.equal(board.length, base.length);
        assert(
          board.every(
            (tile, n) =>
              tile.en &&
              tile.mr &&
              tile.price === base[n].price &&
              tile.group === base[n].group &&
              tile.type === base[n].type,
          ),
        );
        const names = board.filter((t) => t.price).map((t) => t.en);
        assert.equal(new Set(names).size, names.length, edition.id);
        const art = propertyArt(board, edition.id).filter(Boolean);
        assert.equal(art.length, names.length, edition.id);
        assert.equal(new Set(art).size, names.length, edition.id);
      }
    }
  }
  assert.deepEqual([national, regions, cities], [195, 3492, 3795]);
});
test("World · independent boards, currency and invalid choices", () => {
  const ny = { edition: editionFor("US:5128581") },
    pune = { edition: editionFor("IN:1259229") };
  viewBoard(ny);
  assert.equal(money(2000), "$2,000");
  assert.equal(boardFor(pune)[1].mr, "शनिवार वाडा");
  assert.equal(boardFor(ny)[1].en, "Central Park");
  viewBoard({});
  assert.equal(boardFor({})[2].en, "Taj Hotel");
  for (const id of ["US:1259229", "IN:constructor", "XX:123", "../IN", {}])
    assert.equal(editionFor(id), null);
});

import { fresh, move } from "../match.mjs";
import { bilingual, decksFor } from "../data.js";
test("World · event values, signs and currencies stay with the room", () => {
  const ny = { ...fresh(), edition: editionFor("US:5128581") };
  const cn = { ...fresh(), edition: editionFor("CN:1816670") };
  viewBoard(cn);
  for (const [game, draw] of [
    [ny, 1],
    [cn, 0],
  ]) {
    const rolls = [0, 1, draw];
    assert(move(game, ["A", "B"], 0, "roll", 0, () => rolls.shift()));
    assert.equal(game.phase, "card");
    assert.deepEqual(game.card, decksFor(game)[0][draw]);
    assert.equal(game.players[0].cash, 15000 + game.card[2]);
  }
  assert.match(ny.logs[0][1], /Lottery win! \+\$1,500/);
  assert.match(cn.logs[0][1], /Local train pass −¥300/);
  assert.match(bilingual(cn.card[0] + " −¥300", cn.card[1]), /通勤月票 −¥300/);
  viewBoard(ny);
  assert.match(
    bilingual("🏆 Player 1 · $12,400", "Player 1"),
    /🏆 Player 1 \$12,400/,
  );
  viewBoard({});
});

test("Ad links resolve exact country, state and city combinations", () => {
  const find = query => resolveBoard(new URLSearchParams(query));
  for (const [query, id] of [
    ["city=Tokyo", "JP:1850147"],
    ["country=Japan&state=Tokyo&city=東京", "JP:1850147"],
    ["country=cn&city=BEIJING", "CN:1816670"],
    ["country=China", "CN:CN.ALL"],
    ["state=Maharashtra", "IN:IN.16"],
    ["country=India&region=महाराष्ट्र&city=Jalgaon", "IN:1269407"],
    ["city=new-york&country=US&state=NY", "US:5128581"],
  ]) assert.equal(find(query)?.id, id, query);
  for (const query of ["","city=unknown","country=IN&city=Tokyo",
    "country=CN&state=Shanghai&city=Beijing","city=Tokyo&city=Delhi","country=IN&city=!!!"])
    assert.equal(find(query), null, query);
});

test("World Map · 36 unique models and names, stable share links and economy", () => {
  for (const retired of ["crowns", "tides", "ninja", "anime"])
    assert.equal(resolveBoard(new URLSearchParams({board: retired})), null);
  const key = "world";
  const edition = editionFor("WT:" + key);
  assert.equal(edition.places.length, 36);
  const url = new URL(boardLink("https://example.org/?solo", edition));
  assert.equal(url.search, "?board=" + key);
  assert.deepEqual(resolveBoard(url.searchParams), edition);
  for (const size of sizes) {
    const tiles = boardFor({ edition, size });
    const economy = row => row.map(t => [t.type, t.price, t.group]);
    assert.deepEqual(economy(tiles), economy(boardFor({ size })));
    const count = 4 * (size - 3);
    assert.equal(new Set(tiles.filter(t=>t.price).map(t=>t.en)).size, count);
    assert.equal(new Set(propertyArt(tiles, edition.id).filter(Boolean)).size, count);
  }
  for (const q of ["board=unknown","board=world&country=IN","board=ninja&board=anime"])
    assert.equal(resolveBoard(new URLSearchParams(q)), null);
});
