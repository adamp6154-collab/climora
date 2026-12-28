
const searchForm = document.getElementById("search-form");
const citySearch = document.getElementById("city-search");
const searchResults = document.getElementById("search-results");
const pageContent = document.getElementById("page-content");
const geoButton = document.getElementById("geolocation");

let selectedCity = null;
let searchTimer;
let searchId = 0;
let weatherId = 0;

const weatherCodes = {
    0: "☀️ Ciel dégagé",
    1: "🌤️ Peu nuageux",
    2: "⛅ Partiellement nuageux",
    3: "☁️ Couvert",
    45: "🌫️ Brouillard",
    48: "🌫️ Brouillard givrant",
    51: "🌧️ Bruine légère",
    53: "🌧️ Bruine modérée",
    55: "🌧️ Bruine forte",
    56: "🌧️ Bruine verglaçante",
    57: "🌧️ Bruine verglaçante forte",
    61: "🌧️ Pluie légère",
    63: "🌧️ Pluie modérée",
    65: "🌧️ Pluie forte",
    66: "🌧️ Pluie verglaçante",
    67: "🌧️ Pluie verglaçante forte",
    71: "❄️ Neige légère",
    73: "❄️ Neige modérée",
    75: "❄️ Neige forte",
    77: "❄️ Neige en grains",
    80: "🌦️ Averses légères",
    81: "🌦️ Averses modérées",
    82: "🌧️ Averses violentes",
    85: "🌨️ Averses de neige",
    86: "🌨️ Fortes averses de neige",
    95: "⛈️ Orage",
    96: "⛈️ Orage avec grêle",
    99: "⛈️ Orage violent avec grêle"
};

function element(tag, text, className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
}

function formatValue(value, unit) {
    return value == null
        ? "Indisponible"
        : `${value.toLocaleString("fr-FR")} ${unit}`;
}

// RECHERCHE DE COMMUNES

async function searchCity() {
    const query = citySearch.value.trim();
    const id = ++searchId;

    searchResults.replaceChildren();

    if (query.length < 2) return;

    searchResults.textContent = "Recherche en cours...";

    try {
        const params = new URLSearchParams({
            name: query,
            count: "10",
            language: "fr",
            format: "json"
        });

        const response = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?${params}`
        );

        if (!response.ok) throw new Error("Recherche indisponible");

        const data = await response.json();

        if (id !== searchId) return;

        searchResults.replaceChildren();

        if (!data.results?.length) {
            searchResults.textContent = "Aucune commune trouvée.";
            return;
        }

        data.results.forEach(city => {
            const location = [
                city.name,
                city.admin2,
                city.admin1,
                city.country
            ].filter(Boolean).join(" — ");

            const button = element(
                "button",
                location,
                "city-result"
            );

            button.type = "button";

            button.addEventListener("click", () => {
                selectCity(city);
            });

            searchResults.appendChild(button);
        });

    } catch (error) {
        if (id === searchId) {
            searchResults.textContent =
                "Impossible de rechercher une commune.";
        }
    }
}

citySearch.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchId++;
    searchTimer = setTimeout(searchCity, 450);
});

searchForm.addEventListener("submit", event => {
    event.preventDefault();
    clearTimeout(searchTimer);
    searchCity();
});

function selectCity(city) {
    selectedCity = city;

    clearTimeout(searchTimer);
    searchId++;

    citySearch.value = city.name;
    searchResults.replaceChildren();

    loadWeather();
}

// MÉTÉO ACTUELLE

async function loadWeather() {
    if (!selectedCity) return;

    const city = selectedCity;
    const id = ++weatherId;

    pageContent.replaceChildren(
        element("p", "Chargement de la météo...")
    );

    try {
        const params = new URLSearchParams({
            latitude: city.latitude,
            longitude: city.longitude,
            current: [
                "temperature_2m",
                "relative_humidity_2m",
                "apparent_temperature",
                "precipitation",
                "weather_code",
                "cloud_cover",
                "pressure_msl",
                "wind_speed_10m",
                "wind_direction_10m",
                "wind_gusts_10m"
            ].join(","),
            timezone: "auto",
            forecast_days: "1"
        });

        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?${params}`
        );

        if (!response.ok) throw new Error("Météo indisponible");

        const data = await response.json();

        if (id !== weatherId) return;

        if (!data.current) {
            throw new Error("Données manquantes");
        }

        const weather = data.current;

        pageContent.replaceChildren(
            element("h2", city.name),
            element(
                "div",
                formatValue(weather.temperature_2m, "°C"),
                "weather-temperature"
            ),
            element(
                "p",
                weatherCodes[weather.weather_code]
                    ?? "Conditions inconnues"
            )
        );

        const indicators = [
            ["Ressenti", weather.apparent_temperature, "°C"],
            ["Humidité", weather.relative_humidity_2m, "%"],
            ["Vent", weather.wind_speed_10m, "km/h"],
            ["Rafales", weather.wind_gusts_10m, "km/h"],
            ["Direction du vent", weather.wind_direction_10m, "°"],
            ["Pression", weather.pressure_msl, "hPa"],
            ["Couverture nuageuse", weather.cloud_cover, "%"],
            ["Précipitations récentes", weather.precipitation, "mm"]
        ];

        const grid = element("div", "", "weather-grid");

        indicators.forEach(([label, value, unit]) => {
            const card = element("article", "", "weather-card");

            card.append(
                element("h3", label),
                element("strong", formatValue(value, unit))
            );

            grid.appendChild(card);
        });

        pageContent.appendChild(grid);

        pageContent.appendChild(
            element(
                "p",
                `Données du ${weather.time.replace("T", " à ")} — heure locale`
            )
        );

        pageContent.appendChild(
            element("p", "Source : Open-Meteo — estimation météorologique issue de modèles.")
        );

    } catch (error) {
        if (id === weatherId) {
            pageContent.replaceChildren(
                element("p", "Impossible de récupérer la météo.")
            );
        }
    }
}

// GÉOLOCALISATION

geoButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
        searchResults.textContent = "Géolocalisation indisponible.";
        return;
    }

    navigator.geolocation.getCurrentPosition(
        position => {
            selectCity({
                name: "Ma position",
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            });
        },
        () => {
            searchResults.textContent =
                "Localisation refusée ou indisponible.";
        }
    );
});

// ACTUALISATION AUTOMATIQUE

setInterval(() => {
    if (selectedCity && !document.hidden) {
        loadWeather();
    }
}, 15 * 60 * 1000);
