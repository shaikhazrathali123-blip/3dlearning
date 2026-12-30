// The build, in order. `parts` lists part types; `view` is where the camera looks from.
export const START = 'base';
export const STAGES = [
  { id: 'frame', name: 'Frame', view: [-0.6, 0.4, 1], low: ['foot'], parts: ['foot', 'post', 'deck', 'lightBar', 'roof'] },
  { id: 'input', name: 'Words to numbers', view: [-0.35, 0.75, 1], parts: ['tray', 'reader', 'tile', 'tokTable', 'finder', 'posTable', 'posAdd'] },
  { id: 'look', name: 'Attention', view: [-0.35, 0.3, 1], at: { joinBar: [-0.4, 0.35, -1], oPlate: [-0.4, 0.3, -1] }, parts: ['normA', 'qPlate', 'kPlate', 'vPlate', 'dotUnit', 'scaler', 'gridFrame', 'attGrid', 'mask', 'joinBar', 'oPlate', 'addA'] },
  { id: 'think', name: 'Feed-forward', view: [-0.35, 0.35, 1], at: { downPlate: [-0.4, 0.35, -1] }, parts: ['normF', 'upPlate', 'upBias', 'gate', 'downPlate', 'downBias', 'addF'] },
  { id: 'rails', name: 'Rails', view: [-0.4, 0.25, 1], parts: ['rail'] },
  { id: 'output', name: 'Next word', view: [-0.35, 0.3, 1], at: { ribbon: [-0.5, 0.3, -1], scoreWall: [-0.5, 0.3, -1], softUnit: [-0.5, 0.4, -1] }, parts: ['normOut', 'ribbon', 'scoreWall', 'softUnit', 'chanceBar', 'chanceTag', 'heatDial', 'topGate', 'dice', 'chute'] },
  { id: 'learn', name: 'Learning unit', view: [-1, 0.3, 0.9], parts: ['drive', 'lossGauge', 'slopeWire', 'stepBox', 'badge'] },
];
/** This machine has no screws and no units built on a bench. */
export const UNIT = {}, jointOf = () => null;
