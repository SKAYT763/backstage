
/* ========================================
   BACKSTAGE by SKAYT
   Smart Help Engine 1.0
   ======================================== */

import { HELP_LIBRARY } from "../data/help.js";


export class SmartHelp {


    /* ====================================
       1. CONSTRUCTOR
       ==================================== */

    constructor(root = document) {

        this.root = root;

        this.panel = null;

        this.activeTrigger = null;

        this.pendingTrigger = null;

        this.pinned = false;

        this.openTimer = null;

        this.closeTimer = null;

        this.positionFrame = null;

        this.hoverDelay = 150;

        this.closeDelay = 220;

        this.gap = 8;

        this.viewportPadding = 12;

        this.initialized = false;

        this.observer = null;

        this.resizeObserver = null;

        this.hoverMedia = window.matchMedia(
            "(hover: hover) and (pointer: fine)"
        );


        const methods = [

            "handleClick",
            "handlePointerOver",
            "handlePointerOut",
            "handlePanelEnter",
            "handlePanelLeave",
            "handleKeyDown",
            "handleLayoutChange",
            "handleInputChange",
            "handleMutations"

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


        this.createPanel();

        this.prepareTriggers();


        this.root.addEventListener(
            "pointerover",
            this.handlePointerOver
        );

        this.root.addEventListener(
            "pointerout",
            this.handlePointerOut
        );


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
            this.handleLayoutChange
        );

        window.addEventListener(
            "scroll",
            this.handleLayoutChange,
            true
        );


        this.hoverMedia.addEventListener(
            "change",
            this.handleInputChange
        );


        window.visualViewport?.addEventListener(
            "resize",
            this.handleLayoutChange
        );

        window.visualViewport?.addEventListener(
            "scroll",
            this.handleLayoutChange
        );


        /* Observe Navigation Changes */

        this.observer =
            new MutationObserver(
                this.handleMutations
            );

        this.observer.observe(
            document.body,
            {

                subtree: true,

                childList: true,

                attributes: true,

                attributeFilter: [
                    "hidden",
                    "data-help"
                ]

            }
        );


        /* Observe Surface Dimensions */

        if ("ResizeObserver" in window) {

            this.resizeObserver =
                new ResizeObserver(
                    this.handleLayoutChange
                );

            this.resizeObserver.observe(
                this.panel
            );

        }


        this.initialized = true;

    }


    /* ====================================
       3. CREATE FLOATING PANEL
       ==================================== */

    createPanel() {

        this.panel =
            document.createElement("section");

        this.panel.id =
            "smartHelpPanel";

        this.panel.className =
            "smart-help";

        this.panel.setAttribute(
            "role",
            "dialog"
        );

        this.panel.setAttribute(
            "aria-modal",
            "false"
        );

        this.panel.setAttribute(
            "aria-labelledby",
            "smartHelpTitle"
        );

        this.panel.setAttribute(
            "aria-describedby",
            "smartHelpDescription"
        );

        this.panel.setAttribute(
            "aria-hidden",
            "true"
        );

        this.panel.inert = true;


        this.panel.innerHTML = `

            <div class="smart-help-header">

                <span
                    class="smart-help-icon"
                    aria-hidden="true"
                >i</span>

                <h3
                    class="smart-help-title"
                    id="smartHelpTitle"
                ></h3>

                <button
                    type="button"
                    class="smart-help-close"
                    aria-label="Закрыть подсказку"
                >×</button>

            </div>

            <p
                class="smart-help-description"
                id="smartHelpDescription"
            ></p>

            <button
                type="button"
                class="smart-help-more"
                aria-controls="smartHelpDetails"
                aria-expanded="false"
            >

                <span>Подробнее</span>

                <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >

                    <path d="m6 9 6 6 6-6"/>

                </svg>

            </button>

            <p
                class="smart-help-details"
                id="smartHelpDetails"
                hidden
            ></p>

        `;


        this.title =
            this.panel.querySelector(
                ".smart-help-title"
            );

        this.description =
            this.panel.querySelector(
                ".smart-help-description"
            );

        this.details =
            this.panel.querySelector(
                ".smart-help-details"
            );

        this.moreButton =
            this.panel.querySelector(
                ".smart-help-more"
            );

        this.closeButton =
            this.panel.querySelector(
                ".smart-help-close"
            );


        this.panel.addEventListener(
            "pointerenter",
            this.handlePanelEnter
        );

        this.panel.addEventListener(
            "pointerleave",
            this.handlePanelLeave
        );


        document.body.appendChild(
            this.panel
        );

    }


