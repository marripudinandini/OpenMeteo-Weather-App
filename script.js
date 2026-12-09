// Select  HTML elements that JavaScript needs an update.
const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city");
const statusMessage = document.querySelector("#status-message");

const locationName = document.querySelector("#location-name");
const conditionElement = document.querySelector("#condition");
const temperatureElement = document.querySelector("#temperature");
const feelsLikeElement = document.querySelector("#feels-like");
const todayDateElement = document.querySelector("#today-date");

const humidityValue = document.querySelector("#humidity-value");
const windValue = document.querySelector("#wind-value");
const uvValue = document.querySelector("#uv-value");
const visibilityValue = document.querySelector("#visibility-value");

const sunriseTime = document.querySelector("#sunrise-time");
const sunsetTime = document.querySelector("#sunset-time");
const daylightTotal = document.querySelector("#daylight-total");
const forecastList = document.querySelector("#forecast-list");

// Convert Open-Meteo weather codes into readable descriptions,icons.
function getWeatherDetails(code) {
    if (code === 0) return { description: "Clear sky", icon: "☀" };
    if (code === 1) return { description: "Mainly clear", icon: "🌤" };
    if (code === 2) return { description: "Partly cloudy", icon: "⛅" };
    if (code === 3) return { description: "Overcast", icon: "☁" };
    if ([45, 48].includes(code)) return { description: "Fog", icon: "🌫" };
    if ([51, 53, 55, 56, 57].includes(code)) return { description: "Drizzle", icon: "🌦" };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { description: "Rain", icon: "🌧" };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { description: "Snow", icon: "❄" };
    if ([95, 96, 99].includes(code)) return { description: "Thunderstorm", icon: "⛈" };
    return { description: "Weather conditions", icon: "🌡" };
}

// Send city name to  Geocoding API and get its coordinates.
async function getCityCoordinates(city) {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.search = new URLSearchParams({
        name: city,
        count: "1",
        language: "en",
        format: "json"
    });

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`City search failed (HTTP ${response.status}).`);
    }

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
        throw new Error("City not found. Check the spelling and try again.");
    }

    return data.results[0];
}

//Use latitude , longitude to request weather , forecast information.
async function getWeather(latitude, longitude) {
    const url = new URL("https://api.open-meteo.com/v1/forecast");

    url.search = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        current: [
            "temperature_2m",
            "relative_humidity_2m",
            "apparent_temperature",
            "is_day",
            "weather_code",
            "wind_speed_10m"
        ].join(","),
        hourly: "visibility",
        daily: [
            "weather_code",
            "temperature_2m_max",
            "temperature_2m_min",
            "uv_index_max",
            "sunrise",
            "sunset"
        ].join(","),
        forecast_days: "5",
        timezone: "auto"
    });

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Weather request failed (HTTP ${response.status}).`);
    }

    return response.json();
}

// Format  date/time returned by API for the user's local display.
function formatTime(dateTime) {
    return new Date(dateTime).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
    });
}

function formatDate(dateString) {
    // Use midday to avoid the date shifting in some time zones.
    return new Date(`${dateString}T12:00:00`).toLocaleDateString([], {
        weekday: "short",
        month: "short",
        day: "numeric"
    });
}

// Update a highlight card and its progress meter.
function updateMetric(valueElement, meterId, value, unit, maximum) {
    valueElement.innerHTML = `${value}<small>${unit}</small>`;

    const meter = document.querySelector(`#${meterId}`);
    const percentage = Math.max(0, Math.min((Number(value) / maximum) * 100, 100));
    meter.style.width = `${percentage}%`;
}

// Find  hourly visibility value closest to  current API time.
function getCurrentVisibility(weather) {
    const times = weather.hourly.time;
    const values = weather.hourly.visibility;
    const currentTime = weather.current.time;

    let index = times.indexOf(currentTime);

    // If the exact timestamp is not present, use the closest earlier hour.
    if (index === -1) {
        index = times.findIndex(time => time > currentTime);
        index = index === -1 ? times.length - 1 : Math.max(0, index - 1);
    }

    return values[index];
}

