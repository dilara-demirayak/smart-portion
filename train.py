"""Deterministic multi-year meal simulation and chronological evaluation."""
from collections import defaultdict, deque
import csv
from datetime import date, timedelta
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import Ridge

ROOT = Path(__file__).resolve().parent
CAPACITY = 4500
MENU_EFFECT = dict(chicken=.10, kofte=.15, legumes=-.05, vegetable=-.12, fish=-.08, pasta=.05)
MENU_SHARE = dict(chicken=.77, kofte=.82, legumes=.67, vegetable=.58, fish=.63, pasta=.73)
CONTEXT = ['weekend', 'exam', 'break', 'holiday', 'event', 'rain', 'cold', 'heat',
           'repeat', 'weekend_break', 'cold_rain'] + ['menu_' + k for k in MENU_EFFECT]
FEATURES = CONTEXT + ['yes_share', 'no_share'] + ['coverage_' + k for k in CONTEXT]
TARGETS = ['attendance', 'primary_share', 'alternative_share', 'soup_share', 'side_share', 'half_share']
rng = np.random.default_rng(42)

def generate():
    rows = []
    weather = swing = 0.
    recent = deque(maxlen=7)
    # Stable student tendencies with day-to-day variability.
    tendencies = rng.normal(0, .12, CAPACITY)
    preferences = rng.integers(0, len(MENU_EFFECT), CAPACITY)
    for offset in range(2192):
        day = date(2020, 1, 1) + timedelta(days=offset)
        month, dom, dow = day.month, day.day, day.weekday()
        weekend = int(dow >= 5)
        exam = int((month in (1, 6) and 5 <= dom <= 20) or (month in (4, 11) and 12 <= dom <= 20))
        recess = int(month in (7, 8) or (month == 2 and dom <= 10))
        holiday = int((month, dom) in {(1,1),(4,23),(5,1),(5,19),(7,15),(8,30),(10,29)})
        event = int(rng.random() < (.075 if not recess else .02))
        names = list(MENU_EFFECT)
        weights = np.array([.6 if key in list(recent)[-2:] else 1. for key in names])
        menu_index = rng.choice(len(names), p=weights / weights.sum())
        menu = names[menu_index]
        repeats = int(menu in recent)
        recent.append(menu)
        weather = .72 * weather + rng.normal(0, 2.5)
        swing = .65 * swing + rng.normal(0, .026)
        climate = 14 + 11 * np.cos(2 * np.pi * (day.timetuple().tm_yday - 205) / 365.25)
        temperature = round(climate + weather, 1)
        rain = int(rng.random() < (.39 if 3 <= month <= 5 else .23))
        cold = max(0., (12-temperature)/15)
        heat = max(0., (temperature-25)/12)
        common = (.53 + MENU_EFFECT[menu] - .29*weekend - .085*exam
                  - .19*recess - .13*holiday + .092*event - .022*rain - .025*cold
                  - .06*heat - .03*repeats - .035*weekend*recess - .035*cold*rain + swing)
        expected = np.clip(common + tendencies + .09*(preferences == menu_index), .02, .98)
        wants = rng.random(CAPACITY) < expected
        coverage = rng.choice([0., rng.uniform(.06,.30), rng.uniform(.32,.64),
                               rng.uniform(.65,.86)], p=[.18,.20,.40,.22])
        reports = rng.random(CAPACITY) < np.clip(coverage * np.where(wants,1.13,.84),0,1)
        yes = int((reports & wants).sum())
        no = int((reports & ~wants).sum())
        arrivals = rng.random(CAPACITY) < np.where(wants, np.where(reports,.93,.86),
                                                    np.where(reports,.045,.15))
        actual = int(arrivals.sum())
        skips_main = rng.random(CAPACITY) < (.09 + .025*heat + .02*repeats)
        chooses_primary = rng.random(CAPACITY) < MENU_SHARE[menu]
        main = int((arrivals & ~skips_main & chooses_primary).sum())
        alternative = int((arrivals & ~skips_main & ~chooses_primary).sum())
        soup = int(rng.binomial(actual, np.clip(.68 + .105*cold - .17*heat + .06*rain,.30,.93)))
        side = int(rng.binomial(actual, .79 if menu in ('pasta','legumes') else .87))
        half = int(rng.binomial(actual, np.clip(.25 + .06*heat + .07*exam, .10, .50)))
        rows.append(dict(date=day.isoformat(), weekday=dow, menu=menu, weekend=weekend,
                         exam=exam, break_period=recess, holiday=holiday, event=event,
                         temperature=temperature, rain=rain, repeat=repeats, yes=yes, no=no,
                         unknown=CAPACITY-yes-no, attendance=actual, primary_portions=main,
                         alternative_portions=alternative, without_main=actual-main-alternative, soup_portions=soup, side_portions=side, half_meals=half))
    return rows

