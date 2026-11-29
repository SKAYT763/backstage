
/* ========================================
   BACKSTAGE by SKAYT
   Home Engine 1.1
   ======================================== */

import { RippleReveal } from "./ripple.js";


export class HomeUI {


    /* ====================================
       1. CONSTRUCTOR
       ==================================== */

    constructor(navigation) {

        this.navigation = navigation;

        this.brand = null;

        this.panel = null;

        this.ripple = null;

        this.initialized = false;


        const methods = [

            "openHome",

            "handleBrandKey"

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
            document.querySelector(
                ".brand-wrapper"
            );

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


        /* Brand Event Listeners */

        this.brand.addEventListener(
            "click",
            this.openHome
        );

        this.brand.addEventListener(
            "keydown",
            this.handleBrandKey
        );


        /* Initialize Ripple Reveal */

        this.ripple =
            new RippleReveal(
                this.panel
            );

        this.ripple.init();


        this.initialized = true;


        console.log(
            "BACKSTAGE Ripple Reveal 1.0: Ready"
        );

    }


    /* ====================================
       3. OPEN HOME
       ==================================== */

    openHome() {

        this.ripple?.closeAll();

        this.navigation.openModule(
            "home"
        );

        this.ripple?.handleResize();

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
       5. CLEANUP
       ==================================== */

    destroy() {

        if (!this.initialized) return;


        /* Destroy Ripple Engine */

        this.ripple?.destroy();

        this.ripple = null;


        /* Remove Brand Listeners */

        this.brand.removeEventListener(
            "click",
            this.openHome
        );

        this.brand.removeEventListener(
            "keydown",
            this.handleBrandKey
        );


        /* Restore Brand Attributes */

        this.brand.classList.remove(
            "home-trigger"
        );

        this.brand.removeAttribute(
            "role"
        );

        this.brand.removeAttribute(
            "tabindex"
        );

        this.brand.removeAttribute(
            "aria-label"
        );

        this.brand.removeAttribute(
            "title"
        );


        this.initialized = false;

    }

}
