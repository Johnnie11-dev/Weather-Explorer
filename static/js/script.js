// SafariBnB's public explore page: live hotel prices, local stays and places to relax.
// It reads destination, lat, lon, month and src from the link (see bookingLink below).
const BOOKING_URL = "https://safaribnb.co.ke/explore";
const BOOKING_SOURCE = "weather-explorer";

// open-meteo weather codes -> description and icon
const WEATHER_CODES = {
    0: ["Clear sky", "☀️"],
    1: ["Mostly clear", "🌤️"],
    2: ["Partly cloudy", "⛅"],
    3: ["Overcast", "☁️"],
    45: ["Fog", "🌫️"],
    48: ["Freezing fog", "🌫️"],
    51: ["Light drizzle", "🌦️"],
    53: ["Drizzle", "🌦️"],
    55: ["Heavy drizzle", "🌦️"],
    56: ["Freezing drizzle", "🌧️"],
    57: ["Heavy freezing drizzle", "🌧️"],
    61: ["Light rain", "🌧️"],
    63: ["Rain", "🌧️"],
    65: ["Heavy rain", "🌧️"],
    66: ["Freezing rain", "🌧️"],
    67: ["Heavy freezing rain", "🌧️"],
    71: ["Light snow", "🌨️"],
    73: ["Snow", "❄️"],
    75: ["Heavy snow", "❄️"],
    77: ["Snow grains", "❄️"],
    80: ["Light showers", "🌦️"],
    81: ["Showers", "🌧️"],
    82: ["Heavy showers", "⛈️"],
    85: ["Snow showers", "🌨️"],
    86: ["Heavy snow showers", "🌨️"],
    95: ["Thunderstorm", "⛈️"],
    96: ["Thunderstorm with hail", "⛈️"],
    99: ["Severe thunderstorm with hail", "⛈️"],
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function describe(code) {
    return WEATHER_CODES[code] || ["Unknown", "❓"];
}

// group the codes into a few looks, used for the card colors
function weatherType(code) {
    if (code === 0 || code === 1) return "clear";
    if (code === 2 || code === 3) return "cloudy";
    if (code === 45 || code === 48) return "fog";
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if (code >= 95) return "storm";
    return "cloudy";
}

// stops city names from being read as html
function escapeHtml(text) {
    const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(text).replace(/[&<>"']/g, (character) => replacements[character]);
}

/* ---------- page elements ---------- */

const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const suggestionsList = document.getElementById("suggestions");
const locationButton = document.getElementById("location-button");
const message = document.getElementById("message");

const resultsSection = document.getElementById("results");
const tabButtons = document.querySelectorAll(".tab");
const tabPanels = document.querySelectorAll(".tab-panel");

const currentSection = document.getElementById("current");
const hourlyStrip = document.getElementById("hourly-strip");
const dailyList = document.getElementById("daily-list");

const metricButton = document.getElementById("unit-metric");
const imperialButton = document.getElementById("unit-imperial");
const themeButton = document.getElementById("theme-button");

const historyForm = document.getElementById("history-form");
const startInput = document.getElementById("start-date");
const endInput = document.getElementById("end-date");
const historyMessage = document.getElementById("history-message");
const historySummary = document.getElementById("history-summary");
const historyTableWrap = document.getElementById("history-table-wrap");

const trendsYears = document.getElementById("trends-years");
const trendsMessage = document.getElementById("trends-message");
const trendsResults = document.getElementById("trends-results");
const trendsHighlights = document.getElementById("trends-highlights");

const travelMessage = document.getElementById("travel-message");
const travelResults = document.getElementById("travel-results");
const travelBest = document.getElementById("travel-best");
const travelMonths = document.getElementById("travel-months");
const travelNote = document.getElementById("travel-note");
const travelAction = document.getElementById("travel-action");

/* ---------- state ---------- */

// latest search and its data, kept so we can redraw when the units or theme change
let currentPlace = null;
let lastForecast = null;
let lastHistory = null;
let lastTrends = null;
let activeTab = "forecast";

// "metric" or "imperial", saved in the browser
let units = "metric";
try {
    if (localStorage.getItem("units") === "imperial") {
        units = "imperial";
    }
} catch (error) {
    // storage can be blocked (private windows), the default is fine
}

/* ---------- units and formatting ---------- */
// the server always sends metric, these convert for display

function isImperial() {
    return units === "imperial";
}

function round(value, decimals) {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
}

function convertTemp(celsius) {
    return isImperial() ? (celsius * 9) / 5 + 32 : celsius;
}

function convertWind(kmh) {
    return isImperial() ? kmh * 0.621371 : kmh;
}

function convertRain(mm) {
    return isImperial() ? mm / 25.4 : mm;
}

function tempUnit() {
    return isImperial() ? "°F" : "°C";
}

function windUnit() {
    return isImperial() ? "mph" : "km/h";
}

function rainUnit() {
    return isImperial() ? "in" : "mm";
}

function rainDecimals() {
    return isImperial() ? 2 : 1;
}

// "29°C", or just "29°" when withUnit is false. missing data shows a dash
function showTemp(celsius, decimals = 0, withUnit = true) {
    if (celsius === null || celsius === undefined) return "–";
    const value = round(convertTemp(celsius), decimals).toFixed(decimals);
    return withUnit ? `${value}${tempUnit()}` : `${value}°`;
}

function showWind(kmh) {
    if (kmh === null || kmh === undefined) return "–";
    return `${round(convertWind(kmh), 1)} ${windUnit()}`;
}

function showRain(mm) {
    if (mm === null || mm === undefined) return "–";
    return `${round(convertRain(mm), rainDecimals()).toFixed(rainDecimals())} ${rainUnit()}`;
}

function updateUnitButtons() {
    metricButton.classList.toggle("active", units === "metric");
    imperialButton.classList.toggle("active", units === "imperial");
}

// switch units and redraw whatever is on screen
function setUnits(newUnits) {
    units = newUnits;
    try {
        localStorage.setItem("units", units);
    } catch (error) {
        // not being able to save it is fine
    }
    updateUnitButtons();

    if (lastForecast) {
        renderCurrent(currentPlace, lastForecast);
        renderHourly(lastForecast);
        renderDaily(lastForecast);
    }
    if (lastHistory) renderHistory(lastHistory);
    if (lastTrends) renderTrends(lastTrends);
}

metricButton.addEventListener("click", () => setUnits("metric"));
imperialButton.addEventListener("click", () => setUnits("imperial"));
updateUnitButtons();

/* ---------- light and dark theme ---------- */
// the starting theme is set by the script in the <head>

function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function updateThemeButton() {
    const isDark = currentTheme() === "dark";
    themeButton.textContent = isDark ? "☀️" : "🌙";
    themeButton.title = isDark ? "Switch to light mode" : "Switch to dark mode";
}

themeButton.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
        localStorage.setItem("theme", next);
    } catch (error) {
        // not being able to save it is fine
    }
    updateThemeButton();

    // redraw the charts so they pick up the new colors
    if (lastTrends) renderTrends(lastTrends);
});

