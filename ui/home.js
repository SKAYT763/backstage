
/* ========================================
   BACKSTAGE by SKAYT
   Home Engine 1.0
   ======================================== */

export class HomeUI {

    /* ====================================
       1. CONSTRUCTOR
       ==================================== */

    constructor(navigation) {

        this.navigation = navigation;

        this.brand = null;
        this.panel = null;

        this.activeInfo = null;

        this.initialized = false;

        const methods = [

            "openHome",
            "handleBrandKey",
            "handleClick",
            "handleKeyDown"

        ];

        methods.forEach(method => {

            this[method] =
                this[method].bind(this);

        });

    }


    /* ====================================
       2. INITIALIZATION
       ==================================== */

    init() {

        if (this.initialized) return;

        this.brand =
            document.querySelector(".brand-wrapper");

        this.panel =
            document.querySelector(
                '[data-module-panel="home"]'
            );

        if (
            !this.brand ||
            !this.panel ||
            !this.navigation
        ) {

            console.warn(
                "BACKSTAGE Home: elements not found"
            );

            return;

        }


        /* Configure Brand Trigger */

        this.brand.classList.add(
            "home-trigger"
        );

        this.brand.setAttribute(
            "role",
            "button"
        );

        this.brand.setAttribute(
            "tabindex",
            "0"
        );

        this.brand.setAttribute(
            "aria-label",
            "BACKSTAGE — главная страница"
        );

        this.brand.title =
            "Перейти на главную";


        /* Event Listeners */

        this.brand.addEventListener(
            "click",
            this.openHome
        );

        this.brand.addEventListener(
            "keydown",
            this.handleBrandKey
        );

        document.addEventListener(
            "click",
            this.handleClick
        );

        document.addEventListener(
            "keydown",
            this.handleKeyDown
        );

        this.initialized = true;

    }


    /* ====================================
       3. OPEN HOME
       ==================================== */

    openHome() {

        this.closeInfo();

        this.navigation.openModule(
            "home"
        );

    }


    /* ====================================
       4. KEYBOARD NAVIGATION
       ==================================== */

    handleBrandKey(event) {

        if (
            event.key === "Enter" ||
            event.key === " "
        ) {

            event.preventDefault();

            this.openHome();

        }

    }


    /* ====================================
       5. CLICK HANDLER
       ==================================== */

    handleClick(event) {

        const infoButton =
            event.target.closest(
                "[data-home-info]"
            );

        if (
            infoButton &&
            this.panel.contains(infoButton)
        ) {

            this.toggleInfo(infoButton);

            return;

        }

        if (!this.activeInfo) return;

        const activeCard =
            this.activeInfo.closest(
                ".home-card"
            );

        if (
            !activeCard ||
            !activeCard.contains(event.target)
        ) {

            this.closeInfo();

        }

    }


    /* ====================================
       6. TOGGLE INFORMATION
       ==================================== */

    toggleInfo(button) {

        if (this.activeInfo === button) {

            this.closeInfo();

            return;

        }

        this.closeInfo();

        const card =
            button.closest(".home-card");

        if (!card) return;

        const info =
            card.querySelector(
                ".home-card-info"
            );

        const main =
            card.querySelector(
                ".home-card-main"
            );

        if (!info || !main) return;

        info.hidden = false;

        main.inert = true;

        button.setAttribute(
            "aria-expanded",
            "true"
        );

        button.textContent = "×";

        card.classList.add(
            "info-open"
        );

        this.activeInfo = button;

    }


    /* ====================================
       7. CLOSE INFORMATION
       ==================================== */

    closeInfo() {

        if (!this.activeInfo) return;

        const button =
            this.activeInfo;

        const card =
            button.closest(".home-card");

        if (card) {

            const info =
                card.querySelector(
                    ".home-card-info"
                );

            const main =
                card.querySelector(
                    ".home-card-main"
                );

            if (info) {

                info.hidden = true;

            }

            if (main) {

                main.inert = false;

            }

            card.classList.remove(
                "info-open"
            );

        }

        button.setAttribute(
            "aria-expanded",
            "false"
        );

        button.textContent = "i";

        this.activeInfo = null;

    }


    /* ====================================
       8. ESCAPE KEY
       ==================================== */

    handleKeyDown(event) {

        if (
            event.key === "Escape" &&
            this.activeInfo
        ) {

            const button =
                this.activeInfo;

            this.closeInfo();

            button.focus();

        }

    }


    /* ====================================
       9. CLEANUP
       ==================================== */

    destroy() {

        if (!this.initialized) return;

        this.closeInfo();

        this.brand.removeEventListener(
            "click",
            this.openHome
        );

        this.brand.removeEventListener(
            "keydown",
            this.handleBrandKey
        );

        document.removeEventListener(
            "click",
            this.handleClick
        );

        document.removeEventListener(
            "keydown",
            this.handleKeyDown
        );

        this.brand.classList.remove(
            "home-trigger"
        );

        this.brand.removeAttribute("role");
        this.brand.removeAttribute("tabindex");
        this.brand.removeAttribute("aria-label");
        this.brand.removeAttribute("title");

        this.initialized = false;

    }

}
