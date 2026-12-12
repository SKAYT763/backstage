
/* ========================================
   BACKSTAGE by SKAYT
   FLIP Animation Engine 1.0
   ======================================== */

import { SpringPhysics } from "./spring.js";


export class FlipAnimation {

    /* 1. Constructor */

    constructor(element) {

        this.element = element;

        this.first = null;

        this.active = false;

        this.progress = 0;

        this.motion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.spring = new SpringPhysics(
            x => this.render(x)
        );

    }


    /* 2. Motion Preferences */

    canAnimate() {

        return (

            !this.motion.matches &&

            document.documentElement.dataset
                .performance !== "lite"

        );

    }


    /* 3. FIRST */

    capture() {

        const rect =
            this.element.getBoundingClientRect();

        const first = {

            left: rect.left,

            top: rect.top,

            width: rect.width,

            height: rect.height

        };

        this.cancel();

        this.first = first;

        return first;

    }


    /* 4. PLAY */

    play(animate = true) {

        if (
            !animate ||
            !this.canAnimate() ||
            !this.first ||
            this.first.width <= 0 ||
            this.first.height <= 0
        ) {

            this.cancel();

            return;

        }

        this.active = true;

        this.element.classList.add(
            "is-flip-animating"
        );

        this.spring.x = 1;

        this.spring.y = 1;

        this.render(1);

        if (!this.active) {
            return;
        }

        this.spring.setTarget(
            0,
            0,
            170,
            21
        );

    }


    /* 5. Dynamic FLIP Rendering */

    render(value) {

        if (
            !this.active ||
            !this.first
        ) {
            return;
        }

        if (
            !this.canAnimate() ||
            !Number.isFinite(value)
        ) {

            this.cancel();

            return;

        }

        const progress = Math.max(
            0,
            Math.min(1, value)
        );

        this.progress = progress;


        /* Restore natural geometry */

        this.element.style.transform = "none";


        /* LAST */

        const last =
            this.element.getBoundingClientRect();

        if (
            last.width <= 0 ||
            last.height <= 0
        ) {

            this.cancel();

            return;

        }


        /* INVERT */

        const x = (
            this.first.left - last.left
        ) * progress;

        const y = (
            this.first.top - last.top
        ) * progress;

        const scaleX = 1 + (
            this.first.width / last.width - 1
        ) * progress;

        const scaleY = 1 + (
            this.first.height / last.height - 1
        ) * progress;


        /* PLAY */

        this.element.style.transform =

            `translate3d(${x}px, ${y}px, 0)
             scale(${scaleX}, ${scaleY})`;


        /* Animation completion */

        if (progress <= 0.001) {

            this.finish();

        }

    }


    /* 6. Finish */

    finish() {

        this.active = false;

        this.progress = 0;

        this.first = null;

        this.element.style.removeProperty(
            "transform"
        );

        this.element.classList.remove(
            "is-flip-animating"
        );

    }


    /* 7. Cancel */

    cancel() {

        this.finish();

        this.spring.reset();

    }


    /* 8. Cleanup */

    destroy() {

        this.cancel();

        this.spring.destroy();

    }

}
