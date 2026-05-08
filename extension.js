import Meta from 'gi://Meta';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const PANEL_ANIMATION_TIME = 250; // ms

export default class HideTopBarLite extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._panelBox = Main.layoutManager.panelBox;
        this._isChromeAdded = false;

        this._focusedWindow = null;
        this._windowSignals = [];
        this._signals = [];
        this._barrier = null;
        this._pressureBarrier = null;
        this._isHovered = false;

        try {
            // Task 2.2: affectsStruts = false
            Main.layoutManager.removeChrome(this._panelBox);
            Main.layoutManager.addChrome(this._panelBox, {
                affectsStruts: false,
                trackFullscreen: true
            });
            this._isChromeAdded = true;

            // Task 2.3 & 3.3: Setup signals and listeners
            this._setupSignals();
            this._updateBarrier();

            // Initial check
            this._updateVisibility();
        } catch (e) {
            console.error(`[hidetopbar-lite] Error during enable: ${e}`);
            // If enable fails halfway, disable() will be called to clean up
        }
    }

    disable() {
        // Task 4.1: Exhaustive cleanup
        this._clearSignals();
        this._destroyBarrier();

        if (this._panelBox) {
            if (this._isChromeAdded) {
                Main.layoutManager.removeChrome(this._panelBox);
                Main.layoutManager.addChrome(this._panelBox, {
                    affectsStruts: true,
                    trackFullscreen: true
                });
            }

            this._panelBox.remove_all_transitions();
            this._panelBox.translation_y = 0;
        }

        this._settings = null;
        this._panelBox = null;
    }

    _setupSignals() {
        // Overview signals
        this._signals.push({
            obj: Main.overview,
            id: Main.overview.connect('showing', () => this._updateVisibility())
        });
        this._signals.push({
            obj: Main.overview,
            id: Main.overview.connect('hiding', () => this._updateVisibility())
        });

        // Window focus signal
        this._signals.push({
            obj: global.display,
            id: global.display.connect('notify::focus-window', () => {
                this._updateFocusedWindow();
                this._updateVisibility();
            })
        });

        // Panel Hover & Menu Signals
        this._signals.push({
            obj: this._panelBox,
            id: this._panelBox.connect('enter-event', () => {
                this._isHovered = true;
                this._updateVisibility();
                return Clutter.EVENT_PROPAGATE;
            })
        });
        this._signals.push({
            obj: this._panelBox,
            id: this._panelBox.connect('leave-event', () => {
                this._isHovered = false;
                this._updateVisibility();
                return Clutter.EVENT_PROPAGATE;
            })
        });
        this._signals.push({
            obj: Main.panel.menuManager,
            id: Main.panel.menuManager.connect('active-menu-changed', () => this._updateVisibility())
        });

        // Settings change signal
        this._signals.push({
            obj: this._settings,
            id: this._settings.connect('changed::enable-intellihide', () => this._updateVisibility())
        });
        this._signals.push({
            obj: this._settings,
            id: this._settings.connect('changed::enable-mouse-trigger', () => this._updateBarrier())
        });

        this._updateFocusedWindow();
    }

    _updateFocusedWindow() {
        // Task 2.4: Lazy Signal management
        if (this._focusedWindow) {
            this._windowSignals.forEach(id => {
                try { this._focusedWindow.disconnect(id); } catch(e) {}
            });
            this._windowSignals = [];
        }

        const win = global.display.focus_window;
        this._focusedWindow = win;

        if (win) {
            this._windowSignals.push(
                win.connect('size-changed', () => this._updateVisibility()),
                win.connect('position-changed', () => this._updateVisibility()),
                win.connect('notify::maximized-horizontally', () => this._updateVisibility()),
                win.connect('notify::maximized-vertically', () => this._updateVisibility()),
                win.connect('unmanaged', () => {
                    this._windowSignals.forEach(id => {
                        try { win.disconnect(id); } catch(e) {}
                    });
                    this._windowSignals = [];
                    if (this._focusedWindow === win) {
                        this._focusedWindow = null;
                    }
                    this._updateVisibility();
                })
            );
        }
    }

    _updateVisibility() {
        // Task 2.1: Implement logic
        if (Main.overview.visible || this._isHovered || Main.panel.menuManager.activeMenu) {
            this._showPanel();
            return;
        }

        if (!this._settings.get_boolean('enable-intellihide')) {
            this._showPanel();
            return;
        }

        const win = this._focusedWindow;
        if (!win || win.get_monitor() !== Main.layoutManager.primaryIndex) {
            this._showPanel();
            return;
        }

        const rect = win.get_frame_rect();
        const panelHeight = this._panelBox.height;
        const isMaximized = win.maximized_horizontally || win.maximized_vertically;
        const overlaps = rect.y < panelHeight;

        if (isMaximized || overlaps) {
            this._hidePanel();
        } else {
            this._showPanel();
        }
    }

    _showPanel() {
        // Task 2.5: Smooth transition
        this._panelBox.ease({
            translation_y: 0,
            duration: PANEL_ANIMATION_TIME,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    _hidePanel() {
        // Task 2.5: Smooth transition
        this._panelBox.ease({
            translation_y: -this._panelBox.height,
            duration: PANEL_ANIMATION_TIME,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    // Task 3: Mouse Trigger Logic
    _updateBarrier() {
        this._destroyBarrier();

        if (this._settings.get_boolean('enable-mouse-trigger')) {
            const primaryMonitor = Main.layoutManager.primaryMonitor;

            this._barrier = new Meta.Barrier({
                x1: primaryMonitor.x,
                x2: primaryMonitor.x + primaryMonitor.width,
                y1: primaryMonitor.y,
                y2: primaryMonitor.y,
                directions: Meta.BarrierDirection.NEGATIVE_Y
            });

            this._pressureBarrier = new Main.layoutManager.makePressureBarrier(
                this._barrier,
                this._settings.get_int('pressure-threshold'),
                PANEL_ANIMATION_TIME
            );

            const triggerId = this._pressureBarrier.connect('trigger', () => {
                this._isHovered = true;
                this._updateVisibility();
            });
            this._signals.push({
                obj: this._pressureBarrier,
                id: triggerId
            });
        }
    }

    _destroyBarrier() {
        if (this._pressureBarrier) {
            this._pressureBarrier.destroy();
            this._pressureBarrier = null;
        }
        if (this._barrier) {
            this._barrier.destroy();
            this._barrier = null;
        }
    }

    _clearSignals() {
        if (this._signals) {
            this._signals.forEach(s => {
                if (s.obj && s.id) {
                    try { s.obj.disconnect(s.id); } catch(e) {}
                }
            });
            this._signals = [];
        }

        if (this._focusedWindow && this._windowSignals) {
            this._windowSignals.forEach(id => {
                try { this._focusedWindow.disconnect(id); } catch(e) {}
            });
            this._windowSignals = [];
            this._focusedWindow = null;
        }
    }
}
