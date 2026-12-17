#!/usr/bin/env python3
"""Vérifie le capteur d'humeur de l'animal virtuel hors de Home Assistant.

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
   "this": {"state": "panic", "age_s": 5},   (état courant du capteur ; absent =
                                              premier rendu, entité inexistante)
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


_SENTINEL = object()


class FakeState:
    def __init__(self, now, state, age_s=0, attributes=None,
                 entity_id="sensor.fake"):
        self.entity_id = entity_id
        self.domain, _, self.object_id = entity_id.partition(".")
        self.name = (attributes or {}).get("friendly_name", self.object_id)
        self.state = state
        self.attributes = attributes or {}
        # Comme HA : un vrai datetime avec fuseau.
        self.last_changed = now - timedelta(seconds=age_s)
        self.last_updated = self.last_changed

    def __str__(self):
        return self.state


class _Domain:
    """states.<domaine> : .<objet> et itération sur les entités."""

    def __init__(self, items):
        self._items = items

    def __getattr__(self, obj):
        if obj.startswith("_"):
            raise AttributeError(obj)
        return self._items.get(obj)

    def __iter__(self):
        return iter(self._items.values())


class FakeStates:
    """Imite `states` : states('x'), states['x'], states.domaine.objet."""

    def __init__(self, now, spec):
        self._d = {k: FakeState(now, v.get("state", "unknown"),
                                v.get("age_s", 0), v.get("attributes"), k)
                   for k, v in spec.items()}

    def __call__(self, eid):
        s = self._d.get(eid)
        return s.state if s else "unknown"

    def __getitem__(self, eid):
        return self._d.get(eid)

    def __getattr__(self, domain):
        if domain.startswith("_"):
            raise AttributeError(domain)
        return _Domain({e.object_id: e for e in self._d.values()
                        if e.domain == domain})

    def __iter__(self):
        return iter(self._d.values())


def _as_datetime(v, default=None):
    if isinstance(v, datetime):
        return v
    try:
        d = datetime.fromisoformat(str(v))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except ValueError:
        return default


def build_context(case):
    now = datetime.fromisoformat(case.get("now", "2026-06-10T14:00:00"))
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    spec = dict(case.get("states", {}))
    # `this` = l'état courant du capteur lui-même, exposé aussi comme
    # states['<entity_id>'] (le gabarit lit l'un ou l'autre).
    this = None
    if "this" in case:
        t = case["this"]
        eid = t.get("entity_id", "sensor.pet_mood")
        spec[eid] = {"state": t.get("state", "unknown"),
                     "age_s": t.get("age_s", 0),
                     "attributes": t.get("attributes")}
    st = FakeStates(now, spec)
    if "this" in case:
        this = st[eid]

    def state_attr(eid, attr):
        s = st[eid]
        return s.attributes.get(attr) if s else None

    def iif(value, if_true=True, if_false=False, if_none=_SENTINEL):
        if value is None and if_none is not _SENTINEL:
            return if_none
        return if_true if value else if_false

    def as_timestamp(value, *default):
        d = _as_datetime(value)
        if d is None:
            if default:
                return default[0]
            raise ValueError(f"as_timestamp: valeur invalide {value!r}")
        return d.timestamp()

    def today_at(t=""):
        if not t:
            return now.replace(hour=0, minute=0, second=0, microsecond=0)
        h, m, *sec = [int(x) for x in str(t).split(":")]
        return now.replace(hour=h, minute=m, second=sec[0] if sec else 0,
                           microsecond=0)

    def relative_time(dt):
        secs = int((now - dt).total_seconds())
        for unit, n in (("year", 31536000), ("month", 2592000),
                        ("day", 86400), ("hour", 3600), ("minute", 60)):
            if secs >= n:
                q = secs // n
                return f"{q} {unit}{'s' if q > 1 else ''}"
        return f"{secs} second{'s' if secs != 1 else ''}"

    def expand(*args):
        out, seen = [], set()

        def add(x):
            if isinstance(x, (list, tuple)):
                for y in x:
                    add(y)
                return
            s = x if isinstance(x, FakeState) else st[x]
            if s is None or s.entity_id in seen:
                return
            members = s.attributes.get("entity_id")
            if isinstance(members, list):
                for m in members:
                    add(m)
            else:
                seen.add(s.entity_id)
                out.append(s)
        for a in args:
            add(a)
        return sorted(out, key=lambda s: s.entity_id)

    ctx = {
        "states": st,
        "is_state": lambda e, v: st(e) == v if isinstance(v, str)
        else st(e) in v,
        "state_attr": state_attr,
        "is_state_attr": lambda e, a, v: state_attr(e, a) == v,
        "has_value": lambda e: st[e] is not None and
        st(e) not in ("unknown", "unavailable"),
        "now": lambda: now,
        "utcnow": lambda: now.astimezone(timezone.utc),
        "today_at": today_at,
        "as_timestamp": as_timestamp,
        "as_datetime": _as_datetime,
        "iif": iif,
        "relative_time": relative_time,
        "expand": expand,
        "timedelta": timedelta,
    }
    if this is not None:
        ctx["this"] = this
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
