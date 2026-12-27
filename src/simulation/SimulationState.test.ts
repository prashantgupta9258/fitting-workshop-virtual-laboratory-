import assert from 'node:assert/strict';
import test from 'node:test';
import { SimulationState } from './SimulationState';

test('SimulationState initializes in title mode and transitions cleanly', () => {
  const sim = new SimulationState('desktop');
  assert.equal(sim.getMode(), 'title');

  sim.setMode('playing');
  assert.equal(sim.getMode(), 'playing');

  sim.setMode('paused');
  assert.equal(sim.getMode(), 'paused');
});

test('SimulationState registers interactables, tracks inspection, pickup, and placement', () => {
  const sim = new SimulationState('desktop');

  sim.registerInteractable({
    id: 'wb01_bench_vice',
    name: 'Bench Vice',
    stationId: 'workbench_01',
    category: 'fixture',
    description: 'Heavy cast-iron swivel bench vice.',
    specification: '125mm hardened steel jaws',
    interactionDistance: 2.6,
    available: true,
    pickupEligible: false,
    placementEligible: true,
  });

  sim.registerInteractable({
    id: 'wb01_flat_file',
    name: 'Flat Bastard File',
    stationId: 'workbench_01',
    category: 'tool',
    description: 'High-carbon steel flat file.',
    specification: '250mm length, double-cut',
    interactionDistance: 2.5,
    available: true,
    pickupEligible: true,
    placementEligible: false,
    holdingMode: 'two_handed',
  });

  const detail = sim.inspectTarget('wb01_bench_vice', false, 1000);
  assert.ok(detail);
  assert.equal(detail.state.inspectedCount, 1);
  assert.ok(sim.getSnapshot().visitedStations.includes('workbench_01'));

  // Reach -> complete pickup lifecycle
  assert.equal(sim.beginReachPickup('wb01_flat_file', 1050), true);
  assert.equal(sim.getSnapshot().handState, 'reaching');
  assert.equal(sim.getInteractableState('wb01_flat_file')?.interactionState, 'Reaching');

  assert.equal(sim.completePickup('wb01_flat_file', 1100), true);
  assert.equal(sim.getSnapshot().heldObjectId, 'wb01_flat_file');
  assert.equal(sim.getSnapshot().handState, 'two_handed_holding');
  assert.equal(sim.getInteractableState('wb01_flat_file')?.interactionState, 'Held');

  // Close 3D inspection & exit
  sim.inspectTarget('wb01_flat_file', true, 1120);
  assert.equal(sim.getSnapshot().isCloseInspecting, true);
  assert.equal(sim.getInteractableState('wb01_flat_file')?.interactionState, 'Inspecting');
  assert.equal(sim.exitCloseInspection(), true);
  assert.equal(sim.getSnapshot().isCloseInspecting, false);
  assert.equal(sim.getInteractableState('wb01_flat_file')?.interactionState, 'Held');

  // Rotate held tool
  assert.equal(sim.rotateHeldObject(45), 45);
  assert.equal(sim.getSnapshot().heldRotationDeg, 45);

  // Place onto bench vice / placement surface
  const placed = sim.togglePickupOrPlace('wb01_bench_vice', 'workbench_01', 1200);
  assert.equal(placed, true);
  assert.equal(sim.getSnapshot().heldObjectId, null);
  assert.equal(sim.getInteractableState('wb01_flat_file')?.interactionState, 'Placed');
});

test('SimulationState prevents picking up a workpiece clamped in the bench vice', () => {
  const sim = new SimulationState('desktop');
  sim.registerInteractable({
    id: 'wb01_steel_workpiece',
    name: 'Mild Steel Workpiece',
    stationId: 'workbench_01',
    category: 'workpiece',
    description: 'Steel plate.',
    specification: '75x50x10 mm',
    interactionDistance: 2.5,
    available: true,
    pickupEligible: true,
    placementEligible: false,
  });

  sim.setClampedInVice('wb01_steel_workpiece');
  assert.equal(sim.getInteractableState('wb01_steel_workpiece')?.interactionState, 'Locked');
  assert.equal(sim.beginReachPickup('wb01_steel_workpiece'), false);
  assert.ok(sim.getSnapshot().statusMessage?.includes('clamped'));

  sim.setClampedInVice(null);
  assert.equal(sim.beginReachPickup('wb01_steel_workpiece'), true);
});

test('SimulationState tracks all 5 visited stations independently', () => {
  const sim = new SimulationState('mobile');
  assert.equal(sim.getSnapshot().platform, 'mobile');

  sim.setActiveStation('workbench_01');
  sim.setActiveStation('workbench_02');
  sim.setActiveStation('workbench_03');
  sim.setActiveStation('workbench_04');
  sim.setActiveStation('workbench_05');

  const snap = sim.getSnapshot();
  assert.equal(snap.visitedStations.length, 5);
  assert.equal(snap.activeStationId, 'workbench_05');
});
