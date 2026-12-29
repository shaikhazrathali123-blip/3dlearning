// The easy explanations, for readers of about 10 to 15. Short sentences, everyday comparisons, no formulas.
// Parts: [what it is like, how it works, the engineering in plain words]. The third is there for every part with an Engineering tab.
import { JOINT } from './assembly.js';
import { G0 } from './chem.js';
import { sig } from './mathml.js';
const n2 = (v) => sig(v, 2), { PI, round, sin } = Math, C = (K) => n2(K - 273), bar = (p) => n2(p / 1e5);
const heavy = (N) => { const m = N / G0; return m < 1000 ? `${n2(m)} kilograms` : `${n2(m / 1000)} tonnes`; }, deep = (p) => n2(p / 1e4);
const horses = (W) => `${n2(W / 1e5)} family cars`;
const dn = (r, k) => `The shaft turns ${n2(k.shaft.rpm / 60)} times every second. The fatter the shaft and the faster it turns, the faster the balls must run. Engineers multiply the two and check that the answer stays below a safe limit. ${k.shaft.DN > 1.5e6 ? 'This one is close to the limit.' : 'This one has room to spare.'}`;
const wide = (key, name) => (r, k) => `Think of a crowd in a corridor. In a narrow corridor everybody must run, and in a wide one they can walk. Here the ${name} moves at ${n2(k.pipes[key].v)} metres a second. A narrower pipe would be lighter, but it would take more push to get the same amount through.`;
const slam = (key) => (r, k) => `Have you heard a pipe bang when somebody closes a tap quickly? The moving water has to stop all at once, and it hits like a hammer. If this valve slammed shut, the bang would add about ${bar(k.pipes[key].hammer)} bar of pressure. So it closes a little more gently.`;

