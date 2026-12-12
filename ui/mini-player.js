
/* ========================================
   BACKSTAGE by SKAYT
   Dual Ambient Player UI 1.0
   ======================================== */

export class MiniPlayerUI {

    /* 1. Constructor */

    constructor(controller, options = {}) {

        this.controller = controller;

        this.onOpen = options.onOpen || null;

        const $ = id =>
            document.getElementById(id);

        this.reveal = $("globalMiniReveal");
        this.root = $("globalMiniPlayer");

        this.play = $("miniPlayerPlay");
        this.open = $("miniPlayerOpen");

        this.title = $("miniPlayerTitle");
        this.current = $("miniPlayerCurrent");
        this.duration = $("miniPlayerDuration");

        this.progress = $("miniPlayerProgress");
        this.status = $("miniPlayerStatus");

        this.radial = $("miniRadialSpectrum");
        this.linear = $("miniLinearSpectrum");

        this.progressBar =
            this.progress?.parentElement;

        this.playIcon = this.play?.querySelector(
            '[data-mini-icon="play"]'
        );

        this.pauseIcon = this.play?.querySelector(
            '[data-mini-icon="pause"]'
        );

        this.desktop = window.matchMedia(
            "(min-width: 769px)"
        );

        this.expansion = 0;
        this.revealProgress = 0;
       this.revealFrame = null;
this.revealTarget = 0;

this.motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

this.performanceObserver = null;

        this.initialized = false;

        this.abortController = null;
        this.unsubscribe = null;

        this.requestId = 0;
        this.lastTrack = null;

        this.spectrumSegments = 64;

    }


    /* 2. Initialization */

    init() {

        if (this.initialized) return;

        const required = [

            this.reveal,
            this.root,
            this.play,
            this.open,
            this.title,
            this.current,
            this.duration,
            this.progress,
            this.progressBar,
            this.status,
            this.radial,
            this.linear,
            this.playIcon,
            this.pauseIcon

        ];

        if (required.some(element => !element)) {

            throw new Error(
                "Dual Ambient Player markup incomplete"
            );

        }

        this.abortController =
            new AbortController();

        const options = {

            signal: this.abortController.signal

        };

        this.play.addEventListener(

            "click",

            () => this.togglePlayback(),

            options

        );

        this.open.addEventListener(

            "click",

            () => this.onOpen?.(),

            options

        );

        this.desktop.addEventListener(

            "change",

            () => this.updateLayout(),

            options

        );

       
       /* Liquid Motion Preferences */

this.motion.addEventListener(
    "change",
    () => {
        if (!this.canAnimate()) {
            this.finishReveal();
        }
    },
    options
);

document.addEventListener(
    "visibilitychange",
    () => {
        if (document.hidden) {
            this.finishReveal();
        }
    },
    options
);

this.performanceObserver = new MutationObserver(
    () => {
        if (!this.canAnimate()) {
            this.finishReveal();
        }
    }
);

this.performanceObserver.observe(
    document.documentElement,
    {
        attributes: true,
        attributeFilter: ["data-glass-performance"]
    }
);

       
        /* Interactive Mini Timeline */

        this.progressBar.setAttribute(
            "role", "slider"
        );

        this.progressBar.addEventListener(
            "pointerdown",
            event => this.startSeek(event),
            options
        );

        this.progressBar.addEventListener(
            "pointermove",
            event => {

                if (
                    this.progressBar.hasPointerCapture(
                        event.pointerId
                    )
                ) {

                    this.seekFromPointer(event);

                }

            },
            options
        );

        this.progressBar.addEventListener(
            "pointerup",
            event => {

                if (
                    this.progressBar.hasPointerCapture(
                        event.pointerId
                    )
                ) {

                    this.seekFromPointer(event);

                    this.progressBar.releasePointerCapture(
                        event.pointerId
                    );

                }

            },
            options
        );

        this.progressBar.addEventListener(
            "keydown",
            event => this.handleSeekKey(event),
            options
        );

        this.initialized = true;

        this.setExpansion(0);
        this.setVisible(false);

        this.unsubscribe =
            this.controller.subscribe(

                state => this.render(state)

            );

        this.updateLayout();

    }


    /* 3. Playback Commands */