    /* ====================================
       4. PREPARE HELP TRIGGERS
       ==================================== */

    getEntry(trigger) {

        if (!trigger) return null;

        const key =
            trigger.dataset.help;

        if (
            !Object.prototype.hasOwnProperty.call(
                HELP_LIBRARY,
                key
            )
        ) {

            return null;

        }

        return HELP_LIBRARY[key];

    }


    prepareTriggers() {

        const triggers =
            this.root.querySelectorAll(
                "[data-help]"
            );


        triggers.forEach(trigger => {

            const entry =
                this.getEntry(trigger);

            if (!entry) return;


            trigger.setAttribute(
                "aria-controls",
                "smartHelpPanel"
            );

            trigger.setAttribute(
                "aria-haspopup",
                "dialog"
            );

            trigger.setAttribute(
                "aria-expanded",
                String(
                    this.activeTrigger === trigger
                )
            );


            if (
                !trigger.hasAttribute(
                    "aria-label"
                )
            ) {

                trigger.setAttribute(
                    "aria-label",
                    `Справка: ${entry.title}`
                );

            }

        });

    }


    /* ====================================
       5. VISIBILITY CHECK
       ==================================== */

    isTriggerVisible(trigger) {

        if (!trigger?.isConnected) {

            return false;

        }

        if (trigger.closest("[hidden]")) {

            return false;

        }

        if (
            trigger.getClientRects().length === 0
        ) {

            return false;

        }


        const style =
            getComputedStyle(trigger);

        if (
            style.visibility === "hidden" ||
            style.display === "none"
        ) {

            return false;

        }


        const rect =
            trigger.getBoundingClientRect();

        const viewport =
            this.getViewport();


        return (

            rect.bottom > viewport.top &&

            rect.top < viewport.bottom &&

            rect.right > viewport.left &&

            rect.left < viewport.right

        );

    }


    /* ====================================
       6. TIMER MANAGEMENT
       ==================================== */

    clearOpenTimer() {

        if (this.openTimer !== null) {

            clearTimeout(
                this.openTimer
            );

        }

        this.openTimer = null;

        this.pendingTrigger = null;

    }


    clearCloseTimer() {

        if (this.closeTimer !== null) {

            clearTimeout(
                this.closeTimer
            );

        }

        this.closeTimer = null;

    }


    clearTimers() {

        this.clearOpenTimer();

        this.clearCloseTimer();

    }


    scheduleOpen(trigger) {

        this.clearTimers();


        if (
            this.pinned ||
            this.activeTrigger === trigger
        ) {

            return;

        }


        this.pendingTrigger = trigger;


        this.openTimer = setTimeout(() => {

            this.openTimer = null;

            this.pendingTrigger = null;


            if (
                !this.initialized ||
                !this.hoverMedia.matches ||
                !trigger.matches(":hover")
            ) {

                return;

            }


            this.open(trigger, false);

        }, this.hoverDelay);

    }


    scheduleClose() {

        this.clearCloseTimer();

        if (this.pinned) return;


        this.closeTimer = setTimeout(() => {

            this.closeTimer = null;


            if (
                this.pinned ||
                this.panel.matches(":hover") ||
                this.activeTrigger?.matches(":hover") ||
                this.panel.contains(
                    document.activeElement
                )
            ) {

                return;

            }


            this.close();

        }, this.closeDelay);

    }


    /* ====================================
       7. DESKTOP HOVER
       ==================================== */

    handlePointerOver(event) {

        if (
            !this.hoverMedia.matches ||
            event.pointerType !== "mouse"
        ) {

            return;

        }


        const trigger =
            event.target.closest("[data-help]");

        if (!this.getEntry(trigger)) return;


        if (
            event.relatedTarget &&
            trigger.contains(
                event.relatedTarget
            )
        ) {

            return;

        }


        this.scheduleOpen(trigger);

    }


