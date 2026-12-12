
/* ========================================
   BACKSTAGE by SKAYT
   Player Morph Engine 1.0
   ======================================== */

import { SpringPhysics } from "./spring.js";
import { FlipAnimation } from "./flip.js";

const STORAGE_KEY = "backstage.player.mode";

export class PlayerMorph {

    /* 1. Constructor */

    constructor(root = document) {

        this.root = root.querySelector(
            "#signaturePlayer"
        );

        this.header = this.root.querySelector(
            ".player-header"
        );

        this.controls = this.root.querySelector(
            ".player-controls"
        );

        this.volume = this.root.querySelector(
            ".player-volume"
        );

        this.play = this.root.querySelector(
            "#playerPlay"
        );

        this.toggle = this.root.querySelector(
            "#playerModeToggle"
        );

        this.seek = this.root.querySelector(
            "#playerSeek"
        );

        this.mode = "studio";

        this.progress = 1;

        this.initialized = false;

        this.abortController = null;

        this.motion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.spring = new SpringPhysics(
            x => this.render(x)
        );

       /* Spatial Playback Animation */

this.flip = new FlipAnimation(
    this.play
);

    }


    /* 2. Initialization */

    init() {

        if (this.initialized) {
            return;
        }

        this.abortController =
            new AbortController();

        const options = {
            signal: this.abortController.signal
        };

        this.toggle.addEventListener(
            "click",
            () => this.toggleMode(),
            options
        );

        this.motion.addEventListener(
            "change",
            () => {

                if (this.motion.matches) {

    this.flip.cancel();

    this.spring.reset();

    this.render(
        this.mode === "studio" ? 1 : 0
    );

}

            },
            options
        );

        this.root.classList.add(
            "is-morph-ready"
        );

        this.initialized = true;

        this.toggle.hidden = false;

        this.setMode(
            this.restoreMode(),
            false
        );

    }


    /* 3. Mode Persistence */

    restoreMode() {

        try {

            return localStorage.getItem(
                STORAGE_KEY
            ) === "compact"
                ? "compact"
                : "studio";

        } catch {

            return "studio";

        }

    }

    saveMode() {

        try {

            localStorage.setItem(
                STORAGE_KEY,
                this.mode
            );

        } catch {

            /* Storage may be unavailable */

        }

    }


    /* 4. Mode Controller */

    toggleMode() {

        this.setMode(
            this.mode === "studio"
                ? "compact"
                : "studio"
        );

    }

    setMode(mode, animate = true) {

        if (
            mode !== "studio" &&
            mode !== "compact"
        ) {
            return;
        }

       
       /* Capture current visual position */

this.flip.capture();

const playbackFocused =
    document.activeElement === this.play;

        const compact = mode === "compact";

        this.mode = mode;

        this.root.dataset.playerMode = mode;

        this.toggle.setAttribute(
            "aria-expanded",
            String(!compact)
        );

        const label = compact
            ? "Развернуть плеер"
            : "Свернуть плеер";

        this.toggle.setAttribute(
            "aria-label",
            label
        );

        this.toggle.title = label;


        /* Preserve the original playback button */

        if (compact) {

            this.header.insertBefore(
                this.play,
                this.toggle
            );

        } else {

            this.controls.insertBefore(
                this.play,
                this.controls.querySelector(
                    "#playerLoop"
                )
            );

        }


        /* Accessibility */

        if (
            compact &&
            (
                this.controls.contains(
                    document.activeElement
                ) ||
                this.volume.contains(
                    document.activeElement
                )
            )
        ) {

            this.toggle.focus();

        }

        this.controls.inert = compact;

        this.volume.inert = compact;

        this.controls.setAttribute(
            "aria-hidden",
            String(compact)
        );

        this.volume.setAttribute(
            "aria-hidden",
            String(compact)
        );

        this.saveMode();

        const target = compact ? 0 : 1;

        const lite =
            document.documentElement.dataset
                .performance === "lite";

       
       /* Preserve playback keyboard focus */

if (playbackFocused) {

    this.play.focus({
        preventScroll: true
    });

}


/* Start spatial morph */

this.flip.play(

    animate &&
    !this.motion.matches &&
    !lite

);

        /* Reduced Motion / Initial State */

        if (
            !animate ||
            this.motion.matches ||
            lite
        ) {

            this.spring.reset();

            this.render(target);

            return;

        }


        /* Continue from the current visual state */

        this.spring.x = this.progress;

        this.spring.y = this.progress;

        this.spring.setTarget(
            target,
            target,
            170,
            21
        );

    }


    /* 5. Spring Rendering */

    render(value) {

        if (!Number.isFinite(value)) {
            return;
        }

        this.progress = Math.max(
            0,
            Math.min(1, value)
        );

        this.root.style.setProperty(
            "--player-studio",
            this.progress.toFixed(5)
        );

        const collapsed =
            this.mode === "compact" &&
            this.progress <= 0.001;

        this.root.classList.toggle(
            "is-morph-collapsed",
            collapsed
        );

    }


    /* 6. Public State */

    getState() {

        return {

            mode: this.mode,

            progress: this.progress

        };

    }


    /* 7. Cleanup */

    destroy() {

        this.abortController?.abort();

        this.setMode("studio", false);

        this.spring.destroy();
       this.flip.destroy();

        this.toggle.hidden = true;

        this.root.classList.remove(
            "is-morph-ready",
            "is-morph-collapsed"
        );

        this.root.style.removeProperty(
            "--player-studio"
        );

        this.initialized = false;

    }

}
