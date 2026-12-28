import { accessSync, chownSync, constants, lchownSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

// Railway mounts its volume after the image is built. Only manage the
// dedicated account directory, never an arbitrary GAME_DATA path as root.
const dir = resolve(process.env.GAME_DATA || ".private");
if (process.getuid() === 0) {
  if (dir === "/accounts" && statSync(dir).uid === 0) {
    // The official Node image assigns uid/gid 1000 to node.
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && /^[a-f0-9]{64}\.json$/.test(entry.name))
        lchownSync(dir + "/" + entry.name, 1000, 1000);
    }
    chownSync(dir, 1000, 1000);
  }
  process.setgroups([]);
  process.setgid("node");
  process.setuid("node");
}
accessSync(dir, constants.R_OK | constants.W_OK | constants.X_OK);
await import("./server.mjs");
