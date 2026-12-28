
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
    if (selectedCity && !document.hidden && climoraPreferences.autoRefresh) {
        loadWeather();
    }
}, 15 * 60 * 1000);

// MODULE PRÉVISIONS MÉTÉOROLOGIQUES

let activePage = "accueil";
let forecastRequestId = 0;

const originalLoadWeather = loadWeather;

function createForecastCard(title, lines) {
    const card = element("article", "", "weather-card");

    card.appendChild(element("h3", title));

    lines.forEach(line => {
        card.appendChild(element("p", line));
    });

    return card;
}

function formatDay(date) {
    return new Date(date + "T12:00:00Z").toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC"
    });
}

async function loadForecast() {
    const id = ++forecastRequestId;

    if (!selectedCity) {
        pageContent.replaceChildren(
            element("h2", "Prévisions météorologiques"),
            element("p", "Sélectionnez une commune.")
        );
        return;
    }

    pageContent.replaceChildren(
        element("p", "Chargement des prévisions...")
    );

    try {
        const params = new URLSearchParams({
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude,
            hourly: [
                "temperature_2m",
                "precipitation_probability",
                "weather_code",
                "wind_speed_10m"
            ].join(","),
            daily: [
                "weather_code",
                "temperature_2m_max",
                "temperature_2m_min",
                "precipitation_probability_max"
            ].join(","),
            current: "temperature_2m",
            timezone: "auto",
            forecast_days: "14"
        });

        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?${params}`
        );

        if (!response.ok) {
            throw new Error("Prévisions indisponibles");
        }

        const data = await response.json();

        if (id !== forecastRequestId || activePage !== "previsions") {
            return;
        }

        pageContent.replaceChildren(
            element("h2", `Prévisions — ${selectedCity.name}`)
        );

        // PRÉVISIONS HORAIRES

        pageContent.appendChild(
            element("h3", "Les 48 prochaines heures")
        );

        const hourlyGrid = element("div", "", "weather-grid");

        const currentHour = data.current.time.slice(0, 13);

        const start = data.hourly.time.findIndex(
            time => time.slice(0, 13) >= currentHour
        );

        const first = Math.max(0, start);
        const end = Math.min(first + 48, data.hourly.time.length);

        for (let i = first; i < end; i++) {
            const time = data.hourly.time[i];
            const date = time.slice(0, 10);
            const hour = time.slice(11, 16);

            hourlyGrid.appendChild(
                createForecastCard(
                    `${formatDay(date)} — ${hour}`,
                    [
                        weatherCodes[data.hourly.weather_code[i]]
                            ?? "Conditions inconnues",

                        formatValue(
                            data.hourly.temperature_2m[i], "°C"
                        ),

                        `Pluie : ${formatValue(
                            data.hourly.precipitation_probability[i], "%"
                        )}`,

                        `Vent : ${formatValue(
                            data.hourly.wind_speed_10m[i], "km/h"
                        )}`
                    ]
                )
            );
        }

       
function drawForecastChart(title, values, unit, type) {
    const validValues = values.filter(Number.isFinite);

    if (validValues.length === 0) return;

    const container = element("section", "", "forecast-chart");
    container.style.margin = "24px 0";
    container.style.overflowX = "auto";

    container.appendChild(element("h3", title));

    const canvas = document.createElement("canvas");

    canvas.width = 1000;
    canvas.height = 260;
    canvas.style.width = "100%";
    canvas.style.minWidth = "700px";

    canvas.setAttribute("role", "img");
    canvas.setAttribute(
        "aria-label",
        title + ". Les valeurs détaillées figurent dans les prévisions horaires."
    );

    container.appendChild(canvas);
    pageContent.appendChild(container);

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const left = 60;
    const right = 25;
    const top = 25;
    const bottom = 40;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const min = type === "bar"
        ? 0
        : Math.floor(Math.min(...validValues)) - 2;

    const max = type === "bar"
        ? 100
        : Math.ceil(Math.max(...validValues)) + 2;

    const getX = i =>
        left + (i / Math.max(1, values.length - 1)) * chartWidth;

    const getY = value =>
        top + ((max - value) / (max - min)) * chartHeight;

    ctx.font = "13px Arial";
    ctx.fillStyle = "#717e78";

    // Graduations verticales

    for (let i = 0; i <= 4; i++) {
        const value = min + ((max - min) / 4) * i;
        const y = getY(value);

        ctx.strokeStyle = "#dce4df";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();

        ctx.fillText(
            `${Number(value.toFixed(1))}${unit}`,
            5,
            y + 4
        );
    }

    // Horaires

    for (let i = 0; i < values.length; i += 6) {
        const time = data.hourly.time[first + i].slice(11, 16);

        ctx.fillText(
            time,
            getX(i) - 15,
            height - 12
        );
    }

    // Courbe des températures

    if (type === "line") {
        ctx.strokeStyle = "#b17c42";
        ctx.lineWidth = 3;
        ctx.beginPath();

        let started = false;

        values.forEach((value, i) => {
            if (!Number.isFinite(value)) {
                started = false;
                return;
            }

            if (!started) {
                ctx.moveTo(getX(i), getY(value));
                started = true;
            } else {
                ctx.lineTo(getX(i), getY(value));
            }
        });

        ctx.stroke();

        ctx.fillStyle = "#9a6937";

        values.forEach((value, i) => {
            if (!Number.isFinite(value)) return;

            ctx.beginPath();
            ctx.arc(getX(i), getY(value), 3, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // Histogramme des précipitations

    if (type === "bar") {
        ctx.fillStyle = "#747880";

        const barWidth =
            (chartWidth / values.length) * 0.65;

        values.forEach((value, i) => {
            if (!Number.isFinite(value)) return;

            ctx.fillRect(
                getX(i) - barWidth / 2,
                getY(value),
                barWidth,
                getY(0) - getY(value)
            );
        });
    }
}

// Création des graphiques

drawForecastChart(
    "Évolution des températures",
    data.hourly.temperature_2m.slice(first, end),
    "°C",
    "line"
);

drawForecastChart(
    "Probabilité de précipitations",
    data.hourly.precipitation_probability.slice(first, end),
    "%",
    "bar"
);

        pageContent.appendChild(hourlyGrid);
        // PRÉVISIONS SUR 7 JOURS

        pageContent.appendChild(
            element("h3", "Prévisions sur 7 jours")
        );

        const dailyGrid = element("div", "", "weather-grid");

        for (let i = 0; i < Math.min(7, data.daily.time.length); i++) {
            dailyGrid.appendChild(
                createForecastCard(
                    formatDay(data.daily.time[i]),
                    [
                        weatherCodes[data.daily.weather_code[i]]
                            ?? "Conditions inconnues",

                        `Min : ${formatValue(
                            data.daily.temperature_2m_min[i], "°C"
                        )}`,

                        `Max : ${formatValue(
                            data.daily.temperature_2m_max[i], "°C"
                        )}`,

                        `Pluie : ${formatValue(
                            data.daily.precipitation_probability_max[i], "%"
                        )}`
                    ]
                )
            );
        }

        pageContent.appendChild(dailyGrid);

        // TENDANCES À 14 JOURS

        pageContent.appendChild(
            element("h3", "Tendances du 8e au 14e jour")
        );

        pageContent.appendChild(
            element("p", "Ces tendances comportent une incertitude plus importante.")
        );

        const trendGrid = element("div", "", "weather-grid");

        for (let i = 7; i < Math.min(14, data.daily.time.length); i++) {
            trendGrid.appendChild(
                createForecastCard(
                    formatDay(data.daily.time[i]),
                    [
                        `Min : ${formatValue(
                            data.daily.temperature_2m_min[i], "°C"
                        )}`,

                        `Max : ${formatValue(
                            data.daily.temperature_2m_max[i], "°C"
                        )}`
                    ]
                )
            );
        }

        pageContent.appendChild(trendGrid);

        pageContent.appendChild(
            element("p", "Source : Open-Meteo")
        );

    } catch (error) {
        if (id === forecastRequestId && activePage === "previsions") {
            pageContent.replaceChildren(
                element("p", "Impossible de charger les prévisions.")
            );
        }
    }
}

// GESTION DES ONGLETS

function navigateTo(page) {
    forecastRequestId++;
    weatherId++;

    activePage = page;

    document.querySelectorAll(".navigation button").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    if (page === "accueil") {
        if (selectedCity) {
            originalLoadWeather();
        } else {
            pageContent.replaceChildren(
                element("h2", "Météo actuelle"),
                element("p", "Sélectionnez une commune.")
            );
        }
        return;
    }

    if (page === "previsions") {
        loadForecast();
        return;
    }

    const names = {
        carte: "Carte de France",
        radar: "Radar météorologique",
        vigilance: "Vigilance",
        air: "Qualité de l'air",
        favoris: "Favoris",
        parametres: "Paramètres",
        apropos: "À propos"
    };

    pageContent.replaceChildren(
        element("h2", names[page] ?? page),
        element("p", "Module en cours de développement.")
    );
}

document.querySelectorAll(".navigation button").forEach(button => {
    button.addEventListener("click", () => {
        navigateTo(button.dataset.page);
    });
});

// ADAPTATION DE L'ACTUALISATION À L'ONGLET ACTIF

loadWeather = async function () {
    if (activePage === "accueil") {
        return originalLoadWeather();
    }

    if (activePage === "previsions") {
        return loadForecast();
    }
};

// MODULE CARTOGRAPHIQUE CLIMORA

let climoraMap = null;
const mapWeatherCache = new Map();

const originalNavigateTo = navigateTo;

function loadFranceMap() {
    pageContent.replaceChildren(
        element("h2", "Carte météorologique de France")
    );

    if (typeof L === "undefined") {
        pageContent.appendChild(
            element("p", "Le moteur cartographique est indisponible.")
        );
        return;
    }

    const territories = {
        metropole: [46.6, 2.5, 6],
        guadeloupe: [16.22, -61.55, 10],
        martinique: [14.65, -61.02, 10],
        guyane: [3.95, -53.1, 7],
        reunion: [-21.13, 55.53, 10],
        mayotte: [-12.82, 45.15, 11]
    };

    const toolbar = element("div", "", "map-toolbar");

    const territorySelect = document.createElement("select");
    territorySelect.setAttribute("aria-label", "Territoire");

    const options = [
        ["metropole", "France métropolitaine et Corse"],
        ["guadeloupe", "Guadeloupe"],
        ["martinique", "Martinique"],
        ["guyane", "Guyane"],
        ["reunion", "La Réunion"],
        ["mayotte", "Mayotte"]
    ];

    options.forEach(([value, name]) => {
        const option = element("option", name);
        option.value = value;
        territorySelect.appendChild(option);
    });

    const resetButton = element("button", "Vue nationale");

    toolbar.append(territorySelect, resetButton);
    pageContent.appendChild(toolbar);

    const mapContainer = element("div", "", "weather-map");

    mapContainer.id = "france-map";
    mapContainer.style.height = "clamp(360px, 65vh, 680px)";
    mapContainer.style.width = "100%";
    mapContainer.style.borderRadius = "12px";
    mapContainer.style.marginTop = "16px";

    pageContent.appendChild(mapContainer);

    const status = element("p", "");
    status.setAttribute("aria-live", "polite");
    pageContent.appendChild(status);

    const map = L.map(mapContainer, {
        minZoom: 3,
        maxZoom: 19
    });

    climoraMap = map;

    function resetView() {
        territorySelect.value = "metropole";

        map.fitBounds([
            [41.2, -5.7],
            [51.3, 9.8]
        ]);
    }

    resetView();


    const tiles = L.tileLayer(
        "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}",
        {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.ign.fr/">IGN</a> - Géoplateforme'
        }
    );


    tiles.on("tileerror", () => {
        status.textContent =
            "Certaines tuiles cartographiques sont indisponibles.";
    });

    tiles.addTo(map);

    // TEMPÉRATURES SUR LA CARTE
    const mapCities = {
        metropole: [
            ["Paris", 48.8566, 2.3522],
            ["Lille", 50.6292, 3.0573],
            ["Rouen", 49.4432, 1.0993],
            ["Brest", 48.3904, -4.4861],
            ["Rennes", 48.1173, -1.6778],
            ["Nantes", 47.2184, -1.5536],
            ["Bordeaux", 44.8378, -0.5792],
            ["Toulouse", 43.6047, 1.4442],
            ["Montpellier", 43.6108, 3.8767],
            ["Marseille", 43.2965, 5.3698],
            ["Nice", 43.7102, 7.2620],
            ["Lyon", 45.7640, 4.8357],
            ["Grenoble", 45.1885, 5.7245],
            ["Clermont-Ferrand", 45.7772, 3.0870],
            ["Dijon", 47.3220, 5.0415],
            ["Besançon", 47.2378, 6.0241],
            ["Strasbourg", 48.5734, 7.7521],
            ["Montbéliard", 47.5104, 6.7987],
            ["Ajaccio", 41.9192, 8.7386]
        ],
        guadeloupe: [["Pointe-à-Pitre", 16.241, -61.533]],
        martinique: [["Fort-de-France", 14.604, -61.070]],
        guyane: [["Cayenne", 4.922, -52.326]],
        reunion: [["Saint-Denis", -20.879, 55.448]],
        mayotte: [["Mamoudzou", -12.780, 45.228]]
    };

    const weatherLayer = L.layerGroup().addTo(map);
    const weatherStatus = element("p", "");
    weatherStatus.setAttribute("aria-live", "polite");
    pageContent.appendChild(weatherStatus);

    const layers = {
        temperature: {
            label: "Températures",
            field: "temperature_2m",
            unit: "°C",
            compact: "°",
            decimals: 1,
            bins: [
                [0, "#75649b", "< 0 °C"],
                [5, "#537bb4", "0 à < 5 °C"],
                [10, "#5195ad", "5 à < 10 °C"],
                [15, "#43846b", "10 à < 15 °C"],
                [20, "#548b45", "15 à < 20 °C"],
                [25, "#bf952b", "20 à < 25 °C"],
                [30, "#cf782b", "25 à < 30 °C"],
                [Infinity, "#be4848", "≥ 30 °C"]
            ]
        },
        vent: {
            label: "Vitesse du vent",
            field: "wind_speed_10m",
            unit: "km/h",
            compact: "",
            decimals: 0,
            bins: [
                [10, "#638b7b", "< 10 km/h"],
                [20, "#397c9b", "10 à < 20 km/h"],
                [40, "#4e65ad", "20 à < 40 km/h"],
                [60, "#8c5795", "40 à < 60 km/h"],
                [Infinity, "#b54754", "≥ 60 km/h"]
            ]
        },
        pluie: {
            label: "Précipitations récentes",
            field: "precipitation",
            unit: "mm",
            compact: "",
            decimals: 1,
            bins: [
                [0.1, "#667a74", "< 0,1 mm"],
                [1, "#6196b0", "0,1 à < 1 mm"],
                [3, "#347baf", "1 à < 3 mm"],
                [5, "#525ca1", "3 à < 5 mm"],
                [Infinity, "#9d4777", "≥ 5 mm"]
            ]
        },
        humidite: {
            label: "Humidité relative",
            field: "relative_humidity_2m",
            unit: "%",
            compact: "%",
            decimals: 0,
            bins: [
                [30, "#aa713a", "< 30 %"],
                [50, "#9a883b", "30 à < 50 %"],
                [70, "#518968", "50 à < 70 %"],
                [90, "#427f9b", "70 à < 90 %"],
                [Infinity, "#515fa1", "≥ 90 %"]
            ]
        },
        nuages: {
            label: "Couverture nuageuse",
            field: "cloud_cover",
            unit: "%",
            compact: "%",
            decimals: 0,
            bins: [
                [20, "#ae903b", "< 20 %"],
                [40, "#94936d", "20 à < 40 %"],
                [60, "#788d8b", "40 à < 60 %"],
                [80, "#627780", "60 à < 80 %"],
                [Infinity, "#465968", "≥ 80 %"]
            ]
        }
    };

    const layerSelect = document.createElement("select");
    layerSelect.setAttribute("aria-label", "Couche météorologique");

    Object.entries(layers).forEach(([key, config]) => {
        const option = element("option", config.label);
        option.value = key;
        layerSelect.appendChild(option);
    });

    layerSelect.value = "temperature";

    toolbar.style.cssText =
        "display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:12px";

    const controlStyle =
        "font:inherit;font-size:14px;padding:10px;border:1px solid #dce4df;border-radius:8px;background:white;color:#24312c;max-width:100%";

    territorySelect.style.cssText = controlStyle;
    layerSelect.style.cssText = controlStyle;
    resetButton.style.cssText = controlStyle + ";cursor:pointer";

    toolbar.replaceChildren(
        territorySelect,
        layerSelect,
        resetButton
    );

    const legend = element("div", "", "weather-map-legend");

    legend.style.cssText =
        "display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:12px";

    pageContent.appendChild(legend);

    let visibleWeather = null;
    let mapWeatherId = 0;
    let mapWeatherAbort = null;

    function renderLegend() {
        const config = layers[layerSelect.value];

        legend.replaceChildren(
            element("strong", config.label + " (" + config.unit + ") :")
        );

        config.bins.forEach(([, color, label]) => {
            const item = element("span", "");

            item.style.cssText =
                "display:inline-flex;align-items:center;gap:5px;font-size:12px";

            const swatch = element("span", "");

            swatch.style.cssText =
                "display:inline-block;width:12px;height:12px;border-radius:3px;background:" + color;

            swatch.setAttribute("aria-hidden", "true");
            item.append(swatch, element("span", label));
            legend.appendChild(item);
        });
    }

    function renderWeatherLayer() {
        if (!visibleWeather || climoraMap !== map) return;

        const { data, cities, fromFallback } = visibleWeather;
        const config = layers[layerSelect.value];
        const results = Array.isArray(data) ? data : [data];

        weatherLayer.clearLayers();

        let loaded = 0;

        cities.forEach(([name, latitude, longitude], i) => {
            const current = results[i]?.current;
            const value = current?.[config.field];

            if (!Number.isFinite(value)) return;

            const color = config.bins.find(
                ([limit]) => value < limit
            )[1];

            const displayValue = value.toLocaleString("fr-FR", {
                maximumFractionDigits: config.decimals
            });

            const badge = element(
                "div",
                displayValue + config.compact
            );

            badge.style.cssText =
                `background:${color};color:white;border:2px solid white;border-radius:20px;padding:3px 4px;text-align:center;font-size:12px;font-weight:bold;box-shadow:0 2px 6px #0004;white-space:nowrap`;

            const icon = L.divIcon({
                className: "weather-value-marker",
                html: badge,
                iconSize: [46, 28],
                iconAnchor: [23, 14]
            });

            const marker = L.marker([latitude, longitude], {
                icon,
                title: name + " : " + formatValue(value, config.unit)
            });

            const popup = element("div", "");

            popup.append(
                element("strong", name),
                element("p", config.label + " : " +
                    formatValue(value, config.unit))
            );

            if (layerSelect.value === "vent") {
                if (Number.isFinite(current.wind_gusts_10m)) {
                    popup.appendChild(
                        element("p", "Rafales : " +
                            formatValue(current.wind_gusts_10m, "km/h"))
                    );
                }

                if (Number.isFinite(current.wind_direction_10m)) {
                    popup.appendChild(
                        element("p", "Direction : " +
                            formatValue(current.wind_direction_10m, "°"))
                    );
                }
            }

            if (
                layerSelect.value === "pluie" &&
                Number.isFinite(current.interval)
            ) {
                popup.appendChild(
                    element("p", "Quantité estimée sur " +
                        formatValue(current.interval / 60, "min"))
                );
            }

            if (current.time) {
                popup.appendChild(
                    element("p", "Donnée du " +
                        current.time.replace("T", " à ") + " — heure locale")
                );
            }

            if (fromFallback) {
                popup.appendChild(
                    element("p", "Donnée en cache — actualisation indisponible.")
                );
            }

            const details = element("button", "Consulter la météo");

            details.type = "button";

            details.addEventListener("click", () => {
                selectCity({ name, latitude, longitude });
                navigateTo("accueil");
            });

            popup.appendChild(details);
            marker.bindTooltip(name);
            marker.bindPopup(popup);
            marker.addTo(weatherLayer);

            loaded++;
        });

        const prefix = fromFallback
            ? "Données en cache — actualisation indisponible. "
            : "";

        weatherStatus.textContent = loaded
            ? `${prefix}${config.label} — estimations Open-Meteo (${loaded}/${cities.length} villes disponibles).`
            : "Aucune donnée disponible pour cette couche.";
    }

    async function loadMapWeather(territory, force = false) {
        const id = ++mapWeatherId;
        const cities = mapCities[territory] || mapCities.metropole;
        const cached = mapWeatherCache.get(territory);

        if (mapWeatherAbort) mapWeatherAbort.abort();

        const controller = new AbortController();
        mapWeatherAbort = controller;

        visibleWeather = null;
        weatherLayer.clearLayers();

        weatherStatus.textContent =
            "Chargement des données météorologiques…";

        try {
            let data;

            if (!force && cached && Date.now() - cached.date < 900000) {
                data = cached.data;

            } else {
                const params = new URLSearchParams({
                    latitude: cities.map(c => c[1]).join(","),
                    longitude: cities.map(c => c[2]).join(","),
                    current: "temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,relative_humidity_2m,cloud_cover",
                    timezone: "auto",
                    forecast_days: "1"
                });

                const response = await fetch(
                    `https://api.open-meteo.com/v1/forecast?${params}`,
                    { signal: controller.signal }
                );

                if (!response.ok) {
                    throw new Error("Données indisponibles");
                }

                data = await response.json();

                if (id !== mapWeatherId || climoraMap !== map) return;

                mapWeatherCache.set(territory, {
                    date: Date.now(),
                    data
                });
            }

            if (id !== mapWeatherId || climoraMap !== map) return;

            visibleWeather = {
                data,
                cities,
                fromFallback: false
            };

            renderWeatherLayer();

        } catch (error) {
            if (
                error.name !== "AbortError" &&
                id === mapWeatherId &&
                climoraMap === map
            ) {
                if (cached) {
                    visibleWeather = {
                        data: cached.data,
                        cities,
                        fromFallback: true
                    };

                    renderWeatherLayer();
                } else {
                    weatherStatus.textContent =
                        "Données météorologiques temporairement indisponibles.";
                }
            }
        }
    }

    layerSelect.addEventListener("change", () => {
        renderLegend();
        renderWeatherLayer();
    });

    territorySelect.addEventListener("change", () => {
        loadMapWeather(territorySelect.value);
    });

    resetButton.addEventListener("click", () => {
        loadMapWeather("metropole");
    });

    const mapRefresh = setInterval(() => {
        if (!document.hidden && climoraMap === map && climoraPreferences.autoRefresh) {
            loadMapWeather(territorySelect.value, true);
        }
    }, 900000);

    map.on("unload", () => {
        clearInterval(mapRefresh);
        mapWeatherId++;

        if (mapWeatherAbort) mapWeatherAbort.abort();
    });

    renderLegend();
    loadMapWeather("metropole");

    territorySelect.addEventListener("change", () => {
        if (territorySelect.value === "metropole") {
            resetView();
            return;
        }

        const [lat, lon, zoom] =
            territories[territorySelect.value];

        map.setView([lat, lon], zoom);
    });

    resetButton.addEventListener("click", resetView);

    requestAnimationFrame(() => {
        if (climoraMap === map) {
            map.invalidateSize();
        }
    });
}

