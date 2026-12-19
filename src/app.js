'use strict';

const $ = (id) => document.getElementById(id);
const model = window.MEAL_MODEL;
const config = window.SMART_PORTION_CONFIG;
const { capacity, fullMainGrams, halfPortionRatio } = config;
const dateFormat = new Intl.DateTimeFormat('en', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
});
function dateKey(date) {
  const parts = Object.fromEntries(dateFormat.formatToParts(date).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}
const todayKey = dateKey(new Date());
const targetDate = new Date(todayKey + 'T12:00:00Z');
targetDate.setUTCDate(targetDate.getUTCDate() + 1);
const mealKey = dateKey(targetDate);
const prefix = 'smart-porsiyon-v1:';
const key = prefix + mealKey;
const number = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const menuIds = ['chicken', 'kofte', 'legumes', 'vegetable', 'fish', 'pasta'];
const target = new Date(mealKey + 'T12:00:00Z');
const dayIndex = Math.floor(target.getTime() / 86400000);
const fixedHolidays = ['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29'];
function menuFor(index) {
  const day = new Date(index * 86400000 + 43200000).toISOString().slice(0, 10);
  const rotation = Math.floor(index / 7);
  const defaultMenu = config.menus[((index + rotation) % config.menus.length + config.menus.length) % config.menus.length];
  return config.menus.find(item => item.id === config.mealOverrides[day]) ?? defaultMenu;
}
const meal = menuFor(dayIndex);
const dishes = [meal.primary, meal.alternative, meal.soup, meal.side];
const periods = config.calendarPeriods.filter(period => mealKey >= period.start && mealKey <= period.end);
const has = type => periods.some(period => period.type === type);
const monthDay = mealKey.slice(5);
const campusPeriod = config.campusPeriods.find(period => monthDay >= period.from && monthDay <= period.to);
const spec = {
  weekend: Number([0, 6].includes(target.getUTCDay())),
  exam: has('exam') ? 1 : (campusPeriod?.exam ?? 0),
  recess: has('break') ? 1 : (campusPeriod?.recess ?? 0),
  holiday: Number(fixedHolidays.includes(mealKey.slice(5)) || has('holiday')),
  event: Number(has('event')),
  repeat: Number(Array.from({ length: 7 }, (_, i) => i + 1).some(offset => menuFor(dayIndex - offset).id === meal.id)),
};
const monthlyMidday = [9, 9, 12, 17, 22, 27, 29, 29, 25, 20, 15, 11];
const normalTemperature = monthlyMidday[target.getUTCMonth()];
let weather = { temperature: normalTemperature, rain: 0 };
const outcomes = new Map();
let state = { buffer: 3, student: null, approvals: {} };
const sampleCount = Math.round(capacity * .43);
const exampleRecords = Array.from({ length: sampleCount }, (_, index) => {
  const comes = (index * 83) % sampleCount < Math.round(sampleCount * .75);
  const main = index % 7 === 0 ? '' : index % 5 === 0 ? 'alternative' : 'primary';
  return comes
    ? { attendance: 'yes', size: index % 4 === 0 ? 'half' : 'full',
        selections: [main === 'primary', main === 'alternative', index % 7 === 0 || index % 5 !== 0, index % 6 !== 0] }
    : { attendance: 'no' };
});
function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
const saved = readLocal(key);
if (saved?.approvals) state = { ...state, ...saved };
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
function storageMessage(message) {
  return persist() ? message : message + ' Tarayıcı kalıcı depolamaya izin vermedi.';
}
const dateLabel = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul',
}).format(targetDate);
$('meal-date').textContent = dateLabel + ' · 12.00–14.00';
$('student-date').textContent = dateLabel + ' · Öğle yemeği';
$('buffer').value = state.buffer;
$('outcome-date').value = todayKey;
$('outcome-date').max = todayKey;
$('menu-context').textContent = meal.primary + ' / ' + meal.alternative;
$('campus-exam').textContent = '%' + number.format(spec.exam * 100);
$('campus-break').textContent = '%' + number.format(spec.recess * 100);
$('main-choice').options[1].textContent = dishes[0];
$('main-choice').options[2].textContent = dishes[1];
$('soup-choice').textContent = dishes[2];
$('side-choice').textContent = dishes[3];
const locations = [meal.emoji, '🥬', '🥣', '🍚'];
for (const [index, dish] of dishes.entries()) {
  const row = document.createElement('li');
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = locations[index];
  const block = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = dish;
  const type = document.createElement('small');
  type.textContent = ['Ana yemek', 'Alternatif ana yemek', 'Çorba', 'Yan yemek'][index];
  block.append(name, type);
  row.append(icon, block);
  $('student-menu').append(row);
}

