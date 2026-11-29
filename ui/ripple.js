
/* ========================================
   BACKSTAGE by SKAYT
   Ripple Reveal Engine 1.0
   ======================================== */

export class RippleReveal {


    /* ====================================
       1. CONSTRUCTOR
       ==================================== */

    constructor(root) {

        this.root = root;

        this.cards = new Map();

        this.activeCard = null;

        this.pendingCard = null;

        this.hoverTimer = null;

        this.hoverDelay = 150;

        this.initialized = false;

        this.resizeObserver = null;

        this.visibilityObserver = null;

        this.hoverMedia = window.matchMedia(
            "(hover: hover) and (pointer: fine)"
        );

        const methods = [

            "handleClick",
            "handlePointerOver",
            "handlePointerOut",
            "handleKeyDown",
            "handleResize",
            "handleVisibility",
            "handleInputChange"

        ];

        methods.forEach(method => {

            this[method] =
                this[method].bind(this);

        });

    }


    /* ====================================
       2. INITIALIZATION
       ==================================== */

    init() {

        if (this.initialized) return;

        if (!this.root) return;


        const cards =
            this.root.querySelectorAll(
                ".home-card"
            );


        cards.forEach(card => {

            const button =
                card.querySelector(
                    "[data-home-info]"
                );

            const info =
                card.querySelector(
                    ".home-card-info"
                );

            const main =
                card.querySelector(
                    ".home-card-main"
                );

            if (!button || !info || !main) {

                return;

            }


            this.cards.set(card, {

                button,

                info,

                main,

                pinned: false,

                originalLabel:
                    button.getAttribute(
                        "aria-label"
                    )

            });


            /* Prepare Ripple Surface */

            card.classList.remove(
                "ripple-open",
                "ripple-pinned"
            );

            card.classList.add(
                "ripple-ready"
            );

            info.setAttribute(
                "aria-hidden",
                "true"
            );

            info.inert = true;

            main.inert = false;

            button.setAttribute(
                "aria-expanded",
                "false"
            );

            button.textContent = "i";

            info.hidden = false;

        });


        /* Pointer Events */

        this.root.addEventListener(
            "pointerover",
            this.handlePointerOver
        );

        this.root.addEventListener(
            "pointerout",
            this.handlePointerOut
        );


        /* Global Events */

        document.addEventListener(
            "click",
            this.handleClick
        );

        document.addEventListener(
            "keydown",
            this.handleKeyDown
        );

        window.addEventListener(
            "resize",
            this.handleResize
        );

        this.hoverMedia.addEventListener(
            "change",
            this.handleInputChange
        );


        /* Observe Card Dimensions */

        if ("ResizeObserver" in window) {

            this.resizeObserver =
                new ResizeObserver(
                    this.handleResize
                );

            this.cards.forEach(
                (state, card) => {

                    this.resizeObserver.observe(
                        card
                    );

                }
            );

        }


        /* Observe Home Visibility */

        this.visibilityObserver =
            new MutationObserver(
                this.handleVisibility
            );

        this.visibilityObserver.observe(
            this.root,
            {

                attributes: true,

                attributeFilter: ["hidden"]

            }
        );


        this.initialized = true;

    }


    /* ====================================
       3. RIPPLE GEOMETRY
       ==================================== */

    updateGeometry(card) {

        const state =
            this.cards.get(card);

        if (!state) return false;


        const cardRect =
            card.getBoundingClientRect();

        const buttonRect =
            state.button.getBoundingClientRect();

        const infoRect =
            state.info.getBoundingClientRect();


        if (
            cardRect.width === 0 ||
            cardRect.height === 0 ||
            infoRect.width === 0 ||
            infoRect.height === 0
        ) {

            return false;

        }


        /* Calculate Ripple Origin */

        const x =

            buttonRect.left +

            buttonRect.width / 2 -

            infoRect.left;


        const y =

            buttonRect.top +

            buttonRect.height / 2 -

            infoRect.top;


        /* Calculate Maximum Radius */

        const width = infoRect.width;

        const height = infoRect.height;


        const radius = Math.ceil(

            Math.max(

                Math.hypot(x, y),

                Math.hypot(width - x, y),

                Math.hypot(x, height - y),

                Math.hypot(
                    width - x,
                    height - y
                )

            )

        ) + 2;


        /* Apply Geometry */

        card.style.setProperty(
            "--ripple-x",
            `${x}px`
        );

        card.style.setProperty(
            "--ripple-y",
            `${y}px`
        );

        card.style.setProperty(
            "--ripple-size",
            `${radius}px`
        );

        return true;

    }