// INTÉGRATION DANS LA NAVIGATION

navigateTo = function (page) {
    if (climoraMap) {
        climoraMap.remove();
        climoraMap = null;
    }

    originalNavigateTo(page);

    if (page === "carte") {
        loadFranceMap();
    }
};


// MODULE RADAR CLIMORA

let radarSession = null;
const navigateBeforeRadar = navigateTo;

function loadRadarMap() {
    pageContent.replaceChildren(
        element("h2", "Radar des précipitations")
    );

    if (typeof L === "undefined") {
        pageContent.appendChild(
            element("p", "Moteur cartographique indisponible.")
        );
        return;
    }

    const toolbar = element("div", "", "radar-toolbar");

    toolbar.style.cssText =
        "display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:16px";

    const previous = element("button", "◀ Précédent");
    const play = element("button", "▶ Lecture");
    const next = element("button", "Suivant ▶");
    const refresh = element("button", "Actualiser");

    const buttons = [previous, play, next, refresh];

    buttons.forEach(button => {
        button.type = "button";
        button.style.cssText =
            "padding:10px 14px;border:1px solid #dce4df;border-radius:8px;cursor:pointer;background:white;font:inherit";
        toolbar.appendChild(button);
    });

    pageContent.appendChild(toolbar);

    const mapContainer = element("div", "", "radar-map");

    mapContainer.style.cssText =
        "height:clamp(340px,60vh,480px);width:100%;max-width:1050px;border-radius:12px";

    pageContent.appendChild(mapContainer);

    const timeline = document.createElement("input");

    timeline.type = "range";
    timeline.min = "0";
    timeline.max = "0";
    timeline.value = "0";
    timeline.disabled = true;

    timeline.setAttribute("aria-label", "Image radar");
    timeline.style.cssText = "width:100%;margin-top:20px";

    pageContent.appendChild(timeline);

    const frameLabel = element("p", "Chargement du radar…");
    const warning = element("p", "");

    frameLabel.setAttribute("aria-live", "polite");
    warning.setAttribute("aria-live", "polite");

    pageContent.append(frameLabel, warning);

    const sourceLink = element("a", "Données radar : RainViewer");
    sourceLink.href = "https://www.rainviewer.com/";
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";

    pageContent.appendChild(sourceLink);

    pageContent.appendChild(
        element("p",
            "Images radar passées. Une zone transparente ne garantit pas l'absence de pluie."
        )
    );

    const map = L.map(mapContainer, {
        minZoom: 3,
        maxZoom: 8
    });

    map.fitBounds([
        [41.2, -5.7],
        [51.3, 9.8]
    ]);

    L.tileLayer(
        "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}",
        {
            maxZoom: 19,
            attribution: "&copy; IGN - Géoplateforme"
        }
    ).addTo(map);

    let frames = [];
    let host = "";
    let position = 0;
    let radarLayer = null;
    let playing = null;
    let active = true;
    let lastFetch = 0;

    const controller = new AbortController();

    function stopPlayback() {
        clearInterval(playing);
        playing = null;
        play.textContent = "▶ Lecture";
    }

    function showFrame(index) {
        if (!active || !frames.length) return;

        position = Math.max(
            0,
            Math.min(index, frames.length - 1)
        );

        const frame = frames[position];

        const url =
            `${host}${frame.path}/512/{z}/{x}/{y}/2/1_1.png`;

        warning.textContent = "";

        if (!radarLayer) {
            radarLayer = L.tileLayer(url, {
                tileSize: 512,
                zoomOffset: -1,
                maxZoom: 8,
                opacity: 0.70,
                keepBuffer: 0,
                updateWhenIdle: true,
                updateWhenZooming: false,
                attribution: '&copy; <a href="https://www.rainviewer.com/">RainViewer</a>'
            });

            radarLayer.on("tileerror", () => {
                warning.textContent =
                    "Certaines images radar sont indisponibles.";
            });

            radarLayer.addTo(map);
        } else {
            radarLayer.setUrl(url);
        }

        timeline.value = String(position);

        const date = new Date(frame.time * 1000);

        frameLabel.textContent =
            "Image radar du " +
            date.toLocaleString("fr-FR", {
                timeZone: "Europe/Paris"
            }) +
            " — heure de Paris";
    }

    async function loadFrames(force = false) {
        if (!active) return;

        if (!force && frames.length && Date.now() - lastFetch < 300000) {
            showFrame(frames.length - 1);
            return;
        }

        stopPlayback();
        refresh.disabled = true;

        try {
            const response = await fetch(
                "https://api.rainviewer.com/public/weather-maps.json",
                { signal: controller.signal }
            );

            if (!response.ok) {
                throw new Error("Radar indisponible");
            }

            const data = await response.json();

            if (!active) return;

            const url = new URL(data.host);

            if (
                url.protocol !== "https:" ||
                !url.hostname.endsWith(".rainviewer.com")
            ) {
                throw new Error("Source radar invalide");
            }

            host = url.origin;

            frames = (data.radar?.past || []).filter(frame =>
                Number.isFinite(frame.time) &&
                typeof frame.path === "string" &&
                frame.path.startsWith("/v2/radar/") &&
                !frame.path.includes("..")
            ).sort((a, b) => a.time - b.time);

            if (!frames.length) {
                throw new Error("Aucune image disponible");
            }

            lastFetch = Date.now();

            timeline.max = String(frames.length - 1);
            timeline.disabled = false;

            showFrame(frames.length - 1);

        } catch (error) {
            if (active && error.name !== "AbortError") {
                warning.textContent =
                    "Actualisation du radar impossible : " +
                    error.message;

                if (!frames.length) {
                    frameLabel.textContent = "Radar indisponible.";
                }
            }
        } finally {
            if (active) refresh.disabled = false;
        }
    }

    previous.addEventListener("click", () => {
        stopPlayback();
        showFrame(position - 1);
    });

    next.addEventListener("click", () => {
        stopPlayback();
        showFrame(position + 1);
    });

    timeline.addEventListener("change", () => {
        stopPlayback();
        showFrame(Number(timeline.value));
    });

    play.addEventListener("click", () => {
        if (playing) {
            stopPlayback();
            return;
        }

        if (!frames.length) return;

        play.textContent = "⏸ Pause";
        showFrame(0);

        playing = setInterval(() => {
            if (position >= frames.length - 1) {
                stopPlayback();
                return;
            }

            showFrame(position + 1);
        }, 8000);
    });

    refresh.addEventListener("click", () => loadFrames());

    const radarRefresh = setInterval(() => {
        if (!document.hidden && climoraPreferences.autoRefresh) loadFrames(true);
    }, 600000);

    radarSession = {
        dispose() {
            active = false;
            stopPlayback();
            clearInterval(radarRefresh);
            controller.abort();
            map.remove();
        }
    };

    requestAnimationFrame(() => {
        if (active) map.invalidateSize();
    });

    loadFrames();
}