function planForMeal() {
  const inputs = { yes: 0, no: 0, half: 0, explicit: 0, selected: [0, 0, 0, 0], halfSelected: [0, 0, 0, 0] };
  const records = state.student ? [...exampleRecords, state.student] : exampleRecords;
  for (const record of records) {
    inputs[record.attendance]++;
    if (record.attendance !== 'yes') continue;
    if (record.size === 'half') inputs.half++;
    if (record.selections) {
      inputs.explicit++;
      record.selections.forEach((choice, index) => {
        if (!choice) return;
        inputs.selected[index]++;
        if (record.size === 'half') inputs.halfSelected[index]++;
      });
    }
  }
  const yes = inputs.yes / capacity;
  const no = inputs.no / capacity;
  const cold = Math.max(0, (12 - weather.temperature) / 15);
  const heat = Math.max(0, (weather.temperature - 25) / 12);
  const context = [
    spec.weekend, spec.exam, spec.recess, spec.holiday, spec.event, weather.rain, cold, heat,
    spec.repeat, spec.weekend * spec.recess, cold * weather.rain,
    ...menuIds.map(id => Number(meal.id === id)),
  ];
  const vector = [...context, yes, no, ...context.map(value => value * (yes + no))];
  const [estimate, primaryShare, alternativeShare, soupShare, sideShare, halfShare] = model.coefficients.map(
    (weights, targetIndex) => weights.reduce(
      (total, weight, index) => total + weight * vector[index], model.intercept[targetIndex],
    ),
  );
  const predicted = Math.max(0, Math.min(capacity, Math.round(estimate)));
  const clip = (value) => Math.max(0, Math.min(1, value));
  const known = Math.min(predicted, inputs.explicit * .93);
  const remaining = predicted - known;
  const mainShare = Math.max(1, clip(primaryShare) + clip(alternativeShare));
  const shares = [clip(primaryShare)/mainShare, clip(alternativeShare)/mainShare,
    clip(soupShare), clip(sideShare)];
  const reservedAttendanceRate = inputs.explicit ? known / inputs.explicit : 0;
  const demand = shares.map((share, index) => {
    const unreserved = remaining * share;
    return {
      total: unreserved + reservedAttendanceRate * inputs.selected[index],
      half: unreserved * clip(halfShare) + reservedAttendanceRate * inputs.halfSelected[index],
    };
  });
  const expected = demand.map(item => Math.round(item.total));
  const suggested = expected.map(amount => Math.min(capacity, Math.round(amount * (1 + state.buffer / 100))));
  if (suggested[0] + suggested[1] > capacity) suggested[1] = capacity - suggested[0];
  const half = suggested.map((quantity, index) => Math.round(
    quantity * clip(demand[index].total ? demand[index].half / demand[index].total : 0),
  ));
  const planned = suggested.reduce((total, amount) => total + amount, 0);
  const mainEquivalent = suggested[0] + suggested[1] - (half[0] + half[1]) * (1 - halfPortionRatio);
  return { inputs, predicted, planned, expected, suggested, half, mainEquivalent };
}

