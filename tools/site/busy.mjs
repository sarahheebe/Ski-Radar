// How busy every stretch is, for each refresh: the network of the directions, built from the same files as the page.
import fs from 'node:fs';
import { loadWorld, ask, readRuns } from '../../src/world.js';
import { network } from '../../src/route.js';
import { traffic } from '../../lib/traffic.js';
import zones from '../../lib/data/zones.js';

const file = (n) => fs.readFileSync(new URL(`../../public/data/${n}`, import.meta.url)), json = (n) => JSON.parse(file(n));
export async function busy() {
  const W = await loadWorld(new Response(file('terrain.sr'))); W.cam = { nx: 1, ny: 1, st: 1, near: [], far: [], top: [] }; ask(W);
  const runs = readRuns(json('runs.json')); return traffic(network(W, runs, json('places.json').lifts, json('spots.json')), runs, zones);
}