    /* ====================================
       4. HOVER DELAY
       ==================================== */

    clearHoverTimer() {

        if (this.hoverTimer !== null) {

            clearTimeout(
                this.hoverTimer
            );

        }

        this.hoverTimer = null;

        this.pendingCard = null;

    }


    scheduleOpen(card) {

        this.clearHoverTimer();

        if (!this.cards.has(card)) return;

        if (this.activeCard === card) return;


        if (this.activeCard) {

            const activeState =
                this.cards.get(
                    this.activeCard
                );

            if (activeState?.pinned) {

                return;

            }

        }


        this.pendingCard = card;

        this.hoverTimer = setTimeout(() => {

            this.hoverTimer = null;

            this.pendingCard = null;


            if (
                !this.initialized ||
                this.root.hidden ||
                !this.hoverMedia.matches
            ) {

                return;

            }

            const state =
                this.cards.get(card);

            if (!state?.button.matches(":hover")) {

                return;

            }

            this.open(card, false);

        }, this.hoverDelay);

    }


    /* ====================================
       5. POINTER OVER
       ==================================== */

    handlePointerOver(event) {

        if (
            !this.hoverMedia.matches ||
            event.pointerType !== "mouse"
        ) {

            return;

        }


        const button =
            event.target.closest(
                "[data-home-info]"
            );

        if (!button) return;


        if (
            event.relatedTarget &&
            button.contains(
                event.relatedTarget
            )
        ) {

            return;

        }


        const card =
            button.closest(".home-card");

        if (!this.cards.has(card)) return;

        this.scheduleOpen(card);

    }


    /* ====================================
       6. POINTER OUT
       ==================================== */

    handlePointerOut(event) {

        if (
            !this.hoverMedia.matches ||
            event.pointerType !== "mouse"
        ) {

            return;

        }


        const card =
            event.target.closest(
                ".home-card"
            );

        if (!this.cards.has(card)) return;


        const nextTarget =
            event.relatedTarget;


        /* Cancel Unfinished Hover */

        if (this.pendingCard === card) {

            const state =
                this.cards.get(card);

            if (
                !nextTarget ||
                !state.button.contains(
                    nextTarget
                )
            ) {

                this.clearHoverTimer();

            }

        }


        /* Keep Open Inside Card */

        if (
            nextTarget &&
            card.contains(nextTarget)
        ) {

            return;

        }


        /* Close Unpinned Information */

        if (this.activeCard === card) {

            const state =
                this.cards.get(card);

            if (!state.pinned) {

                this.close(card);

            }

        }

    }


    /* ====================================
       7. CLICK HANDLER
       ==================================== */

    handleClick(event) {

        const button =
            event.target.closest(
                "[data-home-info]"
            );


        if (
            button &&
            this.root.contains(button)
        ) {

            const card =
                button.closest(".home-card");

            if (!this.cards.has(card)) return;

            this.clearHoverTimer();


            const state =
                this.cards.get(card);


            /* Close Pinned Card */

            if (
                this.activeCard === card &&
                state.pinned
            ) {

                this.close(card);

                return;

            }


            /* Pin Existing Hover Reveal */

            if (this.activeCard === card) {

                this.pin(card);

                return;

            }


            /* Open And Pin */

            this.open(card, true);

            return;

        }


        /* Close Outside Card */

        if (
            this.activeCard &&
            !this.activeCard.contains(
                event.target
            )
        ) {

            this.closeAll();

        } else if (
            this.pendingCard &&
            !this.pendingCard.contains(
                event.target
            )
        ) {

            this.clearHoverTimer();

        }

    }


    /* ====================================
       8. OPEN RIPPLE
       ==================================== */

    open(card, pinned = false) {

        const state =
            this.cards.get(card);

        if (!state) return false;

        if (this.root.hidden) return false;


        this.clearHoverTimer();


        if (!this.updateGeometry(card)) {

            return false;

        }


        /* Close Previous Card */

        if (
            this.activeCard &&
            this.activeCard !== card
        ) {

            this.close(
                this.activeCard
            );

        }


        /* Preserve Keyboard Focus */

        if (
            state.main.contains(
                document.activeElement
            )
        ) {

            state.button.focus({

                preventScroll: true

            });

        }


        /* Prepare Information */

        state.info.inert = false;

        state.info.setAttribute(
            "aria-hidden",
            "false"
        );

        state.main.inert = true;

        state.button.setAttribute(
            "aria-expanded",
            "true"
        );


        /* Commit Current Geometry */

        state.info.getBoundingClientRect();


        /* Start Ripple Animation */

        card.classList.add(
            "ripple-open"
        );

        this.activeCard = card;

        state.pinned = false;


        if (pinned) {

            this.pin(card);

        } else {

            card.classList.remove(
                "ripple-pinned"
            );

            state.button.textContent = "i";

            state.button.setAttribute(
                "aria-label",
                "Зафиксировать информацию"
            );

        }

        return true;

    }