def vector(row):
    temp = row['temperature']
    cold, heat = max(0, (12-temp)/15), max(0, (temp-25)/12)
    context = [row['weekend'], row['exam'], row['break_period'], row['holiday'], row['event'],
               row['rain'], cold, heat, row['repeat'], row['weekend']*row['break_period'],
               cold*row['rain'], *[int(row['menu'] == m) for m in MENU_EFFECT]]
    yes, no = row['yes']/CAPACITY, row['no']/CAPACITY
    return context + [yes, no] + [value*(yes+no) for value in context]

def targets(row):
    actual = max(1, row['attendance'])
    return [row['attendance'], row['primary_portions']/actual,
            row['alternative_portions']/actual, row['soup_portions']/actual, row['side_portions']/actual, row['half_meals']/actual]

def fit(x, y, validation_end, train_end, excluded=()):
    included = [i for i, name in enumerate(FEATURES) if name not in excluded]
    features = x[:, included]
    def error(model):
        real = y[train_end:validation_end, 0]
        projected = model.predict(features[train_end:validation_end])[:,0]
        return np.abs(real-projected).mean()
    choices = [Ridge(alpha=a).fit(features[:train_end], y[:train_end]) for a in (.05,.2,1,4)]
    model = min(choices, key=error)
    return model.fit(features[:validation_end], y[:validation_end]), included

def main():
    rows = generate()
    train_end, validation_end = int(len(rows)*.70), int(len(rows)*.85)
    x, y = np.array([vector(r) for r in rows]), np.array([targets(r) for r in rows])
    model, _ = fit(x, y, validation_end, train_end)
    projected = model.predict(x[validation_end:])
    reference = []
    by_weekday = defaultdict(lambda: deque(maxlen=4))
    for index, row in enumerate(rows):
        history = by_weekday[row['weekday']]
        if index >= validation_end:
            reference.append(np.mean(history))
        history.append(row['attendance'])
    observed = y[validation_end:,0]
    def mae(values):
        return round(float(np.abs(values-observed).mean()), 2)
    menu_keys = [name for name in FEATURES if name.startswith(('menu_', 'coverage_menu_'))]
    without_menu, remaining = fit(x, y, validation_end, train_end, menu_keys)
    predicted_count = np.clip(np.rint(projected[:,0]),0,CAPACITY)
    expected_main = np.rint(predicted_count*np.clip(projected[:,1],0,1))
    summary = dict(rows=len(rows), train=train_end, validation=validation_end-train_end,
                   test=len(observed), test_from=rows[validation_end]['date'],
                   test_to=rows[-1]['date'], mae=mae(predicted_count), baseline_mae=mae(reference),
                   without_menu_mae=mae(without_menu.predict(x[validation_end:,remaining])[:,0]),
                   main_mae=round(float(np.abs(expected_main - np.array(
                       [r['primary_portions'] for r in rows[validation_end:]])).mean()),2))
    assert all(0 <= r['attendance'] <= CAPACITY and r['yes']+r['no']+r['unknown']==CAPACITY
               and r['primary_portions']+r['alternative_portions']+r['without_main']==r['attendance'] for r in rows)
    with (ROOT/'data'/'sentetik-ogunler.csv').open('w', newline='', encoding='utf-8') as file:
        writer = csv.DictWriter(file, fieldnames=rows[0].keys(), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    (ROOT/'data'/'evaluation.json').write_text(json.dumps(summary,indent=2)+'\n')
    error_p80 = int(np.ceil(np.quantile(np.abs(predicted_count - observed), .8)))
    payload = dict(features=FEATURES, coefficients=model.coef_.tolist(),
                   intercept=model.intercept_.tolist(), errorP80=error_p80)
    (ROOT/'src'/'model.js').write_text('window.MEAL_MODEL = '+json.dumps(payload)+';\n')
    print(json.dumps(summary,indent=2))

if __name__ == '__main__':
    main()