updateThemeButton();

// charts are drawn on a canvas, so they need the theme colors passed in
function applyChartTheme() {
    const styles = getComputedStyle(document.documentElement);
    Chart.defaults.color = styles.getPropertyValue("--muted").trim();
    Chart.defaults.borderColor = styles.getPropertyValue("--border").trim();
}

/* ---------- messages ---------- */

function showMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("error", isError);
}

function showHistoryMessage(text, isError = false) {
    historyMessage.textContent = text;
    historyMessage.classList.toggle("error", isError);
}

// the climate and travel tabs share the same data, so they share the message too
function showTrendsMessage(text, isError = false) {
    for (const element of [trendsMessage, travelMessage]) {
        element.textContent = text;
        element.classList.toggle("error", isError);
    }
}

/* ---------- tabs ---------- */

function showTab(name) {
    activeTab = name;

    tabButtons.forEach((button) => {
        const isActive = button.dataset.tab === name;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-selected", String(isActive));
    });
    tabPanels.forEach((panel) => {
        panel.classList.toggle("hidden", panel.id !== `tab-${name}`);
    });

    // climate and travel both need the climate data, load it the first time
    if (name === "climate" || name === "travel") {
        ensureTrends();
    }

    // charts need a visible canvas to size themselves, so draw them once the tab is open
    if (name === "climate" && lastTrends) {
        drawCharts(lastTrends);
    }
}

tabButtons.forEach((button) => {
    button.addEventListener("click", () => showTab(button.dataset.tab));
});

/* ---------- local time clock ---------- */

