// The rebuild, in order. Each part: name, what it does, how to fit it.
//   tq  tightening torque in N·m (typical for an engine of this kind)
//   e   where it sits in the exploded view: [x, y, z], or [along its own axis, then x, y, z]
//   dir the direction it comes in from, when that differs from the exploded view
const A = (k, x = 0, y = 0, z = 0) => ({ k, v: [x, y, z] });
const DOWN = [0, -1, 0], UP = [0, 1, 0];

export const STAGES = [
  { id: 'crank', name: 'Crankshaft', flip: true, view: [-38, 32, 9.5], parts: {
    main_shell_upper: { name: 'Upper main bearing', does: 'A thin soft-metal shell. The crankshaft rides on a film of oil against it, never on the block itself.', fit: 'Press one into each saddle of the upturned block.', e: [0, -0.5, 0] },
    crankshaft: { name: 'Crankshaft', does: 'Turns the up-and-down push of four pistons into rotation. The heavy lobes balance the pistons.', fit: 'Lower it onto the oiled bearings.', e: [0, -1.7, 0] },
    main_shell_lower: { name: 'Lower main bearing', does: 'The other half of the bearing. It takes most of the combustion load.', fit: 'Sits on the crank journal, inside the cap.', e: [0, -2.6, 0] },
    main_cap: { name: 'Main bearing cap', does: 'Clamps the crankshaft into the block.', fit: 'The arrow on each cap points to the front of the engine.', e: [0, -3.2, 0] },
    main_bolt: { name: 'Main cap bolt', does: 'Holds a bearing cap against thousands of newtons on every power stroke.', fit: 'Thread it in, then hold the mouse on it to tighten.', tq: 95, e: A(0.9, 0, -3.2) },
  } },
  { id: 'pistons', name: 'Pistons and rods', bench: 'piston', view: [-24, 14, 8.5], parts: {
    piston: { name: 'Piston', does: 'Takes the force of the burning fuel. Four pockets in the crown give the valves room.', fit: 'Built up above the block, then lowered in as an assembly.', e: [0, 5.2, 0] },
    rod: { name: 'Connecting rod', does: 'Links piston to crankshaft. The I-shaped beam is strong for its weight.', fit: 'The small end goes up inside the piston.', e: [0, 3.2, 0], dir: DOWN },
    wrist_pin: { name: 'Wrist pin', does: 'The hinge between piston and rod.', fit: 'Slides sideways through piston and rod.', e: [0.47, 5.2, 0], dir: [1, 0, 0] },
    circlip: { name: 'Pin circlip', does: 'A spring clip that stops the pin sliding out and scoring the cylinder.', fit: 'One in the groove at each end of the pin.', e: (i) => [i % 2 ? 0.62 : -0.3, 5.2, 0], dir: (i) => [i % 2 ? 1 : -1, 0, 0] },
    ring_oil: { name: 'Oil control ring', does: 'Scrapes extra oil off the cylinder wall and returns it to the sump.', fit: 'Goes on first, in the lowest groove.', e: [0, 5.9, 0] },
    ring_second: { name: 'Second compression ring', does: 'Backs up the top ring and wipes oil downwards.', fit: 'Middle groove. Turn its gap away from the gap in the other rings.', e: [0, 6.3, 0] },
    ring_top: { name: 'Top compression ring', does: 'Seals burning gas above the piston.', fit: 'Top groove. The gap closes up as the ring heats.', e: [0, 6.7, 0] },
    rod_shell_upper: { name: 'Upper rod bearing', does: 'The bearing between rod and crankpin. This half takes the power stroke.', fit: 'Clicks into the big end of the rod.', e: [0, 2.7, 0], dir: DOWN },
    piston_in: { name: 'Fit piston assembly', does: 'Rings are squeezed in with a compressor sleeve while the piston is pushed down its bore.', fit: 'Drag this onto the engine, or pull a floating assembly down.', virtual: true, count: 4 },
  } },
  { id: 'rods', name: 'Rod caps', flip: true, view: [-32, 38, 9], parts: {
    rod_shell_lower: { name: 'Lower rod bearing', does: 'Completes the bearing around the crankpin.', fit: 'Sits against the pin, inside the rod cap.', e: [0, -2.6, 0] },
    rod_cap: { name: 'Rod cap', does: 'Closes the big end of the rod around the crankshaft.', fit: 'Each cap is machined with its own rod. Never mix them.', e: [0, -3.2, 0] },
    rod_bolt: { name: 'Rod bolt', does: 'The most highly stressed bolt in the engine: it stops the piston flying off at the top of every stroke.', fit: 'Two for each cap. Always use new ones.', tq: 50, e: A(0.8, 0, -3.2) },
  } },
  { id: 'oil', name: 'Oil system', flip: true, view: [-42, 34, 11], parts: {
    oil_pump: { name: 'Oil pump', does: 'Driven by the crankshaft. It pushes oil to every bearing.', fit: 'Slides over the nose of the crank.', e: [-1.4, 0, 0] },
    oil_pickup: { name: 'Oil pickup', does: 'Draws oil from the deepest part of the sump through a mesh.', fit: 'The strainer must sit just above the sump floor.', e: [0, -4.6, 0] },
    pan_gasket: { name: 'Sump gasket', does: 'Seals the joint between block and sump.', fit: 'Lay it flat on a clean, dry face.', e: [0, -5.4, 0] },
    oil_pan: { name: 'Oil sump', does: 'Holds the oil. The fins help to cool it.', fit: 'The deep end goes to the front, over the pickup.', e: [0, -6.4, 0] },
    pan_bolt: { name: 'Sump bolt', does: 'Clamps the sump evenly on its gasket.', fit: 'Work outwards from the middle.', tq: 10, e: A(0.8, 0, -6.4) },
    drain_plug: { name: 'Drain plug', does: 'Lets the old oil out.', fit: 'Always fit a new sealing washer.', tq: 30, e: A(0.9, 0, -6.4) },
  } },
  { id: 'head', name: 'Cylinder head', bench: 'head', view: [-28, 26, 10], parts: {
    cylinder_head: { name: 'Cylinder head', does: 'The roof of the combustion chambers. It holds the valves, camshafts and spark plugs.', fit: 'Built up on its own first, floating above the block.', e: [0, 8.4, 0] },
    valve_seal: { name: 'Valve stem seal', does: 'Stops oil running down the valve stem into the cylinder.', fit: 'Push one onto each valve guide.', e: A(1.0, 0, 8.4) },
    valve_intake: { name: 'Intake valve', does: 'Lets fresh air and fuel in. Larger than the exhaust valve, because incoming air has less pressure behind it.', fit: 'Slides up from below.', e: A(-0.8, 0, 8.4) },
    valve_exhaust: { name: 'Exhaust valve', does: 'Lets burnt gas out. It can glow dull red under full load.', fit: 'Slides up from below, on the other side.', e: A(-0.8, 0, 8.4) },
    valve_spring: { name: 'Valve spring', does: 'Snaps the valve shut, up to 60 times a second at full speed.', fit: 'Drops over the stem from above.', e: A(1.5, 0, 8.4) },
    spring_retainer: { name: 'Spring retainer', does: 'Caps the spring and passes its force to the valve.', fit: 'Rests on top of the spring.', e: A(1.9, 0, 8.4) },
    valve_keeper: { name: 'Valve keepers', does: 'Two tiny tapered wedges that lock the retainer to the valve. Everything hangs on them.', fit: 'Compress the spring and drop the pair in the groove.', e: A(2.2, 0, 8.4) },
    lifter: { name: 'Valve lifter', does: 'A polished steel bucket. The cam pushes on it, and it pushes the valve.', fit: 'Slides over the spring into its bore.', e: A(2.7, 0, 8.4) },
    head_gasket: { name: 'Head gasket', does: 'Seals combustion pressure, oil and coolant from each other, all in one sheet.', fit: 'Never reuse one.', e: [0, 6.9, 0] },
    head_in: { name: 'Fit cylinder head', does: 'The finished head comes down onto the gasket.', fit: 'Drag this onto the engine, or pull the head down.', virtual: true, count: 1 },
    head_bolt: { name: 'Head bolt', does: 'Ten long bolts that stretch slightly, like stiff springs, to keep the head clamped.', fit: 'Tighten from the centre outwards.', tq: 75, e: A(2.6, 0, 8.4) },
  } },
  { id: 'cams', name: 'Camshafts', view: [-30, 36, 9.5], parts: {
    cam_intake: { name: 'Intake camshaft', does: 'Eight egg-shaped lobes open the intake valves. It turns once for every two turns of the crank.', fit: 'Lay it in the front row of saddles.', e: [0, 13, 0] },
    cam_exhaust: { name: 'Exhaust camshaft', does: 'Opens the exhaust valves on the other side.', fit: 'Lay it in the back row of saddles.', e: [0, 13, 0] },
    cam_cap: { name: 'Camshaft cap', does: 'Holds the camshaft in its saddles.', fit: 'Five on each shaft.', e: [0, 14, 0] },
    cam_cap_bolt: { name: 'Camshaft cap bolt', does: 'Clamps a camshaft cap.', fit: 'Tighten gradually, so the shaft goes down level.', tq: 12, e: A(0.5, 0, 14) },
  } },
  { id: 'timing', name: 'Timing drive', view: [-66, 12, 10.5], parts: {
    timing_plate: { name: 'Timing back plate', does: 'Closes the back of the timing case.', fit: 'Slides over the cam and crank ends.', e: [-1, 0, 0] },
    crank_sprocket: { name: 'Crankshaft sprocket', does: 'Drives the timing chain. It has 18 teeth.', fit: 'Lines up with the key on the crank.', e: [-1.8, 0, 0] },
    cam_sprocket: { name: 'Camshaft sprocket', does: 'It has 36 teeth, twice the crank sprocket, so the cams turn at half speed.', fit: 'One on each camshaft.', e: [-1.8, 0, 0] },
    cam_sprocket_bolt: { name: 'Sprocket bolt', does: 'Locks the sprocket to its camshaft.', fit: 'Hold the camshaft still while tightening.', tq: 65, e: A(0.9, -1.8) },
    chain_guide: { name: 'Chain guide', does: 'A low-friction rail that keeps the tight side of the chain straight.', fit: 'Fixed on the exhaust side.', e: [-2.4, 0, 0] },
    tensioner_arm: { name: 'Tensioner arm', does: 'A pivoting rail that takes up slack.', fit: 'Swings from its top pin on the intake side.', e: [-2.4, 0, 0] },
    timing_chain: { name: 'Timing chain', does: 'Ties the camshafts to the crankshaft. One tooth out, and the engine runs badly or bends valves.', fit: 'Line up the timing marks before fitting.', e: [-3.0, 0, 0] },
    chain_tensioner: { name: 'Chain tensioner', does: 'Oil pressure pushes its plunger against the arm.', fit: 'Pull the locking pin once it is bolted on.', e: [-1.8, 0, 0] },
    timing_cover: { name: 'Timing cover', does: 'Keeps oil in around the chain.', fit: 'Seal it with a thin, unbroken bead.', e: [-4.2, 0, 0] },
    cover_bolt: { name: 'Timing cover bolt', does: 'Clamps the timing cover.', fit: 'Fourteen around the edge.', tq: 10, e: A(0.7, -4.2) },
    front_seal: { name: 'Front crank seal', does: 'A rubber lip that keeps oil in where the crank leaves the engine.', fit: 'Oil the lip, then press it in square.', e: [-4.8, 0, 0] },
  } },
  { id: 'drive', name: 'Belt drive', view: [-58, 14, 11.5], parts: {
    crank_pulley: { name: 'Crankshaft pulley', does: 'Drives the belt. The rubber ring inside it damps twisting vibration.', fit: 'Slides on over the seal.', e: [-5.6, 0, 0] },
    crank_bolt: { name: 'Crankshaft bolt', does: 'One big bolt holds the pulley and the crank sprocket.', fit: 'Lock the crank before tightening.', tq: 150, e: A(0.9, -5.6) },
    water_pump: { name: 'Water pump', does: 'Pushes coolant through the block, the head and the radiator.', fit: 'Bolts to the front cover with its own seal.', e: [-5.0, 0, 0] },
    water_pump_pulley: { name: 'Water pump pulley', does: 'Lets the belt turn the pump.', fit: 'Bolts to the pump shaft.', e: [-5.8, 0, 0] },
    alternator: { name: 'Alternator', does: 'Turns some of the engine’s power into electricity to charge the battery.', fit: 'Mounts low on the intake side.', e: [-1.5, 0, 2.6], dir: [0, 0, 1] },
    alternator_pulley: { name: 'Alternator pulley', does: 'Small, so the alternator spins about two and a half times as fast as the crank.', fit: 'Goes on the alternator shaft.', e: [-3.2, 0, 2.6], dir: [-1, 0, 0] },
    belt_tensioner: { name: 'Belt tensioner', does: 'A sprung arm that keeps the belt tight.', fit: 'Swing it back to slip the belt on.', e: [-5.0, 0, 0] },
    drive_belt: { name: 'Drive belt', does: 'One ribbed belt turns the water pump and the alternator.', fit: 'Check that every rib sits in its groove.', e: [-6.8, 0, 0] },
  } },
  { id: 'top', name: 'Ignition and cover', view: [-26, 34, 10], parts: {
    plug_tube: { name: 'Spark plug tube', does: 'Keeps oil out of the spark plug wells.', fit: 'Press one in above each cylinder.', e: [0, 11.5, 0] },
    spark_plug: { name: 'Spark plug', does: 'Fires a spark of many thousand volts across a gap under 1 mm wide.', fit: 'Start it by hand so the thread does not cross.', tq: 25, e: A(4.8, 0, 8.4) },
    valve_cover_gasket: { name: 'Cam cover gasket', does: 'Seals the cover to the head.', fit: 'Seat it all the way round.', e: [0, 15.4, 0] },
    valve_cover: { name: 'Cam cover', does: 'Keeps oil in over the camshafts. This one has a red wrinkle finish.', fit: 'Lower it over the four tubes.', e: [0, 16.6, 0] },
    valve_cover_bolt: { name: 'Cam cover bolt', does: 'Holds the cam cover down.', fit: 'Just snug: too tight splits the gasket.', tq: 9, e: A(0.6, 0, 16.6) },
    ignition_coil: { name: 'Ignition coil', does: 'Steps 12 volts up to the voltage a spark needs. Each cylinder has its own.', fit: 'Pushes down onto the spark plug.', e: A(1.5, 0, 16.6) },
    oil_cap: { name: 'Oil filler cap', does: 'Oil goes in here.', fit: 'Quarter turn to lock.', e: A(1.1, 0, 16.6) },
  } },
  { id: 'intake', name: 'Intake and fuel', view: [-20, 22, 11], parts: {
    intake_gasket: { name: 'Intake gasket', does: 'Seals the intake ports. A leak here makes the engine run lean.', fit: 'Match the holes to the ports.', e: [0, 0, 1.6] },
    intake_manifold: { name: 'Intake manifold', does: 'Shares air equally between four cylinders. The long curved runners boost pulling power.', fit: 'Offer it up from the side.', e: [0, 0, 3.4] },
    intake_bolt: { name: 'Intake manifold bolt', does: 'Clamps the manifold.', fit: 'Eight, from the centre outwards.', tq: 22, e: A(1.0, 0, 0, 3.4) },
    throttle_body: { name: 'Throttle body', does: 'The round plate is what your right foot really controls: how much air gets in.', fit: 'Bolts to the end of the manifold.', e: [1.8, 0, 3.4], dir: [1, 0, 0] },
    injector: { name: 'Fuel injector', does: 'An electric valve that sprays a fine mist of fuel, timed to the millisecond.', fit: 'Oil the ring and push it in.', e: A(1.2, 0, 0, 3.4) },
    fuel_rail: { name: 'Fuel rail', does: 'Feeds high-pressure fuel to all four injectors.', fit: 'Press it down over the injectors together.', e: [0, 3.6, 5.0], dir: [0, 0.9, 0.42] },
  } },
  { id: 'exhaust', name: 'Exhaust', view: [158, 18, 11.5], parts: {
    exhaust_gasket: { name: 'Exhaust gasket', does: 'Seals gas at up to about 900 °C.', fit: 'Slides over the studs.', e: [0, 0, -1.6] },
    exhaust_manifold: { name: 'Exhaust manifold', does: 'Four pipes merge into one, so pulses from one cylinder help draw out the next.', fit: 'Offer it up to the studs.', e: [0, 0, -3.4] },
    exhaust_nut: { name: 'Exhaust nut', does: 'Copper-plated so that it will not seize with heat.', fit: 'Eight, on the studs.', tq: 25, e: A(1.0, 0, 0, -3.4) },
    oxygen_sensor: { name: 'Oxygen sensor', does: 'Measures the oxygen left in the exhaust, so the computer can trim the fuel.', fit: 'Screws into the collector.', tq: 40, e: A(1.0, 0, 0, -3.4) },
  } },
  { id: 'finish', name: 'Clutch and final parts', view: [58, 16, 12], parts: {
    rear_seal: { name: 'Rear crank seal', does: 'Keeps oil away from the clutch.', fit: 'Press it in square.', e: [1.0, 0, 0] },
    flywheel: { name: 'Flywheel', does: 'A heavy disc that smooths out the power pulses. The starter turns its toothed edge.', fit: 'Line up the six bolt holes.', e: [2.2, 0, 0] },
    flywheel_bolt: { name: 'Flywheel bolt', does: 'Fixes the flywheel to the crank.', fit: 'Tighten in a star pattern.', tq: 85, e: A(0.8, 2.2) },
    clutch_disc: { name: 'Clutch disc', does: 'Friction material that grips the flywheel to drive the gearbox.', fit: 'Centre it with an alignment tool.', e: [3.8, 0, 0] },
    pressure_plate: { name: 'Pressure plate', does: 'Its spring fingers squeeze the disc until you press the clutch pedal.', fit: 'Bolts over the disc.', e: [4.9, 0, 0] },
    pressure_plate_bolt: { name: 'Pressure plate bolt', does: 'Clamps the pressure plate to the flywheel.', fit: 'A little at a time, in a star pattern.', tq: 25, e: A(0.7, 4.9) },
    starter: { name: 'Starter motor', does: 'An electric motor that turns the engine until it fires.', fit: 'Its small gear lines up with the flywheel teeth.', e: [-0.6, 0, -2.4], dir: [0, 0, -1] },
    thermostat_housing: { name: 'Thermostat housing', does: 'Keeps coolant in the engine until it is warm, then opens to the radiator.', fit: 'Bolts to the back of the head.', e: [1.6, 0, 0] },
    knock_sensor: { name: 'Knock sensor', does: 'A microphone that listens for uncontrolled burning.', fit: 'It must touch clean, bare metal.', tq: 20, e: A(1.3) },
    oil_pressure_switch: { name: 'Oil pressure switch', does: 'Turns on the red oil warning light.', fit: 'Screws into the oil gallery.', tq: 15, e: A(1.3) },
    oil_filter: { name: 'Oil filter', does: 'Traps metal and soot before the oil reaches the bearings.', fit: 'Oil the seal and spin it on by hand.', e: A(1.9) },
    dipstick: { name: 'Dipstick', does: 'Shows the oil level.', fit: 'The last part. Then the engine is complete.', e: [0, 3.4, 0.8], dir: UP },
  } },
];

/** Every type in fitting order, with its stage. */
export const ORDER = STAGES.flatMap((s, si) => Object.entries(s.parts).map(([type, p]) => ({ type, stage: si, ...p })));
export const INFO = Object.fromEntries(ORDER.map((o) => [o.type, o]));
INFO.block = { type: 'block', stage: -1, name: 'Engine block', does: 'The iron body of the engine. Everything else bolts to it.', fit: 'Already on the lift.', e: [0, 0, 0] };
INFO.bore_liner = { type: 'bore_liner', stage: -1, name: 'Cylinder wall', does: 'Honed with a fine cross-hatch that holds a film of oil.', fit: 'Part of the block.', e: [0, 0, 0] };

/** Outer parts that turn to glass in X-ray view. */
export const SHELL = new Set(['block', 'bore_liner', 'cylinder_head', 'oil_pan', 'timing_cover', 'timing_plate', 'valve_cover', 'intake_manifold', 'exhaust_manifold', 'head_gasket', 'pan_gasket', 'valve_cover_gasket', 'plug_tube', 'alternator', 'starter', 'oil_filter', 'intake_gasket', 'exhaust_gasket', 'water_pump', 'pressure_plate']);