    async togglePlayback() {

        const state =
            this.controller.getState();

        if (!state.available || !state.ready) {

            return;

        }

        const requestId = ++this.requestId;

        this.status.textContent = "";

        try {

            await this.controller.togglePlayback();

        } catch (error) {

            if (

                requestId !== this.requestId ||

                error?.name === "AbortError"

            ) {

                return;

            }

            this.status.textContent =
                "Не удалось воспроизвести аудио";

            console.warn(

                "Mini Player playback error:",

                error

            );

        }

    }

   
    /* 3.1 Interactive Mini Timeline */

    canSeek() {

        const state =
            this.controller.getState();

        return Boolean(

            state.available &&

            state.ready &&

            Number.isFinite(state.duration) &&

            state.duration > 0 &&

            !this.reveal.hidden &&

            !this.reveal.inert &&

            (
                !this.desktop.matches ||
                this.expansion >= 0.99
            )

        );

    }

    startSeek(event) {

        if (
            !this.canSeek() ||
            !event.isPrimary ||
            event.button !== 0
        ) {

            return;

        }

        event.preventDefault();
        event.stopPropagation();

        this.progressBar.focus({
            preventScroll: true
        });

        this.progressBar.setPointerCapture(
            event.pointerId
        );

        this.seekFromPointer(event);

    }

    seekFromPointer(event) {

        if (!this.canSeek()) return;

        const rect =
            this.progressBar.getBoundingClientRect();

        if (rect.width <= 0) return;

        const progress = this.clamp(

            (event.clientX - rect.left) /
            rect.width

        );

        this.controller.seekProgress(
            progress
        );

    }

    handleSeekKey(event) {

        if (!this.canSeek()) return;

        const state =
            this.controller.getState();

        let target = state.currentTime;

        switch (event.key) {

            case "ArrowRight":
            case "ArrowUp":

                target += 5;
                break;

            case "ArrowLeft":
            case "ArrowDown":

                target -= 5;
                break;

            case "Home":

                target = 0;
                break;

            case "End":

                target = state.duration;
                break;

            default:

                return;

        }

        event.preventDefault();
        event.stopPropagation();

        this.controller.seekProgress(

            this.clamp(
                target / state.duration
            )

        );

    }


    /* 4. Shared State */

    render(state) {

        const track = state.track;

        if (track !== this.lastTrack) {

            this.lastTrack = track;

            this.requestId++;

            this.status.textContent = "";

        }

        const title = track?.title ||
            "Трек не загружен";

        this.title.textContent = title;
        this.title.title = title;

        this.current.textContent =
            this.formatTime(state.currentTime);

        this.duration.textContent =
            this.formatTime(state.duration);

        this.play.disabled =
            !state.available || !state.ready;

        const playing = Boolean(state.playing);

        this.playIcon.toggleAttribute("hidden", playing);
this.pauseIcon.toggleAttribute("hidden", !playing);

        const label = playing
            ? "Пауза"
            : "Воспроизвести";

        this.play.setAttribute(
            "aria-label",
            label
        );

        this.play.title = label;

        this.root.classList.toggle(

            "is-playing",

            playing

        );

        const progress = this.clamp(
            state.progress
        );

        this.progress.style.transform =
            `scaleX(${progress})`;

        this.progressBar.setAttribute(

            "aria-valuenow",

            String(Math.round(progress * 100))

        );

        this.progressBar.setAttribute(

            "aria-valuetext",

            `${this.formatTime(state.currentTime)} / ` +
            this.formatTime(state.duration)

        );

        this.updateTrackAccess(state);

    }


    /* 5. Adaptive Layout */

    updateLayout() {

        this.root.dataset.layout =
            this.desktop.matches
                ? "orbital"
                : "capsule";

        this.updateTrackAccess(
            this.controller.getState()
        );

    }

    updateTrackAccess(state) {

        const collapsed =

            this.desktop.matches &&

            this.expansion < 0.99;

        const enabled =

            !collapsed &&

            state.hasTrack &&

            typeof this.onOpen === "function";

        if (
            !enabled &&
            document.activeElement === this.open &&
            !this.play.disabled &&
            !this.reveal.hidden
        ) {

            this.play.focus({
                preventScroll: true
            });

        }

        this.open.disabled = !enabled;

        this.open.inert = collapsed;

        this.open.setAttribute(

            "aria-hidden",

            String(collapsed)

        );

        
        const seekEnabled = Boolean(

            !collapsed &&

            state.available &&

            state.ready &&

            Number.isFinite(state.duration) &&

            state.duration > 0

        );

        if (
            !seekEnabled &&
            document.activeElement === this.progressBar
        ) {

            if (!this.play.disabled) {

                this.play.focus({
                    preventScroll: true
                });

            } else {

                this.progressBar.blur();

            }

        }

        this.progressBar.tabIndex =
            seekEnabled ? 0 : -1;

        this.progressBar.inert =
            !seekEnabled;

        this.progressBar.setAttribute(
            "aria-disabled",
            String(!seekEnabled)
        );

        this.progressBar.setAttribute(
            "aria-hidden",
            String(collapsed)
        );

    }


