const assert = require('node:assert/strict');
const { createCity, tileKey } = require('../.tmp-test/game/types.js');
const { applyTileAction, simulateDay } = require('../.tmp-test/engine/cityEngine.js');

let city = createCity('Test City', 'career');
assert.equal(city.money, 75000, 'career starts with the intended treasury');

let result = applyTileAction(city, 10, 10, 'road');
assert.equal(result.ok, true, 'road can be built');
assert.equal(result.city.money, 74940, 'road construction deducts $60');
city = result.city;

result = applyTileAction(city, 11, 10, 'residential');
assert.equal(result.ok, true, 'residential zoning can be placed');
city = result.city;

city = simulateDay(city);
assert.equal(city.population, 18, 'zoned residential plot grows when adjacent to a road');
assert.equal(city.buildingCount, 1, 'new building is counted');
assert.ok(city.money > 74940, 'daily simulation applies income and upkeep');

const before = city.money;
result = applyTileAction(city, 12, 10, 'services', 'park');
assert.equal(result.ok, true, 'public service can be built on an empty plot');
assert.equal(result.city.money, before - 1800, 'park construction deducts its listed cost');

result = applyTileAction(result.city, 10, 10, 'bulldoze');
assert.equal(result.ok, true, 'bulldoze clears a road tile');
assert.equal(result.city.tiles[tileKey(10, 10)], undefined, 'bulldoze removes the tile data');

console.log('SKYLINE city-engine tests passed.');

let growthCity = createCity('Growth Test', 'sandbox');
growthCity = applyTileAction(growthCity, 8, 8, 'road').city;
growthCity = applyTileAction(growthCity, 9, 8, 'residential').city;
for (let i = 0; i < 5; i += 1) growthCity = simulateDay(growthCity);
assert.equal(growthCity.day, 6, 'simulation advances the city day');
assert.equal(growthCity.tiles[tileKey(9, 8)].building.level, 2, 'buildings upgrade over time');
assert.equal(growthCity.population, 27, 'residential capacity increases on upgrade');

let milestoneCity = createCity('Milestone Test', 'career');
for (let x = 0; x < 12; x += 1) milestoneCity = applyTileAction(milestoneCity, x, 0, 'road').city;
assert.equal(milestoneCity.milestones[0].completed, true, 'road milestone completes at its target');
assert.equal(milestoneCity.money, 75_000 - (12 * 60) + 4_000, 'milestone reward is credited once');

console.log('SKYLINE progression tests passed.');