    handlePointerOut(event) {

        if (
            !this.hoverMedia.matches ||
            event.pointerType !== "mouse"
        ) {

            return;

        }


        const trigger =
            event.target.closest("[data-help]");

        if (!trigger) return;


        if (
            event.relatedTarget &&
            trigger.contains(
                event.relatedTarget
            )
        ) {

            return;

        }


        if (
            this.pendingTrigger === trigger
        ) {

            this.clearOpenTimer();

        }


        if (
            this.activeTrigger === trigger &&
            !this.pinned
        ) {

            this.scheduleClose();

        }

    }


    handlePanelEnter(event) {

        if (event.pointerType !== "mouse") {

            return;

        }

        this.clearCloseTimer();

    }


    handlePanelLeave(event) {

        if (
            event.pointerType !== "mouse" ||
            this.pinned
        ) {

            return;

        }

        this.scheduleClose();

    }


    /* ====================================
       8. CLICK AND TAP
       ==================================== */

    handleClick(event) {

        const target = event.target;


        /* Help Panel Controls */

        if (this.panel.contains(target)) {

            if (
                target.closest(
                    ".smart-help-close"
                )
            ) {

                this.close(true);

                return;

            }


            if (
                target.closest(
                    ".smart-help-more"
                )
            ) {

                this.pinned = true;

                this.clearTimers();

                this.toggleDetails();

                return;

            }


            this.pinned = true;

            this.clearTimers();

            return;

        }


        /* Help Trigger */

        const trigger =
            target.closest("[data-help]");


        if (
            trigger &&
            this.root.contains(trigger) &&
            this.getEntry(trigger)
        ) {

            this.clearTimers();


            if (
                this.activeTrigger === trigger
            ) {

                if (this.pinned) {

                    this.close(true);

                } else {

                    this.pinned = true;

                    this.closeButton.focus({

                        preventScroll: true

                    });

                }

                return;

            }


            this.open(trigger, true);

            return;

        }


        /* Outside Click */

        this.close();

    }


    /* ====================================
       9. OPEN HELP
       ==================================== */

    open(trigger, pinned = false) {

        const entry =
            this.getEntry(trigger);


        if (
            !entry ||
            !this.isTriggerVisible(trigger)
        ) {

            return false;

        }


        this.clearTimers();


        if (
            this.activeTrigger &&
            this.activeTrigger !== trigger
        ) {

            this.activeTrigger.setAttribute(
                "aria-expanded",
                "false"
            );

        }


        this.activeTrigger = trigger;

        this.pinned = pinned;


        /* Populate Information Safely */

        this.title.textContent =
            entry.title;

        this.description.textContent =
            entry.description;

        this.details.textContent =
            entry.details || "";


        this.details.hidden = true;

        this.moreButton.hidden =
            !entry.details;

        this.moreButton.setAttribute(
            "aria-expanded",
            "false"
        );

        this.moreButton.querySelector(
            "span"
        ).textContent = "Подробнее";


        trigger.setAttribute(
            "aria-expanded",
            "true"
        );


        this.panel.setAttribute(
            "aria-hidden",
            "false"
        );

        this.panel.inert = false;


        /* Observe Trigger Geometry */

        if (this.resizeObserver) {

            this.resizeObserver.disconnect();

            this.resizeObserver.observe(
                this.panel
            );

            this.resizeObserver.observe(
                trigger
            );

        }


        /* Position Before Animation */

        this.position();


        this.panel.classList.add(
            "is-open"
        );


        if (pinned) {

            this.closeButton.focus({

                preventScroll: true

            });

        }

        return true;

    }


    /* ====================================
       10. CLOSE HELP
       ==================================== */