navigateTo = function(page) {
    if (radarSession) {
        radarSession.dispose();
        radarSession = null;
    }

    navigateBeforeRadar(page);

    if (page === "radar") {
        loadRadarMap();
    }
};




// MODULE VIGILANCE CLIMORA

let vigilanceSession = null;
const navigateBeforeVigilance = navigateTo;

function loadVigilance() {

    pageContent.replaceChildren(
        element("h2", "Vigilance météorologique officielle")
    );

    const toolbar = element("div", "");

    toolbar.style.cssText =
        "display:flex;flex-wrap:wrap;gap:12px;margin:16px 0";

    const periodSelect = document.createElement("select");

    [
        ["J", "Aujourd'hui"],
        ["J1", "Demain"]
    ].forEach(([value, name]) => {
        const option = element("option", name);
        option.value = value;
        periodSelect.appendChild(option);
    });

    periodSelect.setAttribute("aria-label", "Période de vigilance");

    const refresh = element("button", "Actualiser");

    refresh.type = "button";

    const controlStyle =
        "padding:10px 14px;border:1px solid #dce4df;border-radius:8px;background:white;font:inherit";

    periodSelect.style.cssText = controlStyle;
    refresh.style.cssText = controlStyle + ";cursor:pointer";

    
    const departmentSelect = document.createElement("select");

    departmentSelect.setAttribute("aria-label", "Département");
    departmentSelect.style.cssText = controlStyle;
    departmentSelect.disabled = true;

    const defaultDepartment = element(
        "option", "Tous les départements"
    );

    defaultDepartment.value = "";
    departmentSelect.appendChild(defaultDepartment);

    toolbar.append(periodSelect, departmentSelect, refresh);
    
    pageContent.appendChild(toolbar);

    const status = element("p", "Chargement de la vigilance…");
    const officialMap = element("div", "");
    const summary = element("div", "");
    
    const comments = element("div", "");
    
    const departmentDetails = element("div", "");
    const bulletinPanel = element("section", "");

    let bulletinData = null;
    let bulletinState = "loading";
    
    

    status.setAttribute("aria-live", "polite");

    pageContent.append(
        status,
        officialMap,
        summary,
        departmentDetails,
        comments,
        bulletinPanel
    );

    const sourceLink = element(
        "a",
        "Consulter les bulletins officiels de Météo-France"
    );

    sourceLink.href = "https://vigilance.meteofrance.fr/";
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";

    pageContent.appendChild(sourceLink);

    const colors = {
        1: ["Vert", "#309350", "Pas de vigilance particulière"],
        2: ["Jaune", "#e4c33d", "Soyez attentif"],
        3: ["Orange", "#ef8c31", "Soyez très vigilant"],
        4: ["Rouge", "#c93838", "Vigilance absolue"]
    };

    let data = null;
    let active = true;
    let requestId = 0;
    let controller = null;

    function displayDate(value) {
        const date = new Date(value);

        if (!value || Number.isNaN(date.getTime())) {
            return "Date indisponible";
        }

        return date.toLocaleString("fr-FR", {
            timeZone: "Europe/Paris"
        });
    }


    const departmentNames = new Map();

    let selectedDepartment = "";
    let currentDepartmentPeriod = null;

    const phenomena = {
        1: "Vent violent",
        2: "Pluie-inondation",
        3: "Orages",
        4: "Crues",
        5: "Neige-verglas",
        6: "Canicule",
        7: "Grand froid",
        8: "Avalanches",
        9: "Vagues-submersion"
    };

    function isMetropolitanDept(id) {
        return /^(0[1-9]|[1-8][0-9]|9[0-5]|2A|2B)$/.test(id)
            && id !== "20";
    }

    function departmentName(id) {
        return departmentNames.get(id) || "Département " + id;
    }

    function populateDepartments(period) {

        departmentSelect.replaceChildren();

        const all = element("option", "Tous les départements");
        all.value = "";

        departmentSelect.appendChild(all);

        const ids = [...new Set(
            (period.timelaps?.domain_ids || [])
                .map(item => String(item.domain_id).toUpperCase())
                .filter(isMetropolitanDept)
        )].sort((a, b) => a.localeCompare(
            b, "fr", { numeric: true }
        ));

        ids.forEach(id => {

            const option = element(
                "option",
                id + " — " + departmentName(id)
            );

            option.value = id;
            departmentSelect.appendChild(option);
        });

        if (!ids.includes(selectedDepartment)) {
            selectedDepartment = "";
        }

        departmentSelect.value = selectedDepartment;
        departmentSelect.disabled = ids.length === 0;
    }

    function renderDepartmentDetails() {

        departmentDetails.replaceChildren();

        if (!selectedDepartment || !currentDepartmentPeriod) {
            return;
        }

        const records =
            currentDepartmentPeriod.timelaps?.domain_ids || [];

        const department = records.find(
            item => String(item.domain_id).toUpperCase() ===
                selectedDepartment
        );

        departmentDetails.appendChild(
            element("h3",
                "Vigilance — " + departmentName(selectedDepartment)
            )
        );

        if (!department) {
            departmentDetails.appendChild(
                element("p", "Données départementales indisponibles.")
            );
            return;
        }

        const level = Number(department.max_color_id);

        const levelCard = element("article", "", "weather-card");

        if (colors[level]) {

            levelCard.style.borderLeft =
                "6px solid " + colors[level][1];

            levelCard.append(
                element("h3", "Vigilance maximale pour la période"),
                element("strong", colors[level][0]),
                element("p", colors[level][2])
            );

        } else {
            levelCard.appendChild(
                element("p", "Niveau de vigilance non renseigné.")
            );
        }

        departmentDetails.appendChild(levelCard);

        const grid = element("div", "", "weather-grid");

        const items = department.phenomenon_items || [];

        items.forEach(item => {

            const risk = Number(item.phenomenon_max_color_id);

            const card = element("article", "", "weather-card");

            card.appendChild(
                element("h3",
                    phenomena[item.phenomenon_id] ||
                    "Phénomène " + item.phenomenon_id
                )
            );

            if (colors[risk]) {

                card.style.borderTop =
                    "5px solid " + colors[risk][1];

                card.appendChild(
                    element("strong", colors[risk][0])
                );

            } else {
                card.appendChild(
                    element("p", "Niveau non renseigné ou non applicable.")
                );
            }

            const times = item.timelaps_items || [];

            times.forEach(time => {

                const timeLevel = Number(time.color_id);

                const label = colors[timeLevel]?.[0]
                    || "Niveau non renseigné ou non applicable";

                card.appendChild(
                    element("p",
                        label + " : du " +
                        displayDate(time.begin_time) +
                        " au " +
                        displayDate(time.end_time)
                    )
                );
            });

            grid.appendChild(card);
        });

        if (items.length) {

            departmentDetails.appendChild(grid);

        } else {

            departmentDetails.appendChild(
                element("p", "Aucun détail par phénomène fourni.")
            );
        }

        departmentDetails.appendChild(
            element("p", "Horaires exprimés en heure de Paris.")
        );
    }

    function renderVigilance() {
    

        if (!active) return;


        summary.replaceChildren();
        comments.replaceChildren();
        departmentDetails.replaceChildren();


        currentDepartmentPeriod = null;
        departmentSelect.disabled = true;
        bulletinPanel.replaceChildren();
    
    

        const periodKey = periodSelect.value;

        // Carte nationale officielle de Météo-France

        const image = document.createElement("img");

        image.alt =
            "Carte officielle de vigilance " +
            (periodKey === "J" ? "du jour" : "de demain");

        image.style.cssText =
            "display:block;width:100%;max-width:600px;margin:20px auto;border-radius:8px";

        image.addEventListener("error", () => {
            officialMap.replaceChildren(
                element("p", "Carte officielle indisponible.")
            );
        });

        image.src = periodKey === "J"
            ? "/api/vigilance/carte-aujourdhui"
            : "/api/vigilance/carte-demain";

        officialMap.replaceChildren(image);

        if (!data) return;

        const product = data.product;

        const period = product?.periods?.find(
            item => item.echeance === periodKey
        );

        if (!period) {
            status.textContent =
                "Aucune donnée disponible pour cette période.";
            return;
        }

        const end = Date.parse(period.end_validity_time);

        if (!Number.isFinite(end) || end <= Date.now()) {
            status.textContent =
                "La validité des données détaillées est expirée ou indéterminée. Consultez le site officiel.";
            return;
        }

        status.textContent =
            "Bulletin du " +
            displayDate(data.meta?.product_datetime || product.update_time) +
            " — valide jusqu'au " +
            displayDate(period.end_validity_time) +
            " (heure de Paris)";

        // Départements métropolitains uniquement.
        // Les littoraux portant d'autres identifiants sont exclus.


        currentDepartmentPeriod = period;

        populateDepartments(period);
        renderDepartmentDetails();

        const departments = new Map();
    

        (period.timelaps?.domain_ids || []).forEach(item => {
            const id = String(item.domain_id);

            if (!isMetropolitanDept(id.toUpperCase())) return;

            const level = Number(item.max_color_id);

            if (!colors[level]) return;

            departments.set(
                id,
                Math.max(departments.get(id) || 0, level)
            );
        });

        const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };

        departments.forEach(level => counts[level]++);

        if (departments.size > 0) {

            summary.appendChild(
                element("h3", "Vigilance par département")
            );

            const grid = element("div", "", "weather-grid");

            Object.entries(colors).forEach(([level, info]) => {

                const card = element("article", "", "weather-card");

                card.style.borderTop = "5px solid " + info[1];

                card.append(
                    element("h3", info[0]),
                    element("strong", counts[level] + " département(s)"),
                    element("p", info[2])
                );

                grid.appendChild(card);
            });

            summary.append(
                grid,
                element("p",
                    departments.size +
                    " départements avec un niveau de vigilance renseigné."
                )
            );
        } else {
            summary.appendChild(
                element("p", "Niveaux départementaux indisponibles.")
            );
        }

        const texts = period.text_items?.text;

        if (Array.isArray(texts) && texts.some(t => String(t).trim())) {

            comments.appendChild(
                element("h3", "Commentaire officiel")
            );

            texts.forEach(text => {
                if (typeof text === "string" && text.trim()) {
                    comments.appendChild(element("p", text));
                }
            });

        }

        renderOfficialBulletin();
    }

    function renderOfficialBulletin() {

        bulletinPanel.replaceChildren();

        if (!active || !currentDepartmentPeriod || !data) {
            return;
        }

        bulletinPanel.appendChild(
            element("h3", selectedDepartment
                ? "Bulletin officiel — " +
                    departmentName(selectedDepartment)
                : "Bulletin officiel national"
            )
        );

        if (bulletinState === "loading") {

            bulletinPanel.appendChild(
                element("p", "Chargement du bulletin officiel…")
            );

            return;
        }

        if (!bulletinData) {

            bulletinPanel.appendChild(
                element("p",
                    "Aucun bulletin détaillé disponible pour cette édition. Consultez le site officiel de Météo-France."
                )
            );

            return;
        }

        const mapDate = Date.parse(
            data.meta?.product_datetime || ""
        );

        const bulletinDate = Date.parse(
            bulletinData.meta?.product_datetime || ""
        );

        // Ne pas associer un ancien bulletin à une carte récente.

        if (
            !Number.isFinite(mapDate) ||
            !Number.isFinite(bulletinDate) ||
            mapDate !== bulletinDate
        ) {
            bulletinPanel.appendChild(
                element("p",
                    "Le bulletin disponible ne correspond pas à l'édition de la carte affichée."
                )
            );

            return;
        }

        const domain = selectedDepartment || "FRA";

        const blocks =
            bulletinData.product?.text_bloc_items || [];

        const matchingBlocks = blocks.filter(
            block => String(block.domain_id).toUpperCase() ===
                domain
        );

        let displayed = 0;

        matchingBlocks.forEach(block => {

            (block.bloc_items || []).forEach(item => {

                const section = element("article", "", "weather-card");

                let sectionCount = 0;

                (item.text_items || []).forEach(textItem => {

                    (textItem.term_items || []).forEach(term => {

                        const periods = Array.isArray(term.term_names)
                            ? term.term_names
                            : [term.term_names];

                        const matches = periods.includes(periodSelect.value)
                            || periods.includes("J+J1");

                        if (!matches) return;

                        const end = Date.parse(term.end_time);

                        if (!Number.isFinite(end) || end <= Date.now()) {
                            return;
                        }

                        (term.subdivision_text || []).forEach(part => {

                            if (typeof part.underline_text === "string" &&
                                part.underline_text.trim()) {

                                section.appendChild(
                                    element("strong", part.underline_text)
                                );

                                sectionCount++;
                            }

                            (part.text || []).forEach(line => {

                                if (typeof line === "string" &&
                                    line.trim()) {

                                    section.appendChild(element("p", line));

                                    sectionCount++;
                                }
                            });
                        });
                    });
                });

                if (sectionCount > 0) {

                    section.prepend(
                        element("h3",
                            item.type_name || "Informations officielles"
                        )
                    );

                    section.style.margin = "16px 0";

                    bulletinPanel.appendChild(section);

                    displayed++;
                }
            });
        });

        if (!displayed) {

            bulletinPanel.appendChild(
                element("p",
                    "Aucun texte détaillé pour le département et la période sélectionnés."
                )
            );

        } else {

            bulletinPanel.appendChild(
                element("p",
                    "Source : Météo-France — édition du " +
                    displayDate(bulletinData.meta.product_datetime)
                )
            );
        }
    }

    async function refreshBulletin(id, signal) {

        bulletinData = null;
        bulletinState = "loading";

        renderOfficialBulletin();

        try {

            const response = await fetch(
                "/api/vigilance/bulletin",
                { cache: "no-store", signal }
            );

            if (!response.ok) {
                throw new Error("Bulletin indisponible");
            }

            const result = await response.json();

            if (!active || id !== requestId) return;

            bulletinData = result;
            bulletinState = "ready";

        } catch (error) {

            if (!active || id !== requestId ||
                error.name === "AbortError") return;

            bulletinData = null;
            bulletinState = "unavailable";
        }

        renderOfficialBulletin();
    }

    async function refreshVigilance() {
    

        const id = ++requestId;

        if (controller) controller.abort();

        controller = new AbortController();
        refresh.disabled = true;

        try {
            const response = await fetch("/api/vigilance", {
                cache: "no-store",
                signal: controller.signal
            });

            if (!response.ok) {
                throw new Error("Vigilance indisponible");
            }

            const result = await response.json();

            if (!active || id !== requestId) return;


            data = result;

            bulletinData = null;
            bulletinState = "loading";

            renderVigilance();

            await refreshBulletin(id, controller.signal);
    

        } catch (error) {

            if (active && id === requestId && error.name !== "AbortError") {
                data = null;

                renderVigilance();

                status.textContent =
                    "Données détaillées temporairement indisponibles. Reportez-vous au site officiel.";
            }

        } finally {
            if (active && id === requestId) {
                refresh.disabled = false;
            }
        }
    }


    departmentSelect.addEventListener("change", () => {

        selectedDepartment = departmentSelect.value;

        renderDepartmentDetails();
        renderOfficialBulletin();
    
    });

    fetch("https://geo.api.gouv.fr/departements?fields=nom,code")
        .then(response => {
            if (!response.ok) throw new Error();
            return response.json();
        })
        .then(list => {
            if (!active) return;

            list.forEach(dept => {
                departmentNames.set(String(dept.code), dept.nom);
            });

            if (currentDepartmentPeriod) {
                populateDepartments(currentDepartmentPeriod);
                renderDepartmentDetails();
            }
        })
        .catch(() => {
            // Les codes départementaux restent disponibles.
        });

    periodSelect.addEventListener("change", renderVigilance);
    

    refresh.addEventListener("click", refreshVigilance);

    const interval = setInterval(() => {
        if (!document.hidden && climoraPreferences.autoRefresh) refreshVigilance();
    }, 300000);

    vigilanceSession = {
        dispose() {
            active = false;
            requestId++;
            clearInterval(interval);

            if (controller) controller.abort();
        }
    };

    refreshVigilance();
}

