// The easy explanations, for readers of about 10 to 15. Short sentences, everyday comparisons, no formulas.
// Parts: [what it is like, how it works, the engineering in plain words]. The third is there for every part with an Engineering tab.
import { INFO } from './parts.js';
import { BOLTS } from './engineering.js';
import { AIR, solve, preload } from './physics.js';
import { sig } from './mathml.js';
const n2 = (v) => sig(v, 2), G = 9.81, heavy = (N) => (N / G < 1000 ? `${n2(N / G)} kilograms` : `${n2(N / G / 1000)} tonnes`), top = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const S = solve({ rpm: 4000 }), F = solve({ rpm: 6500 }), push = (S.peak.P - AIR.atm) * S.g.area, pull = -Math.min(...F.c.inertia), air = (F.mAir * 4 * 6500) / 120;

const PART = {
  block: ['Think of the skeleton of your body. Everything else hangs on it.', 'It is one big piece of iron with four round holes, called cylinders. The pistons move up and down in them.', () => `Engine size is how much space the four pistons sweep through. Here it is ${n2(S.g.total * 1000)} litres, like ${n2(S.g.total * 1000)} big cartons of milk. A bigger engine takes in more air and fuel, so it can push harder.`],
  bore_liner: ['Think of the barrel of a bicycle pump.', 'The piston slides along this wall thousands of times a minute. Tiny scratches in it hold a little oil, so that nothing rubs dry.', () => 'The burning gas pushes outwards on the wall, like air in a balloon. A balloon stretches and bursts. This wall is thick iron, so it holds. A wider cylinder would need a thicker wall.'],
  main_shell_upper: ['Run on a wet floor and your shoes slide on a thin film of water.', 'The crankshaft slides on a thin film of oil in the same way. When the engine runs, metal does not touch metal.', () => 'The spinning shaft drags oil along with it and pulls it under itself. The oil lifts the shaft, like water lifts a water-skier. That only works when the shaft turns fast enough. So most wear happens at the moment the engine starts.'],
  crankshaft: ['Think of the pedals of a bike. Your legs go up and down, but the wheel goes round.', 'The pistons are the legs and this shaft is the pedals. The heavy lumps on it balance the pistons.', () => 'Push on a pedal when it is right at the top and nothing happens. Push when it is half way down and you go fast. The pistons have the same problem. The push of the gas helps most when the crank stands out to the side.'],
  main_shell_lower: ['Think of the sole of your shoe. It takes all the weight.', 'This half of the bearing is below the shaft. The burning gas pushes the shaft down on it.', () => 'Stand on snow in boots and you sink in. Wear skis and you stay on top, because your weight is spread out. A wide bearing spreads the load in the same way. Then the oil film is strong enough to carry it.'],
  main_cap: ['Think of the safety bar over your knees on a roller coaster.', 'It holds the crankshaft in the block, even when everything tries to throw it out.', () => `When a piston rushes up and has to stop, it pulls on everything below it. At top speed one piston pulls as hard as a weight of ${heavy(pull)}. The caps must hold on every time.`],
  main_bolt: ['Think of a strong hand that never lets go.', 'These bolts hold the bearing caps. They feel a pull each time the fuel burns.'],
  piston: ['Think of a cork that is shot out of a bottle, but it comes back every time.', 'Fuel burns above it and the hot gas pushes it down. That push is what makes the car move.', () => `The gas pushes with the weight of ${heavy(push)}. That is like three small cars standing on a saucer. At top speed the piston goes up and down ${n2(6500 / 60)} times a second. At each end it has to stop and turn round.`],
  rod: ['Think of your lower leg on a bike. It joins your knee to the pedal.', 'It joins the piston to the crankshaft. Its shape is like the letter I, because that is strong and light.', () => 'First it is squeezed by the burning gas. A moment later it is pulled when the piston stops at the top. Push, pull, push, pull, many times a second. Bend a paper clip back and forth and you know what that does to metal. So the rod must be very strong.'],
  wrist_pin: ['Think of the pin in a door hinge.', 'The rod swings on this pin while the piston goes straight up and down.', () => 'Try to snap a stick that a friend holds at both ends. It is much harder than when only one end is held. The piston holds this pin at both ends, and the rod pushes in the middle. The pin is hollow, because the middle would only add weight.'],
  circlip: ['Think of the ring that keeps a key on its key ring.', 'It stops the pin from sliding out. A loose pin would scratch the cylinder wall badly.'],
  ring_oil: ['Think of the rubber blade you use to clean a window.', 'It wipes the extra oil off the wall and sends it back down. Otherwise the oil would burn and make blue smoke.'],
  ring_second: ['Think of a goalkeeper behind the defenders.', 'It catches the gas that slips past the top ring. It also helps to wipe the oil down.', () => 'Rings rub on the wall all the time. In one hour at 4,000 turns a minute they slide about 41 kilometres. That is like a marathon every hour. This is a big part of all the rubbing in an engine.'],
  ring_top: ['Think of the rubber seal in a syringe.', 'It closes the tiny gap between piston and wall. The hot gas must push the piston and not sneak past it.', () => 'Things grow a little when they get hot. The ring gets very hot, so it has a small gap to grow into. Without the gap its ends would press against each other, and the ring would jam and break.'],
  rod_shell_upper: ['Think of a smooth slide with soap on it.', 'It is a thin, soft metal shell between the rod and the crankshaft. Oil keeps them apart.', () => 'The full push of the piston lands here. The soft metal and the oil share it out over the whole surface. If the oil is missing for only a few seconds, the metal gets hot and sticks.'],
  piston_in: ['Think of squeezing a sleeping bag so that it fits in its sack.', 'The rings are springy and wider than the hole. A sleeve squeezes them while you push the piston in.', () => 'When the piston goes up, it squeezes the air and fuel into a small space. Here it is squeezed to about one tenth of its size. Pull a spring farther and it jumps harder. Gas works the same way, so more squeezing gives more push.'],
  rod_shell_lower: ['Think of the second half of a burger bun.', 'With the upper half it makes a full ring around the crankshaft.'],
  rod_cap: ['Think of the lid that closes a watch strap around your wrist.', 'It closes the rod around the crankshaft.', () => `Swing a heavy bag round and stop it suddenly. It pulls on your arm. At top speed the piston pulls on this cap with the weight of ${heavy(pull)}. The cap and its two bolts hold it alone.`],
  rod_bolt: ['Think of the rope that holds a climber.', 'If this bolt breaks, the piston comes loose and smashes the engine. That is why new bolts are used each time.'],
  oil_pump: ['Think of your heart. It pushes blood to every part of your body.', 'This pump pushes oil to every place where metal moves on metal.', () => 'It moves about 48 litres in a minute when the engine runs at 4,000 turns a minute. The engine only holds a few litres. So the same oil goes round and round, many times each minute.'],
  oil_pickup: ['Think of a drinking straw with a sieve at the end.', 'It sucks oil from the lowest point of the pan. The sieve keeps out dirt.', () => 'Suck a thick milkshake too hard and you get air. Oil is thick too. So the pipe is wide and the oil moves slowly. Air bubbles in the oil would be bad, because air cannot keep the metal parts apart.'],
  pan_gasket: ['Think of the rubber ring in the lid of a lunch box.', 'It fills tiny gaps so that no oil drips out.'],
  oil_pan: ['Think of a bathtub under the engine.', 'All the oil drips down into it and waits to be pumped up again.', () => 'Cold honey hardly flows, but warm honey runs. Oil is the same. It takes a lot of heat to warm all the oil in here, about as much as it takes to boil a pot of water. So drive gently for the first few minutes.'],
  pan_bolt: ['Think of closing a zip a little at a time so that it does not jam.', 'Many small bolts press the oil pan evenly against the block.'],
  drain_plug: ['Think of the plug in a bathtub.', 'Take it out and the old oil runs out. Then you put it back and fill in new oil.'],
  cylinder_head: ['Think of the lid of a pressure cooker, with doors in it.', 'It closes the cylinders at the top. The valves are its doors, and the spark plugs sit in it.', () => `Even a perfect engine of this kind could turn only about ${n2(S.etaOtto * 100)} % of the fuel's energy into work. This one manages about ${n2(S.etaB * 100)} %. The rest becomes heat. That is why a car needs a radiator and has a hot exhaust.`],
  valve_seal: ['Think of a tight sleeve that keeps water out of your glove.', 'It lets only a tiny bit of oil down the valve. Too much oil would burn and make smoke.'],
  valve_intake: ['Think of a door that opens to let people into a room.', 'It opens, and fresh air with fuel rushes in. It is bigger than the exit door, because the air comes in with only a gentle push.', () => 'Many people can go through a wide door quickly. Through a narrow one they must squeeze. The faster the engine runs, the less time there is, so the air must rush. At some point it cannot go any faster, and then the engine cannot get stronger.'],
  valve_exhaust: ['Think of the exit door after a film.', 'When the fuel has burned, this door opens and lets the hot gas out. It can get so hot that it glows red.', () => 'When it first opens, the gas shoots out as fast as sound can travel in it. It cannot go any faster through such a small gap. In hot gas sound is quick, about twice as fast as in the air around you.'],
  valve_spring: ['Think of a door that closes by itself.', 'The cam pushes the valve open and this spring snaps it shut, up to 54 times a second.', () => 'The spring must be quicker than the valve. If it is too weak, the valve is still open when the piston comes up. Then they crash. A slightly thicker wire makes a much stiffer spring: only 10 % thicker makes it almost one and a half times as stiff.'],
  spring_retainer: ['Think of the cap on a pogo stick that holds the spring in place.', 'It sits on the spring and passes its push to the valve.'],
  valve_keeper: ['Think of a wedge under a door. The harder you push, the tighter it holds.', 'Two tiny wedges lock the valve to its spring. They are smaller than a fingernail, but everything depends on them.', () => 'The spring pulls the cap up, and the cap squeezes the wedges against the valve. So the spring itself makes them hold tighter. They cannot slip while the spring is pushing.'],
  lifter: ['Think of an upside-down cup on top of the spring.', 'The cam rubs on this smooth cup and pushes it down. The cup then pushes the valve.', () => 'It moves only 9 mm, but it has to be there and back in a blink. At top speed it moves faster than you can run. So it is made light and very smooth.'],
  head_gasket: ['Think of a slice of cheese between two slices of bread.', 'It seals fire, oil and water from each other, all in one thin sheet. If it breaks, they mix and the engine can be ruined.', () => `The burning gas tries to lift the whole head off. Above one cylinder it pushes up with the weight of ${heavy(S.peak.P * S.g.area)}. The gasket has to stay tight all the time.`],
  head_in: ['Think of putting the roof on a house.', 'The finished head comes down onto the block. It must sit flat and in the right place.'],
  head_bolt: ['Think of ten strong rubber bands that hold a lid on a box.', 'These long bolts press the head down. They go from the middle outwards, so that the head does not bend.'],
  cam_intake: ['Roll an egg along the table under your hand. Your hand goes up and down.', 'The bumps on this shaft are shaped like eggs. As they turn, they push the valves open.', () => 'The shape of the bump decides everything: when the door opens, how wide, and for how long. It starts and ends gently, so that the valve lands softly. The door even stays open a bit longer than you would think. The air is already moving fast, so more of it still flows in.'],
  cam_exhaust: ['Think of the little pins in a music box. Each one plays its note at the right time.', 'This shaft opens the exit doors for the burnt gas, each one at the right moment.', () => 'For a short time the way in and the way out are both open. That sounds wrong, but it helps. The old gas rushing out pulls the fresh air in behind it, like a train pulling its last wagon.'],
  cam_cap: ['Think of the clip that holds a curtain rod.', 'It holds the camshaft down but lets it turn.'],
  cam_cap_bolt: ['Think of pressing a lid down evenly on all corners.', 'If you tighten one side first, the shaft can bend or break. So go a little at a time.'],
  timing_plate: ['Think of the back wall of a cupboard.', 'It closes the space where the chain runs, so that oil stays inside.'],
  crank_sprocket: ['Think of the small gear at the back wheel of a bike.', 'It turns with the crankshaft and pulls the chain.', () => 'It has 18 teeth and the wheels at the top have 36. So the top wheels turn half as fast. That is just what we need: the engine turns twice for each time a valve has to open.'],
  cam_sprocket: ['Think of the big gear at the pedals of a bike.', 'It has twice as many teeth as the lower one, so it turns half as fast.', () => 'Gears let you swap speed for strength. This wheel turns half as fast but twists twice as hard. It is like changing to an easy gear before a hill.'],
  cam_sprocket_bolt: ['Think of the nut on a bicycle pedal.', 'It fixes the wheel to the camshaft. If it slipped, the valves would open at the wrong time.'],
  chain_guide: ['Think of the wall of a slide that keeps you on track.', 'It keeps the chain straight, so that it does not flap.'],
  tensioner_arm: ['Think of a finger that presses on a loose string.', 'It leans on the chain and keeps it tight.'],
  timing_chain: ['Think of two dancers who hold hands so that they stay in step.', 'It ties the camshafts to the crankshaft. If it slips, a valve can be open when the piston comes up, and they crash.', () => 'Swing a string with a weight and you feel it pull. The chain runs round its wheels very fast, so it also pulls on itself. The faster it goes, the more it pulls. That is why the chain must be strong but not heavy.'],
  chain_tensioner: ['Think of a hand that keeps a dog lead from hanging loose.', 'Oil pushes a small piston against the arm. As the chain gets longer with age, this takes up the slack.'],
  timing_cover: ['Think of the chain guard on a bike.', 'It covers the chain and keeps the oil in.'],
  cover_bolt: ['Think of the buttons on a coat. You need all of them to keep the cold out.', 'Fourteen small bolts press the cover on evenly.'],
  front_seal: ['Think of your lips around a straw.', 'The shaft comes out of the engine here and spins. This soft rubber lip keeps the oil in.'],
  crank_pulley: ['Think of a wheel with a cushion inside.', 'It turns the belt at the front. The rubber inside soaks up shaking.', () => 'Each time fuel burns, the shaft gets a kick. At 4,000 turns a minute that is 133 kicks a second. The long shaft twists a tiny bit and springs back, like a ruler that you flick. The rubber calms it down.'],
  crank_bolt: ['Think of the big nut in the middle of a lorry wheel.', 'It holds the pulley and the chain wheel on the crankshaft. It is one of the tightest bolts here.'],
  water_pump: ['Think of the pump in an aquarium.', 'It keeps water with antifreeze moving through the engine. The water picks up heat and drops it in the radiator.', () => 'More than a quarter of the energy in the fuel ends up in this water. If the water stood still it would soon boil. So the pump must move it quickly, and each bit of water gets only a little warmer.'],
  water_pump_pulley: ['Think of a windmill wheel, turned by a belt and not by the wind.', 'The belt spins it, and it spins the pump.'],
  alternator: ['Think of the dynamo that lights a bike lamp when you pedal.', 'The engine turns it and it makes electricity. That charges the battery and runs the lights and the radio.', () => 'Nothing is free. To get electricity out, the engine must put more power in. With everything switched on, this can need as much power as a strong kettle. So using a lot of electricity burns a little more fuel.'],
  alternator_pulley: ['Think of a small wheel on a skateboard next to a big bike wheel. The small one must spin much faster.', 'It is small so that the alternator spins fast.', () => 'The belt runs over a big wheel and then a small one. The small one has to turn about two and a half times for each turn of the big one. So the alternator makes enough electricity even when the car stands at a red light.'],
  belt_tensioner: ['Think of tightening your belt so that your trousers stay up.', 'A spring presses a small wheel on the belt and keeps it tight.', () => 'Wrap a rope once round a pole and you can hold a strong pull with one hand. The more it wraps, the better it grips. A belt is the same. So it should touch as much of each wheel as possible.'],
  drive_belt: ['Think of the belt in an old sewing machine.', 'One long belt takes power from the engine to the water pump and the alternator.', () => 'One side of the belt is pulled tight and the other side is looser. The difference between them does the work. If the belt is too loose, it slips and squeals.'],
  plug_tube: ['Think of a chimney through a room full of oil.', 'It keeps a dry path down to the spark plug.'],
  spark_plug: ['Think of a tiny flash of lightning.', 'A spark jumps across a small gap and lights the fuel. It does this again and again, in each cylinder.', () => `Even a fast fire takes time. This one needs about ${n2((S.burn / 24000) * 1000)} thousandths of a second. So the spark comes a bit early, before the piston reaches the top. Then the strongest push comes just as the piston starts to go down.`],
  valve_cover_gasket: ['Think of the rubber edge of a fridge door.', 'It seals the cover so that the oil stays in.'],
  valve_cover: ['Think of the hat on top of the engine.', 'It covers the camshafts and keeps the oil from splashing out.'],
  valve_cover_bolt: ['Think of closing a lid on something soft.', 'It needs only a gentle turn. Too tight and the rubber seal splits.'],
  ignition_coil: ['Think of a small wave that is squeezed into a tall, thin one.', 'It takes 12 volts from the battery and turns them into many thousands. Only then can the spark jump.', () => 'Pull back a slingshot slowly, then let go. All your effort comes out in one moment. The coil fills up with energy in the same way. Then the current is cut, and everything goes into one spark. The energy is tiny, but it comes very fast.'],
  oil_cap: ['Think of the cap on a water bottle.', 'You open it to pour in fresh oil.'],
  intake_gasket: ['Think of a paper ring that seals a jar.', 'It stops extra air from sneaking in. Too much air would upset the mix of air and fuel.'],
  intake_manifold: ['Think of one big straw that splits into four.', 'It shares the air fairly between the four cylinders.', () => `An engine is really an air pump. At top speed this one breathes in ${n2(air / 1.18 * 1000)} litres of air every second. You breathe about half a litre at a time. More air means that more fuel can burn, and so more power.`],
  intake_bolt: ['Think of the screws that hold a drain pipe to a wall.', 'They press the manifold onto the engine so that no air leaks in.'],
  throttle_body: ['Pinch a straw while you drink. Less comes through.', 'A round flap opens when the driver presses the pedal. So the pedal lets in more air, and the computer adds the fuel.', () => 'With the pedal only half pressed, the flap blocks part of the way. The engine must suck hard, like you with a pinched straw. That wastes some energy. It is one reason why cars use more fuel for each kilometre in slow traffic.'],
  injector: ['Think of a perfume bottle that sprays a very fine mist.', 'It opens for a few thousandths of a second and sprays fuel. Fine drops burn better than big ones.', () => `Fire needs the right mix. For each gram of petrol the engine needs almost 15 grams of air. One spray is about ${n2(S.mFuel * 1e6)} thousandths of a gram, only a little more than a grain of rice weighs.`],
  fuel_rail: ['Think of a water pipe with four taps.', 'It holds fuel under pressure for all four injectors.', () => `At full power the engine drinks about ${n2((F.fuelRate / 745) * 3.6e6)} litres an hour. That would empty a normal tank in little more than an hour. In normal driving it needs only a small part of that.`],
  exhaust_gasket: ['Think of an oven door seal, but for much more heat.', 'It keeps the hot gas in the pipe. The gas can reach 900 °C.'],
  exhaust_manifold: ['Think of four small streams that join into one river.', 'It collects the burnt gas from the four cylinders. A puff from one helps to pull the next one out.', () => 'Hot air needs more room. That is why a hot-air balloon fills up. The exhaust gas takes up almost four times as much room as the cold air that went in. So the pipes must be wide.'],
  exhaust_nut: ['Think of a zip that must still open after years in the rain.', 'Heat makes metal stick together. A thin copper coat stops that, so you can still undo the nut later.'],
  oxygen_sensor: ['Think of a cook who tastes the soup and adds a bit of salt.', 'It "tastes" the exhaust. Is there oxygen left? Then the computer gives a little more fuel. None left? Then a little less.', () => 'When everything fits, all the fuel and all the oxygen are used up. Nothing is left over. Then the cleaner in the exhaust pipe works best, and the car makes less dirty air.'],
  rear_seal: ['Think of the rubber ring round a washing machine door.', 'It keeps oil away from the clutch. An oily clutch would slip.'],
  flywheel: ['Think of a heavy merry-go-round. It is hard to start, but then it keeps on turning.', 'The engine gives kicks, not a steady push. This heavy wheel keeps turning between the kicks and makes the ride smooth.', () => 'A heavy, spinning wheel stores energy. Each kick puts a little in, and between the kicks the wheel gives it back. Without it, the engine would jerk and stop when it runs slowly.'],
  flywheel_bolt: ['Think of the bolts on a car wheel. You tighten them in a star.', 'They fix the flywheel to the crankshaft.'],
  clutch_disc: ['Press your two hands together and turn one. The other turns with it. Hold them loosely and it slips.', 'This disc is pressed on the flywheel. Then the engine turns the gearbox. When you press the pedal, it lets go.', () => 'How well it grips depends on three things: how hard it is pressed, how rough it is, and how wide it is. This one can hold more than the engine can give. So it does not slip.'],
  pressure_plate: ['Think of a strong hand that squeezes a sandwich.', 'Its springs press the disc against the flywheel. The clutch pedal takes the squeeze away.', () => 'It presses with the weight of about 600 kilograms, but over a wide ring. So each small spot feels only a gentle push. That way the disc wears down slowly and can last for many years.'],
  pressure_plate_bolt: ['Think of the lid of a paint tin. You press it down a bit at a time, all the way round.', 'They hold the pressure plate. Tighten them bit by bit, or the plate will bend.'],
  starter: ['Think of a push that gets a swing going.', 'An engine cannot start from standing still. This electric motor spins it until the fuel begins to burn.', () => 'The motor is small, but its gear is tiny and the flywheel is huge. So it must turn 13 times to turn the engine once. In return it twists 13 times as hard. It is like using the easiest gear on a bike.'],
  thermostat_housing: ['Think of a window that opens by itself when the room gets warm.', 'While the engine is cold, it keeps the water inside. When it is warm, it opens and lets the water go to the radiator.', () => 'Only about a third of the energy in the fuel moves the car. The rest is heat, and it has to go somewhere. Part leaves with the exhaust and part with the water. Too cold is bad and too hot is bad, so this part keeps the balance.'],
  knock_sensor: ['Think of a doctor who listens to your chest.', 'Sometimes the fuel burns at the wrong moment and makes a hard knock. This sensor hears it, and the computer then lights the spark a bit later.', () => 'Hit a glass and it rings with its own note. The gas in the cylinder also has its own note. For a cylinder this wide it is a high one, about 6,500 swings a second. The sensor listens for just that note.'],
  oil_pressure_switch: ['Think of a smoke alarm for oil.', 'If the oil pressure gets too low, it turns on a red light. Then stop the engine at once.'],
  oil_filter: ['Think of a coffee filter.', 'The oil goes through paper, and the dirt stays behind.'],
  dipstick: ['Think of putting a stick into a puddle to see how deep it is.', 'You pull it out, wipe it, put it back and pull it out again. The oil mark shows if there is enough.'],
};

