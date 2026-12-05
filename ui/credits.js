
/* =========================================
   BACKSTAGE by SKAYT
   CreditsUI 1.2
   Stable Adaptive Interaction
   ========================================= */

export class CreditsUI {

    constructor(navigation) {
        this.navigation = navigation;
    }

    init() {

        const open = document.getElementById("creditsOpen");
        const back = document.getElementById("creditsBack");
        const title = document.getElementById("creditsTitle");

        const panel = title.closest("[data-module-panel]");
        const author = panel.querySelector(".credits-author");

        let previous = "home";
        let previousScroll = 0;


        /* =====================================
           1. Interaction State
           ===================================== */

        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        let gesture = null;
        let scrolling = false;
        let scrollTimer = null;

        const SCROLL_DELAY = 150;
        const TOUCH_THRESHOLD = 10;


        const resetFocus = () => {

            gesture = null;

            panel.classList.remove(
                "is-hovered",
                "is-pressing",
                "is-focused"
            );

        };


        const resetInteraction = () => {

            resetFocus();

            clearTimeout(scrollTimer);

            scrolling = false;

        };


        /* =====================================
           2. Stable Hit Area
           ===================================== */

        const isInsideAuthor = (x, y) => {

            const rect = author.getBoundingClientRect();

            const width = author.offsetWidth;
            const height = author.offsetHeight;

            const transform = getComputedStyle(
                author
            ).transform;

            let translateX = 0;
            let translateY = 0;

            if (transform !== "none") {

                const matrix = new DOMMatrixReadOnly(
                    transform
                );

                translateX = matrix.m41;
                translateY = matrix.m42;

            }

            const left =
                rect.left +
                (rect.width - width) / 2 -
                translateX;

            const top =
                rect.top +
                (rect.height - height) / 2 -
                translateY;

            return (
                x >= left &&
                x <= left + width &&
                y >= top &&
                y <= top + height
            );

        };


        /* =====================================
           3. Desktop — Stable Hover
           ===================================== */

        document.addEventListener("pointermove", (event) => {

            if (
                event.pointerType !== "mouse" ||
                panel.hidden ||
                scrolling ||
                reducedMotion.matches
            ) {
                return;
            }

            panel.classList.remove(
                "is-pressing",
                "is-focused"
            );

            const inside = isInsideAuthor(
                event.clientX,
                event.clientY
            );

            panel.classList.toggle(
                "is-hovered",
                inside
            );

        }, { passive: true });


        document.documentElement.addEventListener(
            "pointerleave",
            (event) => {

                if (event.pointerType === "mouse") {
                    panel.classList.remove("is-hovered");
                }

            }
        );


        /* =====================================
           4. Scroll Protection
           ===================================== */

        const handleScroll = () => {

            if (panel.hidden) {
                return;
            }

            scrolling = true;

            resetFocus();

            clearTimeout(scrollTimer);

            scrollTimer = setTimeout(() => {

                scrolling = false;

            }, SCROLL_DELAY);

        };

        window.addEventListener(
            "scroll",
            handleScroll,
            { passive: true, capture: true }
        );

        window.addEventListener(
            "wheel",
            handleScroll,
            { passive: true }
        );


        /* =====================================
           5. Mobile — Touch Start
           ===================================== */

        author.addEventListener("pointerdown", (event) => {

            if (
                event.pointerType === "mouse" ||
                !event.isPrimary ||
                panel.hidden ||
                scrolling ||
                reducedMotion.matches
            ) {
                return;
            }

            panel.classList.remove("is-hovered");

            gesture = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                wasFocused: panel.classList.contains(
                    "is-focused"
                )
            };

            panel.classList.add("is-pressing");

            author.setPointerCapture(event.pointerId);

        });


        /* =====================================
           6. Touch Movement Detection
           ===================================== */

        author.addEventListener("pointermove", (event) => {

            if (
                !gesture ||
                gesture.id !== event.pointerId
            ) {
                return;
            }

            const distance = Math.hypot(
                event.clientX - gesture.x,
                event.clientY - gesture.y
            );

            if (distance > TOUCH_THRESHOLD) {
                resetFocus();
            }

        });


        /* =====================================
           7. Mobile — Tap Focus
           ===================================== */

        author.addEventListener("pointerup", (event) => {

            if (
                !gesture ||
                gesture.id !== event.pointerId
            ) {
                return;
            }

            const nextState = !gesture.wasFocused;

            gesture = null;

            panel.classList.toggle(
                "is-focused",
                nextState
            );

            panel.classList.remove("is-pressing");

        });


        author.addEventListener(
            "pointercancel",
            resetFocus
        );


        author.addEventListener(
            "lostpointercapture",
            () => {

                if (gesture) {
                    resetFocus();
                }

            }
        );


        /* =====================================
           8. Outside Interaction
           ===================================== */

        document.addEventListener("pointerdown", (event) => {

            if (
                !panel.hidden &&
                !author.contains(event.target)
            ) {
                resetFocus();
            }

        });


        document.addEventListener("keydown", (event) => {

            if (event.key === "Escape") {
                resetFocus();
            }

        });


        window.addEventListener(
            "blur",
            resetInteraction
        );


        window.addEventListener(
            "resize",
            resetInteraction
        );


        reducedMotion.addEventListener(
            "change",
            resetInteraction
        );


        /* =====================================
           9. Credits Navigation
           ===================================== */

        const close = () => {

            resetInteraction();

            this.navigation.openModule(previous);

            open.focus({ preventScroll: true });

            window.scrollTo(0, previousScroll);

        };


        open.addEventListener("click", () => {

            if (!panel.hidden) {
                close();
                return;
            }

            resetInteraction();

            previous =
                this.navigation.getState().module || "home";

            previousScroll = window.scrollY;

            this.navigation.openModule("credits");

            title.focus({ preventScroll: true });

            window.scrollTo(0, 0);

        });


        back.addEventListener("click", close);


        /* =====================================
           10. Visibility Observer
           ===================================== */

        new MutationObserver(() => {

            open.setAttribute(
                "aria-expanded",
                String(!panel.hidden)
            );

            if (panel.hidden) {
                resetInteraction();
            }

        }).observe(panel, {
            attributes: true,
            attributeFilter: ["hidden"]
        });

    }

}