async function loadWeather() {
  if (!config.location) {
    $('weather-context').textContent = 'Konum tanımlanmadı';
    return;
  }
  const { label, latitude, longitude } = config.location;
  $('weather-context').textContent = label + ' · Hava bekleniyor';
  const params = new URLSearchParams({
    latitude, longitude, timezone: 'Europe/Istanbul', start_date: mealKey, end_date: mealKey,
    hourly: 'temperature_2m,precipitation_probability',
  });
  try {
    const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error('Weather HTTP ' + response.status);
    const { hourly } = await response.json();
    const indices = [12, 13, 14].map(hour => hourly.time.indexOf(mealKey + 'T' + hour + ':00'));
    const temps = indices.map(index => hourly.temperature_2m[index]);
    const rain = indices.map(index => hourly.precipitation_probability[index]);
    if (![...temps, ...rain].every(Number.isFinite)) throw new Error('Incomplete weather');
    const temperature = temps.reduce((total, value) => total + value, 0) / temps.length;
    const chance = Math.max(...rain);
    weather = { temperature, rain: Number(chance >= 50) };
    $('weather-context').textContent = label + ' · ' + number.format(temperature) + ' °C · Yağış %' + chance;
    renderAdmin({ preserveFields: true });
  } catch {
    $('weather-context').textContent = label + ' · yaklaşık ' + normalTemperature + ' °C (mevsim varsayımı)';
  }
}

