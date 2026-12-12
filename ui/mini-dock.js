
/* ========================================
   BACKSTAGE by SKAYT
   Mini Dock Integration 1.0
   ======================================== */

export class MiniDockIntegration {

    constructor(miniPlayer, navigation) {

        this.miniPlayer = miniPlayer;
        this.navigation = navigation;

        this.controller = miniPlayer.controller;

        this.shell = document.querySelector(
            ".app-shell"
        );

        this.sidebar = document.querySelector(
            ".workspace-sidebar"
        );

        this.nav = document.getElementById(
            "workspaceNav"
        );

        this.desktopHost = document.getElementById(
            "desktopMiniPlayerHost"
        );

        this.reveal = document.getElementById(
            "globalMiniReveal"
        );

        this.desktop = window.matchMedia(
            "(min-width: 769px)"
        );

        this.initialized = false;

        this.visible = false;

        this.observer = null;
       this.resizeObserver = null;
        this.unsubscribe = null;
        this.abortController = null;

    }

    /* 1. Initialization */

    init() {

        if (this.initialized) return;

        const required = [
            this.shell,
            this.sidebar,
            this.nav,
            this.desktopHost,
            this.reveal
        ];

        if (required.some(element => !element)) {

            throw new Error(
                "Mini Dock Integration: markup incomplete"
            );

        }

        this.initialized = true;

        this.abortController =
            new AbortController();

        const options = {
            signal: this.abortController.signal
        };

        /* Navigation Events */

        document.addEventListener(
            "backstage:modulechange",
            () => this.updateVisibility(),
            options
        );

        /* Responsive Layout */

        this.desktop.addEventListener(
            "change",
            () => this.updateLayout(),
            options
        );

        /* Desktop Dock State */

        this.observer = new MutationObserver(
            () => this.updateExpansion()
        );

        this.observer.observe(this.shell, {

            attributes: true,

            attributeFilter: ["class"]

        });

       
       /* Live Desktop Geometry */

this.resizeObserver = new ResizeObserver(
    () => this.updateExpansion()
);

this.resizeObserver.observe(
    this.desktopHost
);

       
        /* Open Audio Lab */

        this.miniPlayer.onOpen = () => {

            this.navigation.openModule(
                "audio-lab"
            );

        };

        /* Initial Layout */

        this.updateLayout();

        /* Shared Audio State */

        this.unsubscribe =
            this.controller.subscribe(
                () => this.updateVisibility()
            );

    }

    /* 2. Responsive Placement */

    updateLayout() {

        if (this.desktop.matches) {

            if (
                this.reveal.parentElement !==
                this.desktopHost
            ) {

                this.desktopHost.appendChild(
                    this.reveal
                );

            }

        } else {

            if (
                this.reveal.parentElement !==
                this.sidebar
            ) {

                this.sidebar.insertBefore(
                    this.reveal,
                    this.nav
                );

            }

        }

        this.updateExpansion();

        this.updateVisibility();

    }

   
    /* 3. Desktop Expansion */

    updateExpansion() {

        if (!this.desktop.matches) {

            this.miniPlayer.setExpansion(0);

            return;

        }

        const style = getComputedStyle(
            this.desktopHost
        );

        const compact = parseFloat(

            style.getPropertyValue(
                "--desktop-sidebar-compact"
            )

        ) || 52;

        const expanded = parseFloat(

            style.getPropertyValue(
                "--desktop-sidebar-width"
            )

        ) || 205;

        const width =
            this.desktopHost.getBoundingClientRect().width;

        if (!width || expanded <= compact) {

            this.miniPlayer.setExpansion(

                this.shell.classList.contains(
                    "sidebar-collapsed"
                ) ? 0 : 1

            );

            return;

        }

        const progress = Math.max(

            0,

            Math.min(

                1,

                (width - compact) /
                (expanded - compact)

            )

        );

        this.miniPlayer.setExpansion(
            progress
        );

    }


    /* 4. Visibility Rules */

    updateVisibility() {

        const audio =
            this.controller.getState();

        const navigation =
            this.navigation.getState();

        const visible = Boolean(

            audio.available &&

            audio.ready &&

            navigation.module &&

            navigation.module !== "audio-lab"

        );

        if (
            !visible &&
            this.reveal.contains(
                document.activeElement
            )
        ) {

            const activeButton =
                this.nav.querySelector(
                    ".nav-button.is-active"
                );

            activeButton?.focus({
                preventScroll: true
            });

        }

        if (visible !== this.visible) {

            this.visible = visible;

            this.miniPlayer.setVisible(
                visible
            );

        }

        const mobileVisible =
            visible && !this.desktop.matches;

        this.sidebar.classList.toggle(
            "has-mini-player",
            mobileVisible
        );

        document.body.classList.toggle(
            "has-global-mini-player",
            mobileVisible
        );

    }

    /* 5. Cleanup */

    destroy() {

        if (!this.initialized) return;

        this.abortController?.abort();

        this.observer?.disconnect();

       this.resizeObserver?.disconnect();
       
       this.resizeObserver = null;

        this.unsubscribe?.();

        this.miniPlayer.setVisible(false);

        this.miniPlayer.onOpen = null;

        this.sidebar.classList.remove(
            "has-mini-player"
        );

        document.body.classList.remove(
            "has-global-mini-player"
        );

        this.visible = false;

        this.initialized = false;

    }

}
