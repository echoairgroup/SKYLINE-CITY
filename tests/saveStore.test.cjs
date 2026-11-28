const assert = require('node:assert/strict');
const { importCity } = require('../.tmp-test/game/saveStore.js');

const validCity = {
  schemaVersion: 1,
  id: 'test-city',
  name: 'Test City',
  mode: 'sandbox',
  createdAt: 1,
  updatedAt: 1,
  tiles: {
    '0,0': { zone: 'residential', building: { id: 'home-0-0', kind: 'residential', level: 1, residents: 18, jobs: 0 } },
    '1,0': { road: true },
  },
  money: 350000,
  population: 18,
  jobs: 0,
  happiness: 72,
  day: 1,
  paused: false,
  speed: 1,
  roadCount: 1,
  buildingCount: 1,
  serviceCount: 0,
  milestones: [],
};

function fileFor(value, size = 0) {
  const content = typeof value === 'string' ? value : JSON.stringify(value);
  return { size: size || Buffer.byteLength(content), text: async () => content };
}

(async () => {
  const imported = await importCity(fileFor(validCity));
  assert.equal(imported.name, 'Test City');
  assert.equal(imported.tiles['0,0'].building.residents, 18);

  await assert.rejects(() => importCity(fileFor('null')), /supported SKYLINE city save/);
  await assert.rejects(() => importCity(fileFor({ ...validCity, tiles: { '30,0': { road: true } } })), /supported SKYLINE city save/);
  await assert.rejects(() => importCity(fileFor({ ...validCity, tiles: { '0,0': { road: 'yes' } } })), /supported SKYLINE city save/);
  await assert.rejects(() => importCity(fileFor({ ...validCity, tiles: { '0,0': { road: true, zone: 'residential' } } })), /supported SKYLINE city save/);
  await assert.rejects(
    () => importCity(fileFor({
      ...validCity,
      tiles: {
        '0,0': {
          zone: 'residential',
          building: {
            id: 'x',
            kind: 'industrial',
            level: 1,
            residents: 0,
            jobs: 16,
          },
        },
      },
    })),
    /supported SKYLINE city save/,
  );
  await assert.rejects(() => importCity(fileFor(validCity, 2_000_001)), /too large/);

  console.log('SKYLINE save validation tests passed.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