navigateTo = function(page) {

    if (vigilanceSession) {
        vigilanceSession.dispose();
        vigilanceSession = null;
    }

    navigateBeforeVigilance(page);

    if (page === "vigilance") {
        loadVigilance();
    }
};




// MODULE QUALITE AIR CLIMORA

let airRequestId = 0;
let airController = null;

const navigateBeforeAir = navigateTo;
const loadWeatherBeforeAir = loadWeather;

function getAirQualityLevel(value) {

    if (!Number.isFinite(value) || value < 0) {
        return ["Indisponible", "#717e78"];
    }

    if (value <= 20) return ["Bon", "#309350"];
    if (value <= 40) return ["Acceptable", "#779d40"];
    if (value <= 60) return ["Modéré", "#d4ac32"];
    if (value <= 80) return ["Mauvais", "#e57e31"];
    if (value <= 100) return ["Très mauvais", "#c94040"];

    return ["Extrêmement mauvais", "#845393"];
}

async function loadAirQuality() {

    const id = ++airRequestId;

    if (airController) airController.abort();

    airController = new AbortController();

    pageContent.replaceChildren(
        element("h2", "Qualité de l'air")
    );

    if (!selectedCity) {

        pageContent.appendChild(
            element("p", "Sélectionnez une commune.")
        );

        return;
    }

    const city = selectedCity;

    pageContent.appendChild(
        element("p", "Chargement de la qualité de l'air…")
    );

    const pollutants = [
        ["PM2,5 — Particules fines", "pm2_5"],
        ["PM10 — Particules", "pm10"],
        ["Ozone", "ozone"],
        ["Dioxyde d'azote", "nitrogen_dioxide"],
        ["Dioxyde de soufre", "sulphur_dioxide"],
        ["Monoxyde de carbone", "carbon_monoxide"]
    ];

    const pollens = [
        ["Aulne", "alder_pollen"],
        ["Bouleau", "birch_pollen"],
        ["Graminées", "grass_pollen"],
        ["Armoise", "mugwort_pollen"],
        ["Olivier", "olive_pollen"],
        ["Ambroisie", "ragweed_pollen"]
    ];

    try {

        const variables = [
            "european_aqi",
            ...pollutants.map(item => item[1]),
            ...pollens.map(item => item[1])
        ];

        const params = new URLSearchParams({
            latitude: city.latitude,
            longitude: city.longitude,
            current: variables.join(","),
            hourly: "european_aqi,pm2_5,pm10",
            timezone: "auto",
            forecast_days: "3"
        });

        const response = await fetch(
            `https://air-quality-api.open-meteo.com/v1/air-quality?${params}`,
            { signal: airController.signal }
        );

        if (!response.ok) {
            throw new Error("Qualité de l'air indisponible");
        }

        const data = await response.json();

        if (id !== airRequestId || activePage !== "air") {
            return;
        }

        if (!data.current) {
            throw new Error("Données manquantes");
        }

        const current = data.current;
        const aqi = current.european_aqi;

        const [label, color] = getAirQualityLevel(aqi);

        pageContent.replaceChildren(
            element("h2", "Qualité de l'air — " + city.name)
        );

        // INDICE EUROPÉEN

        const indexCard = element("article", "", "weather-card");

        indexCard.style.cssText =
            "border-left:6px solid " + color + ";margin:20px 0";

        const indexValue = element(
            "div",
            Number.isFinite(aqi)
                ? String(Math.round(aqi))
                : "—",
            "weather-temperature"
        );

        indexValue.style.color = color;

        indexCard.append(
            element("h3", "Indice européen de qualité de l'air"),
            indexValue,
            element("strong", label),
            element("p", "Indice AQI européen estimé")
        );

        pageContent.appendChild(indexCard);

        // LÉGENDE DE L'INDICE

        const aqiLegend = element("div", "", "air-index-legend");

        aqiLegend.style.cssText =
            "display:flex;flex-wrap:wrap;gap:8px;margin:20px 0";

        [
            ["0–20", "Bon", "#309350"],
            [">20–40", "Acceptable", "#779d40"],
            [">40–60", "Modéré", "#d4ac32"],
            [">60–80", "Mauvais", "#e57e31"],
            [">80–100", "Très mauvais", "#c94040"],
            [">100", "Extrêmement mauvais", "#845393"]
        ].forEach(([range, name, shade]) => {

            const badge = element("span", range + " · " + name);

            badge.style.cssText =
                `border-left:5px solid ${shade};padding:8px;background:#f3f5f4;font-size:12px;border-radius:4px`;

            aqiLegend.appendChild(badge);
        });

        pageContent.appendChild(aqiLegend);

        // POLLUANTS

        pageContent.appendChild(
            element("h3", "Concentration des polluants")
        );

        const pollutionGrid = element("div", "", "weather-grid");

        pollutants.forEach(([name, field]) => {

            const card = element("article", "", "weather-card");

            card.append(
                element("h3", name),
                element("strong",
                    formatValue(
                        current[field],
                        data.current_units?.[field] || "µg/m³"
                    )
                )
            );

            pollutionGrid.appendChild(card);
        });

        pageContent.appendChild(pollutionGrid);

        // POLLENS

        pageContent.appendChild(
            element("h3", "Concentration des pollens")
        );

        const pollenGrid = element("div", "", "weather-grid");

        pollens.forEach(([name, field]) => {

            const card = element("article", "", "weather-card");

            card.append(
                element("h3", name),
                element("strong",
                    formatValue(
                        current[field],
                        data.current_units?.[field] || "grains/m³"
                    )
                )
            );

            pollenGrid.appendChild(card);
        });

        pageContent.appendChild(pollenGrid);

        pageContent.appendChild(
            element("p",
                "Les données de pollen dépendent de la saison et de la couverture géographique."
            )
        );

        // PRÉVISIONS SUR 48 HEURES

        pageContent.appendChild(
            element("h3", "Évolution prévue sur 48 heures")
        );

        const forecastGrid = element("div", "", "weather-grid");

        const times = data.hourly?.time || [];

        const start = times.findIndex(
            time => time.slice(0, 13) >= current.time.slice(0, 13)
        );

        if (start >= 0) {

            const end = Math.min(start + 48, times.length);

            for (let i = start; i < end; i += 6) {

                const value = data.hourly.european_aqi?.[i];
                const [risk, shade] = getAirQualityLevel(value);

                const card = element("article", "", "weather-card");

                card.style.borderTop = "5px solid " + shade;

                card.append(
                    element("h3", times[i].replace("T", " à ")),
                    element("strong",
                        Number.isFinite(value)
                            ? "AQI " + Math.round(value)
                            : "Indisponible"
                    ),
                    element("p", risk)
                );

                forecastGrid.appendChild(card);
            }
        }

        if (!forecastGrid.children.length) {

            forecastGrid.appendChild(
                element("p", "Prévisions indisponibles.")
            );
        }

        pageContent.appendChild(forecastGrid);

        if (current.time) {

            pageContent.appendChild(
                element("p",
                    "Données du " +
                    current.time.replace("T", " à ") +
                    " — heure locale"
                )
            );
        }

        const attribution = element("p", "Sources : ");

        const openMeteo = element("a", "Open-Meteo");
        openMeteo.href = "https://open-meteo.com/";
        openMeteo.target = "_blank";
        openMeteo.rel = "noopener noreferrer";

        const cams = element("a", "Copernicus / CAMS");
        cams.href = "https://atmosphere.copernicus.eu/";
        cams.target = "_blank";
        cams.rel = "noopener noreferrer";

        attribution.append(
            openMeteo,
            document.createTextNode(" — "),
            cams
        );

        pageContent.appendChild(attribution);

        pageContent.appendChild(
            element("p",
                "Estimations modélisées. Elles ne constituent pas une mesure locale ni l'indice français ATMO officiel."
            )
        );

    } catch (error) {

        if (
            id === airRequestId &&
            activePage === "air" &&
            error.name !== "AbortError"
        ) {

            pageContent.replaceChildren(
                element("h2", "Qualité de l'air"),
                element("p",
                    "Impossible de récupérer les données de qualité de l'air."
                )
            );
        }
    }
}