function renderAdmin({ preserveFields = false } = {}) {
  const { inputs, predicted, planned, expected, suggested, half, mainEquivalent } = planForMeal();
  const approved = state.approvals.meal?.amounts;
  const low = Math.max(0, predicted - model.errorP80);
  const high = Math.min(capacity, predicted + model.errorP80);
  $('yes').textContent = number.format(inputs.yes);
  $('responses').textContent = number.format(inputs.yes + inputs.no) + ' / ' + number.format(capacity)
    + ' bildirim · ' + number.format(sampleCount) + ' örnek kayıt dahil';
  $('prediction').textContent = number.format(predicted);
  $('demand-range').textContent = 'Senaryo aralığı · ' + number.format(low) + '–' + number.format(high) + ' kişi';
  $('campus-demand').textContent = '%' + number.format(predicted / capacity * 100);
  $('plan').textContent = number.format(planned);
  $('buffer-value').textContent = '%' + state.buffer;
  $('mix').textContent = number.format(inputs.half) + ' yarım porsiyon tercihi';
  $('weight').textContent = number.format(mainEquivalent * fullMainGrams / 1000) + ' kg';
  const drafts = preserveFields ? [...$('menu').querySelectorAll('input')].map(field =>
    field.value !== field.defaultValue ? field.value : undefined) : [];
  $('menu').innerHTML = dishes.map((_, index) =>
    '<tr><th scope="row"></th><td>' + number.format(inputs.selected[index]) + '</td><td>' + number.format(expected[index]) +
    '</td><td>' + number.format(suggested[index]) + '<small class="portion-mix">' +
    number.format(suggested[index] - half[index]) + ' tam · ' + number.format(half[index]) +
    ' yarım</small></td><td><input type="number" min="0" max="' + capacity + '" step="1" value="' +
    (approved?.[index] ?? suggested[index]) + '"></td></tr>',
  ).join('');
  [...$('menu').rows].forEach((row, index) => {
    row.cells[0].textContent = dishes[index];
    const input = row.querySelector('input');
    input.setAttribute('aria-label', dishes[index] + ' onaylanan porsiyon');
    if (drafts[index] !== undefined) input.value = drafts[index];
  });
  $('approval').textContent = approved
    ? 'Kayıtlı plan · ' + number.format(approved[0] + approved[1]) + ' ana yemek porsiyonu'
    : '';
  if (!preserveFields) renderOutcome();
}
function renderOutcome() {
  const date = $('outcome-date').value;
  const outcome = outcomes.get(date) ?? readLocal(prefix + 'outcome:' + date);
  for (const field of ['produced', 'served', 'shortage', 'waste']) {
    $('outcome').elements[field].value = outcome?.[field] ?? '';
  }
  $('outcome-summary').textContent = outcome
    ? number.format(outcome.produced) + ' üretilen porsiyon · ' + number.format(outcome.served) + ' servis · '
      + number.format(outcome.shortage) + ' yemek alamayan · ' + number.format(outcome.waste) + ' kg kalan'
      + (outcome.prediction == null ? '' : ' · Katılım sapması '
        + number.format(Math.abs(outcome.prediction - outcome.served - outcome.shortage)) + ' kişi')
    : '';
}
function renderStudent() {
  const record = state.student;
  const form = $('student-form');
  for (const radio of form.elements.attendance) radio.checked = radio.value === record?.attendance;
  $('size').value = record?.size ?? 'full';
  const choices = record?.selections;
  $('main-choice').value = choices?.[0] ? 'primary' : choices?.[1] ? 'alternative' : '';
  $('want-soup').checked = Boolean(choices?.[2]);
  $('want-side').checked = Boolean(choices?.[3]);
  updateChoices();
  if (record?.attendance === 'yes' && !choices) {
    $('student-message').textContent = 'Katılımın kayıtlı. Yemek seçimlerini ekleyebilirsin.';
    return;
  }
  $('student-message').textContent = record ? 'Bu öğün için bildirimin kayıtlı.' : '';
}
function openPanel(student) {
  $('student').hidden = !student;
  $('admin').hidden = student;
  $('student-tab').setAttribute('aria-pressed', student);
  $('admin-tab').setAttribute('aria-pressed', !student);
  if (student) renderStudent();
  else renderAdmin();
}
$('student-tab').addEventListener('click', () => openPanel(true));
$('admin-tab').addEventListener('click', () => openPanel(false));
$('buffer').addEventListener('input', () => {
  state.buffer = Number($('buffer').value);
  persist();
  renderAdmin({ preserveFields: true });
});
function updateChoices() {
  const attends = $('student-form').elements.attendance.value === 'yes';
  $('dish-choices').hidden = !attends;
  $('size-label').hidden = !attends;
}
$('student-form').addEventListener('change', updateChoices);
$('student-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const attendance = event.currentTarget.elements.attendance.value;
  const main = $('main-choice').value;
  const selections = [main === 'primary', main === 'alternative', $('want-soup').checked, $('want-side').checked];
  if (attendance === 'yes' && !selections.some(Boolean)) {
    $('student-message').textContent = 'En az bir yemek seç veya yemek yemeyeceğini belirt.';
    return;
  }
  state.student = {
    attendance, size: attendance === 'yes' ? $('size').value : null,
    selections: attendance === 'yes' ? selections : null,
  };
  $('student-message').textContent = storageMessage('Rezervasyon tercihin kaydedildi.');
});
$('approve').addEventListener('click', () => {
  const fields = [...$('menu').querySelectorAll('input')];
  const invalid = fields.find((field) => !field.value || !field.checkValidity());
  if (invalid) {
    invalid.focus();
    $('approval').textContent = 'Her yemek için 0–' + number.format(capacity) + ' arasında tam sayı gir.';
    return;
  }
  const amounts = fields.map((field) => Number(field.value));
  if (amounts[0] + amounts[1] > capacity) {
    $('approval').textContent = 'Ana yemek seçeneklerinin toplamı ' + number.format(capacity) + ' porsiyonu aşamaz.';
    return;
  }
  state.approvals.meal = { amounts, prediction: planForMeal().predicted };
  $('approval').textContent = storageMessage('Üretim planı kaydedildi · '
    + number.format(amounts[0] + amounts[1]) + ' ana yemek porsiyonu');
});
$('outcome-date').addEventListener('change', () => {
  $('outcome-message').textContent = '';
  renderOutcome();
});
$('outcome').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const outcome = Object.fromEntries([...form].map(([field, value]) => [field, Number(value)]));
  if (outcome.served + outcome.shortage > capacity) {
    $('outcome-message').textContent = 'Servis edilen ve yemek alamayan kişi toplamı ' + number.format(capacity) + ' kişiyi aşamaz.';
    return;
  }
  const date = $('outcome-date').value;
  const record = { ...outcome, prediction: readLocal(prefix + date)?.approvals.meal?.prediction };
  outcomes.set(date, record);
  try {
    localStorage.setItem(prefix + 'outcome:' + date, JSON.stringify(record));
    $('outcome-message').textContent = 'Öğün sonucu kaydedildi.';
  } catch {
    $('outcome-message').textContent = 'Öğün sonucu bu oturumda kaydedildi.';
  }
  renderOutcome();
});
renderAdmin();
loadWeather();
