
/* ========================================
   BACKSTAGE by SKAYT
   Liquid UI Engine 2.0
   Purple Liquid — Gesture Edition
   ======================================== */
import { SpringPhysics } from "./spring.js";

export class LiquidUI {

    /* ====================================
       1. CONSTRUCTOR
       ==================================== */

    constructor() {

        this.nav = null;

        this.indicator = null;

       /* Continuous Spring Physics */
       
       this.surface = null;
       
       this.spring = null;

       /* Current Spring Geometry */

this.springScaleX = 1;

this.springScaleY = 1;
       
       this.reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
);

        this.observer = null;

        this.resizeObserver = null;

        this.initialized = false;


        /* Responsive Mode */

        this.mobile = window.matchMedia(
            "(max-width: 768px)"
        );


        /* Gesture State */

        this.pointerId = null;

        this.startX = 0;

        this.originX = 0;

        this.currentX = 0;

        this.pressedButton = null;

        this.dragging = false;

        this.dragThreshold = 6;


       /* Gesture Animation Frame */
       
       this.dragFrame = null;
       
       this.pendingPointerX = null;


        /* Click Protection */

        this.suppressClick = false;

        this.suppressTimer = null;


        /* Bind Methods */

        this.update =
            this.update.bind(this);

        this.handleLayoutChange =
            this.handleLayoutChange.bind(this);

        this.handlePointerDown =
            this.handlePointerDown.bind(this);

        this.handlePointerMove =
            this.handlePointerMove.bind(this);

        this.handlePointerUp =
            this.handlePointerUp.bind(this);

        this.handlePointerCancel =
            this.handlePointerCancel.bind(this);

        this.handleClick =
            this.handleClick.bind(this);

       this.handleMotionPreference =
          this.handleMotionPreference.bind(this);

    }


    /* ====================================
       2. INITIALIZATION
       ==================================== */

    init() {

        if (this.initialized) return;


        this.nav = document.querySelector(
            ".workspace-nav"
        );


        if (!this.nav) return;


        /* Create Indicator */

        this.indicator =
            document.createElement("div");

        this.indicator.className =
            "liquid-indicator";

        this.indicator.setAttribute(
            "aria-hidden",
            "true"
        );


/* Create Glass Surface */

this.surface =
    document.createElement("div");

this.surface.className =
    "liquid-surface";

this.indicator.appendChild(
    this.surface
);


/* Initialize Spring Physics */

this.spring = new SpringPhysics((x, y) => {

    this.springScaleX = x;

    this.springScaleY = y;

    this.applySpringGeometry(x, y);

});


/* Observe Motion Preferences */

this.reducedMotion.addEventListener(

    "change",

    this.handleMotionPreference

);


        this.nav.prepend(this.indicator);


        this.initialized = true;


        /* Observe Navigation State */

        this.observer = new MutationObserver(
            this.update
        );


        this.observer.observe(this.nav, {

            subtree: true,

            attributes: true,

            attributeFilter: ["aria-pressed"]

        });


        /* Observe Layout */

        if ("ResizeObserver" in window) {

            this.resizeObserver =
                new ResizeObserver(this.update);

            this.resizeObserver.observe(
                this.nav
            );

            this.getButtons().forEach(button => {

                this.resizeObserver.observe(
                    button
                );

            });

        }


        /* Register Pointer Events */

        this.nav.addEventListener(

            "pointerdown",

            this.handlePointerDown

        );


        this.nav.addEventListener(

            "pointermove",

            this.handlePointerMove

        );


        this.nav.addEventListener(

            "pointerup",

            this.handlePointerUp

        );


        this.nav.addEventListener(

            "pointercancel",

            this.handlePointerCancel

        );


        this.nav.addEventListener(

            "lostpointercapture",

            this.handlePointerCancel

        );


        this.nav.addEventListener(

            "click",

            this.handleClick,

            true

        );


        /* Register Layout Events */

        window.addEventListener(

            "resize",

            this.handleLayoutChange

        );


        this.mobile.addEventListener(

            "change",

            this.handleLayoutChange

        );


        /* Initial Position */

        this.update();

    }


    /* ====================================
       3. NAVIGATION HELPERS
       ==================================== */

    getButtons() {

        return Array.from(

            this.nav.querySelectorAll(
                ".nav-button"
            )

        );

    }


    getActiveButton() {

        return this.nav.querySelector(
            ".nav-button.is-active"
        );

    }


    /* ====================================
       4. CAPSULE POSITION
       ==================================== */

