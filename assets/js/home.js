(() => {
    const app = document.getElementById("application");
    const page = document.getElementById("page-content");
    const nav = document.querySelector(".navigation");
    const search = document.getElementById("city-search");
    if (!app || !page || !nav || !search || document.getElementById("climora-home")) return;

    const home = document.createElement("section");
    home.id = "climora-home";
    home.hidden = true;

    home.innerHTML = `
      <div class="home-hero">
        <div>
          <p class="home-date"></p>
          <h2>Quel temps fait-il chez vous ?</h2>
          <p>Consultez la météo actuelle et les prévisions de la commune de votre choix.</p>
          <button type="button" class="home-cta" data-target="search">Choisir une commune <span aria-hidden="true">→</span></button>
        </div>
        <img src="/assets/icons/icon-192.png" alt="" width="144" height="144">
      </div>
      <div class="home-shortcuts">
        <button type="button" data-target="previsions">
          <span class="home-symbol" aria-hidden="true">⛅</span>
          <strong>Prévisions</strong>
          <small>48 heures et 14 jours</small>
        </button>
        <button type="button" data-target="carte">
          <span class="home-symbol" aria-hidden="true">🗺️</span>
          <strong>Carte de France</strong>
          <small>Températures, vent et pluie</small>
        </button>
        <button type="button" data-target="radar">
          <span class="home-symbol" aria-hidden="true">🌧️</span>
          <strong>Radar</strong>
          <small>Précipitations récentes</small>
        </button>
        <button type="button" data-target="vigilance">
          <span class="home-symbol" aria-hidden="true">⚠️</span>
          <strong>Vigilance</strong>
          <small>Informations officielles</small>
        </button>
      </div>`;

    home.querySelector(".home-date").textContent =
        new Intl.DateTimeFormat("fr-FR", {
            weekday:"long", day:"numeric",
            month:"long", year:"numeric",
            timeZone:"Europe/Paris"
        }).format(new Date());

    const banner = app.querySelector(":scope > .connection-banner");

    if (banner) banner.after(home);
    else app.prepend(home);

    home.addEventListener("click", event => {
        const button = event.target.closest("button[data-target]");
        if (!button) return;

        const target = button.dataset.target;

        if (target === "search") {
            search.focus({preventScroll:true});
            search.scrollIntoView({block:"center",behavior:"auto"});
        } else {
            nav.querySelector('button[data-page="'+target+'"]')?.click();
        }
    });

    function syncHome() {
        const active = nav.querySelector("button.active");

        const isHome = !active ||
            active.dataset.page === "accueil" ||
            active.textContent.trim() === "Accueil";

        const isPlaceholder =
            page.querySelector("h2")?.textContent.trim() === "Météo actuelle" &&
            page.textContent.includes("Sélectionnez une commune.");

        home.hidden = !isHome;

        page.classList.toggle(
            "climora-home-empty",
            isHome && isPlaceholder
        );
    }

    new MutationObserver(syncHome).observe(nav,{
        subtree:true, attributes:true, attributeFilter:["class"]
    });

    new MutationObserver(syncHome).observe(page,{
        childList:true
    });

    syncHome();
})();
