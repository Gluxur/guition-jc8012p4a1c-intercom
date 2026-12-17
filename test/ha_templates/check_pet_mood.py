#!/usr/bin/env python3
"""Vérifie le capteur d'humeur du animal virtuel hors de Home Assistant.

Usage :
    python check_pet_mood.py <fichier.yaml> <cases.json> [--sensor ID]
                             [--require-all-moods]

<fichier.yaml> peut être l'exemple (docs/pet-mood-example.yaml) ou un
templates.yaml complet contenant d'autres blocs : le capteur est repéré par son
`unique_id` ou son `name` (défaut `pet_mood`, donc aussi « Pet mood »). Pour un
autre identifiant : --sensor mon_unique_id.

Le bloc est rendu avec Jinja2 (types natifs, comme HA) et de faux
states()/is_state()/state_attr()/now()/this construits depuis chaque cas :
  {"name": "...", "now": "2026-12-10T14:00:00",
   "states": {"cover.garage": {"state": "open", "age_s": 360,
                               "attributes": {"k": "v"}}},
   "this": {"state": "panic", "age_s": 5},
   "expect": {"state": "panic", "message": "...", "reason": "..."}}
`message` et `reason` de `expect` sont facultatifs ; le contrôle que les deux
attributs sont présents (chaîne, éventuellement vide) est systématique.

Dépendances : pip install jinja2 pyyaml
"""
import argparse
import json
import re
import sys
from datetime import datetime, timedelta, timezone

try:
    import jinja2
    from jinja2.nativetypes import NativeEnvironment
    import yaml
except ImportError as e:
    sys.exit(f"Module manquant ({e.name}) : pip install jinja2 pyyaml "
             "(de préférence dans un venv)")

MOODS = ("shiver sick panic tired impatient dance soaked sweaty snack "
         "out_of_breath popcorn homesick swimsuit penguin nauseous worried "
         "curious excited sad shush building lost umbrella beanie sunglasses "
         "windswept hiding sunset asleep yawn coffee santa pumpkin party "
         "new_year prankster lazy hello bored content").split()
assert len(MOODS) == 40


class _Loader(yaml.SafeLoader):
    """Accepte les tags HA (!secret, !include...) sans les résoudre."""


_Loader.add_multi_constructor("!", lambda l, suffix, node: f"<{suffix}>")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", str(s).lower()).strip("_")


def find_block(doc, ident):
    """Renvoie (bloc, capteur) dont le unique_id ou le name correspond."""
    blocks = doc.get("template", doc) if isinstance(doc, dict) else doc
    if isinstance(blocks, dict):
        blocks = [blocks]
    for blk in blocks or []:
        if not isinstance(blk, dict):
            continue
        for s in blk.get("sensor", []) or []:
            if ident in (s.get("unique_id"), s.get("name")) or \
                    slug(ident) in (slug(s.get("unique_id", "")),
                                    slug(s.get("name", ""))):
                return blk, s
    sys.exit(f"Capteur '{ident}' introuvable (unique_id ou name) dans le YAML")


class FakeState:
    def __init__(self, now, state, age_s=0, attributes=None):
        self.state = state
        self.attributes = attributes or {}
        self.last_changed = now - timedelta(seconds=age_s)


class FakeStates:
    """Imite `states` : appelable states('x') et indexable states['x']."""

    def __init__(self, now, spec):
        self._d = {k: FakeState(now, v.get("state", "unknown"),
                                v.get("age_s", 0), v.get("attributes"))
                   for k, v in spec.items()}

    def __call__(self, eid):
        s = self._d.get(eid)
        return s.state if s else "unknown"

    def __getitem__(self, eid):
        return self._d.get(eid)


def build_context(case):
    now = datetime.fromisoformat(case.get("now", "2026-06-10T14:00:00"))
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    st = FakeStates(now, case.get("states", {}))

    def state_attr(eid, attr):
        s = st[eid]
        return s.attributes.get(attr) if s else None

    ctx = {
        "states": st,
        "is_state": lambda e, v: st(e) == v if isinstance(v, str)
        else st(e) in v,
        "state_attr": state_attr,
        "now": lambda: now,
    }
    if "this" in case:
        t = case["this"]
        ctx["this"] = FakeState(now, t.get("state", "unknown"),
                                t.get("age_s", 0), t.get("attributes"))
    return ctx


def render(env, tpl, ctx):
    if not isinstance(tpl, str):
        return tpl
    return env.from_string(tpl).render(**ctx)


def run_case(blk, sensor, case):
    env = NativeEnvironment(undefined=jinja2.StrictUndefined)
    ctx = build_context(case)
    # Variables du bloc, dans l'ordre : chacune voit les précédentes.
    for k, v in (blk.get("variables") or {}).items():
        ctx[k] = render(env, v, ctx)
    out = {"state": render(env, sensor["state"], ctx)}
    attrs = {k: render(env, v, ctx)
             for k, v in (sensor.get("attributes") or {}).items()}
    errs = []
    if out["state"] not in MOODS:
        errs.append(f"état '{out['state']}' n'est pas une des 40 humeurs")
    for a in ("message", "reason"):
        if a not in attrs:
            errs.append(f"attribut '{a}' absent (doit toujours être publié)")
        elif not isinstance(attrs[a], str):
            errs.append(f"attribut '{a}' n'est pas une chaîne : {attrs[a]!r}")
    exp = case.get("expect", {})
    if out["state"] != exp.get("state"):
        errs.append(f"état attendu '{exp.get('state')}', obtenu "
                    f"'{out['state']}'")
    for a in ("message", "reason"):
        if a in exp and attrs.get(a) != exp[a]:
            errs.append(f"{a} attendu {exp[a]!r}, obtenu {attrs.get(a)!r}")
    return errs


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("yaml_file")
    ap.add_argument("cases_file")
    ap.add_argument("--sensor", default="pet_mood",
                    help="unique_id ou name du capteur (défaut pet_mood)")
    ap.add_argument("--require-all-moods", action="store_true",
                    help="échoue si une des 40 humeurs n'apparaît pas dans "
                         "le capteur")
    a = ap.parse_args()

    with open(a.yaml_file, encoding="utf-8") as f:
        doc = yaml.load(f, Loader=_Loader)
    with open(a.cases_file, encoding="utf-8") as f:
        cases = json.load(f)["cases"]
    blk, sensor = find_block(doc, a.sensor)

    failures = 0
    if a.require_all_moods:
        src = json.dumps(blk, ensure_ascii=False)
        missing = [m for m in MOODS if not re.search(rf"'{m}'", src)]
        if missing:
            failures += 1
            print(f"FAIL humeurs absentes : {', '.join(missing)}")
    for c in cases:
        try:
            errs = run_case(blk, sensor, c)
        except Exception as e:  # rendu cassé = échec du cas, pas du script
            errs = [f"rendu en erreur : {type(e).__name__}: {e}"]
        if errs:
            failures += 1
            print(f"FAIL {c['name']}")
            for e in errs:
                print(f"     {e}")
        else:
            print(f"ok   {c['name']}")
    print(f"{len(cases)} cas, {failures} échec(s)" + ("" if not failures else " — ÉCHEC"))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