const PART = {
  liner: ['Put water in a paper cup and hold it over a candle. The paper does not burn, because the water carries the heat away. This wall works the same way.', 'The inside touches the flame. The outside has many small channels with cool fuel running through them. Copper is used because heat passes through it very quickly.', (r) => `The flame reaches about ${C(r.flow.c.T)} °C. That would melt any metal used here. But ${r.cool.n} small channels carry the heat off, and even the hottest spot of the wall is only about ${C(r.cool.worst.Twg)} °C. The fuel gets ${n2(r.cool.dT)} degrees warmer on the way. Then it is burned, so the heat is not wasted.`],
  jacket: ['Think of a strong belt around a soft balloon.', 'Hot copper is soft. The fuel in the channels pushes hard and wants to burst out. This strong metal coat holds everything together.', (r) => `The pressure inside is ${bar(r.pj)} bar. That is like being ${deep(r.pj)} metres under the sea. More pressure needs a thicker wall. A wider chamber needs one too, because there is more wall to push on. Then engineers make it one and a half times stronger than needed, just to be safe.`],
  fuelManifold: ['Think of a garden sprinkler ring that gives every plant the same water.', 'Fuel comes in through one pipe. This ring shares it out, so every cooling channel gets its fair part. A channel with too little fuel would burn through.', () => 'The fuel pushes outwards all round inside the ring, like air in a bicycle tube. The wall must hold that push. A thin tube with a thick wall is strong, so this ring has plenty of strength to spare.'],
  dome: ['Think of a shower head. Water comes in through one hose and leaves evenly through many holes.', 'Very cold liquid oxygen rushes in here from one side. The dome slows it down and spreads it out. The push of the engine also goes up through it to the rocket.', () => 'Why is it round? Push on an egg with your whole hand and it is surprisingly strong. A round shape shares the pressure in all directions. So it can have a thinner wall than a flat lid or a tube.'],
  igniter: ['Think of the pilot flame in a gas heater.', 'It makes a small flame first. When the fuel and oxygen arrive, they catch fire at once. Without it, they would pile up and then explode.'],
  shaft: ['Think of the axle between two wheels.', 'A turbine at one end spins it, and the pumps on it push the liquids. So the turbine and the pumps always turn together.', (r, k) => `This rod carries as much power as ${horses(r.turb.P)}. How can it be so thin? Because it spins ${n2(k.shaft.rpm / 60)} times a second. Think of pedalling a bike. If you pedal quickly, you need not push so hard. Fast turning means less twisting force.`],
  inducer: ['Think of a corkscrew that gently pulls you into a crowd.', 'It takes the liquid from the tank and gives it a small push first. The big wheel behind it can then work without trouble.', () => 'Liquids can boil without getting hot. It happens when the pressure falls too low. A fast blade can cause that, and then bubbles form. The bubbles burst and slowly eat holes in the metal. The gentle screw keeps the pressure high enough.'],
  oxImpeller: ['Sit on a fast roundabout and you feel thrown outwards. This wheel does that to liquid.', 'Oxygen enters in the middle and is flung out at the edge at high speed. The casing then turns that speed into pressure.', (r) => `The pressure depends on how fast the edge of the wheel moves. This edge moves at ${n2(r.ox.tip)} metres a second. That is about ${n2(r.ox.tip / 30)} times as fast as a car on a motorway.`],
  fuelImpeller: ['It is the same idea as spinning a wet umbrella. The drops fly off the edge.', 'It throws fuel outwards to build up pressure. The fuel needs extra pressure, because it still has to squeeze through all the thin cooling channels.', (r) => `The edge moves at ${n2(r.fu.tip)} metres a second. Fuel is lighter than liquid oxygen. Throwing a light ball hits less hard than a heavy one, so light liquid must be thrown faster. ${r.fu.stages > 1 ? 'Here it is so light that several wheels work one after another.' : 'That is why fuel wheels often have a faster edge.'}`],
  stator: ['Hold your thumb over the end of a garden hose. The water shoots out faster.', 'These still blades make narrow gaps. Hot gas squeezes through them, speeds up and hits the turbine blades at the best angle.'],
  oxPump: ['Look at a snail shell. The tube gets wider as it goes round.', 'Oxygen flies off the wheel all the way round, so more and more collects. The casing gets wider to make room for it.'],
  fuelPump: ['Think of cars leaving a race track into a wide car park. They slow down and get closer together.', 'Fast fuel comes off the wheel and slows down in here. As it slows, its speed turns into pressure.'],
  turbineCase: ['Think of a round slide that sends everybody to the same exit.', 'Hot gas runs around this ring and then into the still blades. The ring shares it out evenly.'],
  hoop: ['Think of the metal rings around a wooden barrel.', 'The pressure inside wants to push the chamber out of shape. The hoop helps to keep it round.'],
  flange: ['Think of the rim of a jam jar where the lid goes on.', 'It is a strong, flat edge. The top of the engine is bolted to it.'],
  skirtSeal: ['Think of the ring inside a bottle cap.', 'It is squashed when the bolts are tightened, and then no gas gets through. It is made of metal, because rubber would burn.'],
  skirt: ['Blow through a trumpet. The wide end lets the sound spread out. This wide end lets the gas spread out and speed up.', 'Down here the gas is thinner and gives off less heat. So the wall needs no cooling channels. It just glows and sends its heat away, like a hot stove.', () => 'Hold your hand close to a campfire, then step back. Farther away it is much cooler. The gas has spread out so much here that only a small part of the heat reaches the wall. At the narrow throat it is many times worse.'],
  skirtBolt: ['Think of the nuts on a car wheel. You tighten them across, not one after the next.', 'These bolts hold the bottom part of the nozzle to the cooled part above it.'],
  band: ['Press the rim of a paper cup and it goes oval. Add a stiff ring and it stays round.', 'The nozzle wall is thin. When the engine starts, the gas can push harder on one side. This band keeps the shape round.'],
  injector: ['Think of the plate of a shower head, but very strong.', 'It is the roof of the fire chamber. It has separate paths inside for fuel and oxygen, so they only meet where they should burn.'],
  injRing: ['Point two garden hoses at each other. Where the water meets, it breaks into a fine spray.', 'Hundreds of tiny holes spray fuel and oxygen into the chamber. Small drops burn fast. Big drops would leave the engine before they had burned.', (r) => `How much goes through a hole? That depends on its size and on how hard you push. Push four times as hard and only twice as much comes out. All the oxygen holes together cover just ${n2((r.inj.Ao / (PI * r.geo.Rc ** 2)) * 100)} % of the plate. The oxygen shoots out at ${n2(r.inj.vo)} metres a second.`],
  baffleHub: ['Think of the middle of a cake where all the cuts meet.', 'It holds the inner ends of the baffle blades together.'],
  baffleBlade: ['Water in a bathtub can slosh from side to side, higher and higher. Put a wall in the middle and it stops.', 'Hot gas can slosh in the same way, as very loud sound. These blades cut the space into small rooms, so the sloshing cannot grow.', (r) => `The gas in this chamber can swing from side to side ${n2(r.modes[1].f)} times a second. If the flame pushes at just the right moment, each swing gets bigger. It is like pushing a friend on a swing. In a rocket that can break the engine in less than a second.`],
  chamberSeal: ['Think of the rubber ring in a pressure cooker lid.', 'It fills the tiny gap between two metal parts. Even a pinhole would let a jet of flame out, and it would cut through metal.'],
  injector_in: ['Think of putting the lid on a pot.', 'The finished spray plate now goes on top of the fire chamber. It must sit perfectly flat.'],
  distributor: ['Think of a sieve that calms the water from a tap.', 'The oxygen comes in fast and from one side. This plate with holes slows it, so it spreads out evenly.'],
  domeSeal: ['Think of the seal on a bottle of fizzy drink.', 'It keeps the oxygen in. With so much pure oxygen, even metal can catch fire. That is why everything here must be perfectly clean.'],
  chamberBolt: ['Think of many friends holding a door shut while somebody pushes from the other side.', 'The pressure inside tries to lift the top off. This ring of bolts holds it down.'],
  chamberNut: ['Think of the other hand when you hold a sandwich together.', 'The nut pulls from below while the bolt pulls from above. A thin silver coat stops the hot threads from sticking.'],
  igniterSeal: ['Think of a piece of modelling clay pressed into a gap.', 'Copper is soft, so it squashes into every tiny scratch and seals it. It only works once.'],
  spark: ['Think of a gas lighter in the kitchen.', 'A small spark jumps across a gap and lights the igniter. There are two, in case one does not work.', () => 'Say each plug fails once in 100 tries. How often do both fail together? Only once in 10,000 tries. It is like rolling dice. One six is easy, but two sixes together are rare. This trick is called a backup, and rockets are full of them.'],
  gimbal: ['Think of the ball joint in your shoulder.', 'The engine can lean on it to steer the rocket. All of its huge push goes through this joint.'],
  gimbalBolt: ['Hold a book flat against the wall with your hand. The push alone keeps it there.', 'The engine pushes up and presses this joint shut. The bolts are needed when the engine leans and pulls to one side.'],
  gimbalCross: ['Think of a joystick. It leans forwards, backwards, left and right, but it does not twist.', 'Two crossed pins let the engine lean in two directions.', (r, k) => `Every pin must be thick enough, or the push would cut through it like scissors through a stick. The engine pushes with the weight of ${heavy(k.F)}, and two pins share it. Each pin is ${n2(2e3 * k.gimbal.r)} mm thick.`],
  gimbalTop: ['Think of your two hands holding a stick between them.', 'The lower half holds one pin and this half holds the other. It is fixed to the rocket.'],
  trunnionCup: ['Think of a door hinge that needs oil so that it does not squeak.', 'The pins turn inside these cups. Oil would boil away in space, so a dry, slippery coat is used.'],
  frame: ['Think of your shoulders when you carry a friend. All the weight goes through them.', 'The engine pushes on this ring, and the ring pushes on the rocket.'],
  strut: ['Build a square from straws and it folds flat. Build a triangle and it stays stiff.', 'Eight tubes carry the push up to the ring. They stand in triangles, so they cannot fold.', (r, k) => `Press down on a long ruler standing on its end. It does not get crushed. It bends out sideways. Long tubes under a load do the same. Each of these carries ${heavy(k.strut.N)}, and it would take ${n2(k.strut.euler / k.strut.N)} times that to make it bend out.`],
  strutPin: ['Think of the pin in a door hinge.', 'It lets the tube turn a little. So the tube is only pushed and never bent, and that is what tubes are good at.', () => 'Try to cut a carrot with one cut, then try to make two cuts at the same moment. Two are harder. The pin is held on both sides of the tube, so it would have to break in two places at once.'],
  fuelWear: ['Think of the rubber strip under a door that keeps the draught out.', 'High pressure behind the wheel tries to push fuel back to the start. This ring leaves only a very thin gap, so little gets through.'],
  fuelBackplate: ['Think of the bottom of a pot.', 'It closes the fuel pump from below and holds a bearing for the shaft.'],
  bearingLow: ['Roll a book on some marbles and it glides. That is what a bearing does.', 'Small balls let the shaft spin freely. This one sits near the hot turbine, so a little cold fuel flows through to cool it.', dn],
  bearingHigh: ['These are marbles that run in something colder than the coldest place on Earth.', 'Liquid oxygen flows through this bearing to cool it. Normal grease would catch fire in it, so there is none.', dn],
  fuelCaseBolt: ['Think of the clips on a lunch box with something fizzy inside.', 'The fuel pump holds the highest pressure in the whole engine. These bolts keep it closed.'],
  sleeve: ['Think of a cover on your phone. When it is worn out you buy a new cover, not a new phone.', 'The seal rings run on this smooth tube. When it wears down, it is easy to swap.'],
  seal: ['Think of a wall between two neighbours who must never meet.', 'Fuel is on one side and oxygen on the other, and one shaft goes through both. If they mix here, the pump blows up.'],
  sealBolt: ['Think of the screws that keep a shelf straight.', 'They hold the seal housing exactly in the middle around the shaft.'],
  carbonRing: ['Think of a tight sleeve on your wrist that keeps snow out.', 'These rings sit very close around the shaft. A safe gas, helium, is blown in between them. So if something leaks, it is only helium.'],
  oxBackplate: ['Think of the lid on the bottom of a flask.', 'It closes the oxygen pump from below and holds the upper bearing.'],
  shaftNut: ['Think of the round nose of a fast train.', 'It holds the parts on the shaft. Its smooth nose helps the liquid flow in without swirling.'],
  oxWear: ['Think of the small gap between a fan and its frame.', 'It stops oxygen from leaking back. It is made of bronze, because bronze does not make sparks when something touches it.'],
  oxCaseBolt: ['Think of the screws around a submarine window.', 'They keep the oxygen pump closed against its high pressure.'],
  speedProbe: ['Think of the small magnet and sensor on a bicycle that shows your speed.', 'It counts how often the shaft turns. If the pump spins too fast, the engine is stopped at once.'],
  spacer: ['Think of the handle on a hot pan. The pan is hot, but your hand is fine.', 'One end touches the hot turbine and the other end a cold pump. The holes make the path for the heat smaller.', () => 'Heat walks through metal, just like people through a door. A narrow door lets fewer people through, and a long corridor slows them. So a long part with many holes keeps the heat back. But with too many holes it would be too weak.'],
  heatShield: ['Think of the glass in front of a fireplace.', 'It keeps the hot gas away from the bearing.'],
  spacerBolt: ['Think of the screws that hold the cover on a heater.', 'They fix the heat shield in its place.'],
  turbine: ['Think of a water wheel at a mill, driven by hot gas.', 'Gas hits the blades around the edge and spins the disc. That gives the pumps their power.', (r, k) => `The gas could shoot out at up to ${n2(r.turb.c0)} metres a second. The blades move at ${n2(k.blade.U)}. To catch as much energy as possible, blades should move at almost half the speed of the gas. These are slower, so some energy slips past. A faster disc would catch more, but it could break apart.`],
  turbineBlade: ['Hold a small sail in the wind. The wind pushes it along.', 'Each blade is a tiny curved sail for hot gas. Its foot is locked into the disc, because spinning tries to throw it out.', (r, k) => `Tie a ball to a string and swing it round. The faster you swing, the harder it pulls. The blade does that ${n2(k.blade.om / 2 / PI)} times a second. It has to hold on while the gas around it is about ${C(r.turb.T)} °C.`],
  bladeRing: ['Think of the safety bar that comes down on a fairground ride.', 'It stops the blades from sliding out of their slots.'],
  turbineNut: ['Think of the nut in the middle of a bicycle wheel.', 'It holds the turbine disc on the shaft.'],
  exhaustCone: ['Think of a funnel.', 'The gas has done its work. This part collects it and leads it to the exhaust pipe.'],
  turbineBolt: ['Think of the clamps on a hot exhaust pipe of a car.', 'They hold the outlet onto the turbine casing.'],
  pump_in: ['Think of putting the heart into a robot.', 'The finished pump now moves next to the fire chamber. It is what keeps everything flowing.'],
  mount: ['Think of a hanging lamp. It can move a little, but it cannot fall.', 'Four rods hold the pump. When it gets very cold it shrinks, and the rods let it move without bending.'],
  mountPin: ['Think of your elbow joint.', 'It lets the rod turn a little at its end.'],
  generator: ['Think of a small campfire that boils the kettle for the big party.', 'It burns a little fuel to make hot gas, and that gas spins the turbine. It uses too much fuel on purpose. That keeps the gas cool enough for the blades.'],
  ggSeal: ['Think of the ring in the lid of a camping stove.', 'It seals the lid of the small burner.'],
  ggInjector: ['Think of a small shower head for the small burner.', 'It sprays fuel and a little oxygen into the gas generator.'],
  ggBolt: ['Think of the screws on a small, strong lid.', 'They hold the spray plate on the small burner.'],
  ggSpark: ['Think of the first domino in a long row.', 'It lights the small burner. The burner spins the turbine, the turbine drives the pumps, and then the big engine starts.'],
  ggDuct: ['Think of the pipe that brings hot air from a heater to your room.', 'It carries hot gas from the small burner to the turbine.', (r) => `With the mix of the main chamber the gas would be about ${C(r.flow.c.T)} °C and the blades would melt. So this burner gets far too much fuel. The extra fuel does not burn. It soaks up heat, like cold milk in hot tea. The gas ends up at about ${C(r.turb.T)} °C.`],
  ggOxLine: ['Think of a small straw next to a big pipe.', 'It takes a little oxygen from the big pump and brings it to the small burner.'],
  ggFuelLine: ['Think of a side road off a motorway.', 'It takes a little fuel from the big pump and brings it to the small burner.'],
  ggValve: ['Think of the knob on a gas cooker.', 'It decides how much the small burner gets. More gas spins the pumps faster, and then the whole engine pushes harder.'],
  oxInlet: ['Think of the last bit of a slide, straight and smooth.', 'It leads liquid oxygen from the tank into the pump.', wide('oxIn', 'oxygen')],
  fuelInlet: ['Think of a smooth bend in a water slide.', 'It leads the fuel round the corner into its pump.', wide('fuelIn', 'fuel')],
  inletBolt: ['Think of the ring that joins a hose to a tap.', 'These bolts join the pipes from the tanks to the pumps. The pressure is low here, so small bolts are enough.'],
  oxBellows: ['Think of the bendy part of a drinking straw.', 'It can bend and stretch. The engine has to swing, and cold metal shrinks, so a stiff pipe would crack.', () => 'Blow into a paper party blower and it unrolls. Pressure tries to stretch this folded pipe in the same way. The folds are soft and cannot stop it. So other parts have to hold the ends in place.'],
  fuelBellows: ['Think of an accordion.', 'Its folds let the fuel pipe bend while the engine swings.'],
  oxDuct: ['Think of the main water pipe into a house.', 'It brings oxygen down from its tank.'],
  fuelDuct: ['Think of the hose at a petrol station, but much bigger.', 'It brings fuel down from its tank.'],
  inletScreen: ['Think of a tea strainer.', 'It catches small bits of metal or dirt. Inside a fast oxygen pump, one tiny chip could start a fire.'],
  exhaustSeal: ['Think of the ring under a hot pan lid.', 'It keeps hot gas from leaking out at the joint.'],
  exhaust: ['Think of the exhaust pipe of a car.', 'The used gas from the turbine leaves here. It still pushes the rocket a little.', (r) => `This gas is ${n2((r.mgg / r.total) * 100)} % of everything the engine uses. It leaves much more slowly than the main jet, so it gives less push. That is the price for having pumps. It is like paying a bus driver: a small cost that makes the whole trip possible.`],
  exhaustBolt: ['Think of the clamps that hold a stove pipe together.', 'They hold the exhaust pipe to the turbine.'],
  heatExchanger: ['Wrap a cold hose around a hot pipe and the water inside gets warm.', 'This coil uses leftover heat to warm a gas. The gas goes up to the tanks and fills the space as they empty. Without it, they could be crushed like an empty drink carton.'],
  exhaustHanger: ['Think of the hooks that hold a curtain rod.', 'It stops the long pipe from shaking.'],
  exhaustNozzle: ['Pinch the end of a hose and the water goes farther.', 'It speeds up the used gas, so that it gives a bit more push.'],
  actuators: ['Think of the arm muscles that turn the handlebars of a bike.', 'Two strong cylinders push and pull the engine. One leans it forwards and backwards, the other left and right.', (r) => `Leaning the engine by just 5 degrees pushes sideways with the weight of ${heavy(r.now.F * sin((5 * PI) / 180))}. That is enough to turn a whole rocket. And it costs almost nothing: less than half of one percent of the upward push is lost.`],
  actuatorRod: ['Think of the shiny rod on a digger arm.', 'It slides in and out of the cylinder and moves the engine.'],
  actuatorPin: ['Think of the bolt in a pair of scissors.', 'It joins the parts but still lets them turn.'],
  controller: ['Think of the brain that keeps your heart beating without you thinking about it.', 'This computer starts everything in the right order. It watches all the sensors, and it stops the engine if something looks wrong.'],
  controllerBolt: ['Think of the screws that hold a TV on the wall.', 'They hold the computer in its place while the engine shakes.'],
  sensors: ['Think of the gauge on a bicycle pump.', 'They measure the pressure in the fire chamber. There are three, so that one broken sensor cannot fool the computer.', () => 'You ask three friends for the time. Two say four o\'clock and one says nine. Whom do you believe? The two, of course. The computer votes in the same way. It is very unlikely that two sensors are wrong at the same time.'],
  thermo: ['Think of the thermometer you use when you have a fever.', 'If the wall suddenly gets hotter, a cooling channel may be blocked. The computer can then stop the engine in time.'],
  harness: ['Think of the nerves in your body.', 'These cables bring messages from the sensors to the computer.'],
  heliumStrap: ['Think of the strap that holds a bottle on a bike.', 'It fixes the helium bottle to the engine.'],
  heliumBottle: ['Think of the bottle a diver carries.', 'It holds helium under very high pressure. Helium does not burn and does not freeze here, so it is the safe helper gas.'],
  heliumLine: ['Think of a thin straw that blows air into a gap.', 'It feeds helium to the seal in the pump. The helium keeps fuel and oxygen apart, so it must flow before anything else does.'],
};
const TWO = [['ox', 'oxygen', 'the dome at the top'], ['fuel', 'fuel', 'the cooling channels']];
for (const [a, name, to] of TWO) Object.assign(PART, {
  [`${a}Seal`]: ['Think of the ring in the end of a garden hose. Without it, water sprays out at the tap.', `It makes the joints of the ${name} pipe tight. It is metal, because rubber could not take this pressure.`],
  [`${a}LineA`]: ['Think of the big artery that leaves your heart.', `It takes the ${name} from its pump to the main valve.`, wide(a, name)],
  [`${a}Valve`]: ['Think of the water tap in the street that can shut off a whole house.', `It lets the ${name} through or stops it.`],
  [`${a}Ball`]: ['Take a ball with a hole right through it. Look through the hole and you see the other side. Turn it and you see only the ball.', 'That is how this valve opens and closes, with only a quarter turn.'],
  [`${a}Actuator`]: ['Think of a hand that turns the tap for you, at exactly the right moment.', 'Gas pressure pushes a small piston, and the piston turns the ball. The timing must be just right for a safe start.', slam(a)],
  [`${a}LineB`]: ['Think of the last road before you reach home.', `It takes the ${name} from the valve to ${to}.${a === 'fuel' ? ' There it cools the hot walls before it burns.' : ''}`],
  [`${a}Bolt`]: ['Think of the ring of screws that joins two big water pipes.', `They press the ends of the ${name} pipes together, so that nothing leaks.`],
});

