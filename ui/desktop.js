
/* ========================================
   BACKSTAGE by SKAYT
   Desktop Studio Engine 1.1.1
   ======================================== */

import { SpringPhysics } from "./spring.js";


export class DesktopUI {

    /* ====================================
       1. CONSTRUCTOR
       ==================================== */

    constructor() {

        this.shell = null;
        this.nav = null;
        this.toggle = null;

        this.indicator = null;
        this.surface = null;

        this.spring = null;
        this.observer = null;
       this.resizeObserver = null;
       
       this.morphTimer = null;

        this.initialized = false;
        this.collapsed = false;

        this.pointerId = null;

        this.desktop = window.matchMedia(
            "(min-width: 769px)"
        );

        this.reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.storageKey =
            "backstageDesktopCollapsed";


        /* Bind Methods */

        const methods = [

            "update",

            "toggleSidebar",

            "handleLayoutChange",

            "handlePointerDown",

            "handlePointerEnd",

            "handleMotionPreference"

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

        this.shell =
            document.querySelector(".app-shell");

        this.nav =
            document.querySelector(".workspace-nav");

        this.toggle =
            document.getElementById("sidebarToggle");


        if (
            !this.shell ||
            !this.nav ||
            !this.toggle
        ) {

            console.warn(
                "Desktop Studio: elements not found"
            );

            return;

        }


        /* Create Desktop Capsule */

        this.indicator =
            document.createElement("div");

        this.indicator.className =
            "desktop-indicator";

        this.indicator.setAttribute(
            "aria-hidden",
            "true"
        );


        this.surface =
            document.createElement("div");

        this.surface.className =
            "desktop-surface";


        this.indicator.appendChild(
            this.surface
        );

        this.nav.prepend(
            this.indicator
        );


        /* Connect Spring Physics */

        this.spring = new SpringPhysics((x, y) => {

            this.surface.style.transform =
                `scale(${x}, ${y})`;

        });


        /* Restore Saved Preference */

        try {

            this.collapsed =
                localStorage.getItem(
                    this.storageKey
                ) === "true";

        } catch (error) {

            this.collapsed = false;

        }


        /* Observe Navigation State */

        this.observer =
            new MutationObserver(this.update);

        this.observer.observe(this.nav, {

            subtree: true,

            attributes: true,

            attributeFilter: [
                "aria-pressed"
            ]

        });

       
       /* Observe Live Navigation Geometry */

this.resizeObserver =
    new ResizeObserver(this.update);

this.resizeObserver.observe(this.nav);

this.nav.querySelectorAll(".nav-button")
    .forEach(button => {

        this.resizeObserver.observe(button);

    });

       
        /* Event Listeners */

        this.toggle.addEventListener(
            "click",
            this.toggleSidebar
        );

        this.nav.addEventListener(
            "pointerdown",
            this.handlePointerDown
        );

        window.addEventListener(
            "pointerup",
            this.handlePointerEnd
        );

        window.addEventListener(
            "pointercancel",
            this.handlePointerEnd
        );

        window.addEventListener(
            "blur",
            this.handlePointerEnd
        );

        window.addEventListener(
            "resize",
            this.update
        );

        this.desktop.addEventListener(
            "change",
            this.handleLayoutChange
        );

        this.reducedMotion.addEventListener(
            "change",
            this.handleMotionPreference
        );


this.initialized = true;


/* Disable Initial Layout Animation */

this.shell.classList.remove(
    "desktop-layout-ready"
);


/* Restore Sidebar State */

this.applySidebarState();

document.documentElement.classList.remove(
    "desktop-precollapsed"
);

this.update();


/* Commit Initial Layout */

this.shell.getBoundingClientRect();


/* Enable Layout Animation */

if (this.desktop.matches) {

    this.shell.classList.add(
        "desktop-layout-ready"
    );

}


    }

   
    /* ====================================
       3. SIDEBAR STATE
       ==================================== */

    applySidebarState() {

        this.shell.classList.toggle(

            "sidebar-collapsed",

            this.desktop.matches &&
            this.collapsed

        );


        this.toggle.setAttribute(

            "aria-expanded",

            String(!this.collapsed)

        );


        const label = this.collapsed

            ? "Развернуть панель"

            : "Свернуть панель";


        this.toggle.setAttribute(
            "aria-label",
            label
        );

        this.toggle.title = label;

    }


    /* ====================================
       4. TOGGLE SIDEBAR
       ==================================== */
    
toggleSidebar() {

    if (!this.desktop.matches) return;


    /* Reset Previous Spring State */

    this.pointerId = null;

    this.spring.reset();


    /* Cancel Previous Morph Timer */

    clearTimeout(this.morphTimer);


    /* Enable Live Geometry Tracking */

    this.shell.classList.add(
        "desktop-morphing"
    );


    /* Change Sidebar State */

    this.collapsed = !this.collapsed;

    this.applySidebarState();

    this.update();


    /* Finish Geometry Transition */

    if (this.reducedMotion.matches) {

        this.shell.classList.remove(
            "desktop-morphing"
        );

    } else {

        this.morphTimer = setTimeout(() => {

            this.update();

            this.shell.classList.remove(
                "desktop-morphing"
            );

            this.morphTimer = null;

        }, 460);

    }


    /* Save Preference */

    try {

        localStorage.setItem(

            this.storageKey,

            String(this.collapsed)

        );

    } catch (error) {

        /* Storage may be unavailable */

    }

}

   
    /* ====================================
       5. UPDATE CAPSULE POSITION
       ==================================== */

    update() {

        if (!this.initialized) return;


        if (!this.desktop.matches) {

            this.nav.classList.remove(
                "desktop-ready"
            );

            return;

        }


        const activeButton =
            this.nav.querySelector(
                ".nav-button.is-active"
            );


        if (!activeButton) {

            this.nav.classList.remove(
                "desktop-ready"
            );

            return;

        }


        this.indicator.style.transform =

            `translate3d(0, ${activeButton.offsetTop}px, 0)`;


        /* Avoid Initial Animation */

        if (
            !this.nav.classList.contains(
                "desktop-ready"
            )
        ) {

            this.indicator.getBoundingClientRect();

            this.nav.classList.add(
                "desktop-ready"
            );

        }

    }


    /* ====================================
       6. POINTER DOWN
       ==================================== */

    handlePointerDown(event) {

        if (
            !this.desktop.matches ||
           
           this.shell.classList.contains(
              "desktop-morphing"
           ) ||

            this.reducedMotion.matches ||

            !event.isPrimary ||

            event.button !== 0 ||

            this.pointerId !== null
        ) return;


        const button =
            event.target.closest(".nav-button");

        if (!button) return;


        this.pointerId = event.pointerId;


        /* Adaptive Spring Physics */

const scaleX = this.collapsed
    ? 0.82
    : 0.94;

const scaleY = this.collapsed
    ? 0.82
    : 0.89;


this.spring.setTarget(

    scaleX,

    scaleY,

    550,

    44

);

    }


    /* ====================================
       7. POINTER RELEASE
       ==================================== */

    handlePointerEnd(event) {

        if (this.pointerId === null) return;

        if (
            event.type !== "blur" &&
            event.pointerId !== this.pointerId
        ) return;


        this.pointerId = null;


        if (this.reducedMotion.matches) {

            this.spring.reset();

            return;

        }


        this.spring.setTarget(

            1,

            1,

            170,

            21

        );

    }


    /* ====================================
       8. RESPONSIVE LAYOUT
       ==================================== */
   
handleLayoutChange() {

clearTimeout(this.morphTimer);

this.morphTimer = null;

this.shell.classList.remove(
    "desktop-morphing"
);
   
    this.pointerId = null;

    this.spring.reset();

    this.shell.classList.remove(
        "desktop-layout-ready"
    );

    this.nav.classList.remove(
        "desktop-ready"
    );

    this.applySidebarState();

    this.update();

    this.shell.getBoundingClientRect();

    if (this.desktop.matches) {

        this.shell.classList.add(
            "desktop-layout-ready"
        );

    }

}
   

    /* ====================================
       9. MOTION PREFERENCES
       ==================================== */

    handleMotionPreference() {

    this.pointerId = null;

    this.spring.reset();

    clearTimeout(this.morphTimer);

    this.morphTimer = null;

    this.shell.classList.remove(
        "desktop-morphing"
    );

    this.update();

}


    /* ====================================
       10. CLEANUP
       ==================================== */

    destroy() {

        if (!this.initialized) return;

        this.observer?.disconnect();

       this.resizeObserver?.disconnect();

clearTimeout(this.morphTimer);

this.morphTimer = null;

this.shell.classList.remove(
    "desktop-morphing"
);

        this.spring?.destroy();


        this.toggle.removeEventListener(
            "click",
            this.toggleSidebar
        );

        this.nav.removeEventListener(
            "pointerdown",
            this.handlePointerDown
        );

        window.removeEventListener(
            "pointerup",
            this.handlePointerEnd
        );

        window.removeEventListener(
            "pointercancel",
            this.handlePointerEnd
        );

        window.removeEventListener(
            "blur",
            this.handlePointerEnd
        );

        window.removeEventListener(
            "resize",
            this.update
        );

        this.desktop.removeEventListener(
            "change",
            this.handleLayoutChange
        );

        this.reducedMotion.removeEventListener(
            "change",
            this.handleMotionPreference
        );


        this.nav.classList.remove(
            "desktop-ready"
        );


this.shell.classList.remove(
    "sidebar-collapsed"
);

this.shell.classList.remove(
    "desktop-layout-ready"
);

this.indicator.remove();

        this.pointerId = null;

        this.initialized = false;

    }

}
