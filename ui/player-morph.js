
/* ========================================
   BACKSTAGE by SKAYT
   Unified Liquid Morph Engine 2.0
   ======================================== */

import { FlipAnimation } from "./flip.js";

const STORAGE_KEY = "backstage.player.mode";

const DURATION = 525;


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

        this.frame = null;

        this.initialized = false;

        this.abortController = null;

        this.motion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.flip = new FlipAnimation(
            this.play
        );

        this.preferencesObserver =
            new MutationObserver(() => {

                if (!this.canAnimate()) {

                    this.finish();

                }

            });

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

                if (!this.canAnimate()) {

                    this.finish();

                }

            },
            options
        );

        this.preferencesObserver.observe(

            document.documentElement,

            {

                attributes: true,

                attributeFilter: [
                    "data-performance"
                ]

            }

        );

        document.addEventListener(
            "visibilitychange",
            () => {

                if (document.hidden) {

                    this.finish();

                }

            },
            options
        );

        this.root.classList.add(
            "is-morph-ready",
            "is-liquid-v2"
        );

        this.initialized = true;

        this.toggle.hidden = false;

        this.setMode(
            this.restoreMode(),
            false
        );

    }


    /* 3. Motion Preferences */

    canAnimate() {

        return (

            !this.motion.matches &&

            !document.hidden &&

            document.documentElement.dataset
                .performance !== "lite"

        );

    }


    /* 4. Mode Persistence */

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


    /* 5. Mode Controller */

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

        this.stopFrame();

        this.flip.capture();

        const start = this.progress;

        const compact = mode === "compact";

        const target = compact ? 0 : 1;

        const playbackFocused =
            document.activeElement === this.play;


        /* Preserve Accessibility */

        if (
            compact &&
            !playbackFocused &&
            (
                this.controls.contains(
                    document.activeElement
                ) ||
                this.volume.contains(
                    document.activeElement
                )
            )
        ) {

            this.toggle.focus({
                preventScroll: true
            });

        }

        this.mode = mode;

        this.root.dataset.playerMode = mode;

        this.root.classList.remove(
            "is-morph-collapsed"
        );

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


        /* Preserve Original Playback Node */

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

        if (playbackFocused) {

            this.play.focus({
                preventScroll: true
            });

        }

        this.saveMode();


        /* Immediate Mode */

        if (
            !animate ||
            !this.canAnimate()
        ) {

            this.finish();

            return;

        }


        /* Unified Animation */

        this.root.classList.add(
            "is-liquid-animating"
        );

        this.render(start);

        this.flip.prepare();

        this.flip.render(0, 0);

        const startTime = performance.now();

        const distance = Math.abs(
            target - start
        );

        const duration = Math.max(

            180,

            DURATION * Math.sqrt(distance)

        );

        const tick = now => {

            this.frame = null;

            if (!this.canAnimate()) {

                this.finish();

                return;

            }

            const t = Math.max(

                0,

                Math.min(
                    1,
                    (now - startTime) / duration
                )

            );


            /* Smootherstep — No Overshoot */

            const eased =

                t * t * t *

                (t * (t * 6 - 15) + 10);


            /* Normalized Motion Velocity */

            const velocity =

                16 * t * t *

                (1 - t) * (1 - t);


            /* Unified Geometry */

            const value =

                start +

                (target - start) * eased;

            this.render(value);


            /* Spatial Liquid Motion */

            this.flip.render(
                eased,
                velocity
            );


            /* Completion */

            if (t >= 1) {

                this.finish();

                return;

            }

            this.frame =
                requestAnimationFrame(tick);

        };

        this.frame =
            requestAnimationFrame(tick);

    }


    /* 6. Unified Rendering */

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

        this.root.style.setProperty(

            "--player-compact",

            (1 - this.progress).toFixed(5)

        );

    }


    /* 7. Animation Completion */

    stopFrame() {

        if (this.frame !== null) {

            cancelAnimationFrame(
                this.frame
            );

            this.frame = null;

        }

    }

    finish() {

        this.stopFrame();

        this.render(

            this.mode === "studio"

                ? 1

                : 0

        );

        this.flip.finish();

        this.root.classList.toggle(

            "is-morph-collapsed",

            this.mode === "compact"

        );

        this.root.classList.remove(
            "is-liquid-animating"
        );

    }


    /* 8. Public State */

    getState() {

        return {

            mode: this.mode,

            progress: this.progress,

            animating: this.frame !== null

        };

    }


    /* 9. Cleanup */

    destroy() {

        this.abortController?.abort();

        this.preferencesObserver.disconnect();

        this.stopFrame();

        this.setMode("studio", false);

        this.flip.destroy();

        this.toggle.hidden = true;

        this.root.classList.remove(

            "is-morph-ready",

            "is-morph-collapsed",

            "is-liquid-v2",

            "is-liquid-animating"

        );

        this.root.style.removeProperty(
            "--player-studio"
        );

        this.root.style.removeProperty(
            "--player-compact"
        );

        this.initialized = false;

    }

}