setPosition(x, y) {

    this.currentX = x;


    this.indicator.style.transform =
        `translate3d(${x}px, ${y}px, 0)`;


    /* Synchronize Spring Geometry */

    this.applySpringGeometry(

        this.springScaleX,

        this.springScaleY

    );

}

    getVisualPosition() {

        const indicatorRect =
            this.indicator.getBoundingClientRect();

        const navRect =
            this.nav.getBoundingClientRect();


        return (

            indicatorRect.left

            - navRect.left

            - this.nav.clientLeft

        );

    }


    /* ====================================
       5. SYNCHRONIZE WITH NAVIGATION
       ==================================== */

    update() {

        if (!this.initialized) return;


        /* Desktop Mode */

        if (!this.mobile.matches) {

            this.resetGesture();

            this.nav.classList.remove(
                "liquid-ready"
            );

            return;

        }


        /* Do Not Interrupt Active Gesture */

        if (this.pointerId !== null) return;


        const button = this.getActiveButton();

        if (!button) {

    this.nav.classList.remove(
        "liquid-ready"
    );

    return;

}
       
        const width = button.offsetWidth;

        const height = button.offsetHeight;


        if (!width || !height) return;


        /* Update Capsule Geometry */

        this.indicator.style.width =
            `${width}px`;

        this.indicator.style.height =
            `${height}px`;


        this.setPosition(

            button.offsetLeft,

            button.offsetTop

        );


        /* Enable Animation After Layout */

        if (!this.nav.classList.contains(
            "liquid-ready"
        )) {

            this.indicator.getBoundingClientRect();

            this.nav.classList.add(
                "liquid-ready"
            );

        }

    }


    /* ====================================
       6. HANDLE LAYOUT CHANGES
       ==================================== */

    handleLayoutChange() {

        if (!this.initialized) return;


        /* Cancel Gesture During Rotation */

        if (this.pointerId !== null) {

            this.resetGesture();

            this.protectNextClick();

        }


        /* Recalculate Without Sliding */

        this.nav.classList.remove(
            "liquid-ready"
        );

        this.update();

    }


/* ========================================
   6.1 CONTINUOUS MOTION CONTROLLER
   ======================================== */

setMotionState(state) {

    if (!this.spring) return;


    /* Accessibility */

    if (this.reducedMotion.matches) {

        this.spring.reset(1, 1);

        return;

    }


    switch (state) {

        case "press":

            this.spring.setTarget(

                0.82,
                0.82,
                550,
                44

            );

            break;


        case "drag":

            this.spring.setTarget(

                1.08,
                0.88,
                260,
                29

            );

            break;


        case "idle":

        default:

            this.spring.setTarget(

                1,
                1,
                170,
                21

            );

            break;

    }

}


/* ========================================
   6.2 MOTION PREFERENCE
   ======================================== */

handleMotionPreference() {

    if (this.reducedMotion.matches) {

        this.spring?.reset(1, 1);

        return;

    }

    this.setMotionState(

        this.dragging

            ? "drag"

            : this.pointerId !== null

                ? "press"

                : "idle"

    );

}

       
/* ========================================
   6.3 ADAPTIVE SPRING GEOMETRY
   Purple Liquid 2.0
   ======================================== */

