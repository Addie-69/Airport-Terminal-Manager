import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIRLINE_COMPANIES,
  ALL_FLEET_AIRCRAFT,
  computeAircraftFlightSpeeds,
  getAircraftForAirline,
  getFleetAircraftById,
} from './airlineRegistry';

test('defines exactly 6 fictional airlines in exact progression order', () => {
  const names = AIRLINE_COMPANIES.map((c) => c.name);
  assert.equal(AIRLINE_COMPANIES.length, 6);
  assert.deepEqual(names, [
    'Farhan Express',
    'Aahan Airways',
    'Mddie Aviation',
    'Mursal Airlines',
    'Samir Air',
    'Addie Airlines',
  ]);
});

test('owns exactly 30 unique aircraft (2 passenger, 2 private, 1 business per airline)', () => {
  assert.equal(ALL_FLEET_AIRCRAFT.length, 30);

  const ids = new Set<string>();
  const names = new Set<string>();
  const regs = new Set<string>();
  const flights = new Set<string>();

  for (const co of AIRLINE_COMPANIES) {
    const fleet = getAircraftForAirline(co.id);
    assert.equal(fleet.length, 5, `${co.name} must own 5 aircraft`);
    assert.equal(fleet.filter((a) => a.category === 'passenger').length, 2);
    assert.equal(fleet.filter((a) => a.category === 'private').length, 2);
    assert.equal(fleet.filter((a) => a.category === 'business').length, 1);

    for (const ac of fleet) {
      assert.equal(ids.has(ac.id), false, `duplicate id ${ac.id}`);
      assert.equal(names.has(ac.name), false, `duplicate name ${ac.name}`);
      assert.equal(regs.has(ac.registration), false, `duplicate reg ${ac.registration}`);
      assert.equal(flights.has(ac.defaultFlightNumber), false, `duplicate flight ${ac.defaultFlightNumber}`);
      ids.add(ac.id);
      names.add(ac.name);
      regs.add(ac.registration);
      flights.add(ac.defaultFlightNumber);
      assert.equal(getFleetAircraftById(ac.id)?.registration, ac.registration);
      assert.ok(ac.initialHistory.length >= 1, `${ac.name} should have initial flight history`);
    }
  }
});

test('each airline uses a distinct primary color, livery pattern, and logo motif', () => {
  const primaries = new Set(AIRLINE_COMPANIES.map((c) => c.primaryColor));
  const patterns = new Set(AIRLINE_COMPANIES.map((c) => c.liveryPattern));
  const motifs = new Set(AIRLINE_COMPANIES.map((c) => c.logoMotif));
  assert.equal(primaries.size, 6);
  assert.equal(patterns.size, 6);
  assert.equal(motifs.size, 6);
});

test('speed envelopes enforce realistic taxi, Vr, and Vapp across weather and weight', () => {
  const dryPass = computeAircraftFlightSpeeds('A320', {
    weightLoad: 0.5,
    weather: 'clear',
    runwaySnowCover: 0,
  });
  assert.ok(dryPass.taxiKmh >= 15 && dryPass.taxiKmh <= 30);
  assert.ok(dryPass.rotationVrKmh >= 250 && dryPass.rotationVrKmh <= 290);
  assert.ok(dryPass.approachVappKmh >= 230 && dryPass.approachVappKmh <= 270);

  const heavySnow = computeAircraftFlightSpeeds('A350', {
    weightLoad: 1.0,
    weather: 'snowstorm',
    runwaySnowCover: 0.85,
  });
  assert.ok(heavySnow.taxiKmh >= 15 && heavySnow.taxiKmh <= 30);
  assert.ok(heavySnow.rotationVrKmh >= 250 && heavySnow.rotationVrKmh <= 295);
  assert.ok(heavySnow.brakeMs2 < dryPass.brakeMs2, 'snow reduces braking deceleration');
  assert.ok(heavySnow.taxiKmh <= dryPass.taxiKmh, 'snow reduces safe taxi speed');

  const bizJet = computeAircraftFlightSpeeds('G650', {
    weightLoad: 0.5,
    weather: 'clear',
    runwaySnowCover: 0,
  });
  assert.ok(bizJet.taxiKmh >= 15 && bizJet.taxiKmh <= 30);
  assert.ok(bizJet.rotationVrKmh < dryPass.rotationVrKmh);
  assert.ok(bizJet.approachVappKmh < dryPass.approachVappKmh);
});
