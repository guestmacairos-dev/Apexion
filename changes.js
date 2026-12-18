// Formula Corsaro: what's new. After an update, the first time the menu shows up you get a card listing what changed since
// the version you last played (kept in your settings, so it works in the Mac app and on the website).
// To add a version: put it at the top of the list and bump GP.VERSION (and VERSION in bugs.js).
(() => {
  GP.VERSION = "60";
  const CHANGES = [
    { v: "60", items: [
      "Damage you can see, like F1 25: a damaged front wing bends and its outer end hangs down (scraping sparks at speed), then snaps off. A bigger hit takes the rest of that side too.",
      "Hit the wall hard on a corner and the wheel can be torn off. It stays tied on by its tether and flails beside the car, the car drops onto that corner and scrapes along, and the terminal damage menu comes up once you've seen it.",
      "Full damage: from about 105 km/h into the wall on a corner. Reduced damage (the default): only in the really big crashes. Straight-on hits take the front wing, not a wheel.",
      "Crashed rival cars often have a wheel hanging off on its tether too.",
    ] },
    { v: "59", items: [
      "F2 and F3 cars now match photos of the real F2 car better: a tall rear wing whose flaps curve down into big rounded endplates, on a single central pylon, with the DRS flap on top.",
      "F2 and F3 wheels are silver 10-spoke rims like the real cars, instead of the F1 wheel covers.",
      "The F3 shark fin is now in the car's main colour.",
    ] },
    { v: "58", items: [
      "Better-looking F2 and F3 cars: they're now built from the same detailed model as the F1 car, sized to the real cars (the F2 about 5.2 m long, the F3 shorter, narrower and lower) instead of the simple shapes they had before.",
      "The F3 car has its shark fin along the engine cover, in the team's second colour.",
    ] },
    { v: "57", items: [
      "New: the World Endurance Championship! Hypercar and LMGT3 are in Free roam (pick them at the top of the Car panel) and in Driver career (New game › Driver career › where does your career start).",
      "The real 2026 WEC entry list: 17 Hypercars (Toyota, Ferrari, Cadillac, BMW, Alpine, Peugeot, Aston Martin, Genesis) and 18 LMGT3 cars (McLaren, Ferrari, Aston Martin, BMW, Corvette, Mercedes, Ford, Lexus, Porsche), each with its real car number and driver crew.",
      "Two new cars of our own design: a long-tail endurance prototype with a shark fin and full-width light bars, and a GT coupe with wide arches and a big rear wing. They're original shapes in team colours, not copies of the real cars. No DRS or F1 overtake mode; Hypercars keep their hybrid boost.",
      "Multi-class racing: Hypercar races have a dozen GT3s as traffic to get past, and LMGT3 races have Hypercars coming through. The timing tower and your result show your class only, like WEC TV. GT3s lap about 10% slower than Hypercars.",
      "WEC career: practice, qualifying and a long race each weekend, with the real event names (6 Hours of Imola, Lone Star Le Mans, Qatar 1812 km, 8 Hours of Bahrain…) and points: 25-18-15… plus 1 for pole, and 1.5x points at Bahrain. A good LMGT3 season gets Hypercar offers, and a strong F2 season can bring a Hypercar factory offer as well as F1.",
      "Not in yet: Le Mans and Fuji. We don't have a free-to-use map of those two circuits yet, so those rounds are left out of the calendar for now. They'll be added when we do.",
    ] },
    { v: "56", items: [
      "New: start your driver career in Formula 3 or Formula 2! New game › Driver career › choose where your career starts. Create your driver and pick a seat on the real 2026 grid.",
      "Real 2026 calendars: 9 rounds of F3, 14 of F2. Every weekend has practice, qualifying, a sprint race (the top 10 from qualifying reversed) and a feature race, with the real points: 25-18-15… in the feature, 10-8-6… in the sprint, plus 2 for pole and 1 for fastest lap.",
      "You drive the F3 or F2 car. F3 races have no pit stops; F2 feature races have one.",
      "Move up the ladder: finish top 8 in F3 for an F2 seat (top 3 for a front-running one). Finish top 3 in F2 for an F1 seat, then your F1 career carries on with your driver.",
      "Your junior seasons and titles stay on your career page, even in F1. F2/F3 milestones are their own, so your first Grand Prix win is still to come.",
    ] },
    { v: "55", items: [
      "New: Formula 2 and Formula 3! In Free roam, pick F1, F2 or F3 at the top of the Car panel. The real 2026 F2 and F3 drivers and teams are all there.",
      "F2 and F3 have their own cars: F3 is the smaller car with the high nose and shark fin, F2 is shaped like a mini 2022 F1 car. Both have the halo.",
      "They drive like the real thing: F2 laps are about 9% slower than F1, F3 about 18% slower, with DRS and no battery boost.",
      "This is phase 1 of the new series. Next: an F3 and F2 career ladder up to F1, then Hypercar, GT3, IndyCar and Formula E.",
      "Formula Corsaro is on computers only for now: phones and iPads show a message instead of the game. Saves and accounts are safe.",
    ] },
    { v: "54", items: [
      "Fixed (bug report): at Monaco the main grandstand was built across the road at the last corner, so you drove into a giant blue wall. Main grandstands now have to fit beside the track (also tidier at Zandvoort and Shanghai).",
      "Fixed (bug report): at Monaco on Ultra, if your car faced the hillside (after a spin, or stopped on the formation lap) the camera climbed onto the hill and you couldn't see your car. The camera now comes in closer instead, like the racing games.",
      "Steep hillsides and banks are now rock and scrub instead of plain pavement or lawn.",
    ] },
    { v: "53", items: [
      "Crashes are a real hazard now. Sometimes a crashed car is left stranded ON the track, often just after a corner. You'll get double yellows but won't see it until you're there. Hit it and it hurts.",
      "Marshals run out in orange overalls, push the crashed car off the track, and a crane lifts it over the barrier. AI drivers steer round wrecks.",
      "Race control now takes a few seconds to decide on a Safety Car or VSC, and a car that limps into the run-off is sometimes cleared under local yellows only.",
      "Look back (B) is now from the engine cover over your rear wing, like the F1 games, instead of showing your whole car.",
      "The front corners steer properly: the brake ducts turn with the wheels and you can see the track rods move as you steer.",
      "Much more team radio: rival drivers and their engineers talk about battles, overtakes, mistakes, tyres, pit stops, the Safety Car and the last lap.",
      "Your radio (Q) has a second page (press 9): who's behind me, what's the plan, should I push, track limits, he's blocking me, car feedback and thanking the team.",
    ] },
    { v: "52", items: [
      "Fixed: under the Safety Car or VSC, if another car passed you and you took your place back, you were wrongly told to give it back. Now a car that passes you under yellow owes you that place. You only have to hand back places you gained from cars that never passed you, and passing a car in the pits never counts.",
      "Fixed: driver name tags got stuck on screen after you passed cars, so old labels piled up (often three at once). Tags now disappear properly.",
    ] },
    { v: "51", items: [
      "F1 lighting rebuilt: the sun now really shines from the sky (it was stuck near the horizon), so the track, grass and cars are properly lit with real shadows.",
      "New blue sky with a sun glow, and the cars and track reflect it. Dusk and wet races get their own skies.",
      "Speed blur only at the edges of the screen now, so your car and the road ahead stay sharp at full speed.",
      "Fixed: on straights the rear wing flew up into the sky when Straight Mode opened it. It now opens in place.",
      "New Cockpit view: you sit low behind the halo with a big F1 steering wheel in front of you. The wheel IS your HUD: position, lap, gap, gear, battery and rev rings, mode and tyre. When you switch to it, the dials shrink down into the wheel and its screen boots up.",
      "Your gloved hands turn the wheel, flick the paddles on every gear change and shake over bumps and kerbs. The halo is now black carbon like the real cars.",
      "TV cameras no longer film through the catch fence, and the backs of the ad boards are plain instead of showing backwards writing.",
      "Trees look green and leafy in the sun instead of going dark underneath.",
    ] },
    { v: "50", items: [
      "Football substitutions: pause the match to bring players on (5 per team). Your change happens at the next break in play, and the sub comes on fresh. The AI subs tired players and throws on an attacker when chasing a game.",
      "Football fatigue: players tire over the match. Tired players are slower, turn slower, pass worse and react later, so subs matter.",
      "Football tactical identities: AI clubs play their own way: possession, high press, counter-attack, direct or wide. It's shown on the pre-match card.",
      "Football walk-out: the teams walk out together under the lights with camera flashes before kick-off. Space or tap skips it, and you can turn it off in Settings.",
      "F1 driver personalities: aggressive, defensive, tyre whisperer, consistent, one-lap specialist or racer. They really change how each AI driver races, and your engineer warns you about who's around you.",
      "Challenges: 7 optional scenarios for F1 and football (charge from the back, rain master, Monaco hot lap, comeback, giant-killer…), with bronze, silver and gold medals and your best results. Find them on the quick race and Kick-off screens.",
      "F1: driver name tags over the cars just ahead (setting), and bigger glowing start lights.",
    ] },
    { v: "49", items: [
      "Team radio: your engineer now tells you when the tyres reach half life and when they go past the cliff, whether you're catching the car ahead or losing ground, and when your rival is right there. Never more than one of these every 30 seconds.",
      "Different start lines depending on where you start, and more ways to celebrate a fastest lap.",
      "Rival cars move like real cars: they dive under braking, squat on the power and roll through corners.",
      "AI drivers differ: quicker drivers make fewer mistakes and defend more, slower ones make more mistakes. The overall amount stays the same.",
      "After qualifying, a broadcast card shows the front row and your grid slot. Tap or press Space to carry on.",
      "F1 season review: your season in numbers (points, wins, podiums, poles, average grid and finish, places gained, retirements) and your record against your teammate.",
      "Football: players' running animation keeps up with sprints, so no more sliding feet.",
      "Football: passes are less accurate under pressure, at full speed and for through balls, like in a real match.",
      "Football: keepers can now spill a hard shot, so watch for the rebound.",
      "Football: AI teams have a style. Stronger sides play on the front foot, weaker ones sit in a low block. It's shown on the pre-match card.",
      "Football squad page: an assists column, and ▲▼ next to each player's rating showing how much he developed over the summer.",
      "Medium graphics are lighter: trackside scenery and footballers no longer cast real-time shadows on Medium (footballers get a soft shadow instead). New phones and tablets now start on Medium.",
      "Updates arrive straight away: the website now tells your browser to fetch new files after an update.",
    ] },
    { v: "48", items: [
      "Graphics: four real quality levels. Ultra, High, Medium (new: realistic light, lighter shadows, no bloom or speed blur, made for tablets and older laptops) and Low (the classic look). Your old setting carries over.",
      "Richer race colours in daylight, and a 'Building the circuit' card instead of a frozen screen while a race loads.",
      "Race intro: a TV-style opener on the grid with the circuit, the starting grid (the camera visits the pole-sitter) and your race. Start the race to skip it, or turn it off in Settings.",
      "Timing: your last and best lap under the lap counter, a purple FASTEST LAP banner for whoever sets it, and a ▲ flash when you gain a place.",
      "The crowd roars at lights out and for your fastest lap; changing camera has a quick TV-style cut.",
      "Car character: chassis now means grip in slow corners and aero means grip in fast ones. High-aero cars are quicker at Silverstone and Suzuka, strong-chassis cars at Monaco. Your team page says what your car is good at.",
      "Rain spray now appears whenever the track gets wet, including when the weather changes mid-race.",
      "Football: a formation graphic on the pre-match card, a celebration camera after goals, and comparison bars in the match facts.",
      "Football keepers react like real keepers: better keepers react faster, and they rush out to close down a one-on-one.",
      "Football AI changes tactics: a team chasing the game late on pushes forward, a team protecting a lead sits deeper (and the commentary says so).",
      "Phones: no keyboard list on touch screens, a tidier pre-race card, and 'Tap to start'.",
      "Smoother HUD again: even fewer screen updates every frame.",
    ] },
    { v: "47", items: [
      "Cloud saves are safer: a save is uploaded in full before it replaces the old one, and if the upload breaks halfway the game loads your previous cloud save instead of a broken one.",
      "Switching tabs or apps mid-race no longer leaves the throttle or steering stuck on: the race (or match) pauses and the sound goes quiet until you come back.",
      "Small phones and tablets: the minimap, tyre readout and dash no longer sit under the touch controls.",
      "AI pit strategy: every car has its own plan. Some stop early, some stretch their tyres, they take cheap stops under the safety car, and they react when the car ahead pits (they'll try to cover your undercut too).",
      "Race results now show your strategy: each tyre stint, and what it cost you (tyres past the 70% grip cliff, or an extra stop).",
      "Adaptive AI on Normal was measured and retuned: the slowest drivers now finish mid-pack instead of near the front, so it stays a race.",
      "F1 career milestones: first points, first podium, first win, 50 starts and more, in your news and on your profile page.",
      "Football: new Training focus on the Squad page (Fitness, Attacking, Defending, Youth, Rest). Each has a real trade-off for form, morale, injuries or young players' growth.",
      "Football: a proper season review at the end of each season, with your record, the board's target, your manager reputation, finances and the best players. Job offers after a sacking depend on your reputation.",
      "Kick-off waits until the 3D players have loaded (the button says so) instead of starting with players missing.",
      "Volume sliders in Settings: overall, race sound, match crowd and the engineer's voice, separately.",
      "Settings › Motion: Reduced turns off menu animations and camera shake (it follows your device's setting unless you pick one).",
      "If something goes wrong, the game now says so once (and that your saves are safe) instead of failing silently.",
      "Smoother HUD: the race and match overlays only update what actually changed, which is much less work every frame.",
      "Fixed: opening Saves or Announcements could be swapped for the Settings window.",
    ] },
    { v: "45", items: [
      "Saves have their own tile on the home menu (key 5): every F1 and football save in one place, with Continue and Delete.",
      "Announcements now pop up like What's new, once, on the menu (never during a race or a match). The old bar along the bottom covered your saves; that's gone. See it again in Settings › 📣 Announcement.",
    ] },
    { v: "44", items: [
      "Easier driving: a new Handling setting. Easy (the default on Easy and Normal) gives more grip and stronger brakes, squeezes the throttle in smoothly on the keyboard so you don't spin up the wheels, and grass and kerbs barely slow you.",
      "New Steering assist: stability control catches slides and the back of the car stays planted. On by default for Easy and Normal.",
      "Braking assist now also helps on Normal (Low): it only steps in when you arrive at a corner much too fast.",
      "AI that adapts to you: the game learns your pace as you drive (and remembers it) and slows the field to race with you, so you're not stuck at the back. It never makes them faster than the level you picked. On by default for Easy and Normal; your qualifying is judged against your own pace too.",
      "Assists in the pause menu: change handling, steering, braking, ABS, traction control, racing line and adaptive AI mid-race, or pick Easiest / Some help / No help. Changes work straight away.",
      "New racing line, like F1 25: a row of slim dashes on the road instead of a stripe.",
      "The racing line is live: every dash ahead is worked out from where your speed is taking you. Red where you need to brake, amber to lift and at the apex, green to get on the throttle. Brake early and the red disappears in front of you; arrive too fast and it starts sooner.",
      "New HUD, F1 25 style: a compact timing tower with the CORSARO header, the lap count and surnames; your position and current lap time top right with sector bars; round dials for battery, gear (with a rev ring) and speed. Settings › HUD style switches back to Classic.",
      "Pit stops filmed like the TV: your arrival from the pit wall, a push-in, the overhead shot straight down on the box, a close-up on a wheel during long stops, and a low shot as you're released.",
      "The jacks lift the car properly now, and it drops back onto the ground at the end of the stop. The pit clock shows the tyre change (old compound to new).",
    ] },
    { v: "43", items: [
      "Saves fixed: having an F1 career and a football career at the same time no longer wipes one of them. Football saves were too big for the browser's storage, so saves are now packed about 8x smaller.",
      "New 'All saves' screen: on the home page, Your saves › See all lists every F1 and football save (filter by game) so you can carry on from any of them.",
      "Saves that had dropped off the list but were still stored in the browser are found and put back automatically.",
      "Signing in with Google now merges the saves in your account with the ones in this browser, instead of replacing them. Deleted saves stay deleted.",
      "Race starts fixed: the AI cars no longer launch faster than you off the grid. They now accelerate the same way your car does.",
    ] },
    { v: "42", items: [
      "Football animations: players wind up and follow through on shots and passes, lean back for lofted balls, jump for headers, lunge into tackles, go to ground on slide tackles and hit the deck when they're fouled.",
      "Keepers set themselves when a shot's coming, dive at full stretch, and hold the ball in their hands. Players look at the ball.",
      "Celebrations: the scorer does the aeroplane, a knee slide, a fist pump or points to the sky, and his team-mates join in.",
      "Smarter attacking: forwards time runs in behind the defence (and stay onside), midfielders show for the ball, and defenders track the runners. Through balls pick out players making runs.",
      "New chip shot: U on the keyboard, or LB + B on a controller.",
      "Set pieces: an aim arrow shows where your free kick, corner or throw is going, and direct free kicks get a target on the goal.",
      "A referee and two assistants (with flags) on the pitch, running with play and the offside line.",
      "Goal replays from three angles: wide, reverse angle and close-up.",
    ] },
    { v: "41", items: [
      "Football movement rebuilt: players now have real momentum. They take a moment to get up to speed, plant and brake to change direction, and take wider turns the faster they run (wider still with the ball).",
      "Real dribbling: the ball isn't glued to your boot any more. Walk and it stays close; sprint and you knock it a couple of yards ahead and run onto it, so a defender can nick a big touch off you.",
      "First touch matters: a fizzed pass can bounce off a lesser player.",
      "Ball flight: air drag slows long balls and shots, driven shots dip, lofted passes float on backspin, finesse shots still curl and the odd long-range thunderbolt knuckles.",
      "Players lean into turns, lean forward when they accelerate and tap the ball as they dribble.",
    ] },
    { v: "40", items: [
      "Announcements: news from the game's owner now shows in a bar at the bottom of the screen (never during a race or match) and on the home screen.",
    ] },
    { v: "39", items: [
      "New: Kick-off. Football's free play mode, right on the main menu. Pick any two clubs from 18 leagues, choose who you control, the formation, kits, match length, difficulty and floodlights, and play straight away.",
      "Kick-off keeps your record, and after the whistle you can rematch, swap sides or pick new teams. It never touches your career saves.",
      "Sign-in, online saves and leaderboards are back on the website.",
    ] },
    { v: "38", items: [
      "Football's biggest update: a new Player cam follows right behind your player, looking up the pitch. Press C to switch between Player, Broadcast and End-to-end cams.",
      "Real players on the website too: proper running, kicking and diving players instead of blocky figures.",
      "Better controls: hold pass for a harder, longer ball (through balls and crosses too), snappier movement, smarter auto-switching, and a button guide in the corner that changes when you attack or defend (keyboard or controller).",
      "Phones and iPads can play football now: a thumbstick plus Pass, Shoot, Through, Cross, Sprint and Switch buttons.",
      "Fans: home fans in your colours, the away end in theirs, waving flags, a big banner, and crowd sound that builds as attacks get close, roars for goals, goes 'ooh' at near misses, whistles the other team's fouls and starts chants.",
      "A new TV-style scoreboard themed by league, added-time boards, goal and red-card captions, and a line-up card before kick-off.",
      "Contracts: talk terms with a player's agent (wage, years, squad role, signing-on fee and release clause). Agents push back, lose patience and walk away. Clubs counter your bids, you can pay release clauses, and rival clubs can trigger yours. A new Contracts page shows every deal.",
    ] },
    { v: "37", items: [
      "HQ and house controls fixed: A and D were the wrong way round. W, A, S and D now go forward, left, back and right from where the camera looks.",
      "The HQ rebuilt to look real: polished stone floors, a glass front with the sky, car park and trees outside, sunlight coming in, soft shadows and glowing ceiling lights.",
      "New in the HQ: proper sofas, office chairs, a walnut meeting table with pendant lights, a curved wall of screens round the simulator, bookcases, plants, and real cars on stands in the factory.",
      "Your house rebuilt: oak floors, a walnut TV wall, a kitchen with a marble island, a proper bed and wardrobe, a dining table, a garden with a deck and trees, and the street out the front.",
      "The camera no longer bumps in close when you walk past low furniture.",
    ] },
    { v: "36", items: [
      "Apexion is now Formula Corsaro: new name, new logo, new icon. Your saves come with you.",
      "A welcome tour for new players (and anyone who wants a refresher: Settings › Welcome tour).",
      "Phones and iPads: a tab bar along the bottom, touch controls for driving and a thumb stick in the HQ and your house.",
      "Add it to your home screen (Share › Add to Home Screen on iPhone/iPad) and it opens full screen like an app.",
    ] },
    { v: "35", items: [
      "Flags: yellow and double-yellow zones, blue flags, marshal light panels round the track, and penalties for passing under yellow.",
      "Red flags: everyone into the pit lane, then a standing restart from the grid.",
      "Safety Car and VSC happen more, and real crashes can bring them out. Your engineer offers a cheap pit stop.",
      "Team radio you can reply to: press 1, 2 or 3 (box or stay out, tyre calls, wet weather calls).",
      "HQ: a race engineer who briefs you on the next track. Plants, lighting and team colours on the walls.",
      "House upgrades: spend your pay on a big TV, a home sim rig, a gym, a supercar, a pool or a wall of wins.",
      "Online leaderboards for every track (website, signed in). Your best laps go up automatically.",
      "Sound: crowd noise, wheel guns in your pit stop, and each engine maker sounds a bit different.",
      "Controller and wheel test screen with a setup guide (Settings).",
      "Touch controls on phones and tablets.",
    ] },
    { v: "34", items: [
      "This \"What's new\" card. You can open it again any time from Settings.",
    ] },
    { v: "33", items: [
      "Team HQ and Your house (side menu): walk around as yourself with WASD, Shift to jog, E to use things.",
      "HQ: the car on show, trophy cabinet, meetings with the team principal, the simulator (practise the next track), the factory and your office.",
      "House: your trophy shelf, TV, your helmet, bed, and your road car in the garage.",
      "Your person: a proper figure with clothes, face and hair. Change your look from the HQ.",
      "Contracts page: offers with salary, years, status, bonuses and clauses. Negotiate, decline, or ask your manager to sound out a team.",
      "Physics: tow on the straights, dirty air in the corners, marbles off the racing line, bumpy street circuits.",
    ] },
    { v: "32", items: [
      "Live qualifying: Q1, Q2 and Q3 with a clock and the whole field on track. Go out when you like, timing tower with the drop zone.",
      "You drive out of the garage now, and get pushed back into it.",
      "Pit entry is always open in races: just turn in (P still tells the team and picks tyres).",
      "Pit lanes fixed on every track (Miami, Monaco, Shanghai and more).",
      "Team liveries laid out like the real cars.",
    ] },
    { v: "31", items: [
      "The break timer never interrupts a race any more.",
      "Steering wheel turns the right way.",
      "Ad boards no longer mirrored.",
      "One-shot qualifying.",
      "AI cars brake for the car ahead instead of ramming it.",
    ] },
    { v: "30", items: [
      "TV mode: no more cars driving through each other, smooth steering, no swerve at the start, less lag.",
      "AI cars can lose their front wing in a hard hit.",
      "Owner-only list of who's playing right now.",
    ] },
  ];
  GP.CHANGES = CHANGES;
  const num = v => +String(v || 0).replace(/[^\d.]/g, "") || 0;
  function card(since) {
    const list = CHANGES.filter(c => since == null || num(c.v) > num(since)).slice(0, 10); // v57: up to 6 updates, so someone who skipped a few sees everything they missed (the card scrolls)
    if (!list.length) return null;
    return `<div class="wn"><div class="wn-h"><span class="wn-tag">NEW</span><h2>Formula Corsaro v${GP.VERSION}</h2></div>
      ${list.map((c, i) => `<div class="wn-v">${list.length > 1 ? `<b>v${c.v}${i === 0 ? " · this update" : ""}</b>` : ""}<ul>${c.items.map(x => `<li>${GP.U.esc(x)}</li>`).join("")}</ul></div>`).join("")}
      <div class="row" style="justify-content:space-between;align-items:center;margin-top:14px"><button class="btn sm ghost" data-a="bug:open">🐞 Found a bug? Report it</button><button class="btn pri" data-a="wn:ok">Let's go</button></div></div>`;
  }
  GP.whatsNew = (all) => { const h = card(all ? null : (GP.settings().seenVer || null)); if (h) GP.modal(h); };
  GP.on("wn:ok", () => { GP.close(); });
  // once the menu is up (never over a race or a match), show what's new since the last version you played
  let tries = 0;
  (function check() {
    if (++tries > 120) return;
    const st = GP.settings && GP.settings(); if (!st || !document.querySelector(".home2") || document.getElementById("modal")) { setTimeout(check, 1000); return; }
    if (!st.introSeen) return; // the welcome tour covers it
    const seen = st.seenVer;
    st.seenVer = GP.VERSION; try { GP.saveSettings(); } catch (e) { }
    if (seen === GP.VERSION) return;
    const h = card(seen || "29"); if (h) GP.modal(h);
  })();
})();
