
(() => {
    const banner = document.createElement("div");

    banner.className = "connection-banner";
    banner.setAttribute("role", "status");
    banner.textContent =
        "Hors connexion — les données météo ne peuvent pas être actualisées.";

    const container =
        document.querySelector("main")
        || document.body;

    container.prepend(banner);

    function updateConnection() {
        banner.hidden = navigator.onLine;
    }

    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);

    updateConnection();

    if (
        "serviceWorker" in navigator
        && window.isSecureContext
    ) {
        navigator.serviceWorker.register("/sw.js")
            .catch(error => console.warn(
                "Service worker :", error.message
            ));
    }

    const button = document.createElement("button");

    button.textContent = "Installer CLIMORA";
    button.className = "pwa-install";
    button.type = "button";
    button.hidden = true;

    const header =
        document.querySelector(".brand")
        || document.querySelector("header")
        || document.body;

    header.appendChild(button);

    let installPrompt = null;

    window.addEventListener(
        "beforeinstallprompt",
        event => {
            event.preventDefault();
            installPrompt = event;
            button.hidden = false;
        }
    );

    button.addEventListener("click", async () => {
        if (!installPrompt) return;

        const prompt = installPrompt;
        installPrompt = null;
        button.hidden = true;

        try {
            await prompt.prompt();
        } catch (error) {
            console.warn(
                "Installation :", error.message
            );
        }
    });

    window.addEventListener("appinstalled", () => {
        installPrompt = null;
        button.hidden = true;
    });
})();