// Display current conditions and today's highlight values.
function displayCurrentWeather(place, weather) {
    const current = weather.current;
    const today = weather.daily;
    const details = getWeatherDetails(current.weather_code);

    locationName.textContent = `⌖ ${place.name}, ${place.country || ""}`;
    conditionElement.textContent = details.description;
    temperatureElement.innerHTML = `${Math.round(current.temperature_2m)}<span>°</span>`;
    feelsLikeElement.textContent =
        `Feels like ${Math.round(current.apparent_temperature)}°`;

    todayDateElement.textContent = new Date().toLocaleDateString([], {
        weekday: "long",
        month: "long",
        day: "numeric"
    }).toUpperCase();

    updateMetric(
        humidityValue,
        "humidity-meter",
        Math.round(current.relative_humidity_2m),
        "%",
        100
    );

    updateMetric(
        windValue,
        "wind-meter",
        Math.round(current.wind_speed_10m),
        " km/h",
        50
    );

    const uv = Number(today.uv_index_max[0]).toFixed(1);
    updateMetric(uvValue, "uv-meter", uv, " / 11+", 11);

    const visibilityKm = (getCurrentVisibility(weather) / 1000).toFixed(1);
    updateMetric(
        visibilityValue,
        "visibility-meter",
        visibilityKm,
        " km",
        10
    );

    document.querySelector("#humidity-note").textContent =
        "Current relative humidity";
    document.querySelector("#wind-note").textContent =
        "Current wind speed";
    document.querySelector("#uv-note").textContent =
        "Today's maximum UV index";
    document.querySelector("#visibility-note").textContent =
        "Approximate current visibility";

    // Sunrise and sunset are returned as local date/time strings for  location.
    const sunrise = today.sunrise[0];
    const sunset = today.sunset[0];

    sunriseTime.textContent = formatTime(sunrise);
    sunsetTime.textContent = formatTime(sunset);

    const daylightMinutes = Math.round(
        (new Date(sunset) - new Date(sunrise)) / 60000
    );
    const hours = Math.floor(daylightMinutes / 60);
    const minutes = daylightMinutes % 60;

    daylightTotal.innerHTML =
        `${hours}h ${minutes}m <small>of daylight</small>`;

    document.querySelector("#data-label").textContent = "Live API data";
    document.querySelector("#weather-note").textContent =
        `✦ Weather for ${place.name}`;
}

//  Build  five forecast rows from  daily API arrays.
function displayForecast(weather) {
    const daily = weather.daily;

    forecastList.innerHTML = daily.time.map((date, index) => {
        const details = getWeatherDetails(daily.weather_code[index]);
        const maximum = Math.round(daily.temperature_2m_max[index]);
        const minimum = Math.round(daily.temperature_2m_min[index]);

        return `
            <div class="forecast-row">
                <b>${formatDate(date)}</b>
                <span class="weather-icon" aria-label="${details.description}">${details.icon}</span>
                <span class="description">${details.description}</span>
                <div class="range">
                    <i style="width:${Math.max(5, Math.min(maximum / 40 * 100, 100))}%"></i>
                </div>
                <strong>${maximum}° <small>/ ${minimum}°</small></strong>
            </div>
        `;
    }).join("");
}

// Main function: search for city, request its weather, and update  page.
let latestRequest = 0;

async function loadWeather(city) {
    const requestNumber = ++latestRequest;
    statusMessage.textContent = `Searching weather for ${city}...`;
    statusMessage.classList.remove("error");

    try {
        const place = await getCityCoordinates(city);

        if (requestNumber !== latestRequest) return;

        const weather = await getWeather(place.latitude, place.longitude);

        if (requestNumber !== latestRequest) return;

        displayCurrentWeather(place, weather);
        displayForecast(weather);

        statusMessage.textContent =
            `Weather successfully updated for ${place.name}, ${place.country || ""}.`;
    } catch (error) {
        if (requestNumber !== latestRequest) return;

        statusMessage.textContent = error.message ||
            "Something went wrong. Please try again.";
        statusMessage.classList.add("error");
    }
}

// Listen for form submission when the user searches for city.
searchForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const city = cityInput.value.trim();

    if (!city) {
        statusMessage.textContent = "Please enter a city name.";
        statusMessage.classList.add("error");
        cityInput.focus();
        return;
    }

    loadWeather(city);
});

// Load  default city when the application first opens.
loadWeather("Hyderabad");
