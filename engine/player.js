
/* ========================================
   BACKSTAGE by SKAYT
   Player Engine 1.0
   Shared Playback Controller
   ======================================== */

export class PlayerEngine {

    /* 1. Constructor */

    constructor(audio) {

        if (!(audio instanceof HTMLAudioElement)) {
            throw new TypeError(
                "Player Engine: invalid audio element"
            );
        }

        this.audio = audio;
        this.listeners = new Set();

        this.handleEvent =
            this.handleEvent.bind(this);

        this.events = [
            "loadstart",
            "loadedmetadata",
            "durationchange",
            "canplay",
            "play",
            "playing",
            "pause",
            "ended",
            "timeupdate",
            "volumechange",
            "seeking",
            "seeked",
            "waiting",
            "emptied",
            "error"
        ];

        this.events.forEach(event => {

            this.audio.addEventListener(
                event,
                this.handleEvent
            );

        });

    }


    /* 2. Playback State */

    getState() {

        const audio = this.audio;

        const duration =
            Number.isFinite(audio.duration)
                ? Math.max(0, audio.duration)
                : 0;

        const currentTime =
            Number.isFinite(audio.currentTime)
                ? Math.max(0, audio.currentTime)
                : 0;

        const hasSource =
            Boolean(audio.getAttribute("src"));

        return {

            hasSource,

            ready:
                hasSource &&
                audio.readyState >= 1 &&
                !audio.error,

            playing:
                hasSource &&
                !audio.paused &&
                !audio.ended &&
                !audio.error,

            paused: audio.paused,

            ended: audio.ended,

            duration,

            currentTime,

            progress:
                duration > 0
                    ? Math.min(
                        1,
                        currentTime / duration
                    )
                    : 0,

            volume: audio.volume,

            muted: audio.muted,

            loop: audio.loop,

            error: audio.error

        };

    }


    /* 3. Playback Controls */

    async play() {

        if (!this.getState().hasSource) {
            return false;
        }

        await this.audio.play();

        return true;

    }

    pause() {

        this.audio.pause();

    }

    async togglePlayback() {

        if (
            this.audio.paused ||
            this.audio.ended
        ) {

            return this.play();

        }

        this.pause();

        return true;

    }


    /* 4. Seeking */

    seek(seconds) {

        const state = this.getState();

        if (
            !state.ready ||
            state.duration <= 0 ||
            !Number.isFinite(seconds)
        ) {

            return false;

        }

        this.audio.currentTime = Math.max(
            0,
            Math.min(seconds, state.duration)
        );

        this.emit();

        return true;

    }

    seekProgress(progress) {

        if (!Number.isFinite(progress)) {
            return false;
        }

        return this.seek(
            this.getState().duration *
            Math.max(0, Math.min(1, progress))
        );

    }

    restart() {

        return this.seek(0);

    }


    /* 5. Volume */

    setVolume(volume) {

        if (!Number.isFinite(volume)) {
            return false;
        }

        this.audio.volume = Math.max(
            0,
            Math.min(1, volume)
        );

        this.emit();

        return true;

    }

    toggleMute() {

        this.audio.muted = !this.audio.muted;

        this.emit();

        return this.audio.muted;

    }


    /* 6. Loop */

    toggleLoop() {

        this.audio.loop = !this.audio.loop;

        this.emit();

        return this.audio.loop;

    }


    /* 7. State Subscription */

    subscribe(listener) {

        if (typeof listener !== "function") {

            throw new TypeError(
                "Player Engine: invalid listener"
            );

        }

        this.listeners.add(listener);

        listener(this.getState());

        return () => {

            this.listeners.delete(listener);

        };

    }

    handleEvent() {

        this.emit();

    }

    emit() {

        const state = this.getState();

        this.listeners.forEach(listener => {

            listener(state);

        });

    }


    /* 8. Cleanup */

    destroy() {

        this.events.forEach(event => {

            this.audio.removeEventListener(
                event,
                this.handleEvent
            );

        });

        this.listeners.clear();

    }

}
