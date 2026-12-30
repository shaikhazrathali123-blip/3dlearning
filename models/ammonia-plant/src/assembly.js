// The build, in order. `parts` lists part types; `view` is where the camera looks from.
// Parts with a `bench` in build.js are put together beside their place, then a step ending in _in moves the finished unit in.
export const START = 'slab';
export const STAGES = [
  { id: 'ground', name: 'Foundations', view: [-0.5, 0.75, 1], parts: ['plinth', 'saddle', 'saddleBolt'] },
  { id: 'shell', name: 'Converter shell', view: [-0.6, 0.25, 1], parts: ['skirt', 'baseBolt', 'bottomHead', 'course', 'shellFlange', 'sideNozzle'] },
  { id: 'basket', name: 'Catalyst basket', view: [-0.7, 0.3, 1], parts: ['lowSheet', 'hxBaffle', 'hxTube', 'highSheet', 'hxShroud', 'centreTube', 'grid', 'basketWall', 'mesh', 'catalyst', 'quenchRing', 'basketLid', 'basket_in'] },
  { id: 'closure', name: 'Converter closure', view: [-0.6, 0.45, 1], parts: ['lidSeal', 'stud', 'lid', 'studNut', 'thermoLance'] },
  { id: 'compressor', name: 'Make-up compressor', view: [-0.55, 0.4, 1], parts: ['crankcase', 'mainBearing', 'crankshaft', 'crosshead', 'conrod', 'guide', 'cylinder', 'piston', 'pistonRing', 'cylHead', 'headBolt', 'gasValve', 'flywheel', 'motor', 'motorBolt'] },
  { id: 'gas', name: 'Gas cooling and filter', view: [-0.6, 0.45, -1], parts: ['interCooler', 'interPipe', 'filterShell', 'filterElement', 'filterSeal', 'filterLid', 'filterBolt'] },
  { id: 'feed', name: 'Feed heat exchanger', view: [0.6, 0.4, 1], parts: ['fxShell', 'fxSheet', 'fxBaffle', 'fxTube', 'fx_in', 'fxSeal', 'fxHead', 'fxBolt'] },
  { id: 'boiler', name: 'Waste-heat boiler', view: [0.5, 0.45, 1], parts: ['boilerShell', 'boilerTube', 'boilerSheet', 'boilerSeal', 'boilerHead', 'boilerBolt', 'downcomer', 'riser', 'steamDrum', 'gaugeGlass', 'safetyValve'] },
  { id: 'cooling', name: 'Water cooler and chiller', view: [0.6, 0.45, 1], parts: ['coolShell', 'coolTube', 'coolSeal', 'coolHead', 'coolBolt', 'waterPipe', 'chillShell', 'chillTube', 'chillSeal', 'chillHead', 'chillBolt', 'coldPipe'] },
  { id: 'separator', name: 'Separator and tank', view: [0.75, 0.35, 1], parts: ['sepSkirt', 'sepShell', 'cyclone', 'demister', 'sepSeal', 'sepLid', 'sepBolt', 'levelGauge', 'flashDrum', 'tank', 'manway'] },
  { id: 'circulator', name: 'Circulator', view: [-0.4, 0.4, 1], parts: ['circBody', 'circBearing', 'circShaft', 'circDiffuser', 'circImpeller', 'circNut', 'circSeal', 'circCover', 'circBolt', 'circMotor', 'circMotorBolt'] },
  { id: 'lines', name: 'Pipes and valves', view: [-0.35, 0.55, 1], parts: ['rack', 'lineSeal', 'makeupLine', 'recycleLine', 'feedLine', 'quenchLine', 'quenchValve', 'hotLine', 'warmLine', 'coolLine', 'chillLine', 'mixLine', 'gasLine', 'liquidLine', 'letdownValve', 'productLine', 'membrane', 'purgeLine', 'purgeValve', 'lineBolt'] },
  { id: 'control', name: 'Safety and control', view: [-0.6, 0.45, 1], parts: ['insulation', 'platform', 'ladder', 'handrail', 'gauge', 'analyser', 'gasDetector', 'cableTray', 'controlPanel', 'ventStack'] },
];
/** Stud types and the joint in joints.js that sizes them. */
export const JOINT = { saddleBolt: 'saddle', baseBolt: 'base', studNut: 'closure', headBolt: 'cyl', motorBolt: 'motor', filterBolt: 'filter', fxBolt: 'fx', boilerBolt: 'boiler', coolBolt: 'cooler', chillBolt: 'cooler', sepBolt: 'sep', circBolt: 'circ', circMotorBolt: 'circMotor', lineBolt: 'line' };
/** Steps that move a finished unit in: which bench it stands on, the part that marks its place, and the outlines to show. */
export const UNIT = { basket_in: { unit: 'basket', rep: 'basketWall', ghosts: ['hxShroud', 'basketWall'] }, fx_in: { unit: 'bundle', rep: 'fxSheet', ghosts: ['fxSheet', 'fxBaffle', 'fxTube'] } };
export const jointOf = (q, hw) => (JOINT[q.id] ? hw.bolts[JOINT[q.id]] : null);
/** Parts shown alone for a lesson. */
export const GROUP = {
  converter: ['skirt', 'bottomHead', 'course', 'shellFlange', 'sideNozzle', 'lowSheet', 'hxBaffle', 'hxTube', 'highSheet', 'hxShroud', 'centreTube', 'grid', 'basketWall', 'mesh', 'catalyst', 'quenchRing', 'basketLid', 'lidSeal', 'stud', 'lid', 'studNut', 'thermoLance'],
  separator: ['sepSkirt', 'sepShell', 'cyclone', 'demister', 'sepSeal', 'sepLid', 'sepBolt', 'levelGauge'],
  exchangers: ['fxShell', 'fxSheet', 'fxBaffle', 'fxTube', 'fxSeal', 'fxHead', 'fxBolt', 'boilerShell', 'boilerTube', 'boilerSheet', 'boilerSeal', 'boilerHead', 'boilerBolt', 'downcomer', 'riser', 'steamDrum', 'coolShell', 'coolTube', 'coolSeal', 'coolHead', 'coolBolt', 'chillShell', 'chillTube', 'chillSeal', 'chillHead', 'chillBolt'],
  compressor: ['crankcase', 'mainBearing', 'crankshaft', 'crosshead', 'conrod', 'guide', 'cylinder', 'piston', 'pistonRing', 'cylHead', 'headBolt', 'gasValve', 'flywheel', 'motor', 'motorBolt'],
};