// INTÉGRATION À LA NAVIGATION

navigateTo = function(page) {

    airRequestId++;

    if (airController) airController.abort();

    navigateBeforeAir(page);

    if (page === "air") {
        loadAirQuality();
    }
};

// ACTUALISATION LORS DU CHANGEMENT DE VILLE

loadWeather = async function() {

    if (activePage === "air") {
        return loadAirQuality();
    }

    return loadWeatherBeforeAir();
};




// MODULE FAVORIS CLIMORA

const FAVORITES_KEY = "climora_favorites_v1";

let favoriteState = {
    cities: [],
    defaultKey: null
};

let favoriteStorageAvailable = true;

function favoriteKey(city) {

    return Number(city.latitude).toFixed(5) + "," +
        Number(city.longitude).toFixed(5);
}

function validFavorite(city) {

    return city &&
        typeof city.name === "string" &&
        Number.isFinite(city.latitude) &&
        Number.isFinite(city.longitude) &&
        Math.abs(city.latitude) <= 90 &&
        Math.abs(city.longitude) <= 180;
}

try {

    const saved = JSON.parse(
        localStorage.getItem(FAVORITES_KEY) || "null"
    );

    if (saved && Array.isArray(saved.cities)) {

        favoriteState.cities =
            saved.cities.filter(validFavorite);

        favoriteState.defaultKey = favoriteState.cities.some(
            city => favoriteKey(city) === saved.defaultKey
        ) ? saved.defaultKey : null;
    }

} catch (error) {
    favoriteStorageAvailable = false;
}