// Every bolt follows the same idea, so its engineering text is written once, with its own numbers.
const bolted = (id, r, k) => {
  const b = k.bolts[JOINT[id]];
  return `Tightening a bolt stretches it a tiny bit, like a very stiff rubber band. It wants to shrink back, and that squeezes the parts together. One bolt here squeezes with the weight of ${heavy(b.pre)}, although it is only ${round(b.d * 1e3)} mm thick. ${b.F > 0 ? `${b.n} of them share the work. Together they squeeze at least one and a half times as hard as the force that tries to open the joint.` : 'Almost nothing pulls on this joint, so small bolts are enough.'} Too loose and it leaks. Too tight and the bolt breaks. That is why the gauge shows when to stop.`;
};
/** The easy text for a part, with this design's numbers. */
export function easy(id, r, k) { const [like, how, more] = PART[id]; return { like, how, more: more?.(r, k) ?? (JOINT[id] ? bolted(id, r, k) : '') }; }
export const easyHtml = (id, r, k) => { const e = easy(id, r, k); return `<p class="like">${e.like}</p><p>${e.how}</p>${e.more ? `<h4>The engineering, made easy</h4><p>${e.more}</p>` : ''}`; };

// Lessons: the big idea, a few steps, something safe to try, and the hard words.
const LESSON = {
  overview: (r) => ({
    lead: 'A rocket engine throws hot gas out of the back, very fast. The gas pushes the rocket the other way.',
    bits: [
      ['Why does it need oxygen?', 'Fire needs air. A candle under a glass soon goes out. There is no air in space, so a rocket brings its own oxygen. It is stored as a very cold liquid.'],
      ['How hungry is it?', `This engine swallows ${n2(r.total)} kilograms every second. That is about ${n2(r.total / 150)} full bathtubs, each second.`],
      ['Who feeds it?', 'Big pumps push the fuel and oxygen in. The pumps need a lot of power. So a small burner makes hot gas, and that gas spins a turbine, like wind spins a windmill. The turbine drives the pumps.'],
      ['Is that wasteful?', `A little. The small burner uses ${n2((r.mgg / r.total) * 100)} % of everything, and its gas hardly pushes the rocket. But without pumps, the tanks would need very thick, heavy walls.`],
    ],
    go: 'Blow up a balloon and let it go without tying it. The air rushes out one way and the balloon flies the other way. That is a rocket.',
    words: [['Propellant', 'The fuel and the oxygen together.'], ['Turbine', 'A wheel that is spun by gas.'], ['Cycle', 'The way an engine feeds its pumps.']],
  }),
  combustion: (r) => ({
    lead: 'Burning means that fuel joins with oxygen. That gives off heat, and here it is a lot of heat.',
    bits: [
      ['How hot does it get?', `About ${C(r.flow.c.T)} °C. Iron melts at about 1,540 °C. So the gas would melt an iron pan in moments.`],
      ['What is the best mix?', 'Think of a sandwich with one slice of cheese for two slices of bread. Too much cheese is left over, and so is too much bread. For every fuel there is a mix where nothing is left over. That gives nearly the hottest fire.'],
      ['Then why use extra fuel?', 'Rocket engines do not want only heat. They want fast gas. Light bits of gas fly faster than heavy bits. A little extra fuel makes the gas lighter, so it can leave faster.'],
      ['Why does the gas break apart?', 'When it is this hot, the tiny bits in the gas shake so hard that some of them break. Breaking uses up heat. So the fire is cooler than you would expect. When the gas cools down in the nozzle, some bits join again and give heat back.'],
    ],
    go: 'With an adult, light a small candle and put a glass over it. Count how long it burns. Try a bigger glass. More air means more oxygen, so it burns longer.',
    words: [['Combustion', 'Another word for burning.'], ['Mixture ratio', 'How much oxygen there is for each part of fuel.'], ['Molecule', 'The tiny bits that a gas is made of.']],
  }),
  nozzle: (r) => ({
    lead: 'The nozzle is the bell under the engine. It turns hot, squeezed gas into very fast gas.',
    bits: [
      ['Why is there a narrow waist?', 'People run faster through a narrow gate when a crowd pushes from behind. The gas speeds up to the narrow part, called the throat. There it moves exactly as fast as sound.'],
      ['Why does it get wider after that?', 'Slow gas speeds up when a pipe gets narrower. But gas that is faster than sound does the opposite. It speeds up when the pipe gets wider. That is strange but true, and it is why every big rocket has a bell.'],
      ['How fast is it in the end?', `At the exit the gas moves at about ${n2(r.flow.e.v)} metres a second. That is about ${n2(r.flow.e.v / 343)} times as fast as sound in the air around you.`],
      ['Where does the speed come from?', `From heat and pressure. On its way out the gas cools from about ${C(r.flow.c.T)} °C to about ${C(r.flow.e.T)} °C. The lost heat has become speed.`],
    ],
    go: 'Hold your hand in front of your mouth. Breathe out with your mouth wide open, then blow through almost closed lips. Which air is faster, and which feels cooler?',
    words: [['Throat', 'The narrowest part of the nozzle.'], ['Supersonic', 'Faster than sound.'], ['Expand', 'To spread out and take more room.']],
  }),
  thrust: (r) => ({
    lead: 'Thrust is the push of the engine. More gas or faster gas gives more push.',
    bits: [
      ['How strong is this engine?', `Right now it pushes with the weight of ${heavy(r.now.F)}. A small car weighs about 1.2 tonnes. So it could hold up about ${n2(r.now.F / G0 / 1200)} cars.`],
      ['Does it push on the air behind it?', 'No. Many people think so, but then it would not work in space. It pushes on its own gas. Throw a heavy ball while you stand on a skateboard. You roll back, even without air.'],
      ['Why is it stronger in space?', `On the ground, the air presses against the end of the nozzle and holds the gas back a bit. In space nothing does. In space this engine pushes with the weight of ${heavy(r.vac.F)}.`],
      ['What is a good engine?', 'One that gets a lot of push from little fuel. Engineers call this specific impulse. It is like the distance a car goes on one litre. A higher number is better.'],
    ],
    go: 'Slide the altitude up in the design panel. Watch the thrust grow while the engine burns the same amount.',
    words: [['Thrust', 'The push of the engine.'], ['Vacuum', 'A place with no air, like space.'], ['Specific impulse', 'How well an engine uses its fuel.']],
  }),
  cooling: (r) => ({
    lead: 'The fire is hotter than the melting point of the wall. The wall survives because cold fuel runs through it.',
    bits: [
      ['How does it work?', `There are ${r.cool.n} thin channels in the wall. Fuel flows through them and carries the heat away, just as sweat cools your skin.`],
      ['How much heat is that?', `As much as ${n2(r.cool.Q / 2500)} kettles give when they are all switched on at once.`],
      ['Is the heat lost?', 'No, and that is the clever part. The fuel gets warm and then goes into the fire. So the heat comes back into the engine.'],
      ['Where is it worst?', 'Around the narrow throat. A lot of gas squeezes past there, very close to the wall. So the channels are made thin there and the fuel rushes through quickly. Fast fuel takes more heat away.'],
      ['Why copper?', 'Put a metal spoon and a wooden spoon in hot soup. The metal one gets hot at once. Copper passes heat on even better than most metals. That way the heat reaches the fuel before the wall melts.'],
    ],
    go: 'Blow gently on a spoon of hot soup, then blow harder. It cools faster with fast air. Moving things take heat away better than still things.',
    words: [['Coolant', 'A liquid that carries heat away.'], ['Channel', 'A small groove for liquid.'], ['Conduct', 'To pass heat on.']],
  }),
  injector: (r) => ({
    lead: 'Fuel and oxygen must be mixed in a flash. The injector sprays them so finely that they burn almost at once.',
    bits: [
      ['Why such small drops?', 'A big log burns for hours, but thin sticks burn in a minute. Fire can only burn on the outside. Many small drops have much more outside than one big drop.'],
      ['How much time is there?', `The gas stays in the chamber for only ${n2(r.stay * 1000)} thousandths of a second. A blink takes about 100 to 150. So everything must burn in far less than a blink.`],
      ['How are the drops made?', r.inj.per === 2 ? 'Two jets hit each other. The liquid splashes into a thin fan and breaks into drops. There are hundreds of these pairs.' : 'Slow liquid oxygen comes out of a small tube, with very fast fuel gas around it. The fast gas tears the liquid into drops, like wind tearing the tops off waves.'],
      ['Why push so hard?', 'The pumps push harder than the fire pushes back. If the fire pushed harder, flames would go up into the pipes. The extra push also keeps the flow calm and even.'],
    ],
    go: 'Use a spray bottle. Spray it once as a jet and once as a mist onto paper. See how much more paper the mist covers with the same water.',
    words: [['Injector', 'The plate that sprays fuel and oxygen.'], ['Droplet', 'A very small drop.'], ['Pressure drop', 'How much push is used up on the way through.']],
  }),
  pump: (r) => ({
    lead: 'The pump is the heart of the engine. It is small, spins very fast and has huge power.',
    bits: [
      ['How strong is it?', `It has as much power as ${horses(r.turb.P)}. All of that comes from a machine you could stand next to.`],
      ['How does it make pressure?', 'A wheel spins the liquid round and flings it outwards, like water flying off a wet dog. The casing slows the liquid down again. Its speed turns into pressure.'],
      ['How much pressure?', `The fuel leaves at about ${bar(r.pumps.dpf + 3e5)} bar. A car tyre has about 2.5. You would have to dive ${deep(r.pumps.dpf + 3e5)} metres deep to feel the same.`],
      ['What can go wrong?', 'If it spins too fast, the liquid boils on the blades, even though it is cold. The bubbles then burst like tiny hammers. This is called cavitation. It is the reason why pumps have a speed limit.'],
      ['Why is it so dangerous?', 'Hot gas is at one end and icy liquid at the other. Fuel and oxygen are only a hand apart. If they meet in here, it explodes. So the seals in the middle are very important.'],
    ],
    go: 'Stir a cup of water in circles, quickly. The water climbs up at the edge and sinks in the middle. The spinning pushes it outwards.',
    words: [['Impeller', 'The spinning wheel in a pump.'], ['Turbine', 'The wheel that drives the pump.'], ['Cavitation', 'Bubbles that form when the pressure gets too low.']],
  }),
  strength: (r) => ({
    lead: 'The wall is pushed by pressure and pulled by heat, both at the same time.',
    bits: [
      ['Where does the pressure push?', 'The fuel in the channels is pushed harder than the fire. So the thin wall wants to bend in towards the fire, like a shelf with too many books.'],
      ['What does heat do?', 'Things grow when they get hot. The fire side of the wall is hotter, so it wants to grow more than the cool side. The cool side holds it back. That makes a strong pull inside the metal, even when nobody touches it.'],
      ['So make it thick?', 'Not so fast. A thick wall bends less, but heat takes longer to get through. Then the fire side gets even hotter. A thin wall stays cool but bends more. Engineers must find the best middle.'],
      ['Can it be used again?', 'Bend a paper clip back and forth. It breaks after a few times. The wall is stretched at every start in the same way. After many starts it cracks, so engineers count them.'],
    ],
    go: 'Bend an old paper clip back and forth and count until it breaks. Try smaller bends. It lasts much longer.',
    words: [['Stress', 'How hard each bit of the metal is pulled or pushed.'], ['Yield', 'When metal bends and does not spring back.'], ['Fatigue', 'Breaking after many small bends.']],
  }),
  stability: (r) => ({
    lead: 'A rocket chamber can sing like a flute. If the note gets too loud, the engine breaks.',
    bits: [
      ['Why does it sing?', 'Blow across the top of a bottle and it hums. The air inside swings back and forth. The gas in the engine can do that as well.'],
      ['What makes it louder?', 'The fire. If the gas gets squeezed, it burns faster for a moment. That gives another push at the right time. It is like pushing a swing again and again.'],
      ['Which note is it?', `The gas can slosh from side to side ${n2(r.modes[1].f)} times a second. Musicians tune their instruments to a note with 440. A smaller chamber has a higher note, just like a small bottle.`],
      ['How do you stop it?', 'With small walls, called baffles, at the top of the chamber. They break up the wave. For the big engines of the Moon rocket, engineers even set off small bombs inside. They wanted to see if the engine calmed down again. It did.'],
    ],
    go: 'Fill some bottles with different amounts of water and blow across the tops. Less air inside gives a higher note.',
    words: [['Resonance', 'Small pushes at the right time that make a big swing.'], ['Frequency', 'How many swings there are each second.'], ['Baffle', 'A small wall that stops waves.']],
  }),
};
export const easyLesson = (id, r) => LESSON[id](r);
export const easyLessonHtml = (id, r) => { const e = easyLesson(id, r); return `<div class="easy"><p class="lead">${e.lead}</p>${e.bits.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}<section class="ask"><h3>Try this</h3><p>${e.go}</p></section><h3>Hard words</h3><dl>${e.words.map(([w, m]) => `<dt>${w}</dt><dd>${m}</dd>`).join('')}</dl></div>`; };