    close(restoreFocus = false) {

        this.clearTimers();


        if (!this.activeTrigger) return;


        const trigger =
            this.activeTrigger;


        const focusInside =
            this.panel.contains(
                document.activeElement
            );


        if (
            (restoreFocus || focusInside) &&
            this.isTriggerVisible(trigger)
        ) {

            trigger.focus({

                preventScroll: true

            });

        } else if (focusInside) {

            document.activeElement.blur();

        }


        trigger.setAttribute(
            "aria-expanded",
            "false"
        );


        this.panel.classList.remove(
            "is-open"
        );

        this.panel.setAttribute(
            "aria-hidden",
            "true"
        );

        this.panel.inert = true;


        this.activeTrigger = null;

        this.pinned = false;


        if (this.resizeObserver) {

            this.resizeObserver.disconnect();

            this.resizeObserver.observe(
                this.panel
            );

        }

    }


    /* ====================================
       11. EXTENDED INFORMATION
       ==================================== */

    toggleDetails() {

        const expanded =
            this.details.hidden;


        this.details.hidden =
            !expanded;


        this.moreButton.setAttribute(
            "aria-expanded",
            String(expanded)
        );


        this.moreButton.querySelector(
            "span"
        ).textContent =

            expanded
                ? "Свернуть"
                : "Подробнее";


        this.position();

    }


    /* ====================================
       12. VIEWPORT GEOMETRY
       ==================================== */

    getViewport() {

        const visual =
            window.visualViewport;


        const left =
            visual?.offsetLeft || 0;

        const top =
            visual?.offsetTop || 0;

        const width =
            visual?.width ||
            document.documentElement.clientWidth;

        const height =
            visual?.height ||
            document.documentElement.clientHeight;


        return {

            left,

            top,

            width,

            height,

            right: left + width,

            bottom: top + height

        };

    }


    /* ====================================
       13. AUTOMATIC POSITIONING
       ==================================== */

    position() {

        if (!this.activeTrigger) return;


        if (
            !this.isTriggerVisible(
                this.activeTrigger
            )
        ) {

            this.close();

            return;

        }


        const viewport =
            this.getViewport();

        const rect =
            this.activeTrigger
                .getBoundingClientRect();

        const padding =
            this.viewportPadding;


        /* Avoid Mobile Navigation */

        let bottomBoundary =
            viewport.bottom - padding;


        const sidebar =
            document.querySelector(
                ".workspace-sidebar"
            );


        if (
            window.matchMedia(
                "(max-width: 768px)"
            ).matches &&
            sidebar &&
            getComputedStyle(sidebar)
                .position === "fixed"
        ) {

            const sidebarRect =
                sidebar.getBoundingClientRect();


            if (
                sidebarRect.height > 0 &&
                sidebarRect.top >
                    viewport.top
            ) {

                bottomBoundary = Math.min(

                    bottomBoundary,

                    sidebarRect.top - padding

                );

            }

        }


        /* Available Space */

        const topBoundary =
            viewport.top + padding;


        const availableWidth =
            Math.max(
                1,
                viewport.width - padding * 2
            );


        this.panel.style.maxWidth =
            `${availableWidth}px`;


        this.panel.style.maxHeight =
            "none";


        const naturalHeight =
            this.panel.offsetHeight;

        const width =
            this.panel.offsetWidth;


        const below = Math.max(

            0,

            bottomBoundary -
                rect.bottom -
                this.gap

        );


        const above = Math.max(

            0,

            rect.top -
                this.gap -
                topBoundary

        );


        /* Choose Placement */

        const placeBelow =

            naturalHeight <= below ||

            (
                naturalHeight > above &&
                below >= above
            );


        const availableHeight =
            placeBelow ? below : above;


        const usableHeight = Math.max(

            1,

            bottomBoundary - topBoundary

        );


        /* Constrain Tall Content */

        const maxHeight = Math.min(

            usableHeight,

            Math.max(
                120,
                availableHeight
            )

        );


        this.panel.style.maxHeight =
            `${maxHeight}px`;


        const height =
            this.panel.offsetHeight;


        /* Horizontal Position */

        const preferredLeft =
            rect.left +
            rect.width / 2 -
            width / 2;


        const minLeft =
            viewport.left + padding;

        const maxLeft = Math.max(

            minLeft,

            viewport.right -
                padding -
                width

        );


        const left = Math.min(

            Math.max(
                preferredLeft,
                minLeft
            ),

            maxLeft

        );


        /* Vertical Position */

        const preferredTop =

            placeBelow

                ? rect.bottom + this.gap

                : rect.top -
                    this.gap -
                    height;


        const maxTop = Math.max(

            topBoundary,

            bottomBoundary - height

        );


        const top = Math.min(

            Math.max(
                preferredTop,
                topBoundary
            ),

            maxTop

        );


        this.panel.style.left =
            `${Math.round(left)}px`;

        this.panel.style.top =
            `${Math.round(top)}px`;


        this.panel.dataset.placement =

            placeBelow
                ? "bottom"
                : "top";


        /* Animation Origin */

        const originX = Math.min(

            width,

            Math.max(

                0,

                rect.left +
                    rect.width / 2 -
                    left

            )

        );


        this.panel.style.transformOrigin =

            `${originX}px ${
                placeBelow
                    ? "top"
                    : "bottom"
            }`;

    }