// Every bolt follows the same idea, so its engineering text is written once, with its own numbers.
const bolted = (type) => { const d = BOLTS[type]; return `Tightening ${type === 'exhaust_nut' ? 'a nut' : 'a bolt'} stretches the metal a tiny bit, like a very stiff rubber band. It wants to shrink back, and that squeezes the parts together. This one squeezes with the weight of ${heavy(preload(INFO[type].tq, d / 1000))}, although it is only ${d} mm thick. Most of your effort is lost to rubbing. Only about a tenth of it stretches the metal. Too loose and it shakes free. Too tight and it breaks. That is why the gauge shows when to stop.`; };
const memo = new Map();
/** The easy text for a part type. */
export function easy(type) { if (!memo.has(type)) { const [like, how, more] = PART[type]; memo.set(type, { like, how, more: more?.() ?? (BOLTS[type] ? bolted(type) : '') }); } return memo.get(type); }
export const easyHtml = (type) => { const e = easy(type); return `<p class="like">${e.like}</p><p>${e.how}</p>${e.more ? `<h4>The engineering, made easy</h4><p>${e.more}</p>` : ''}`; };

// Analysis topics, with the numbers of the engine as it is set now.
const TOPIC = {
  motion: (R) => ({
    lead: 'A piston goes up and down. The crankshaft turns that into going round.',
    bits: [
      ['How fast is it?', `The engine now turns ${n2(R.p.rpm / 60)} times a second. In each turn the piston goes down once and up once. Its fastest moment is ${n2(top(R.c.v))} metres a second, or ${n2(top(R.c.v) * 3.6)} km an hour.`],
      ['Is it always that fast?', 'No. Think of a swing. It stops for a moment at each end and is fastest near the middle. The piston does the same.'],
      ['What does stopping feel like?', `In a fast lift you feel heavy or light for a moment. The piston feels that too, but much more. Right now it is pushed as if it were ${n2(top(R.c.a) / G)} times as heavy.`],
      ['Why not run even faster?', 'Turn twice as fast and the pull becomes four times as big. At some speed the rod would break. So every engine has a red line.'],
    ],
    go: 'Stop the engine and drag along a graph in the full version. Watch the piston and find the place where it is fastest.',
    words: [['Stroke', 'One trip of the piston, up or down.'], ['Crank angle', 'How far the shaft has turned.'], ['Acceleration', 'How quickly the speed changes.']],
  }),
  pressure: (R) => ({
    lead: 'The engine squeezes air and fuel, lights them, and lets the hot gas push the piston.',
    bits: [
      ['What are the four steps?', 'Suck: the piston goes down and pulls in air and fuel. Squeeze: it goes up and packs them tightly. Bang: the spark lights them and the piston is pushed down. Blow: it goes up again and pushes the smoke out.'],
      ['How big is the push?', `The pressure climbs to ${n2(R.peak.P / 1e5)} bar. A car tyre has about 2.5 bar.`],
      ['How hot is it?', `For a moment the gas reaches about ${n2(R.Tmax - 273)} °C. The metal does not melt, because the heat lasts only a moment and water cools the walls.`],
      ['Why squeeze first?', 'Jump on a trampoline. The farther you push it down, the higher you fly. Gas that is squeezed more pushes back harder when it burns. But squeeze too much and it lights by itself at the wrong time.'],
    ],
    go: 'Close the end of a bicycle pump with your thumb and push. Feel how the air pushes back, and how the pump gets warm.',
    words: [['Pressure', 'How hard a gas pushes on each bit of a wall.'], ['Compression', 'Squeezing into a smaller space.'], ['Cycle', 'All four steps together. They take two turns.']],
  }),
  forces: (R) => ({
    lead: 'Two things push and pull the piston: the hot gas, and the piston\'s own weight in motion.',
    bits: [
      ['The gas pushes', `At its strongest the gas pushes with the weight of ${heavy(top(R.c.gas))}.`],
      ['The piston does not want to stop', `When a bus brakes, you fall forwards. The piston wants to keep going too. The rod has to pull it back, right now with up to the weight of ${heavy(top(R.c.inertia))}.`],
      ['Why does it rub on one side?', 'Push a broom that leans to one side. It presses sideways as well as forwards. The rod leans too, so it presses the piston against the wall. That makes rubbing and wear.'],
      ['How does it turn the shaft?', 'It is like a spanner. A longer spanner turns a nut more easily. When the crank stands to the side, the push has a long lever. At the very top it has none.'],
    ],
    go: 'Open a door by pushing near the handle, then near the hinge. Near the hinge it is much harder. That is what a short lever feels like.',
    words: [['Force', 'A push or a pull.'], ['Inertia', 'Things in motion want to keep moving.'], ['Torque', 'A twisting push.']],
  }),
  balance: (R) => ({
    lead: 'Heavy pistons fly up and down. If they are not balanced, the whole car shakes.',
    bits: [
      ['How do four pistons help?', 'Two go up while two go down. It is like two children of the same weight on a see-saw. The big shakes cancel each other out.'],
      ['Is it perfect then?', 'Not quite. The rods lean, and that makes the pistons move a little faster at the top than at the bottom. So the two sides do not match exactly. A small shake is left.'],
      ['What does it feel like?', `The rest shakes ${n2(R.p.rpm / 30)} times a second at this speed. That is the buzz you can feel in the seat of many small cars.`],
      ['Can you stop it?', 'Yes. Some engines have two extra shafts with weights. They spin twice as fast and shake the other way. Two shakes in opposite directions cancel out. Soft rubber mounts help as well.'],
    ],
    go: 'Stand still and swing one arm quickly up and down. Your body wobbles. Now swing both arms in opposite directions. Most of the wobble is gone.',
    words: [['Balance', 'Pushes that cancel each other out.'], ['Vibration', 'Quick shaking.'], ['Balance shaft', 'A spinning weight that stops shaking.']],
  }),
  power: (R) => ({
    lead: 'Torque is how hard the engine twists. Power is how hard and how fast, both together.',
    bits: [
      ['What is the difference?', 'On a bike, torque is how hard you press the pedals. Power also counts how quickly you pedal. Press hard but slowly, or gently but quickly, and you may go just as fast.'],
      ['How much is it now?', R.power > 0 ? `The engine gives ${n2(R.power / 1000)} kilowatts. A person on a bike manages about 0.1. So it works like ${n2(R.power / 100)} cyclists.` : 'With the throttle this far closed the engine only turns itself. Nothing is left to move the car.'],
      ['Where does the fuel go?', R.etaB > 0 ? `Only about ${n2(R.etaB * 100)} % of its energy becomes useful work. Most of the rest leaves as heat, through the exhaust and the radiator. That is a pity, but every engine that burns fuel has this problem.` : 'Right now all of it becomes heat. The engine only works against its own rubbing.'],
      ['Why does it get weaker at very high speed?', 'It runs out of breath. The valves are open for such a short time that the cylinders do not fill up. Also, everything rubs more when it moves faster.'],
    ],
    go: 'Move the speed slider slowly from low to high. Watch torque and power. Which one stops growing first?',
    words: [['Torque', 'A twisting push.'], ['Power', 'How much work is done each second.'], ['Efficiency', 'The part of the energy that is really used.']],
  }),
};
export const easyLesson = (id, R) => TOPIC[id](R);
export const easyLessonHtml = (id, R) => { const e = easyLesson(id, R); return `<p class="lead">${e.lead}</p>${e.bits.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}<section><h3>Try this</h3><p>${e.go}</p></section><h3>Hard words</h3><dl>${e.words.map(([w, m]) => `<dt>${w}</dt><dd>${m}</dd>`).join('')}</dl>`; };