    /* ====================================
       9. PIN INFORMATION
       ==================================== */

    pin(card) {

        const state =
            this.cards.get(card);

        if (!state) return;

        if (this.activeCard !== card) return;


        state.pinned = true;

        card.classList.add(
            "ripple-pinned"
        );

        state.button.textContent = "×";

        state.button.setAttribute(
            "aria-label",
            "Закрыть информацию"
        );

    }


    /* ====================================
       10. CLOSE RIPPLE
       ==================================== */

    close(card = this.activeCard) {

        if (!card) return;

        const state =
            this.cards.get(card);

        if (!state) return;


        if (this.pendingCard === card) {

            this.clearHoverTimer();

        }


        /* Restore Focus If Necessary */

        if (
            state.info.contains(
                document.activeElement
            )
        ) {

            state.button.focus({

                preventScroll: true

            });

        }


        /* Start Reverse Animation */

        card.classList.remove(
            "ripple-open",
            "ripple-pinned"
        );


        /* Restore Card Navigation */

        state.info.inert = true;

        state.info.setAttribute(
            "aria-hidden",
            "true"
        );

        state.main.inert = false;


        /* Restore Information Button */

        state.button.setAttribute(
            "aria-expanded",
            "false"
        );

        state.button.setAttribute(
            "aria-label",

            state.originalLabel ||
            "Информация о модуле"

        );

        state.button.textContent = "i";

        state.pinned = false;


        if (this.activeCard === card) {

            this.activeCard = null;

        }

    }


    /* ====================================
       11. CLOSE ALL
       ==================================== */

    closeAll() {

        this.clearHoverTimer();

        if (this.activeCard) {

            this.close(
                this.activeCard
            );

        }

    }


    /* ====================================
       12. KEYBOARD SUPPORT
       ==================================== */

    handleKeyDown(event) {

        if (event.key !== "Escape") return;

        this.clearHoverTimer();

        if (!this.activeCard) return;


        const state =
            this.cards.get(
                this.activeCard
            );

        const restoreFocus =

            this.activeCard.contains(
                document.activeElement
            );


        this.closeAll();


        if (restoreFocus && state) {

            state.button.focus({

                preventScroll: true

            });

        }

    }


    /* ====================================
       13. RESPONSIVE GEOMETRY
       ==================================== */

    handleResize() {

        if (!this.initialized) return;

        if (this.root.hidden) return;


        this.cards.forEach(
            (state, card) => {

                this.updateGeometry(card);

            }
        );

    }


    /* ====================================
       14. VISIBILITY AND INPUT MODE
       ==================================== */

    handleVisibility() {

        if (this.root.hidden) {

            this.closeAll();

        } else {

            this.handleResize();

        }

    }


    handleInputChange() {

        this.closeAll();

        this.handleResize();

    }


    /* ====================================
       15. CLEANUP
       ==================================== */

    destroy() {

        if (!this.initialized) return;

        this.closeAll();


        this.root.removeEventListener(
            "pointerover",
            this.handlePointerOver
        );

        this.root.removeEventListener(
            "pointerout",
            this.handlePointerOut
        );

        document.removeEventListener(
            "click",
            this.handleClick
        );

        document.removeEventListener(
            "keydown",
            this.handleKeyDown
        );

        window.removeEventListener(
            "resize",
            this.handleResize
        );

        this.hoverMedia.removeEventListener(
            "change",
            this.handleInputChange
        );


        this.resizeObserver?.disconnect();

        this.visibilityObserver?.disconnect();


        this.cards.forEach(
            (state, card) => {

                this.close(card);

                state.info.hidden = true;

                state.info.inert = false;

                state.info.removeAttribute(
                    "aria-hidden"
                );

                card.classList.remove(
                    "ripple-ready",
                    "ripple-open",
                    "ripple-pinned"
                );

                card.style.removeProperty(
                    "--ripple-x"
                );

                card.style.removeProperty(
                    "--ripple-y"
                );

                card.style.removeProperty(
                    "--ripple-size"
                );

            }
        );


        this.cards.clear();

        this.resizeObserver = null;

        this.visibilityObserver = null;

        this.initialized = false;

    }

}
