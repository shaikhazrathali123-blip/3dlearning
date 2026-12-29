"""Makes src/thermo.json (NASA polynomials) and test/reference.json (independent answers from Cantera 3.2).
Run with a Python that has cantera installed:  python reference/make_reference.py"""
import cantera as ct, numpy as np, json, os
from scipy.optimize import brentq, minimize_scalar
H = os.path.dirname(os.path.abspath(__file__))
NAMES = ["H2O", "H2", "OH", "H", "O2", "O", "HO2", "H2O2", "CO", "CO2", "HCO", "CH4"]
lib = {s.name: s for s in ct.Species.list_from_file("nasa_gas.yaml")}
species = [lib[n] for n in NAMES]
# The polynomials are for 1 bar, but Cantera's file labels them 1 atm. Its entropy of H2O at 1 bar would be 188.94
# instead of the tabulated 188.84 J/mol K. Relabel them, or every dissociation comes out about 1 % off.
for s in species: s.thermo = ct.NasaPoly2(s.thermo.min_temp, s.thermo.max_temp, 1e5, s.thermo.coeffs)
out = {}
for s in species:
    c = s.thermo.coeffs  # split temperature, seven high-range numbers, seven low-range numbers
    out[s.name] = {"el": {k: int(v) for k, v in s.composition.items()}, "mid": c[0], "hi": list(c[1:8]), "lo": list(c[8:15])}
json.dump(out, open(os.path.join(H, "../src/thermo.json"), "w"))

# Liquid reactants: heat of formation at the tank temperature, J/mol (NASA CEA library values)
FUEL = {"rp1": ({"C": 1, "H": 1.95}, -24717.7), "lh2": ({"H": 2}, -9012.0), "ch4": ({"C": 1, "H": 4}, -89233.0)}
LOX, W = -12979.0, {"C": 12.011, "H": 1.008, "O": 15.999}

def state(fuel, mr, p):
    el, hf = FUEL[fuel]; mf = sum(W[k] * v for k, v in el.items()) / 1000; mo = 2 * W["O"] / 1000
    f, o = 1 / (1 + mr) / mf, mr / (1 + mr) / mo  # mol per kg of propellant
    b = {k: v * f for k, v in el.items()}; b["O"] = 2 * o
    h = f * hf + o * LOX
    gas = ct.Solution(thermo="ideal-gas", species=[lib[n] for n in NAMES if b.get("C") or "C" not in lib[n].composition])
    X = {}
    if b.get("C"): X["CO"] = b["C"]; b["O"] -= b["C"]
    X["H2"] = b.get("H", 0) / 2; X["O2"] = b["O"] / 2
    def excess(T):  # burnt gas at T and p: how far its enthalpy is from the propellants'
        gas.TPX = T, p, X
        gas.equilibrate("TP", rtol=1e-11, max_steps=5000)
        return gas.h - h
    excess(brentq(excess, 2000, 4500, xtol=1e-9))
    return gas

def expand(gas, eps, shifting):
    s, h0, pc = gas.s, gas.h, gas.P
    def at(p):
        gas.SP = s, p
        if shifting: gas.equilibrate("SP", rtol=1e-11, max_steps=5000)
        return np.sqrt(2 * max(gas.h * -1 + h0, 0)), gas.density
    r = minimize_scalar(lambda x: -np.prod(at(pc * x)), bounds=(0.45, 0.68), method="bounded", options={"xatol": 1e-10})
    g = -r.fun
    pe = np.exp(brentq(lambda y: g / np.prod(at(np.exp(y))) - eps, np.log(pc * 1e-5), np.log(pc * 0.4), xtol=1e-10))
    u, rho = at(pe)
    return {"cstar": pc / g, "pt": r.x, "pe": pe, "Te": gas.T, "ue": u, "ivac": u + pe / (rho * u)}

rows = []
for fuel, mrs in {"rp1": [2.0, 2.27, 2.6, 3.2], "lh2": [4.0, 5.5, 6.0, 7.5], "ch4": [2.8, 3.4, 4.0]}.items():
    for mr in mrs:
        for pc, eps in [(30, 8), (100, 20), (250, 60)]:
            row = {"fuel": fuel, "mr": mr, "pc": pc, "eps": eps}
            for name in ("shifting", "frozen"):
                g = state(fuel, mr, pc * 1e5)
                row.update(T=g.T, M=g.mean_molecular_weight, cpf=g.cp_mass, X={n: float(g[n].X[0]) for n in ("H2O", "H2", "OH", "CO") if n in g.species_names})
                row[name] = expand(g, eps, name == "shifting")
            rows.append(row)
json.dump(rows, open(os.path.join(H, "../test/reference.json"), "w"), indent=0)
for r in rows[1::3]: print(r["fuel"], r["mr"], r["pc"], round(r["T"], 1), round(r["M"], 3), round(r["shifting"]["cstar"], 1), round(r["shifting"]["ivac"] / 9.80665, 2), round(r["frozen"]["ivac"] / 9.80665, 2))