function saveFavorites() {

    try {

        localStorage.setItem(
            FAVORITES_KEY,
            JSON.stringify(favoriteState)
        );

        favoriteStorageAvailable = true;

    } catch (error) {

        favoriteStorageAvailable = false;
    }

    return favoriteStorageAvailable;
}

function isFavorite(city) {

    if (!validFavorite(city)) return false;

    return favoriteState.cities.some(
        item => favoriteKey(item) === favoriteKey(city)
    );
}

const favoriteToggle = element(
    "button",
    "☆ Ajouter aux favoris"
);

favoriteToggle.type = "button";
favoriteToggle.id = "favorite-toggle";

searchForm.appendChild(favoriteToggle);

const favoriteFeedback = element("p", "");

favoriteFeedback.setAttribute("aria-live", "polite");
favoriteFeedback.style.cssText =
    "font-size:13px;margin-top:8px;color:#527d6c";

searchForm.after(favoriteFeedback);

function updateFavoriteButton() {

    favoriteToggle.disabled = !validFavorite(selectedCity);

    const saved = isFavorite(selectedCity);

    favoriteToggle.textContent = saved
        ? "★ Retirer des favoris"
        : "☆ Ajouter aux favoris";

    favoriteToggle.setAttribute("aria-pressed", String(saved));

    favoriteToggle.style.opacity =
        favoriteToggle.disabled ? "0.5" : "1";
}