    /* ====================================
       14. RESPONSIVE LAYOUT
       ==================================== */

    handleLayoutChange() {

        if (!this.activeTrigger) return;

        if (this.positionFrame !== null) {

            return;

        }


        this.positionFrame =
            requestAnimationFrame(() => {

                this.positionFrame = null;

                this.position();

            });

    }


    handleInputChange() {

        this.close();

    }


    /* ====================================
       15. NAVIGATION OBSERVER
       ==================================== */

    handleMutations(records) {

        let refreshTriggers = false;

        let checkVisibility = false;


        records.forEach(record => {

            if (
                this.panel.contains(
                    record.target
                )
            ) {

                return;

            }


            if (
                record.type === "childList" ||
                record.attributeName ===
                    "data-help"
            ) {

                refreshTriggers = true;

            }


            checkVisibility = true;

        });


        if (refreshTriggers) {

            this.prepareTriggers();

        }


        if (!checkVisibility) return;


        if (
            this.pendingTrigger &&
            !this.isTriggerVisible(
                this.pendingTrigger
            )
        ) {

            this.clearOpenTimer();

        }


        if (
            this.activeTrigger &&
            !this.isTriggerVisible(
                this.activeTrigger
            )
        ) {

            this.close();

        } else {

            this.handleLayoutChange();

        }

    }


    /* ====================================
       16. KEYBOARD SUPPORT
       ==================================== */

    handleKeyDown(event) {

        if (event.key !== "Escape") {

            return;

        }


        this.clearOpenTimer();


        if (!this.activeTrigger) return;


        const ownsFocus =

            this.panel.contains(
                document.activeElement
            ) ||

            document.activeElement ===
                this.activeTrigger;


        if (ownsFocus) {

            event.preventDefault();

        }


        this.close(ownsFocus);

    }


    /* ====================================
       17. CLEANUP
       ==================================== */

    destroy() {

        if (!this.initialized) return;


        this.close();

        this.clearTimers();


        if (this.positionFrame !== null) {

            cancelAnimationFrame(
                this.positionFrame
            );

            this.positionFrame = null;

        }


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
            this.handleLayoutChange
        );

        window.removeEventListener(
            "scroll",
            this.handleLayoutChange,
            true
        );


        this.hoverMedia.removeEventListener(
            "change",
            this.handleInputChange
        );


        window.visualViewport?.removeEventListener(
            "resize",
            this.handleLayoutChange
        );

        window.visualViewport?.removeEventListener(
            "scroll",
            this.handleLayoutChange
        );


        this.observer?.disconnect();

        this.resizeObserver?.disconnect();


        this.panel.removeEventListener(
            "pointerenter",
            this.handlePanelEnter
        );

        this.panel.removeEventListener(
            "pointerleave",
            this.handlePanelLeave
        );


        this.root.querySelectorAll(
            '[aria-controls="smartHelpPanel"]'
        ).forEach(trigger => {

            trigger.removeAttribute(
                "aria-controls"
            );

            trigger.removeAttribute(
                "aria-haspopup"
            );

            trigger.setAttribute(
                "aria-expanded",
                "false"
            );

        });


        this.panel.remove();

        this.panel = null;

        this.initialized = false;

    }

}
