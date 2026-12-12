
/* ========================================
   BACKSTAGE by SKAYT
   Global Player Controller 1.0
   Ambient Capsule Architecture
   ======================================== */

export class GlobalPlayerController {

    /* 1. Constructor */

    constructor(engine) {

        if (
            !engine ||
            typeof engine.getState !== "function" ||
            typeof engine.subscribe !== "function"
        ) {

            throw new TypeError(
                "GlobalPlayer requires PlayerEngine"
            );

        }

        this.engine = engine;

        this.track = null;

        this.listeners = new Set();

        this.destroyed = false;

        this.engineState = engine.getState();

        this.unsubscribe = engine.subscribe(
            state => {

                this.engineState = state;

                this.emit();

            }
        );

    }


    /* 2. Track Metadata */

    setTrack(file) {

        if (this.destroyed) {
            return false;
        }

        if (!(file instanceof Blob)) {

            return false;

        }

        const fileName =

            typeof file.name === "string"

                ? file.name

                : "Audio";

        const dot = fileName.lastIndexOf(".");

        const title = dot > 0

            ? fileName.slice(0, dot)

            : fileName;

        const format = dot > 0

            ? fileName.slice(dot + 1).toUpperCase()

            : "AUDIO";

        this.track = Object.freeze({

            fileName,

            title,

            format,

            size: file.size

        });

        this.emit();

        return true;

    }


    /* 3. Unified Player State */

    getState() {

        const audio = this.engineState;

        return Object.freeze({

            ...audio,

            track: this.track,

            hasTrack: Boolean(this.track),

            available: Boolean(

                this.track &&

                audio.hasSource &&

                !audio.error

            )

        });

    }


    /* 4. Playback Commands */

    async play() {

        if (!this.getState().available) {

            return false;

        }

        return this.engine.play();

    }

    pause() {

        this.engine.pause();

    }

    async togglePlayback() {

        if (!this.getState().available) {

            return false;

        }

        return this.engine.togglePlayback();

    }

    seek(seconds) {

        if (!this.getState().available) {

            return false;

        }

        return this.engine.seek(seconds);

    }

    seekProgress(progress) {

        if (!this.getState().available) {

            return false;

        }

        return this.engine.seekProgress(progress);

    }

    restart() {

        if (!this.getState().available) {

            return false;

        }

        return this.engine.restart();

    }


    /* 5. Playback Preferences */

    setVolume(value) {

        return this.engine.setVolume(value);

    }

    toggleMute() {

        return this.engine.toggleMute();

    }

    toggleLoop() {

        return this.engine.toggleLoop();

    }


    /* 6. Shared State Subscription */

    subscribe(listener) {

        if (typeof listener !== "function") {

            throw new TypeError(
                "Listener must be a function"
            );

        }

        if (this.destroyed) {

            return () => {};

        }

        this.listeners.add(listener);

        this.notify(
            listener,
            this.getState()
        );

        return () => {

            this.listeners.delete(listener);

        };

    }

    notify(listener, state) {

        try {

            listener(state);

        } catch (error) {

            console.error(

                "Global Player subscriber error:",

                error

            );

        }

    }

    emit() {

        if (this.destroyed) {
            return;
        }

        const state = this.getState();

        for (const listener of [...this.listeners]) {

            this.notify(listener, state);

        }

    }


    /* 7. Track Lifecycle */

    clearTrack() {

        if (this.destroyed) {
            return;
        }

        this.track = null;

        this.emit();

    }


    /* 8. Cleanup */

    destroy() {

        if (this.destroyed) {
            return;
        }

        this.destroyed = true;

        this.unsubscribe?.();

        this.unsubscribe = null;

        this.listeners.clear();

        this.track = null;

    }

}