function removeFavorite(city) {

    const key = favoriteKey(city);

    favoriteState.cities = favoriteState.cities.filter(
        item => favoriteKey(item) !== key
    );

    if (favoriteState.defaultKey === key) {
        favoriteState.defaultKey = null;
    }

    saveFavorites();
    updateFavoriteButton();
}

favoriteToggle.addEventListener("click", () => {

    if (!validFavorite(selectedCity)) return;

    if (isFavorite(selectedCity)) {

        removeFavorite(selectedCity);

        favoriteFeedback.textContent =
            selectedCity.name + " : favori retiré.";

    } else {

        favoriteState.cities.push({
            name: selectedCity.name,
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude,
            admin1: selectedCity.admin1 || "",
            admin2: selectedCity.admin2 || "",
            country: selectedCity.country || ""
        });

        saveFavorites();

        favoriteFeedback.textContent =
            selectedCity.name + " : favori ajouté.";
    }

    if (!favoriteStorageAvailable) {

        favoriteFeedback.textContent +=
            " Sauvegarde locale indisponible : session uniquement.";
    }

    updateFavoriteButton();

    if (activePage === "favoris") {
        renderFavorites();
    }
});

// AFFICHAGE DES FAVORIS

function renderFavorites() {

    pageContent.replaceChildren(
        element("h2", "Mes villes favorites")
    );

    if (!favoriteStorageAvailable) {

        pageContent.appendChild(
            element("p",
                "Le stockage local est indisponible. Les favoris seront conservés uniquement pendant cette session."
            )
        );
    }

    if (!favoriteState.cities.length) {

        pageContent.appendChild(
            element("p",
                "Recherchez une commune puis cliquez sur « Ajouter aux favoris »."
            )
        );

        return;
    }

    const grid = element("div", "", "weather-grid");

    favoriteState.cities.forEach(city => {

        const card = element("article", "", "weather-card");

        const isDefault =
            favoriteState.defaultKey === favoriteKey(city);

        card.appendChild(element("h3", city.name));

        const location = [
            city.admin2,
            city.admin1,
            city.country
        ].filter(Boolean).join(" — ");

        if (location) {
            card.appendChild(element("p", location));
        }

        if (isDefault) {

            card.appendChild(
                element("strong", "★ Ville par défaut")
            );
        }

        const controls = element("div", "");

        controls.style.cssText =
            "display:flex;flex-direction:column;gap:8px;margin-top:16px";

        const open = element("button", "Consulter la météo");

        const setDefault = element(
            "button",
            isDefault
                ? "Retirer le choix par défaut"
                : "Définir par défaut"
        );

        const remove = element("button", "Supprimer des favoris");

        [open, setDefault, remove].forEach(button => {

            button.type = "button";

            button.style.cssText =
                "padding:9px;border:1px solid #dce4df;border-radius:8px;background:white;cursor:pointer;font:inherit";

            controls.appendChild(button);
        });

        open.addEventListener("click", () => {

            selectCity(city);
            navigateTo("accueil");
        });

        setDefault.addEventListener("click", () => {

            favoriteState.defaultKey = isDefault
                ? null
                : favoriteKey(city);

            saveFavorites();
            renderFavorites();
        });

        remove.addEventListener("click", () => {

            removeFavorite(city);
            renderFavorites();
        });

        card.appendChild(controls);
        grid.appendChild(card);
    });

    pageContent.appendChild(grid);

    pageContent.appendChild(
        element("p",
            "Les favoris et la ville par défaut sont enregistrés localement dans votre navigateur."
        )
    );
}

// INTÉGRATION DES FAVORIS

const navigateBeforeFavorites = navigateTo;
const selectCityBeforeFavorites = selectCity;

navigateTo = function(page) {

    navigateBeforeFavorites(page);

    if (page === "favoris") {
        renderFavorites();
    }

    updateFavoriteButton();
};

selectCity = function(city) {

    favoriteFeedback.textContent = "";

    selectCityBeforeFavorites(city);

    updateFavoriteButton();

    if (activePage === "favoris") {
        renderFavorites();
    }
};

// CHARGEMENT DE LA VILLE PAR DÉFAUT

const defaultCity = favoriteState.cities.find(
    city => favoriteKey(city) === favoriteState.defaultKey
);

