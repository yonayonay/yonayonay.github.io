const korean = document.documentElement.lang === "ko";
const locale = korean ? "ko-KR" : "en-US";
const label = (en: string, ko: string) => (korean ? ko : en);

function startClocks(panel: HTMLElement) {
  const clocks = Array.from(panel.querySelectorAll<HTMLElement>("[data-zone]"), (city) => {
    const timeZone = city.dataset.zone;
    const time = new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const date = new Intl.DateTimeFormat(locale, { timeZone, month: korean ? "numeric" : "short", day: "numeric", weekday: "short" });
    return (now: Date) => {
      city.querySelector("time")!.textContent = time.format(now);
      city.querySelector("small")!.textContent = date.format(now);
    };
  });
  function tick() {
    const now = new Date();
    clocks.forEach((render) => render(now));
    setTimeout(tick, 60000 - (now.getTime() % 60000));
  }
  tick();
}

async function getJSON(url: URL) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("Unavailable");
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

const conditions: Record<number, string> = {
  0: label("Clear", "맑음"),
  1: label("Mainly clear", "대체로 맑음"),
  2: label("Partly cloudy", "구름 조금"),
  3: label("Overcast", "흐림"),
  45: label("Fog", "안개"),
  48: label("Rime fog", "착빙 안개"),
  51: label("Light drizzle", "약한 이슬비"),
  53: label("Drizzle", "이슬비"),
  55: label("Heavy drizzle", "강한 이슬비"),
  56: label("Freezing drizzle", "어는 이슬비"),
  57: label("Heavy freezing drizzle", "강한 어는 이슬비"),
  61: label("Light rain", "약한 비"),
  63: label("Rain", "비"),
  65: label("Heavy rain", "강한 비"),
  66: label("Freezing rain", "어는 비"),
  67: label("Heavy freezing rain", "강한 어는 비"),
  71: label("Light snow", "약한 눈"),
  73: label("Snow", "눈"),
  75: label("Heavy snow", "강한 눈"),
  77: label("Snow grains", "가루눈"),
  80: label("Rain showers", "소나기"),
  81: label("Heavy showers", "강한 소나기"),
  82: label("Violent showers", "매우 강한 소나기"),
  85: label("Snow showers", "소낙눈"),
  86: label("Heavy snow showers", "강한 소낙눈"),
  95: label("Thunderstorm", "뇌우"),
  96: label("Thunderstorm with hail", "뇌우와 우박"),
  99: label("Thunderstorm with heavy hail", "뇌우와 강한 우박"),
};

async function loadWeather(panel: HTMLElement) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: panel.dataset.lat!,
    longitude: panel.dataset.lon!,
    timezone: "auto",
    current: "temperature_2m,apparent_temperature,weather_code",
    daily: "temperature_2m_min,temperature_2m_max,precipitation_probability_max,sunrise,sunset",
    forecast_days: "3",
  }).toString();
  const status = panel.querySelector<HTMLElement>('[role="status"]')!;
  try {
    const { current, daily } = await getJSON(url);
    if (!Number.isFinite(current?.temperature_2m)) throw new Error("Missing temperature");
    panel.querySelector("[data-weather-temp]")!.textContent = current.temperature_2m.toFixed(1) + "°C";
    panel.querySelector("[data-weather-desc]")!.textContent = conditions[current.weather_code] ?? "";
    if (Number.isFinite(current.apparent_temperature)) {
      panel.querySelector("[data-feels]")!.textContent = label("Feels like ", "체감 ") + Math.round(current.apparent_temperature) + "°C";
    }
    const degree = (value: number) => (Number.isFinite(value) ? Math.round(value) + "°" : "–");
    const days = [label("Today", "오늘"), label("Tomorrow", "내일"), label("In 2 days", "모레")];
    panel.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row, i) => {
      row.cells[0].textContent = days[i];
      row.cells[1].textContent = degree(daily?.temperature_2m_min?.[i]) + " / " + degree(daily?.temperature_2m_max?.[i]);
      const chance = daily?.precipitation_probability_max?.[i];
      row.cells[2].textContent = Number.isFinite(chance) ? chance + "%" : "–";
    });
    const sunrise = daily?.sunrise?.[0]?.split("T")[1];
    const sunset = daily?.sunset?.[0]?.split("T")[1];
    if (sunrise && sunset) {
      panel.querySelector("[data-sun]")!.textContent = label("Sunrise ", "일출 ") + sunrise + label(" · Sunset ", " · 일몰 ") + sunset;
    }
    status.hidden = true;
    panel.querySelector<HTMLElement>("[data-conditions]")!.hidden = false;
  } catch {
    status.textContent = label("Weather unavailable. Try again later.", "지금은 날씨를 불러올 수 없습니다.");
  }
}