applySpringGeometry(x, y) {

    if (!this.surface || !this.indicator) return;

    if (!this.mobile.matches) return;


    const sidebar = this.nav.closest(
        ".workspace-sidebar"
    );

    if (!sidebar) return;


    /* Current Geometry */

    const dockRect =
        sidebar.getBoundingClientRect();

    const indicatorRect =
        this.indicator.getBoundingClientRect();


    const width = indicatorRect.width;

    const height = indicatorRect.height;


    if (!width || !height) return;


    /* Preserve Outer Border */

    const border = 1;


    /* Capsule Center */

    const centerX =
        indicatorRect.left + width / 2;

    const centerY =
        indicatorRect.top + height / 2;


    /* Available Horizontal Space */

    const availableX = Math.min(

        centerX - dockRect.left - border,

        dockRect.right - centerX - border

    );


    /* Available Vertical Space */

    const availableY = Math.min(

        centerY - dockRect.top - border,

        dockRect.bottom - centerY - border

    );


    /* Maximum Safe Scale */

    const maxScaleX =
        (availableX * 2) / width;

    const maxScaleY =
        (availableY * 2) / height;


    /* Adaptive Spring Boundaries */

    const safeX = Math.max(

        0,

        Math.min(x, maxScaleX)

    );


    const safeY = Math.max(

        0,

        Math.min(y, maxScaleY)

    );


    /* Apply Visual Geometry */

    this.surface.style.transform =
        `scale(${safeX}, ${safeY})`;

}

   
    /* ====================================
       7. POINTER DOWN
       ==================================== */

    handlePointerDown(event) {

        if (!this.mobile.matches) return;

        if (!this.nav.classList.contains(
            "liquid-ready"
        )) return;

        if (this.pointerId !== null) return;

        if (!event.isPrimary) return;

        if (event.button !== 0) return;


        const button = event.target.closest(
            ".nav-button"
        );


        if (!button) return;


        const activeButton =
            this.getActiveButton();


        if (!activeButton) return;


        this.clearClickProtection();


        /* Save Gesture State */

        this.pointerId = event.pointerId;

        this.startX = event.clientX;

        this.pressedButton = button;

        this.dragging = false;


        /* Capture Current Visual Position */

        this.originX =
            this.getVisualPosition();

        this.currentX = this.originX;


        /* Capture Pointer */

        try {

            this.nav.setPointerCapture(
                event.pointerId
            );

        } catch (error) {

            this.resetGesture();

            return;

        }


        /* Compress Capsule */

        this.nav.classList.add(
            "is-pressed"
        );
       
       this.setMotionState("press");
    }


    /* ====================================
       8. POINTER MOVE
       ==================================== */

