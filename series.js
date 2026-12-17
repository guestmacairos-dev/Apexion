// Formula Corsaro: other racing series (v55). Each series has its own car (look and how it drives), rules, teams and drivers.
// F1 itself stays in data_f1.js; this file adds the junior single-seaters first (F2 and F3, with the real 2026 grids from
// data_jr.js), and is where the other paddocks (Hypercar, GT3, IndyCar, Formula E) will plug in.
(function () {
  "use strict";
  // team colours: their usual livery colours (no logos). Car stats are near-equal: these are spec series, so the driver
  // makes most of the difference; the small spread follows how the teams have been running.
  const TEAMS = {
    "Invicta Racing": { col: "#c9a227", acc: "#111111", k: 3 }, "Hitech": { col: "#b8bec8", acc: "#1e1b4b", k: 2 },
    "Campos Racing": { col: "#db2777", acc: "#ffffff", k: 2 }, "DAMS Lucas Oil": { col: "#1d4ed8", acc: "#facc15", k: 1 },
    "MP Motorsport": { col: "#f97316", acc: "#111111", k: 2 }, "Prema Racing": { col: "#dc2626", acc: "#ffffff", k: 2 },
    "ART Grand Prix": { col: "#111827", acc: "#e5e7eb", k: 2 }, "Rodin Motorsport": { col: "#0f766e", acc: "#111111", k: 1 },
    "AIX Racing": { col: "#84cc16", acc: "#111111", k: 0 }, "Trident": { col: "#e5e7eb", acc: "#2563eb", k: 1 },
    "Van Amersfoort Racing": { col: "#7c3aed", acc: "#f97316", k: 0 }
  };
  // how each class drives compared with a current F1 car (used by the physics): top speed, acceleration, braking,
  // mechanical grip (slow corners) and downforce (fast corners). Tuned so lap times land where the real series do:
  // F2 about 8 to 10% slower than F1, F3 about 15 to 20% slower.
  const CLASS = {
    f2: { v: .93, acc: .8, br: .86, l0: .9, l1: .76 },
    f3: { v: .86, acc: .64, br: .78, l0: .82, l1: .62 },
    // endurance (v57): a Hypercar is about as quick in a straight line as an F1 car but much heavier, with far less downforce;
    // an LMGT3 car is slower again. Tuned to real 2025 pole times: about 16-23% (Hypercar) and 30-35% (GT3) slower than F1.
    hy: { v: .98, acc: .57, br: .72, l0: .77, l1: .6 },
    gt: { v: .9, acc: .45, br: .63, l0: .68, l1: .47 }
  };
  // ---------- the 2026 FIA WEC entry list (provisional v1, fia.com): every car, its make and the drivers named so far ----------
  const WEC = {
    hy: [[7, "Toyota Gazoo Racing", "Toyota GR010 Hybrid", ["Mike Conway", "GBR"], ["Kamui Kobayashi", "JPN"], ["Nyck de Vries", "NED"]],
      [8, "Toyota Gazoo Racing", "Toyota GR010 Hybrid", ["Sébastien Buemi", "SUI"], ["Brendon Hartley", "NZL"], ["Ryō Hirakawa", "JPN"]],
      [50, "Ferrari AF Corse", "Ferrari 499P", ["Antonio Fuoco", "ITA"], ["Miguel Molina", "ESP"], ["Nicklas Nielsen", "DEN"]],
      [51, "Ferrari AF Corse", "Ferrari 499P", ["Alessandro Pier Guidi", "ITA"], ["James Calado", "GBR"], ["Antonio Giovinazzi", "ITA"]],
      [83, "AF Corse", "Ferrari 499P", ["Yifei Ye", "CHN"]],
      [12, "Cadillac Hertz Team Jota", "Cadillac V-Series.R", ["Alex Lynn", "GBR"], ["Will Stevens", "GBR"], ["Norman Nato", "FRA"]],
      [38, "Cadillac Hertz Team Jota", "Cadillac V-Series.R", ["Earl Bamber", "NZL"], ["Sébastien Bourdais", "FRA"], ["Jack Aitken", "GBR"]],
      [15, "BMW M Team WRT", "BMW M Hybrid V8", ["Kevin Magnussen", "DEN"], ["Raffaele Marciello", "SUI"], ["Dries Vanthoor", "BEL"]],
      [20, "BMW M Team WRT", "BMW M Hybrid V8", ["Robin Frijns", "NED"], ["René Rast", "GER"], ["Sheldon van der Linde", "RSA"]],
      [35, "Alpine Endurance Team", "Alpine A424", ["António Félix da Costa", "POR"]],
      [36, "Alpine Endurance Team", "Alpine A424", ["Frédéric Makowiecki", "FRA"]],
      [93, "Peugeot TotalEnergies", "Peugeot 9X8", ["Paul di Resta", "GBR"]],
      [94, "Peugeot TotalEnergies", "Peugeot 9X8", ["Loïc Duval", "FRA"]],
      [7.1, "Aston Martin THOR Team", "Aston Martin Valkyrie", ["Harry Tincknell", "GBR"]],
      [9.1, "Aston Martin THOR Team", "Aston Martin Valkyrie", ["Alex Riberas", "ESP"]],
      [17, "Genesis Magma Racing", "Genesis GMR-001", ["André Lotterer", "GER"], ["Luis Felipe Derani", "BRA"], ["Mathys Jaubert", "FRA"]],
      [19, "Genesis Magma Racing", "Genesis GMR-001", ["Mathieu Jaminet", "FRA"], ["Paul-Loup Chatin", "FRA"], ["Daniel Juncadella", "ESP"]]],
    gt: [[10, "Garage 59", "McLaren 720S LMGT3 Evo", ["Antares Au", "HKG"], ["Thomas Fleming", "GBR"], ["Marvin Kirchhöfer", "GER"]],
      [58, "Garage 59", "McLaren 720S LMGT3 Evo", ["Alexander West", "SWE"], ["Finn Gehrsitz", "GER"], ["Benjamin Goethe", "GER"]],
      [21, "Vista AF Corse", "Ferrari 296 LMGT3 Evo", ["François Hériau", "FRA"], ["Simon Mann", "USA"], ["Alessio Rovera", "ITA"]],
      [54, "Vista AF Corse", "Ferrari 296 LMGT3 Evo", ["Thomas Flohr", "SUI"], ["Francesco Castellacci", "ITA"], ["Davide Rigon", "ITA"]],
      [23, "Heart of Racing Team", "Aston Martin Vantage AMR LMGT3", ["Gray Newell", "USA"]],
      [27, "Heart of Racing Team", "Aston Martin Vantage AMR LMGT3", ["Ian James", "USA"]],
      [32, "Team WRT", "BMW M4 LMGT3 Evo", ["Darren Leung", "GBR"]],
      [69, "Team WRT", "BMW M4 LMGT3 Evo", ["Anthony McIntosh", "USA"]],
      [33, "TF Sport", "Corvette Z06 LMGT3.R", ["Nicky Catsburg", "NED"]],
      [34, "Racing Team Turkey by TF", "Corvette Z06 LMGT3.R", ["Charlie Eastwood", "IRL"]],
      [61, "Iron Lynx", "Mercedes-AMG LMGT3", ["Martin Berry", "AUS"], ["Rui Andrade", "ANG"], ["Maxime Martin", "BEL"]],
      [79, "Iron Lynx", "Mercedes-AMG LMGT3", ["Johannes Zelger", "ITA"], ["Matteo Cressoni", "ITA"], ["Lin Hodenius", "NED"]],
      [77, "Proton Competition", "Ford Mustang LMGT3", ["Ben Tuck", "GBR"]],
      [88, "Proton Competition", "Ford Mustang LMGT3", ["Giammarco Levorato", "ITA"]],
      [78, "Akkodis ASP Team", "Lexus RC F LMGT3", ["Esteban Masson", "FRA"]],
      [87, "Akkodis ASP Team", "Lexus RC F LMGT3", ["José María López", "ARG"]],
      [91, "Manthey DK Engineering", "Porsche 911 GT3 R LMGT3", ["Ayhancan Güven", "TUR"]],
      [92, "The Bend Manthey", "Porsche 911 GT3 R LMGT3", ["Richard Lietz", "AUT"]]]
  };
  // livery colours by make (no logos), and how quick each make has been (BoP keeps them close)
  const MAKE = { Toyota: ["#e11d2a", "#111111", 2], Ferrari: ["#c8102e", "#facc15", 3], Cadillac: ["#1f2937", "#fbbf24", 2], BMW: ["#1e3a8a", "#e5e7eb", 1], Alpine: ["#1d4ed8", "#ec4899", 1],
    Peugeot: ["#18181b", "#a3e635", 0], Aston: ["#0b6b4f", "#c6f432", 0], Genesis: ["#111827", "#f97316", 0], McLaren: ["#f97316", "#111111", 1], Corvette: ["#facc15", "#111111", 2],
    Mercedes: ["#9ca3af", "#ef4444", 1], Ford: ["#1e40af", "#ffffff", 1], Lexus: ["#f8fafc", "#0ea5e9", 1], Porsche: ["#a3e635", "#facc15", 2] };
  const make = car => Object.keys(MAKE).find(k => car.startsWith(k)) || "BMW";
  const IOC = { GBR: "GB", JPN: "JP", NED: "NL", SUI: "CH", NZL: "NZ", ITA: "IT", ESP: "ES", DEN: "DK", CHN: "CN", FRA: "FR", BEL: "BE", GER: "DE", RSA: "ZA", POR: "PT", BRA: "BR",
    HKG: "HK", USA: "US", SWE: "SE", IRL: "IE", AUS: "AU", ANG: "AO", ARG: "AR", TUR: "TR", AUT: "AT", KOR: "KR" };
  const SERIES = {
    // cal: the real 2026 calendars (F2 replaced the cancelled Bahrain and Jeddah rounds with Miami and Montreal; F3 lost
    // Bahrain and was not given a replacement). Race lengths in km: sprint and feature. pts: feature and sprint points,
    // plus pole (feature grid) and fastest lap (if in the top 10). up: where a good season takes you next.
    f2: { id: "f2", name: "Formula 2", short: "F2", year: 2026, car: "f2", cls: "f2", drs: true, hybrid: false, laps: { sprint: 120, feature: 170 }, ic: "🏎️", stops: 1, up: "f1", start: 70,
      cal: ["melbourne", "miami", "montreal", "monaco", "catalunya", "spielberg", "silverstone", "spa-francorchamps", "hungaroring", "monza", "madring", "baku", "lusail", "yas-marina"],
      pts: { feature: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], sprint: [10, 8, 6, 5, 4, 3, 2, 1], pole: 2, fl: 1 },
      blurb: "The last step before F1: 11 teams, 22 drivers, DRS and one pit stop in the feature race." },
    f3: { id: "f3", name: "Formula 3", short: "F3", year: 2026, car: "f3", cls: "f3", drs: true, hybrid: false, laps: { sprint: 95, feature: 120 }, ic: "🏁", stops: 0, up: "f2", start: 64,
      cal: ["melbourne", "monaco", "catalunya", "spielberg", "silverstone", "spa-francorchamps", "hungaroring", "monza", "madring"],
      pts: { feature: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], sprint: [10, 8, 6, 5, 4, 3, 2, 1], pole: 2, fl: 1 },
      blurb: "Where careers start: 10 teams, 30 drivers, smaller and slower cars, DRS, no pit stops." },
    // v57: the FIA World Endurance Championship. Hypercar is the top class, LMGT3 the second; they race on track together.
    // Real 2026 calendar: Imola 6h, Spa 6h, Le Mans 24h, Interlagos 6h, COTA 6h, Fuji 6h, Qatar 1812 km (moved to October), Bahrain 8h.
    // Le Mans and Fuji are not in the game yet (no openly licensed layout so far): those rounds are skipped until they are.
    hy: { id: "hy", name: "Hypercar (WEC)", short: "Hypercar", year: 2026, car: "hypercar", cls: "hy", drs: false, hybrid: true, endurance: true, other: "gt", ic: "🏁", stops: 9, up: null, start: 78,
      cal: ["imola", "spa-francorchamps", "lemans", "interlagos", "austin", "fuji", "lusail", "bahrain"], km: { imola: 1000, "spa-francorchamps": 960, lemans: 5000, interlagos: 990, austin: 960, fuji: 990, lusail: 1812, bahrain: 1350 },
      names: { imola: "6 Hours of Imola", "spa-francorchamps": "6 Hours of Spa", lemans: "24 Hours of Le Mans", interlagos: "6 Hours of São Paulo", austin: "Lone Star Le Mans", fuji: "6 Hours of Fuji", lusail: "Qatar 1812 km", bahrain: "8 Hours of Bahrain" },
      pts: { feature: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], pole: 1, fl: 0, x: { lemans: 2, bahrain: 1.5 } }, laps: { feature: 1000 },
      blurb: "The top class of the World Endurance Championship: 17 Hypercars from Toyota, Ferrari, Cadillac, BMW, Alpine, Peugeot, Aston Martin and Genesis, racing through GT3 traffic." },
    gt: { id: "gt", name: "LMGT3 (WEC)", short: "LMGT3", year: 2026, car: "gt3", cls: "gt", drs: false, hybrid: false, endurance: true, other: "hy", ic: "🚗", stops: 9, up: "hy", start: 74,
      cal: ["imola", "spa-francorchamps", "lemans", "interlagos", "austin", "fuji", "lusail", "bahrain"], km: { imola: 1000, "spa-francorchamps": 960, lemans: 5000, interlagos: 990, austin: 960, fuji: 990, lusail: 1812, bahrain: 1350 },
      names: { imola: "6 Hours of Imola", "spa-francorchamps": "6 Hours of Spa", lemans: "24 Hours of Le Mans", interlagos: "6 Hours of São Paulo", austin: "Lone Star Le Mans", fuji: "6 Hours of Fuji", lusail: "Qatar 1812 km", bahrain: "8 Hours of Bahrain" },
      pts: { feature: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], pole: 1, fl: 0, x: { lemans: 2, bahrain: 1.5 } }, laps: { feature: 1000 },
      blurb: "GT3 cars from McLaren, Ferrari, Aston Martin, BMW, Corvette, Mercedes, Ford, Lexus and Porsche, sharing the track with the Hypercars." }
  };
  const J = () => (window.F1DATA && window.F1DATA.juniors) || { f2: [], f3: [] };
  const ab = n => { const p = String(n).split(" "); return (p[p.length - 1] || n).replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 3).toUpperCase(); };
  let cache = {};
  // a series' teams, in the same shape free roam uses for F1 seasons: { n, col, car, drivers: [ids], dr: [ratings], pace }
  const crewName = e => e.slice(3).map(d => d[0].split(" ").slice(-1)[0]).join(" / ");
  const carNo = n => n % 1 ? "00" + Math.floor(n) : String(n); // Aston Martin run #007 and #009 (written 7.1 and 9.1 in the table)
  function teams(id) {
    if (cache[id]) return cache[id];
    const S = SERIES[id]; if (!S) return [];
    if (WEC[id]) { // endurance: every car is an entry with its crew; the car is what you drive, the crew shares it
      return (cache[id] = WEC[id].map(e => { const mk = make(e[2]), M = MAKE[mk], k = M[2], num = carNo(e[0]);
        return { id: id + ":" + num, n: e[1] + " #" + num, model: e[2], make: mk, col: id === "gt" && /Vista|AF Corse/.test(e[1]) && e[0] === 54 ? "#facc15" : M[0], acc: M[1], car: { power: 80 + k, aero: 80 + k, chassis: 80 + k },
          drivers: [id + "-" + num], dr: [Math.round(80 + k * 2 + (e.length - 3) * 1)], pace: 80 + k * 2, nums: [+String(num).replace(/^0+/, "") || 7], crew: e.slice(3).map(d => ({ n: d[0], nat: IOC[d[1]] || d[1].slice(0, 2) })) }; }));
    }
    const list = J()[id] || [], n = list.length || 1, by = {}, out = [];
    list.forEach(d => { (by[d.team] = by[d.team] || []).push(d); });
    // team order: their best driver's championship place (so the numbers run like the real paddock's)
    Object.keys(by).sort((a, b) => Math.min(...by[a].map(d => d.pos || 99)) - Math.min(...by[b].map(d => d.pos || 99))).forEach(tn => {
      const T = TEAMS[tn] || { col: "#64748b", acc: "#ffffff", k: 1 }, ds = by[tn].slice(0, id === "f3" ? 3 : 2);
      const car = { power: 80 + T.k, aero: 80 + T.k, chassis: 80 + T.k };
      out.push({ id: id + ":" + tn, n: tn, col: T.col, acc: T.acc, car, drivers: ds.map(d => d.id), dr: ds.map(d => Math.round(70 + (1 - ((d.pos || n) - 1) / n) * 16)), pace: 80 + T.k * 2 });
    });
    let num = 1; out.forEach(t => t.nums = t.drivers.map(() => num++));
    return (cache[id] = out);
  }
  // a junior driver by id, in the shape the race needs (name, nationality, abbreviation, number)
  function driver(id) {
    const wm = /^(hy|gt)-(\d+)$/.exec(id || ""); if (wm) { const t = teams(wm[1]).find(t => t.drivers[0] === id); if (!t) return null; return { id, n: t.crew.map(c => c.n.split(" ").slice(1).join(" ") || c.n).join(" / "), nat: t.crew[0] ? t.crew[0].nat : "", ab: "#" + wm[2], num: t.nums[0], series: wm[1], team: t.n, crew: t.crew }; }
    const all = J().f2.concat(J().f3), x = all.find(d => d.id === id); if (!x) return null;
    const S = SERIES[(x.series || "").toLowerCase()], t = S && teams(S.id).find(t => t.drivers.includes(id));
    return { id, n: x.n, nat: x.nat, ab: ab(x.n), num: t ? t.nums[t.drivers.indexOf(id)] : 0, series: x.series, team: x.team };
  }
  // v57: the other WEC class as traffic for a race: its n quickest cars, as grid entries (the caller sets their pace)
  function traffic(id, n) {
    const S = SERIES[id], O = S && S.other && SERIES[S.other]; if (!O) return [];
    return teams(O.id).slice().sort((a, b) => b.pace - a.pace).slice(0, n || 12).map(tm => { const x = driver(tm.drivers[0]) || { n: tm.n, ab: "#" + tm.nums[0] };
      return { d: tm.drivers[0], ab: x.ab, name: x.n, col: tm.col, car: tm.car, k: tm.pace, tyre: "M", ti: 11, num: tm.nums[0], look: { col: tm.col, accent: tm.acc, name: tm.n }, cls: O.cls, carStyle: O.car, traffic: true }; });
  }
  const clsName = c => ({ hy: "HYPERCAR", gt: "LMGT3", f2: "F2", f3: "F3" })[c] || String(c || "").toUpperCase();
  GP.Series = { clsName, traffic, list: () => Object.values(SERIES), get: id => SERIES[id], teams, driver, cls: id => CLASS[id] || null, has: c => !!(window.F1TRACKS && window.F1TRACKS[c]) };
})();