if (defaultCity) {
    selectCity(defaultCity);
}

updateFavoriteButton();




// MODULE PARAMETRES CLIMORA

const PREFERENCES_KEY = "climora_preferences_v1";

let climoraPreferences = {
    theme: "auto",
    autoRefresh: true
};

try {

    const saved = JSON.parse(
        localStorage.getItem(PREFERENCES_KEY) || "null"
    );

    if (saved) {

        if (["light", "dark", "auto"].includes(saved.theme)) {
            climoraPreferences.theme = saved.theme;
        }

        if (typeof saved.autoRefresh === "boolean") {
            climoraPreferences.autoRefresh = saved.autoRefresh;
        }
    }

} catch (error) {
    // Préférences par défaut si le stockage est inaccessible.
}

function savePreferences() {

    try {

        localStorage.setItem(
            PREFERENCES_KEY,
            JSON.stringify(climoraPreferences)
        );

        return true;

    } catch (error) {

        return false;
    }
}

const systemTheme = window.matchMedia(
    "(prefers-color-scheme: dark)"
);

function applyTheme() {

    const theme = climoraPreferences.theme === "auto"
        ? (systemTheme.matches ? "dark" : "light")
        : climoraPreferences.theme;

    document.documentElement.dataset.theme = theme;
}

if (systemTheme.addEventListener) {

    systemTheme.addEventListener("change", applyTheme);

} else if (systemTheme.addListener) {

    systemTheme.addListener(applyTheme);
}

applyTheme();

// INTERFACE DES PARAMÈTRES

function renderPreferences() {

    pageContent.replaceChildren(
        element("h2", "Paramètres de CLIMORA")
    );

    const grid = element("div", "", "weather-grid settings-grid");

    // APPARENCE

    const appearance = element("article", "", "weather-card");

    appearance.appendChild(
        element("h3", "Apparence")
    );

    const themeSelect = document.createElement("select");

    [
        ["light", "Mode clair"],
        ["dark", "Mode sombre"],
        ["auto", "Mode automatique"]
    ].forEach(([value, name]) => {

        const option = element("option", name);
        option.value = value;

        themeSelect.appendChild(option);
    });

    themeSelect.value = climoraPreferences.theme;
    themeSelect.setAttribute("aria-label", "Thème de l'application");

    appearance.appendChild(themeSelect);

    // ACTUALISATION AUTOMATIQUE

    const refreshCard = element("article", "", "weather-card");

    refreshCard.appendChild(
        element("h3", "Actualisation automatique")
    );

    const label = element("label", "", "settings-checkbox");

    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.checked = climoraPreferences.autoRefresh;

    label.append(
        checkbox,
        element("span", "Actualiser automatiquement les données")
    );

    refreshCard.append(
        label,
        element("p",
            "Actualisation périodique de la météo, des cartes, du radar et de la vigilance."
        )
    );

    // UNITÉS

    const units = element("article", "", "weather-card");

    units.append(
        element("h3", "Unités météorologiques"),
        element("p", "Température : °C"),
        element("p", "Vent : km/h"),
        element("p", "Précipitations : mm"),
        element("p", "Pression : hPa"),
        element("p", "Langue : français")
    );

    // RÉINITIALISATION

    const resetCard = element("article", "", "weather-card");

    resetCard.appendChild(
        element("h3", "Réinitialisation")
    );

    const reset = element(
        "button",
        "Réinitialiser les paramètres"
    );

    reset.type = "button";

    resetCard.append(
        reset,
        element("p", "Vos villes favorites seront conservées.")
    );

    const feedback = element("p", "");

    feedback.setAttribute("aria-live", "polite");

    const controlStyle =
        "padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font:inherit;max-width:100%";

    themeSelect.style.cssText = controlStyle;
    reset.style.cssText = controlStyle + ";cursor:pointer";

    themeSelect.addEventListener("change", () => {

        climoraPreferences.theme = themeSelect.value;

        applyTheme();

        feedback.textContent = savePreferences()
            ? "Apparence enregistrée."
            : "Préférence appliquée pour cette session seulement.";
    });

    checkbox.addEventListener("change", () => {

        climoraPreferences.autoRefresh = checkbox.checked;

        feedback.textContent = savePreferences()
            ? "Préférence d'actualisation enregistrée."
            : "Préférence appliquée pour cette session seulement.";
    });

    reset.addEventListener("click", () => {

        climoraPreferences = {
            theme: "auto",
            autoRefresh: true
        };

        themeSelect.value = "auto";
        checkbox.checked = true;

        applyTheme();

        feedback.textContent = savePreferences()
            ? "Paramètres réinitialisés."
            : "Paramètres réinitialisés pour cette session.";
    });

    grid.append(
        appearance,
        refreshCard,
        units,
        resetCard
    );

    pageContent.append(grid, feedback);
}

const navigateBeforeSettings = navigateTo;

navigateTo = function(page) {

    navigateBeforeSettings(page);

    if (page === "parametres") {
        renderPreferences();
    }
};




// MODULE A PROPOS CLIMORA

function renderAbout() {

    pageContent.replaceChildren(
        element("h2", "À propos de CLIMORA")
    );

    const presentation = element("article", "", "weather-card");

    presentation.append(
        element("h3", "CLIMORA"),
        element("p",
            "CLIMORA est une application météorologique destinée à simplifier l'accès aux conditions actuelles, aux prévisions et aux informations de vigilance."
        ),
        element("p", "Votre météo, simplement."),
        element("p", "Version de développement")
    );

    pageContent.appendChild(presentation);

    const sources = [
        [
            "Open-Meteo",
            "Conditions météorologiques estimées, prévisions et recherche géographique.",
            "https://open-meteo.com/"
        ],
        [
            "Météo-France",
            "Cartes de vigilance et bulletins météorologiques officiels.",
            "https://vigilance.meteofrance.fr/"
        ],
        [
            "Copernicus / CAMS",
            "Données modélisées de qualité de l'air et de pollen.",
            "https://atmosphere.copernicus.eu/"
        ],
        [
            "IGN — Géoplateforme",
            "Fonds cartographiques de la France.",
            "https://cartes.gouv.fr/"
        ],
        [
            "RainViewer",
            "Images radar passées utilisées dans le prototype.",
            "https://www.rainviewer.com/"
        ],
        [
            "API Découpage administratif",
            "Référentiel des départements français.",
            "https://geo.api.gouv.fr/"
        ]
    ];

    pageContent.appendChild(
        element("h3", "Sources de données")
    );

    const sourceGrid = element("div", "", "weather-grid");

    sources.forEach(([name, description, url]) => {

        const card = element("article", "", "weather-card");

        const link = element("a", "Site officiel");

        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        card.append(
            element("h3", name),
            element("p", description),
            link
        );

        sourceGrid.appendChild(card);
    });

    pageContent.appendChild(sourceGrid);

    const privacy = element("article", "", "weather-card");

    privacy.append(
        element("h3", "Confidentialité"),
        element("p", "Aucun compte utilisateur n'est nécessaire."),
        element("p",
            "Les villes favorites et les préférences sont conservées dans le stockage local du navigateur."
        ),
        element("p",
            "La géolocalisation est facultative. Les coordonnées sélectionnées sont transmises aux fournisseurs météo nécessaires à la récupération des données."
        ),
        element("p",
            "Les clés d'accès aux API authentifiées sont protégées côté serveur."
        )
    );

    pageContent.appendChild(privacy);

    const limitations = element("article", "", "weather-card");

    limitations.style.marginTop = "16px";

    limitations.append(
        element("h3", "Limites et fiabilité"),
        element("p",
            "Les conditions météorologiques et la qualité de l'air sont principalement issues de modèles prévisionnels. Elles ne constituent pas des mesures exactes effectuées à chaque adresse."
        ),
        element("p",
            "Les images radar et données de vigilance dépendent de la disponibilité de leurs fournisseurs."
        ),
        element("p",
            "En situation météorologique dangereuse, reportez-vous en priorité aux consignes des autorités et de Météo-France."
        ),
        element("p",
            "Les conditions de réutilisation et les capacités des différents flux devront être validées avant l'ouverture au grand public."
        )
    );

    pageContent.appendChild(limitations);
}

const navigateBeforeAbout = navigateTo;

navigateTo = function(page) {

    navigateBeforeAbout(page);

    if (page === "apropos") {
        renderAbout();
    }
};




// VISIBILITE RECHERCHE CLIMORA

const pagesWithSearch = new Set([
    "accueil",
    "previsions",
    "air",
    "favoris"
]);

function updateSearchVisibility(page) {

    const section = document.querySelector(".search-section");

    if (section) {
        section.hidden = !pagesWithSearch.has(page);
    }
}

const navigateBeforeSearchVisibility = navigateTo;

navigateTo = function(page) {

    navigateBeforeSearchVisibility(page);

    updateSearchVisibility(page);
};

updateSearchVisibility(activePage);