handlePointerMove(event) {

    if (event.pointerId !== this.pointerId) {
        return;
    }


    const deltaX =
        event.clientX - this.startX;


    /* Start Sliding */

    if (

        !this.dragging &&

        Math.abs(deltaX) >
        this.dragThreshold

    ) {

        const visualX =
            this.getVisualPosition();


        this.originX =
            visualX - deltaX;


        this.dragging = true;


        this.nav.classList.add(
            "is-dragging"
        );
       
       this.setMotionState("drag");
       

        /* Freeze Current Capsule Position */

        const activeButton =
            this.getActiveButton();


        if (activeButton) {

            this.setPosition(

                visualX,

                activeButton.offsetTop

            );

        }

    }


    if (!this.dragging) return;


    /* Save Latest Pointer Position */

    this.pendingPointerX =
        event.clientX;


    /* Synchronize With Display Refresh */

    if (this.dragFrame !== null) return;


    this.dragFrame = requestAnimationFrame(() => {

        this.dragFrame = null;


        if (

            this.pointerId === null ||

            !this.dragging ||

            this.pendingPointerX === null

        ) {

            return;

        }


        this.moveCapsule(
            this.pendingPointerX
        );


        this.pendingPointerX = null;

    });

}


    /* ====================================
       9. MOVE CAPSULE
       ==================================== */

    moveCapsule(clientX) {

        const buttons = this.getButtons();

        const activeButton =
            this.getActiveButton();


        if (!buttons.length || !activeButton) {
            return;
        }


        const deltaX =
            clientX - this.startX;


        const firstButton = buttons[0];

        const lastButton =
            buttons[buttons.length - 1];


        /* Movement Boundaries */

        const minX =
            firstButton.offsetLeft;


        const maxX = Math.max(

            minX,

            lastButton.offsetLeft

            + lastButton.offsetWidth

            - this.indicator.offsetWidth

        );


        /* Clamp Position */

        const nextX = Math.max(

            minX,

            Math.min(

                maxX,

                this.originX + deltaX

            )

        );


        this.setPosition(

            nextX,

            activeButton.offsetTop

        );

    }


    /* ====================================
       10. FIND NEAREST BUTTON
       ==================================== */

    getNearestButton() {

        const buttons = this.getButtons();


        const capsuleCenter =

            this.currentX

            + this.indicator.offsetWidth / 2;


        let nearestButton = null;

        let nearestDistance = Infinity;


        buttons.forEach(button => {

            const buttonCenter =

                button.offsetLeft

                + button.offsetWidth / 2;


            const distance = Math.abs(

                buttonCenter - capsuleCenter

            );


            if (distance < nearestDistance) {

                nearestDistance = distance;

                nearestButton = button;

            }

        });


        return nearestButton;

    }


    /* ====================================
       11. POINTER UP
       ==================================== */

    handlePointerUp(event) {

        if (event.pointerId !== this.pointerId) {
            return;
        }


        /* Update Final Pointer Position */

        if (this.dragging) {

            this.moveCapsule(
                event.clientX
            );

        }


        /* Determine Destination */

        const targetButton = this.dragging

            ? this.getNearestButton()

            : this.pressedButton;


        /* Restore Normal Shape */

        this.resetGesture();


        /* Prevent Duplicate Native Click */

        this.protectNextClick();


        /* Commit Navigation */

        if (targetButton) {

            targetButton.click();

        }


        /* Snap Into Position */

        this.update();

    }


    /* ====================================
       12. CANCEL GESTURE
       ==================================== */

    handlePointerCancel(event) {

        if (event.pointerId !== this.pointerId) {
            return;
        }


        this.resetGesture();

        this.protectNextClick();

        this.update();

    }


    /* ====================================
       13. RESET GESTURE STATE
       ==================================== */

   resetGesture() {

    /* Cancel Pending Animation Frame */

    if (this.dragFrame !== null) {

        cancelAnimationFrame(
            this.dragFrame
        );

        this.dragFrame = null;

    }


    this.pendingPointerX = null;


    /* Reset Gesture State */

    const previousPointer =
        this.pointerId;


    this.pointerId = null;

    this.pressedButton = null;

    this.dragging = false;


    this.nav.classList.remove(

        "is-pressed",

        "is-dragging"

    );

      this.setMotionState("idle");


    /* Restore CSS Transitions */

    this.indicator.getBoundingClientRect();


    /* Release Pointer Capture */

    if (

        previousPointer !== null &&

        this.nav.hasPointerCapture(
            previousPointer
        )

    ) {

        this.nav.releasePointerCapture(
            previousPointer
        );

    }

}


    /* ====================================
       14. CLICK PROTECTION
       ==================================== */

    protectNextClick() {

        this.clearClickProtection();


        this.suppressClick = true;


        this.suppressTimer = setTimeout(() => {

            this.suppressClick = false;

            this.suppressTimer = null;

        }, 400);

    }


    clearClickProtection() {

        this.suppressClick = false;


        if (this.suppressTimer !== null) {

            clearTimeout(
                this.suppressTimer
            );

            this.suppressTimer = null;

        }

    }


    handleClick(event) {

        if (!this.suppressClick) return;


        /* Preserve Keyboard And Programmatic
           Button Activation */

        if (event.detail === 0) return;


        event.preventDefault();

        event.stopImmediatePropagation();


        this.clearClickProtection();

    }


    /* ====================================
       15. CLEANUP
       ==================================== */

    destroy() {

        if (!this.initialized) return;


        this.resetGesture();

        this.clearClickProtection();

       
       /* Destroy Spring Physics */
       
       this.spring?.destroy();
       
       this.reducedMotion.removeEventListener(
          
          "change",
          
          this.handleMotionPreference

);

        this.observer?.disconnect();

        this.resizeObserver?.disconnect();


        this.nav.removeEventListener(

            "pointerdown",

            this.handlePointerDown

        );


        this.nav.removeEventListener(

            "pointermove",

            this.handlePointerMove

        );


        this.nav.removeEventListener(

            "pointerup",

            this.handlePointerUp

        );


        this.nav.removeEventListener(

            "pointercancel",

            this.handlePointerCancel

        );


        this.nav.removeEventListener(

            "lostpointercapture",

            this.handlePointerCancel

        );


        this.nav.removeEventListener(

            "click",

            this.handleClick,

            true

        );


        window.removeEventListener(

            "resize",

            this.handleLayoutChange

        );


        this.mobile.removeEventListener(

            "change",

            this.handleLayoutChange

        );


        this.nav.classList.remove(
            "liquid-ready"
        );


        this.indicator.remove();


        this.initialized = false;

    }

}

