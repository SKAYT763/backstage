
/* ========================================
   BACKSTAGE by SKAYT
   FLIP Animation Engine 2.0
   Unified Liquid Motion
   ======================================== */

const STRETCH = 0.12;

export class FlipAnimation {

    /* 1. Constructor */

    constructor(element) {

        this.element = element;

        this.first = null;

        this.active = false;

    }


    /* 2. Capture Visual Geometry */

    capture() {

        const rect =
            this.element.getBoundingClientRect();

        this.cancel();

        this.first = {

            x: rect.left + rect.width / 2,

            y: rect.top + rect.height / 2,

            width: rect.width,

            height: rect.height

        };

    }


    /* 3. Prepare Animation */

    prepare() {

        if (
            !this.first ||
            this.first.width <= 0 ||
            this.first.height <= 0
        ) {
            return;
        }

        this.active = true;

        this.element.classList.add(
            "is-flip-animating"
        );

    }


    /* 4. Unified Spatial Rendering */

    render(progress, velocity = 0) {

        if (!this.active || !this.first) {
            return;
        }

        const p = Math.max(
            0,
            Math.min(1, progress)
        );

        this.element.style.transform = "none";

        const rect =
            this.element.getBoundingClientRect();

        if (
            rect.width <= 0 ||
            rect.height <= 0
        ) {

            this.cancel();

            return;

        }

        const lastX =
            rect.left + rect.width / 2;

        const lastY =
            rect.top + rect.height / 2;

        const dx = lastX - this.first.x;

        const dy = lastY - this.first.y;

        const distance = Math.hypot(dx, dy);


        /* Spatial Compensation */

        const x = -dx * (1 - p);

        const y = -dy * (1 - p);


        /* Size Interpolation */

        const scaleX = (

            this.first.width / rect.width

        ) * (1 - p) + p;

        const scaleY = (

            this.first.height / rect.height

        ) * (1 - p) + p;


        /* Velocity-Based Liquid Stretch */

        const speed = Math.max(
            0,
            Math.min(1, velocity)
        );

        const stretch = distance > 2

            ? 1 + STRETCH * speed

            : 1;

        const squash = 1 / stretch;


        /* Movement Direction */

        const angle = Math.atan2(
            dy,
            dx
        );


        /* Unified Transform */

        this.element.style.transform =

            `translate3d(${x}px, ${y}px, 0)
             rotate(${angle}rad)
             scale(${stretch}, ${squash})
             rotate(${-angle}rad)
             scale(${scaleX}, ${scaleY})`;

    }


    /* 5. Finish */

    finish() {

        this.active = false;

        this.first = null;

        this.element.style.removeProperty(
            "transform"
        );

        this.element.classList.remove(
            "is-flip-animating"
        );

    }


    /* 6. Cancel */

    cancel() {

        this.finish();

    }


    /* 7. Cleanup */

    destroy() {

        this.cancel();

    }

}