    /* 6. Orbital Expansion API */

    setExpansion(value) {

        this.expansion = this.clamp(value);

        this.reveal.style.setProperty(

            "--mini-expand",

            String(this.expansion)

        );

        this.reveal.dataset.expanded = String(

            this.expansion >= 0.99

        );

        this.updateTrackAccess(

            this.controller.getState()

        );

    }

    
    /* 7. Liquid Reveal API */

    canAnimate() {

        return (

            !this.motion.matches &&

            !document.hidden &&

            document.documentElement.dataset.glassPerformance
                !== "lite"

        );

    }


    stopRevealFrame() {

        if (this.revealFrame !== null) {

            cancelAnimationFrame(
                this.revealFrame
            );

            this.revealFrame = null;

        }

    }

    setRevealProgress(value) {

    this.revealProgress = this.clamp(value);

    this.reveal.style.setProperty(

        "--mini-reveal",

        String(this.revealProgress)

    );

    const sidebar = this.reveal.closest(
        ".workspace-sidebar"
    );

    if (sidebar) {

        sidebar.style.setProperty(

            "--mini-dock-reveal",

            String(this.revealProgress)

        );

    }

}

    finishReveal() {

        this.stopRevealFrame();

        const show = this.revealTarget === 1;

        this.setRevealProgress(
            this.revealTarget
        );

        this.reveal.hidden = !show;

        this.reveal.inert = !show;

        this.reveal.setAttribute(
            "aria-hidden",
            String(!show)
        );

        this.reveal.classList.remove(
            "is-revealing"
        );

    }

    setVisible(visible, animate = true) {

        const show = Boolean(visible);

        const target = show ? 1 : 0;

        if (
            target === this.revealTarget &&
            this.revealFrame !== null &&
            animate
        ) {
            return;
        }

        this.stopRevealFrame();

        this.revealTarget = target;

        const start = this.revealProgress;

        const distance = Math.abs(
            target - start
        );

        if (show) {

            this.reveal.hidden = false;

        }

        if (
            !show &&
            this.reveal.contains(
                document.activeElement
            )
        ) {

            document.activeElement.blur();

        }

        this.reveal.inert = true;

        this.reveal.setAttribute(
            "aria-hidden",
            "true"
        );

        if (

            !animate ||

            !this.canAnimate() ||

            distance < 0.001

        ) {

            this.finishReveal();

            return;

        }

        this.reveal.classList.add(
            "is-revealing"
        );

        const baseDuration = this.desktop.matches
    ? (show ? 400 : 320)
    : (show ? 280 : 220);

const duration = Math.max(

    100,

    baseDuration * Math.sqrt(distance)

);

        const started = performance.now();

        const frame = now => {

            const t = this.clamp(

                (now - started) / duration

            );

            /* Smootherstep */

            const eased =

                t * t * t *

                (t * (t * 6 - 15) + 10);

            this.setRevealProgress(

                start +
                (target - start) * eased

            );

            if (t < 1) {

                this.revealFrame =
                    requestAnimationFrame(frame);

            } else {

                this.finishReveal();

            }

        };

        this.revealFrame =
            requestAnimationFrame(frame);

    }

   
    /* 8. Spectrum Rendering Target */

    getSpectrumCanvas() {

        return this.desktop.matches
            ? this.radial
            : this.linear;

    }


    /* 9. Utilities */

    clamp(value) {

        return Number.isFinite(value)

            ? Math.max(0, Math.min(1, value))

            : 0;

    }

    formatTime(seconds) {

        const value = Number.isFinite(seconds)

            ? Math.max(0, Math.floor(seconds))

            : 0;

        return `${Math.floor(value / 60)}:${
            String(value % 60).padStart(2, "0")
        }`;

    }


    /* 10. Cleanup */

    destroy() {

        if (!this.initialized) return;

        this.requestId++;

        this.abortController?.abort();

        this.unsubscribe?.();

        this.unsubscribe = null;
        this.abortController = null;

        this.performanceObserver?.disconnect();

this.performanceObserver = null;

this.setVisible(false, false);

        this.initialized = false;

    }

}