async function loadRates(panel: HTMLElement) {
  const rows = Array.from(panel.querySelectorAll<HTMLElement>("[data-currency]"));
  const [base, ...targets] = rows.map((row) => row.dataset.currency!);
  const quotes = targets.join(",");
  const urls = [
    "https://api.frankfurter.dev/v1/latest?base=" + base + "&symbols=" + quotes,
    "https://api.frankfurter.app/latest?from=" + base + "&to=" + quotes,
    "https://api.frankfurter.dev/v2/rates?base=" + base + "&quotes=" + quotes,
  ];
  const status = panel.querySelector<HTMLElement>('[role="status"]')!;
  const rates = new Map([[base, 1]]);
  let date = "";
  for (const url of urls) {
    try {
      const data = await getJSON(new URL(url));
      const entries = Array.isArray(data) ? data : targets.map((quote) => ({ ...data, quote, rate: data.rates?.[quote] }));
      for (const entry of entries) {
        if (entry.base === base && targets.includes(entry.quote) && Number.isFinite(entry.rate) && entry.rate > 0) {
          rates.set(entry.quote, entry.rate);
          date = entry.date;
        }
      }
      if (rates.size > 1) break;
    } catch {
      continue;
    }
  }
  if (rates.size === 1) {
    status.textContent = label("Exchange rates unavailable. Try again later.", "지금은 환율을 불러올 수 없습니다.");
    return;
  }
  const input = panel.querySelector("input")!;
  const select = panel.querySelector("select")!;
  for (const option of select.options) option.disabled = !rates.has(option.value);
  if (!rates.has(select.value)) select.value = base;

  function convert() {
    const amount = input.valueAsNumber;
    const from = select.value;
    for (const row of rows) {
      const to = row.dataset.currency!;
      row.hidden = to === from;
      if (row.hidden) continue;
      const unit = rates.get(to)! / rates.get(from)!;
      const value = unit * amount;
      const digits = new Intl.NumberFormat(locale, { style: "currency", currency: to }).resolvedOptions().maximumFractionDigits;
      row.querySelector("strong")!.textContent =
        Number.isFinite(value) && value >= 0 ? value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "–";
      row.querySelector("small")!.textContent = Number.isFinite(unit)
        ? "1 " + from + " ≈ " + unit.toLocaleString(locale, { maximumSignificantDigits: 6 }) + " " + to
        : label("Unavailable", "환율 정보 없음");
    }
  }
  input.addEventListener("input", convert);
  select.addEventListener("change", convert);
  convert();
  panel.querySelector("[data-rates-date]")!.textContent = [label("Reference rates", "참고 환율"), date].filter(Boolean).join(" · ");
  status.hidden = true;
  panel.querySelector<HTMLElement>("[data-calculator]")!.hidden = false;
}

for (const panel of document.querySelectorAll<HTMLElement>("[data-useful-info]")) {
  panel.querySelector<HTMLElement>(".live")!.hidden = false;
  startClocks(panel);
  void loadWeather(panel.querySelector<HTMLElement>("[data-weather]")!);
  void loadRates(panel.querySelector<HTMLElement>("[data-exchange]")!);
}
