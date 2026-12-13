
/* ========================================
   BACKSTAGE by SKAYT
   Reactive Ambient Glow 1.0
   Mobile Audio Visualization
   ======================================== */

export class AmbientGlowUI {

    /* 1. Constructor */

    constructor(engine, miniPlayer) {

        this.engine = engine;
        this.miniPlayer = miniPlayer;
        this.controller = miniPlayer.controller;

        this.host = document.querySelector(
            ".workspace-sidebar"
        );

        this.layer = null;

        this.mobile = window.matchMedia(
            "(max-width: 768px)"
        );

        this.motion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.frameId = null;
        this.lastFrame = null;

        this.lastBuffer = null;

        this.energy = 0;
        this.bass = 0;
        this.mid = 0;
        this.high = 0;

        this.initialized = false;

        this.abortController = null;
        this.observer = null;
        this.unsubscribe = null;

        this.update = this.update.bind(this);
        this.frame = this.frame.bind(this);

    }


    /* 2. Initialization */

    init() {

        if (this.initialized || !this.host) return;

        this.layer = document.createElement("div");

        this.layer.className =
            "mobile-ambient-glow";

        this.layer.setAttribute(
            "aria-hidden",
            "true"
        );

        this.layer.hidden = true;

        this.host.prepend(this.layer);

        this.initialized = true;

        this.abortController =
            new AbortController();

        const options = {
            signal: this.abortController.signal
        };

        this.mobile.addEventListener(
            "change", this.update, options
        );

        this.motion.addEventListener(
            "change", this.update, options
        );

        document.addEventListener(
            "visibilitychange",
            this.update,
            options
        );

        this.observer = new MutationObserver(
            this.update
        );

        this.observer.observe(
            this.miniPlayer.reveal,
            {
                attributes: true,
                attributeFilter: ["hidden"]
            }
        );

        this.observer.observe(
            document.documentElement,
            {
                attributes: true,
                attributeFilter: [
                    "data-glass-performance",
                    "data-interface"
                ]
            }
        );

        this.unsubscribe =
            this.controller.subscribe(
                this.update
            );

        this.update();

    }


    /* 3. Rendering Permissions */

    canRender(state) {

        const settings =
            document.documentElement.dataset;

        return Boolean(

            this.initialized &&

            this.mobile.matches &&

            !this.motion.matches &&

            !document.hidden &&

            !this.miniPlayer.reveal.hidden &&

            this.host.contains(
                this.miniPlayer.reveal
            ) &&

            settings.glassPerformance !== "lite" &&

            settings.interface === "glass" &&

            state.available &&

            state.ready &&

            this.engine.hasAudio()

        );

    }

    isActive(state) {

        const audio =
            this.controller.engine.audio;

        return Boolean(

            state.playing &&

            !state.muted &&

            state.volume > 0 &&

            !audio.seeking &&

            audio.readyState >= 2

        );

    }

    hasEnergy() {

        return this.energy > .002;

    }


    /* 4. Lifecycle Synchronization */

    update() {

        if (!this.initialized) return;

        const state =
            this.controller.getState();

        if (this.engine.buffer !== this.lastBuffer) {

            this.stop();

            this.lastBuffer =
                this.engine.buffer;

            this.reset();

        }

        if (!this.canRender(state)) {

            this.stop();
            this.reset();

            return;

        }

        if (
            this.isActive(state) ||
            this.hasEnergy()
        ) {

            this.start();

        } else {

            this.stop();
            this.reset();

        }

    }


    /* 5. Animation Lifecycle */

    start() {

        if (this.frameId !== null) return;

        this.layer.hidden = false;

        this.lastFrame = null;

        this.frameId =
            requestAnimationFrame(this.frame);

    }

    stop() {

        if (this.frameId !== null) {

            cancelAnimationFrame(this.frameId);

        }

        this.frameId = null;
        this.lastFrame = null;

    }

    frame(now) {

        this.frameId = null;

        const state =
            this.controller.getState();

        if (!this.canRender(state)) {

            this.stop();
            this.reset();

            return;

        }

        try {

            const delta =
                this.lastFrame === null
                    ? 1000 / 60
                    : Math.min(
                        50,
                        now - this.lastFrame
                    );

            this.lastFrame = now;

            const active =
                this.isActive(state);

            const result = active
                ? this.engine.analyze(
                    state.currentTime
                )
                : null;

            this.smooth(
                result,
                state.volume,
                delta
            );

            if (!active && !this.hasEnergy()) {

                this.stop();
                this.reset();

                return;

            }

            this.render();

            this.frameId =
                requestAnimationFrame(this.frame);

        } catch (error) {

            this.stop();
            this.reset();

            console.warn(
                "BACKSTAGE Ambient Glow:",
                error
            );

        }

    }


    /* 6. Audio Dynamics */

    clamp(value) {

        return Number.isFinite(value)
            ? Math.max(0, Math.min(1, value))
            : 0;

    }

    approach(current, target, delta, attack, release) {

        const duration =
            target > current
                ? attack
                : release;

        return current +

            (target - current) *

            (1 - Math.exp(-delta / duration));

    }

    smooth(result, volume, delta) {

        const gain =
            Math.sqrt(this.clamp(volume));

        const energy = result
            ? this.clamp(
                (result.energy - .03) / .85
            ) * gain
            : 0;

        const bass = result
            ? this.clamp(result.bass) * gain
            : 0;

        const mid = result
            ? this.clamp(result.mid) * gain
            : 0;

        const high = result
            ? this.clamp(result.high) * gain
            : 0;

        this.energy = this.approach(
            this.energy, energy,
            delta, 45, 220
        );

        this.bass = this.approach(
            this.bass, bass,
            delta, 30, 150
        );

        this.mid = this.approach(
            this.mid, mid,
            delta, 120, 280
        );

        this.high = this.approach(
            this.high, high,
            delta, 35, 130
        );

    }


    /* 7. Ambient Renderer */

    render() {

        const style = this.layer.style;

        style.setProperty(
            "--glow-energy",
            this.energy.toFixed(4)
        );

        style.setProperty(
            "--glow-bass",
            this.bass.toFixed(4)
        );

        style.setProperty(
            "--glow-mid",
            this.mid.toFixed(4)
        );

        style.setProperty(
            "--glow-high",
            this.high.toFixed(4)
        );

    }


    /* 8. Reset */

    reset() {

        this.energy = 0;
        this.bass = 0;
        this.mid = 0;
        this.high = 0;

        if (this.layer) {

            this.render();

            this.layer.hidden = true;

        }

    }


    /* 9. Cleanup */

    destroy() {

        this.stop();
        this.reset();

        this.abortController?.abort();
        this.observer?.disconnect();
        this.unsubscribe?.();

        this.layer?.remove();

        this.layer = null;
        this.abortController = null;
        this.observer = null;
        this.unsubscribe = null;

        this.lastBuffer = null;

        this.initialized = false;

    }

}