let clockTimer = null;

// ticks every second in the searched city's time zone
function startClock(timezone) {
    const clock = document.getElementById("local-time");

    function update() {
        const now = new Date();
        const time = now.toLocaleTimeString("en-US", {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
        const date = now.toLocaleDateString("en-US", {
            timeZone: timezone,
            weekday: "long",
            month: "long",
            day: "numeric",
        });
        clock.textContent = `🕒 ${time} · ${date}`;
    }

    clearInterval(clockTimer); // stop the old city's clock
    update();
    clockTimer = setInterval(update, 1000);
}

/* ---------- forecast tab ---------- */

function renderCurrent(place, forecast) {
    const code = forecast.current.weather_code;
    const isDay = forecast.current.is_day !== 0;
    const [description, dayIcon] = describe(code);
    const icon = !isDay && (code === 0 || code === 1) ? "🌙" : dayIcon;
    const placeName = escapeHtml(place.country ? `${place.name}, ${place.country}` : place.name);

    // card colors follow the weather and get darker at night
    currentSection.className = `card hero weather-${weatherType(code)}${isDay ? "" : " night"}`;

    currentSection.innerHTML = `
        <div class="place">${placeName}</div>
        <div class="local-time" id="local-time"></div>
        <div class="icon">${icon}</div>
        <div class="temp">${showTemp(forecast.current.temperature_2m)}</div>
        <div class="description">${description}</div>
        <div class="details">
            <span>💧 ${forecast.current.relative_humidity_2m}% humidity</span>
            <span>💨 ${showWind(forecast.current.wind_speed_10m)} wind</span>
        </div>
    `;
    startClock(forecast.timezone);
}

function renderHourly(forecast) {
    const hourly = forecast.hourly;

    // start at the current hour. times are strings like "2026-12-12T15:00" in the city's own time
    const currentHour = forecast.current.time.slice(0, 13);
    let start = hourly.time.findIndex((time) => time.slice(0, 13) >= currentHour);
    if (start === -1) start = 0;

    const end = Math.min(start + 24, hourly.time.length);
    let html = "";

    for (let i = start; i < end; i++) {
        const [description, icon] = describe(hourly.weather_code[i]);
        const label = i === start ? "Now" : hourly.time[i].slice(11, 16);
        const chance = hourly.precipitation_probability[i];

        html += `
            <div class="hour" title="${description}">
                <div class="hour-time">${label}</div>
                <div class="hour-icon">${icon}</div>
                <div class="hour-temp">${showTemp(hourly.temperature_2m[i], 0, false)}</div>
                <div class="hour-rain">${chance === null ? "" : `💧 ${chance}%`}</div>
            </div>
        `;
    }

    hourlyStrip.innerHTML = html;
}

function renderDaily(forecast) {
    const daily = forecast.daily;
    let html = "";

    for (let i = 0; i < daily.time.length; i++) {
        const date = new Date(daily.time[i] + "T00:00:00");
        const dayName = i === 0 ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" });
        const [description, icon] = describe(daily.weather_code[i]);

        html += `
            <div class="day-row" title="${description}">
                <span class="day-name">${dayName}</span>
                <span class="day-icon">${icon}</span>
                <span class="day-rain">🌧 ${showRain(daily.precipitation_sum[i])}</span>
                <span class="day-range">${showTemp(daily.temperature_2m_max[i], 0, false)} / ${showTemp(daily.temperature_2m_min[i], 0, false)}</span>
            </div>
        `;
    }

    dailyList.innerHTML = html;
}

/* ---------- past weather tab ---------- */

// Date -> "YYYY-MM-DD" in local time, which is what date inputs want
function toInputDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// "2024-03-05" -> "Mar 5, 2024"
function formatDate(isoDate) {
    return new Date(isoDate + "T00:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

// allowed date range, and the default is the last week the archive has
function setupHistoryDates() {
    const latest = new Date();
    latest.setDate(latest.getDate() - 5);

    const start = new Date(latest);
    start.setDate(start.getDate() - 6);

    startInput.min = endInput.min = "1940-01-01";
    startInput.max = endInput.max = toInputDate(latest);
    startInput.value = toInputDate(start);
    endInput.value = toInputDate(latest);
}

function clearHistoryResults() {
    lastHistory = null;
    showHistoryMessage("");
    historySummary.innerHTML = "";
    historyTableWrap.innerHTML = "";
    historyTableWrap.classList.add("hidden");
}

function renderHistory(history) {
    const d = history.daily;
    let hottest = null;
    let coldest = null;
    let tempSum = 0;
    let tempCount = 0;
    let totalRain = 0;
    let rainyDays = 0;

    // loop over the days and skip any with missing data
    for (let i = 0; i < d.time.length; i++) {
        if (d.temperature_2m_max[i] !== null) {
            if (hottest === null || d.temperature_2m_max[i] > d.temperature_2m_max[hottest]) {
                hottest = i;
            }
        }
        if (d.temperature_2m_min[i] !== null) {
            if (coldest === null || d.temperature_2m_min[i] < d.temperature_2m_min[coldest]) {
                coldest = i;
            }
        }
        if (d.temperature_2m_mean[i] !== null) {
            tempSum += d.temperature_2m_mean[i];
            tempCount++;
        }
        if (d.precipitation_sum[i] !== null) {
            totalRain += d.precipitation_sum[i];
            if (d.precipitation_sum[i] >= 1) {
                rainyDays++;
            }
        }
    }

    if (hottest === null || tempCount === 0) {
        showHistoryMessage("No data is available for these dates.", true);
        return;
    }

    showHistoryMessage("");

    historySummary.innerHTML = `
        <div class="stat"><div class="label">Average temp</div><div class="value">${showTemp(tempSum / tempCount, 1)}</div></div>
        <div class="stat"><div class="label">Hottest day</div><div class="value">${showTemp(d.temperature_2m_max[hottest], 1)}</div><div class="sub">${formatDate(d.time[hottest])}</div></div>
        <div class="stat"><div class="label">Coldest day</div><div class="value">${showTemp(d.temperature_2m_min[coldest], 1)}</div><div class="sub">${formatDate(d.time[coldest])}</div></div>
        <div class="stat"><div class="label">Total rain</div><div class="value">${showRain(totalRain)}</div><div class="sub">${rainyDays} rainy days</div></div>
    `;

    let rows = "";
    for (let i = 0; i < d.time.length; i++) {
        const [description, icon] = describe(d.weather_code[i]);
        rows += `
            <tr>
                <td>${formatDate(d.time[i])}</td>
                <td title="${description}">${icon}</td>
                <td>${showTemp(d.temperature_2m_max[i], 1, false)}</td>
                <td>${showTemp(d.temperature_2m_min[i], 1, false)}</td>
                <td>${showRain(d.precipitation_sum[i])}</td>
            </tr>
        `;
    }

    historyTableWrap.innerHTML = `
        <table>
            <thead>
                <tr><th>Date</th><th>Weather</th><th>High</th><th>Low</th><th>Rain</th></tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
    `;
    historyTableWrap.classList.remove("hidden");
}

async function loadHistory(start, end) {
    clearHistoryResults();
    showHistoryMessage("Loading...");

    try {
        const url =
            `/api/history?lat=${currentPlace.latitude}&lon=${currentPlace.longitude}` +
            `&start=${start}&end=${end}`;
        const response = await fetch(url);
        const data = await response.json();

        if (!response.ok) {
            showHistoryMessage(data.error || "Something went wrong.", true);
            return;
        }

        lastHistory = data.history;
        renderHistory(lastHistory);
    } catch (error) {
        showHistoryMessage("Could not connect to the server.", true);
    }
}

historyForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (currentPlace) {
        loadHistory(startInput.value, endInput.value);
    }
});

/* ---------- climate data (used by the climate and travel tabs) ---------- */

let trendsRequestId = 0; // used to ignore answers that arrive after a newer request
let trendsLoading = false;

function clearTrendsResults() {
    lastTrends = null;
    showTrendsMessage("");
    trendsResults.classList.add("hidden");
    travelResults.classList.add("hidden");
}

// load the climate data the first time it's needed for a place
function ensureTrends() {
    if (currentPlace && !lastTrends && !trendsLoading) {
        loadTrends(trendsYears.value);
    }
}

async function loadTrends(years) {
    const requestId = ++trendsRequestId;
    trendsLoading = true;
    clearTrendsResults();
    showTrendsMessage("Loading climate data... longer periods can take a few seconds.");

    try {
        const url =
            `/api/trends?lat=${currentPlace.latitude}&lon=${currentPlace.longitude}&years=${years}`;
        const response = await fetch(url);
        const data = await response.json();

        if (requestId !== trendsRequestId) return; // a newer request replaced this one
        trendsLoading = false;

        if (!response.ok) {
            showTrendsMessage(data.error || "Something went wrong.", true);
            return;
        }

        showTrendsMessage("");
        lastTrends = data.trends;
        renderTrends(lastTrends);
    } catch (error) {
        if (requestId !== trendsRequestId) return;
        trendsLoading = false;
        showTrendsMessage("Could not connect to the server.", true);
    }
}

// changing the years reloads the data
trendsYears.addEventListener("change", () => {
    if (currentPlace) {
        loadTrends(trendsYears.value);
    }
});

function renderTrends(trends) {
    renderClimate(trends);
    renderTravel(trends);
}

/* ---------- climate tab ---------- */

// chart.js keeps each chart attached to its canvas, so remember them to replace later
let monthlyChart = null;
let yearlyChart = null;

function renderClimate(trends) {
    const months = trends.months;

    // find the warmest, coolest, wettest and driest months
    const warmest = months.reduce((a, b) => (b.avg_temp > a.avg_temp ? b : a));
    const coolest = months.reduce((a, b) => (b.avg_temp < a.avg_temp ? b : a));
    const wettest = months.reduce((a, b) => (b.avg_rain > a.avg_rain ? b : a));
    const driest = months.reduce((a, b) => (b.avg_rain < a.avg_rain ? b : a));

    trendsHighlights.innerHTML = `
        <span>🔥 Warmest: ${MONTH_NAMES[warmest.month - 1]} (${showTemp(warmest.avg_temp, 1)})</span>
        <span>❄️ Coolest: ${MONTH_NAMES[coolest.month - 1]} (${showTemp(coolest.avg_temp, 1)})</span>
        <span>🌧 Wettest: ${MONTH_NAMES[wettest.month - 1]} (${showRain(wettest.avg_rain)})</span>
        <span>☀️ Driest: ${MONTH_NAMES[driest.month - 1]} (${showRain(driest.avg_rain)})</span>
        <small>Based on ${trends.first_year}–${trends.last_year}</small>
    `;
    trendsResults.classList.remove("hidden");

    // only draw if this tab is showing (showTab draws them when you open it)
    if (activeTab === "climate") {
        drawCharts(trends);
    }
}

function drawCharts(trends) {
    const months = trends.months;
    applyChartTheme();

    if (monthlyChart) monthlyChart.destroy();
    monthlyChart = new Chart(document.getElementById("monthly-chart"), {
        type: "bar",
        data: {
            labels: months.map((m) => MONTH_NAMES[m.month - 1]),
            datasets: [
                {
                    type: "bar",
                    label: `Rain (${rainUnit()})`,
                    data: months.map((m) => round(convertRain(m.avg_rain), rainDecimals())),
                    backgroundColor: "rgba(47, 111, 237, 0.45)",
                    yAxisID: "yRain",
                    order: 1,
                },
                {
                    type: "line",
                    label: `Avg temperature (${tempUnit()})`,
                    data: months.map((m) => round(convertTemp(m.avg_temp), 1)),
                    borderColor: "#e4572e",
                    backgroundColor: "#e4572e",
                    tension: 0.3,
                    yAxisID: "yTemp",
                    order: 0,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                yTemp: {
                    type: "linear",
                    position: "left",
                    title: { display: true, text: `Temperature (${tempUnit()})` },
                },
                yRain: {
                    type: "linear",
                    position: "right",
                    beginAtZero: true,
                    title: { display: true, text: `Rain (${rainUnit()})` },
                    grid: { drawOnChartArea: false },
                },
            },
        },
    });

    if (yearlyChart) yearlyChart.destroy();
    yearlyChart = new Chart(document.getElementById("yearly-chart"), {
        type: "line",
        data: {
            labels: trends.years.map((y) => y.year),
            datasets: [
                {
                    label: `Average temperature (${tempUnit()})`,
                    data: trends.years.map((y) => round(convertTemp(y.avg_temp), 1)),
                    borderColor: "#e4572e",
                    backgroundColor: "#e4572e",
                    tension: 0.2,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { title: { display: true, text: `Temperature (${tempUnit()})` } },
            },
        },
    });
}

/* ---------- travel tab ---------- */

// the next of the suggested months, counting the current month, so the stay lands in good weather
function nextGoodMonth(picks) {
    const now = new Date().getMonth() + 1;
    const ahead = (m) => (m.month - now + 12) % 12;
    const next = [...picks].sort((a, b) => ahead(a) - ahead(b))[0];
    return next ? next.month : null;
}

// link to the booking site for a place, with coordinates so it doesn't have to look the city up
function bookingLink(place, month) {
    const url = new URL(BOOKING_URL);
    if (place.named) {
        url.searchParams.set(
            "destination",
            place.country ? `${place.name}, ${place.country}` : place.name
        );
    }
    url.searchParams.set("lat", Number(place.latitude).toFixed(4));
    url.searchParams.set("lon", Number(place.longitude).toFixed(4));
    if (month) url.searchParams.set("month", String(month));
    url.searchParams.set("src", BOOKING_SOURCE);
    return url.toString();
}

function renderTravel(trends) {
    const placeName = currentPlace.country
        ? `${currentPlace.name}, ${currentPlace.country}`
        : currentPlace.name;

    // months rated good or better, best first. if there are none, show the closest three
    const ranked = [...trends.months].sort((a, b) => b.score - a.score);
    const comfortable = ranked.filter((m) => m.score >= 55);
    const picks = (comfortable.length > 0 ? comfortable : ranked)
        .slice(0, 3)
        .sort((a, b) => a.month - b.month);
    const pickNames = picks.map((m) => MONTH_NAMES[m.month - 1]).join(", ");

    travelBest.innerHTML =
        comfortable.length > 0
            ? `⭐ Best months to visit <strong>${escapeHtml(placeName)}</strong>: ${pickNames}`
            : `No month looks especially comfortable in <strong>${escapeHtml(placeName)}</strong>. ` +
              `The best of the year: ${pickNames}`;

    travelMonths.innerHTML = trends.months
        .map(
            (m) => `
                <div class="month-chip rating-${m.rating}">
                    <div class="chip-month">${MONTH_NAMES[m.month - 1]}</div>
                    <div class="chip-rating">${m.rating}</div>
                    <div class="chip-detail">${showTemp(m.avg_temp, 0, false)} · ${showRain(m.avg_rain)}</div>
                </div>
            `
        )
        .join("");

    // 18 and 26 match IDEAL_TEMP_LOW and IDEAL_TEMP_HIGH in services/travel.py
    travelNote.textContent =
        `Comfort rating from average temperature (ideal ${showTemp(18)}–${showTemp(26)}) ` +
        `and rainfall, ${trends.first_year}–${trends.last_year}. ` +
        `It doesn't account for crowds, prices, humidity or local events.`;

    const linkLabel = currentPlace.named
        ? `🏨 Hotels & places to relax in ${escapeHtml(currentPlace.name)} →`
        : "🏨 Hotels & places to relax near you →";
    travelAction.innerHTML = `
        <a class="button-link" href="${escapeHtml(bookingLink(currentPlace, nextGoodMonth(picks)))}" target="_blank" rel="noopener noreferrer">
            ${linkLabel}
        </a>
        <p class="fineprint">Opens SafariBnB in a new tab with live prices for your best travel month.</p>
    `;

    travelResults.classList.remove("hidden");
}

/* ---------- city suggestions ---------- */

let suggestions = [];
let activeIndex = -1; // suggestion highlighted with the arrow keys, -1 means none
let suggestTimer = null;
let suggestRequestId = 0; // used to ignore answers that arrive late

// "Springfield, Illinois", skips the region when it just repeats the name
function suggestionLabel(suggestion) {
    if (suggestion.admin1 && suggestion.admin1 !== suggestion.name) {
        return `${suggestion.name}, ${suggestion.admin1}`;
    }
    return suggestion.name;
}

function hideSuggestions() {
    suggestionsList.classList.add("hidden");
    suggestionsList.innerHTML = "";
    suggestions = [];
    activeIndex = -1;
}

function renderSuggestions() {
    if (suggestions.length === 0) {
        hideSuggestions();
        return;
    }

    suggestionsList.innerHTML = suggestions
        .map(
            (suggestion, index) => `
                <li role="option" data-index="${index}" class="${index === activeIndex ? "active" : ""}">
                    <div>${escapeHtml(suggestionLabel(suggestion))}</div>
                    <div class="sub">${escapeHtml(suggestion.country)}</div>
                </li>
            `
        )
        .join("");
    suggestionsList.classList.remove("hidden");
}

async function fetchSuggestions(query) {
    const requestId = ++suggestRequestId;

    try {
        const response = await fetch(`/api/suggest?${new URLSearchParams({ q: query })}`);
        const data = await response.json();

        if (requestId !== suggestRequestId) return; // a newer request replaced this one

        suggestions = response.ok ? data.suggestions : [];
        activeIndex = -1;
        renderSuggestions();
    } catch (error) {
        // suggestions are a bonus, so ignore failures
    }
}

function chooseSuggestion(suggestion) {
    clearTimeout(suggestTimer);
    suggestRequestId++; // cancel any answer still on its way

    const label = suggestionLabel(suggestion);
    input.value = label;
    hideSuggestions();

    searchWeather(
        new URLSearchParams({
            lat: suggestion.latitude,
            lon: suggestion.longitude,
            name: label,
            country: suggestion.country,
        })
    );
}

// wait for a pause in typing so we don't ask the server on every key
input.addEventListener("input", () => {
    clearTimeout(suggestTimer);
    const query = input.value.trim();

    if (query.length < 2) {
        suggestRequestId++;
        hideSuggestions();
        return;
    }

    suggestTimer = setTimeout(() => fetchSuggestions(query), 300);
});

input.addEventListener("keydown", (event) => {
    if (suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
        event.preventDefault();
        activeIndex = (activeIndex + 1) % suggestions.length;
        renderSuggestions();
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        activeIndex = activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1;
        renderSuggestions();
    } else if (event.key === "Escape") {
        hideSuggestions();
    } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        chooseSuggestion(suggestions[activeIndex]);
    }
});

// mousedown fires before the input loses focus, so the click isn't lost
suggestionsList.addEventListener("mousedown", (event) => {
    const item = event.target.closest("li");
    if (!item) return;

    event.preventDefault();
    chooseSuggestion(suggestions[Number(item.dataset.index)]);
});

// clicking anywhere else closes the list
document.addEventListener("click", (event) => {
    if (!event.target.closest(".search-box")) {
        hideSuggestions();
    }
});

/* ---------- search ---------- */

// params is either a city name or coordinates (from a suggestion or the location button)
async function searchWeather(params) {
    showMessage("Loading...");
    resultsSection.classList.add("hidden");

    // forget any climate request still on its way for the previous place
    trendsRequestId++;
    trendsLoading = false;

    try {
        const response = await fetch(`/api/weather?${params}`);
        const data = await response.json();

        if (!response.ok) {
            showMessage(data.error || "Something went wrong.", true);
            return;
        }

        showMessage("");
        currentPlace = data.place;
        lastForecast = data.forecast;
        renderCurrent(data.place, data.forecast);
        renderHourly(data.forecast);
        renderDaily(data.forecast);

        // reset the other tabs and start on the forecast
        clearHistoryResults();
        setupHistoryDates();
        clearTrendsResults();
        resultsSection.classList.remove("hidden");
        showTab("forecast");
    } catch (error) {
        showMessage("Could not connect to the server.", true);
    }
}

// runs on Search click, or Enter with nothing highlighted
form.addEventListener("submit", (event) => {
    event.preventDefault(); // stops the page reloading
    clearTimeout(suggestTimer);
    suggestRequestId++;
    hideSuggestions();

    const city = input.value.trim();
    if (city) {
        searchWeather(new URLSearchParams({ city }));
    }
});

// runs when the location button is clicked
locationButton.addEventListener("click", () => {
    hideSuggestions();

    if (!navigator.geolocation) {
        showMessage("Your browser does not support location.", true);
        return;
    }

    showMessage("Finding your location...");

    navigator.geolocation.getCurrentPosition(
        (position) => {
            searchWeather(
                new URLSearchParams({
                    lat: position.coords.latitude,
                    lon: position.coords.longitude,
                })
            );
        },
        (error) => {
            const reasons = {
                1: "Location permission was denied.",
                2: "Your location is not available right now.",
                3: "Finding your location took too long.",
            };
            showMessage(reasons[error.code] || "Could not get your location.", true);
        },
        { timeout: 10000 }
    );
});