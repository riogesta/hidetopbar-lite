import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class HideTopBarLitePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({
            title: 'General Settings',
        });
        page.add(group);

        // Intellihide
        const intellihideRow = new Adw.SwitchRow({
            title: 'Enable Intellihide',
            subtitle: 'Hide top bar when windows overlap it',
        });
        group.add(intellihideRow);
        settings.bind('enable-intellihide', intellihideRow, 'active', Gio.SettingsBindFlags.DEFAULT);

        // Mouse Trigger
        const mouseTriggerRow = new Adw.SwitchRow({
            title: 'Enable Mouse Trigger',
            subtitle: 'Reveal top bar when mouse hits the top edge',
        });
        group.add(mouseTriggerRow);
        settings.bind('enable-mouse-trigger', mouseTriggerRow, 'active', Gio.SettingsBindFlags.DEFAULT);

        window.add(page);
    }
}
