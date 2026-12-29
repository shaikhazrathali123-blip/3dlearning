// The build, in order. `parts` lists part types; `view` is where the camera looks from.
// `bench` stages are put together beside the engine, then a step ending in _in moves the finished unit into place.
export const STAGES = [
  { id: 'chamber', name: 'Cooled chamber', view: [-0.6, 0.3, 1], parts: ['jacket', 'hoop', 'flange', 'fuelManifold'] },
  { id: 'nozzle', name: 'Nozzle extension', view: [-0.5, -0.12, 1], parts: ['skirtSeal', 'skirt', 'skirtBolt', 'band'] },
  { id: 'injector', name: 'Injector and dome', view: [-0.5, 0.35, 1], low: ['injRing', 'baffleHub', 'baffleBlade'], parts: ['injector', 'injRing', 'baffleHub', 'baffleBlade', 'chamberSeal', 'injector_in', 'distributor', 'domeSeal', 'dome', 'chamberBolt', 'chamberNut', 'igniterSeal', 'igniter', 'spark'] },
  { id: 'gimbal', name: 'Gimbal and thrust frame', view: [-0.6, 0.4, 1], parts: ['gimbal', 'gimbalBolt', 'gimbalCross', 'gimbalTop', 'trunnionCup', 'frame', 'strut', 'strutPin'] },
  { id: 'pump', name: 'Turbopump', view: [0.25, 0.22, 1], low: ['fuelBackplate', 'bearingLow', 'fuelCaseBolt'], parts: ['shaft', 'fuelImpeller', 'fuelWear', 'fuelPump', 'fuelBackplate', 'bearingLow', 'fuelCaseBolt', 'sleeve', 'seal', 'sealBolt', 'carbonRing', 'oxBackplate', 'bearingHigh', 'oxImpeller', 'inducer', 'shaftNut', 'oxWear', 'oxPump', 'oxCaseBolt', 'speedProbe'] },
  { id: 'turbine', name: 'Turbine', view: [0.25, -0.4, 1], parts: ['spacer', 'heatShield', 'spacerBolt', 'turbineCase', 'stator', 'turbine', 'turbineBlade', 'bladeRing', 'turbineNut', 'exhaustCone', 'turbineBolt', 'pump_in', 'mount', 'mountPin'] },
  { id: 'generator', name: 'Gas generator', view: [0.9, 0.2, 0.5], parts: ['generator', 'ggSeal', 'ggInjector', 'ggBolt', 'ggSpark', 'ggDuct', 'ggOxLine', 'ggFuelLine', 'ggValve'] },
  { id: 'lines', name: 'Main lines and valves', view: [0.35, 0.25, -1], parts: ['oxSeal', 'oxLineA', 'oxValve', 'oxBall', 'oxActuator', 'oxLineB', 'oxBolt', 'fuelSeal', 'fuelLineA', 'fuelValve', 'fuelBall', 'fuelActuator', 'fuelLineB', 'fuelBolt'] },
  { id: 'inlets', name: 'Tank inlets', view: [0.8, 0.35, 0.6], parts: ['oxInlet', 'fuelInlet', 'inletBolt', 'oxBellows', 'fuelBellows', 'oxDuct', 'fuelDuct', 'inletScreen'] },
  { id: 'exhaust', name: 'Turbine exhaust', view: [0.4, -0.05, 1], parts: ['exhaustSeal', 'exhaust', 'exhaustBolt', 'heatExchanger', 'exhaustHanger', 'exhaustNozzle'] },
  { id: 'steering', name: 'Steering', view: [-1, 0.25, 0.2], parts: ['actuators', 'actuatorRod', 'actuatorPin'] },
  { id: 'control', name: 'Control and purge', view: [-1, 0.25, -0.55], parts: ['controller', 'controllerBolt', 'sensors', 'thermo', 'harness', 'heliumStrap', 'heliumBottle', 'heliumLine'] },
];
/** Bolt types and the joint in joints.js that sizes them. `inletBolt` has two sizes, one per inlet. */
export const JOINT = { skirtBolt: 'skirt', chamberBolt: 'chamber', gimbalBolt: 'gimbal', fuelCaseBolt: 'fuelCase', oxCaseBolt: 'oxCase', sealBolt: 'seal', spacerBolt: 'spacer', turbineBolt: 'turbine', ggBolt: 'generator', oxBolt: 'oxLine', fuelBolt: 'fuelLine', inletBolt: 'oxInlet', exhaustBolt: 'exhaust', controllerBolt: 'controller' };
export const UNIT = { injector_in: 'injector', pump_in: 'pump' };
export const jointOf = (q, hw) => (JOINT[q.id] ? hw.bolts[q.id === 'inletBolt' && q.i >= hw.bolts.oxInlet.n ? 'fuelInlet' : JOINT[q.id]] : null);
