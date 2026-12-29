// The build, in order. `parts` lists part types; `view` is where the camera looks from.
// Parts with a `bench` in build.js are put together beside the drone, then a step ending in _in moves the finished unit into place.
export const START = 'bottomPlate';
export const STAGES = [
  { id: 'frame', name: 'Frame', view: [-0.6, 0.75, 1], low: ['armNut'], parts: ['arm', 'midPlate', 'armNut', 'armBolt', 'armPlug', 'standoff'] },
  { id: 'gear', name: 'Landing gear', view: [-0.6, -0.5, 1], low: ['legBracket', 'legScrew', 'leg', 'foot'], parts: ['legBracket', 'legScrew', 'leg', 'foot'] },
  { id: 'motors', name: 'Motors', view: [-0.5, 0.6, 1], low: ['circlip'], parts: ['motorPad', 'motorBase', 'motorBolt', 'bearingLow', 'stator', 'insulator', 'winding', 'phaseLead', 'bearingHigh', 'bell', 'fluxRing', 'magnet', 'shaft', 'rotor_in', 'circlip'] },
  { id: 'power', name: 'Power board', view: [-0.4, 0.9, -0.8], parts: ['stackPost', 'pdb', 'powerNut', 'shunt', 'currentChip', 'regulator', 'inductor', 'powerCap', 'surgeDiode', 'mainLead', 'bulkCap', 'mainPlug'] },
  { id: 'speed', name: 'Speed controllers', view: [-0.5, 0.8, 1], parts: ['thermalPad', 'escBoard', 'escMcu', 'gateDriver', 'mosfet', 'escCap', 'heatSink', 'powerWire', 'signalWire'] },
  { id: 'brain', name: 'Flight controller', view: [-0.5, 0.9, 0.8], parts: ['fcBoard', 'grommet', 'fcMcu', 'imu', 'crystal', 'barometer', 'baroFoam', 'flash', 'osdChip', 'fcRegulator', 'fcCap', 'fcLed', 'usbPort', 'socket', 'stack_in', 'stackNut', 'ribbon'] },
  { id: 'radio', name: 'Radio and sensors', view: [-0.5, 0.7, 0.8], low: ['flowBoard', 'flowLens', 'rangeSensor', 'flowScrew'], parts: ['rxBoard', 'rxChip', 'rxShield', 'rxAntenna', 'vtxBoard', 'vtxChip', 'vtxCooler', 'buzzer', 'visionBoard', 'visionCam', 'flowBoard', 'flowLens', 'rangeSensor', 'flowScrew'] },
  { id: 'gps', name: 'Top plate and GPS', view: [-0.6, 0.6, -0.8], low: ['gpsScrew'], parts: ['topPlate', 'plateScrew', 'gpsFoot', 'gpsMast', 'gpsBase', 'gpsBoard', 'gpsChip', 'compass', 'gpsPatch', 'gpsCover', 'gpsScrew'] },
  { id: 'camera', name: 'Camera and gimbal', view: [-0.6, 0.05, 1], low: ['gimbalPlate', 'gimbalBolt', 'damper'], parts: ['gimbalPlate', 'gimbalBolt', 'damper', 'gimbalFrame', 'yawMotor', 'yawArm', 'rollMotor', 'rollArm', 'pitchMotor', 'cameraCase', 'imageBoard', 'imageSensor', 'irFilter', 'lensBarrel', 'lens', 'caseFront', 'lensGlass', 'camera_in', 'cameraCable'] },
  { id: 'battery', name: 'Battery', view: [-0.6, 0.5, -0.8], parts: ['batteryTray', 'gripPad', 'packTub', 'cell', 'cellTab', 'busBar', 'bms', 'balanceLead', 'packLid', 'pack_in', 'strap', 'buckle', 'packLead'] },
  { id: 'covers', name: 'Covers and lights', view: [-0.8, 0.3, 0.8], low: ['armLight', 'lightCover'], parts: ['sideCover', 'coverScrew', 'vent', 'noseWindow', 'powerButton', 'armLight', 'lightCover'] },
  { id: 'props', name: 'Propellers', view: [-0.5, 0.6, 1], at: { packPlug: [-0.6, 0.35, -1] }, parts: ['hub', 'blade', 'hubTop', 'bladePin', 'propBolt', 'packPlug'] },
];
/** Screw types and the joint in joints.js that sizes them. */
export const JOINT = { armBolt: 'arm', motorBolt: 'motor', propBolt: 'prop', legScrew: 'leg', plateScrew: 'plate', gimbalBolt: 'camera', coverScrew: 'shell', gpsScrew: 'gps', flowScrew: 'flow' };
/** Units built on the bench: `rep` is the part the mouse aims at, `ghosts` are drawn where the unit goes. */
export const UNIT = {
  rotor_in: { unit: 'rotor', rep: 'bell', ghosts: ['bell', 'shaft'] }, stack_in: { unit: 'stack', rep: 'fcBoard', ghosts: ['fcBoard', 'fcMcu'] },
  camera_in: { unit: 'camera', rep: 'cameraCase', ghosts: ['gimbalFrame', 'yawMotor', 'yawArm', 'rollArm', 'cameraCase', 'lensBarrel'] }, pack_in: { unit: 'pack', rep: 'packTub', ghosts: ['packTub', 'packLid'] },
};
export const jointOf = (q, hw) => (JOINT[q.id] ? hw.bolts[JOINT[q.id]] : null);
