import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COUNTRY_META,
  COUNTRY_UNLOCK_ORDER,
  estimateRouteInfo,
  getAirportById,
  getAirportsByCountry,
  getAllAirports,
  getCountryUnlockProgress,
  getDestinationById,
  getRoadDestinationForAirport,
  getRoadTractionForWeather,
  getSeasonalWeatherForAirport,
  getSnowTargetAccumulation,
  GLOBAL_COUNTRIES,
  isAirportUnlocked,
  isCountryUnlocked,
  MAP_DESTINATIONS,
} from './worldAirports';

test('global map contains all 5 countries and 15 destinations (14 airports + Karbala road link)', () => {
  assert.deepEqual([...COUNTRY_UNLOCK_ORDER], ['INDIA', 'PAKISTAN', 'IRAQ', 'IRAN', 'CHINA']);
  assert.deepEqual([...GLOBAL_COUNTRIES].sort(), ['CHINA', 'INDIA', 'IRAN', 'IRAQ', 'PAKISTAN']);
  assert.equal(MAP_DESTINATIONS.length, 15);
  const airports = getAllAirports();
  assert.equal(airports.length, 14);
  for (const country of GLOBAL_COUNTRIES) {
    assert.ok(COUNTRY_META[country]);
    assert.ok(MAP_DESTINATIONS.some((d) => d.country === country));
  }
});

test('Karbala is modeled as an overland road destination linked to Najaf, not an airport', () => {
  const karbala = getDestinationById('karbala');
  assert.ok(karbala);
  assert.equal(karbala.kind, 'road_destination');
  assert.equal(karbala.nearestAirportId, 'najaf');
  assert.equal(getRoadDestinationForAirport('najaf')?.id, 'karbala');
  assert.ok(!getAllAirports().some((a) => a.id === 'karbala'));

  const najaf = getAirportById('najaf');
  const route = estimateRouteInfo(najaf, karbala);
  assert.ok(route.roadMinutes > 0);
  assert.ok(route.label.includes('82 km'));
});

test('weather varies by airport, season, and time of day (no constant snow)', () => {
  const tehran = getAirportById('tehran');
  const karachi = getAirportById('karachi');
  const tehranWinter = getSeasonalWeatherForAirport(tehran, 'winter', 10);
  const tehranSummer = getSeasonalWeatherForAirport(tehran, 'summer', 13);
  const karachiWinter = getSeasonalWeatherForAirport(karachi, 'winter', 10);

  assert.equal(tehranWinter.weather, 'heavy_snow');
  assert.equal(tehranSummer.weather, 'clear');
  assert.equal(karachiWinter.weather, 'clear');
  assert.ok(tehranWinter.temperatureC < 0);
  assert.ok(karachiWinter.temperatureC > 15);

  assert.equal(getSnowTargetAccumulation('snowstorm'), 1.0);
  assert.equal(getSnowTargetAccumulation('clear'), 0.0);
  assert.ok(getRoadTractionForWeather('snowstorm', 1.0) < getRoadTractionForWeather('clear', 0));
});

test('airport unlocking enforces India-first sequential country progression', () => {
  const delhi = getAirportById('delhi');
  const mumbai = getAirportById('mumbai');
  const islamabad = getAirportById('islamabad');
  const najaf = getAirportById('najaf');
  const tehran = getAirportById('tehran');
  const beijing = getAirportById('beijing');

  const allIndia = getAirportsByCountry('INDIA').map((a) => a.id);
  const allPakistan = getAirportsByCountry('PAKISTAN').map((a) => a.id);

  // Start state: only Delhi free, next countries locked even with high XP
  assert.equal(isCountryUnlocked('INDIA', ['delhi']), true);
  assert.equal(isAirportUnlocked(delhi, 0, []), true);
  assert.equal(isAirportUnlocked(mumbai, 0, ['delhi']), false);
  assert.equal(isCountryUnlocked('PAKISTAN', ['delhi']), false);
  assert.equal(isAirportUnlocked(islamabad, 9999, ['delhi']), false);
  assert.equal(isAirportUnlocked(najaf, 9999, ['delhi']), false);
  assert.equal(isAirportUnlocked(tehran, 9999, ['delhi']), false);
  assert.equal(isAirportUnlocked(beijing, 9999, ['delhi']), false);

  // Partial India keeps Pakistan locked
  const partialIndia = allIndia.slice(0, allIndia.length - 1);
  assert.equal(isCountryUnlocked('PAKISTAN', partialIndia), false);
  const pakProg = getCountryUnlockProgress('PAKISTAN', partialIndia);
  assert.equal(pakProg.requiredPrevCountry, 'INDIA');
  assert.equal(pakProg.prevUnlocked, partialIndia.length);
  assert.equal(pakProg.prevTotal, allIndia.length);

  // Completing all India unlocks Pakistan, while Iraq remains locked until Pakistan complete
  assert.equal(isCountryUnlocked('PAKISTAN', allIndia), true);
  assert.equal(isCountryUnlocked('IRAQ', allIndia), false);
  assert.equal(isCountryUnlocked('IRAQ', [...allIndia, ...allPakistan]), true);
});

