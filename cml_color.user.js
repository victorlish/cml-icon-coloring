// ==UserScript==
// @name         CML Colors
// @namespace    https://github.com/victorlish/cml-icon-coloring
// @version      1.3.0
// @description  Customize wired links, built-in icons and interface labels in Cisco Modeling Labs. Save light and dark palettes in your browser.
// @author       victorlish
// @copyright    2026 victorlish
// @license      Apache-2.0
// @homepageURL  https://github.com/victorlish/cml-icon-coloring
// @supportURL   https://github.com/victorlish/cml-icon-coloring/issues
// @match        https://cml.example.com/*
// @run-at       document-idle
// @grant        none
// @sandbox      raw
// @noframes
// @downloadURL  https://raw.githubusercontent.com/victorlish/cml-icon-coloring/main/cml_color.user.js
// @updateURL    https://raw.githubusercontent.com/victorlish/cml-icon-coloring/main/cml_color.user.js
// ==/UserScript==

/*
 * Copyright 2026 victorlish
 * SPDX-License-Identifier: Apache-2.0
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * Setup for Tampermonkey
 * Add your CML server under Settings > User matches using the @match
 * pattern above with your own hostname. Keep the trailing wildcard so
 * the script also starts when you enter a lab through the dashboard.
 * Open the lab workbench and select Colors to configure the palettes.
 */
(() => {
  'use strict';

  // A script reload must release the old graph listeners and toolbar control.
  const GLOBAL = '__CMLColors';
  window[GLOBAL]?.dispose?.();

  const STORAGE = 'cml.colors.v1';
  const GRAPH_EVENTS = 'select unselect add remove data style';
  const BUILTINS = new Set([
    'router', 'switch', 'server', 'host', 'cloud', 'firewall', 'access_point', 'wlc', 'unknown'
  ]);
  const THEMES = {light: 'Light theme', dark: 'Dark theme'};
  // Both interface names share these text properties. CML's Show Link Labels
  // switch still controls visibility through the source-label and target-label properties.
  const INTERFACE_LABEL_STYLE = Object.freeze({
    'text-background-color': '#ffffff',
    'text-background-opacity': 1,
    'text-background-shape': 'rectangle',
    'text-background-padding': '3px',
    'text-border-color': '#4b5563',
    'text-border-opacity': 1,
    'text-border-width': '1px',
    'text-border-style': 'solid',
    'color': '#333333',
    'text-outline-width': 0
  });
  const LABELS = {
    line: 'Wired link',
    selected: 'Selected link',
    endpoint: 'Started endpoint',
    foreground: 'Icon foreground',
    background: 'Icon background',
    border: 'Icon border'
  };
  const DEFAULTS = {
    version: 1,
    enabled: true,
    icons: false,
    interfaceLabels: true,
    light: {
      line: '#1565c0', selected: '#e65100', endpoint: '#46a040',
      foreground: '#1565c0', background: '#e3f2fd', border: '#37474f'
    },
    dark: {
      line: '#64b5f6', selected: '#ffb74d', endpoint: '#66bb6a',
      foreground: '#90caf9', background: '#263238', border: '#b0bec5'
    }
  };

  // Merge each valid saved field with its default, including older palettes.
  function readSettings(raw) {
    const result = structuredClone(DEFAULTS);
    try {
      const saved = JSON.parse(raw);
      for (const key of ['enabled', 'icons', 'interfaceLabels']) {
        if (typeof saved?.[key] === 'boolean') {
          result[key] = saved[key];
        }
      }
      for (const mode of Object.keys(THEMES)) {
        for (const key of Object.keys(LABELS)) {
          const color = saved?.[mode]?.[key];
          if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
            result[mode][key] = color.toLowerCase();
          }
        }
      }
    } catch {
      // An invalid or incomplete storage entry falls back to the default palette.
    }
    return result;
  }

  function loadSettings() {
    try {
      const current = localStorage.getItem(STORAGE);
      if (current !== null) {
        return readSettings(current);
      }

      // Earlier releases prefixed the same v1 key. Read a single unambiguous
      // legacy palette and use the public key on the next explicit save.
      const legacyKeys = Object.keys(localStorage).filter(key => key.endsWith('.' + STORAGE));
      if (legacyKeys.length === 1) {
        return readSettings(localStorage.getItem(legacyKeys[0]));
      }
      return structuredClone(DEFAULTS);
    } catch {
      return structuredClone(DEFAULTS);
    }
  }

  let settings = loadSettings();
  let cy = null;
  let applying = false;
  let pendingApply = null;
  let disposed = false;
  let applyCount = 0;
  let lastTheme = '';
  const originals = new Map();
  const svgCache = new Map();

  function theme() {
    const app = document.querySelector('.v-application');
    if (app?.classList.contains('v-theme--dark')) {
      return 'dark';
    }
    if (app?.classList.contains('v-theme--light')) {
      return 'light';
    }
    try {
      return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function graph() {
    const container = document.querySelector('#topologyApp .cytoscape-div');
    const found = container?._cyreg?.cy;
    if (typeof found?.style === 'function' && !found.destroyed() && found.container() === container) {
      return found;
    }
    return null;
  }

  function wired(edge) {
    return edge.isEdge() && ['link', 'bundle'].includes(edge.data('type'));
  }

  // Cytoscape style bypasses temporarily override native rendering. Store only
  // pre-existing bypasses so disabling colors picks up the current CML theme.
  function setVisual(element, property, value) {
    let saved = originals.get(element);
    if (!saved) {
      saved = new Map();
      originals.set(element, saved);
    }
    if (!saved.has(property)) {
      const native = element._private?.style?.[property];
      saved.set(property, native?.bypass ? native.strValue : undefined);
    }
    element.style(property, value);
  }

  function restoreVisuals() {
    for (const [element, saved] of originals) {
      if (element.removed()) {
        continue;
      }
      for (const [property, before] of saved) {
        if (before === undefined) {
          element.removeStyle(property);
        } else {
          element.style(property, before);
        }
      }
    }
    originals.clear();
  }

  function recolorSvg(uri, palette) {
    if (typeof uri !== 'string' || !uri.startsWith('data:image/svg+xml')) {
      return null;
    }
    const key = [uri, palette.foreground, palette.background, palette.border].join('|');
    if (svgCache.has(key)) {
      return svgCache.get(key);
    }

    const comma = uri.indexOf(',');
    const payload = uri.slice(comma + 1);
    try {
      const source = /;base64/i.test(uri.slice(0, comma)) ? atob(payload) : decodeURIComponent(payload);
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
      if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror')) {
        return null;
      }

      let changed = false;
      for (const partName of ['foreground', 'background', 'border']) {
        for (const part of doc.querySelectorAll('.' + partName + '-color')) {
          part.setAttribute('fill', palette[partName]);
          part.setAttribute('fill-opacity', '1');
          part.style.setProperty('fill', palette[partName]);
          part.style.setProperty('fill-opacity', '1');
          changed = true;
        }
      }
      if (!changed) {
        return null;
      }
      const xml = new XMLSerializer().serializeToString(doc.documentElement);
      const result = 'data:image/svg+xml;utf8,' + encodeURIComponent(xml);
      if (svgCache.size >= 200) {
        svgCache.clear();
      }
      svgCache.set(key, result);
      return result;
    } catch {
      return null;
    }
  }

  function colorLink(edge, palette) {
    if (!wired(edge)) {
      return;
    }
    const selected = edge.selected() || edge.hasClass('selected');
    setVisual(edge, 'line-color', selected ? palette.selected : palette.line);
    if (edge.hasClass('source-started')) {
      setVisual(edge, 'source-arrow-color', palette.endpoint);
    }
    if (edge.hasClass('target-started')) {
      setVisual(edge, 'target-arrow-color', palette.endpoint);
    }
    if (settings.interfaceLabels) {
      for (const [property, value] of Object.entries(INTERFACE_LABEL_STYLE)) {
        setVisual(edge, property, value);
      }
    }
  }

  function colorIcon(node, palette) {
    // Keep custom artwork and CML's selection highlighting intact.
    if (!BUILTINS.has(node.data('icon')) || node.selected() || node.hasClass('selected')) {
      return;
    }
    const background = node.style('background-image');
    const uri = Array.isArray(background) && background.length === 1 ? background[0] : background;
    const recolored = recolorSvg(uri, palette);
    if (recolored) {
      setVisual(node, 'background-image', recolored);
    }
  }

  function apply() {
    if (disposed || applying || !cy || cy.destroyed()) {
      return;
    }
    applying = true;
    try {
      const mode = theme();
      cy.batch(() => {
        restoreVisuals();
        if (!settings.enabled) {
          return;
        }
        const palette = settings[mode];
        cy.edges().forEach(edge => colorLink(edge, palette));
        if (settings.icons) {
          cy.nodes().forEach(node => colorIcon(node, palette));
        }
      });
      lastTheme = mode;
      applyCount++;
      if (settings.enabled) {
        const links = cy.edges().filter(wired).length;
        setStatus(`${THEMES[mode]} applied to ${links} wired ${links === 1 ? 'link' : 'links'}.`);
      } else {
        setStatus('CML default colors restored.');
      }
    } catch (error) {
      setStatus('Could not apply colors. ' + String(error.message ?? error));
      console.warn('[CML Colors]', error);
    } finally {
      applying = false;
    }
  }

  function scheduleApply() {
    // Group bursts of topology events and ignore the style events we create.
    if (disposed || applying || pendingApply !== null) {
      return;
    }
    pendingApply = setTimeout(() => {
      pendingApply = null;
      apply();
    }, 120);
  }

  function detachGraph() {
    if (!cy) {
      return;
    }
    cy.off(GRAPH_EVENTS, scheduleApply);
    if (cy.destroyed()) {
      originals.clear();
    } else {
      cy.batch(restoreVisuals);
    }
    cy = null;
    svgCache.clear();
  }

  // Keep the launcher in the same DOM as the workbench buttons so CML's
  // own typography, theme and interaction styles apply to it.
  const toggle = document.createElement('button');
  toggle.id = 'cml-colors-toggle';
  toggle.type = 'button';
  toggle.lang = 'en';
  toggle.title = 'Adjust link and icon colors';
  const fallbackButtonClasses = 'v-btn v-btn--flat v-btn--density-default v-btn--size-default v-btn--variant-text rounded-0';
  toggle.innerHTML = `
    <span class="v-btn__overlay"></span>
    <span class="v-btn__underlay"></span>
    <span class="v-btn__content" data-no-activator="">Colors</span>
  `;

  // A native popover shares the launcher's DOM scope for keyboard activation
  // and light dismissal. Only its settings live inside a shadow root.
  const panel = document.createElement('section');
  panel.id = 'cml-colors';
  panel.lang = 'en';
  panel.popover = 'auto';
  panel.setAttribute('aria-label', 'CML colors');
  panel.style.cssText = `
    position: fixed;
    inset: auto;
    width: min(360px, calc(100vw - 16px));
    margin: 0;
    padding: 0;
    border: 0;
    overflow: visible;
    background: transparent;
    font-family: inherit;
  `;
  toggle.setAttribute('popovertarget', panel.id);
  toggle.setAttribute('aria-controls', panel.id);
  toggle.setAttribute('aria-expanded', 'false');
  // Use CML's existing max-width on narrow screens. At larger widths the
  // workbench grows just enough to fit its native actions and the pinned button.
  const toolbarStyle = document.createElement('style');
  toolbarStyle.textContent = `
    .cml-btn-grp:has(> .v-toolbar__content > #cml-colors-toggle) {
      width: max-content;
    }
  `;
  document.head.append(toolbarStyle);
  const shadow = panel.attachShadow({mode: 'open'});
  shadow.innerHTML = `
    <style>
      :host {
        /* Vuetify exposes theme colors as RGB channels on the CML toolbar. */
        --surface: rgb(var(--v-theme-surface));
        --text: rgb(var(--v-theme-text, var(--v-theme-on-surface)));
        --muted-text: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity, 0.7));
        --divider: rgba(var(--v-border-color), var(--v-border-opacity, 0.2));
        --primary: rgb(var(--v-theme-primary));
        color-scheme: light;
        accent-color: var(--primary);
      }
      :host-context(.v-application.v-theme--dark) {
        color-scheme: dark;
      }
      * { box-sizing: border-box; }
      button {
        position: relative;
        cursor: pointer;
        font: inherit;
        font-weight: 500;
        padding: 6px 11px;
        color: var(--text);
        background: var(--surface);
        border: 1px solid var(--divider);
        border-radius: 4px;
      }
      /* Use Vuetify's state overlay over both plain and primary actions. */
      button::before {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: currentColor;
        opacity: 0;
        pointer-events: none;
      }
      button:hover::before {
        opacity: var(--v-hover-opacity, 0.08);
      }
      button:active::before {
        opacity: var(--v-activated-opacity, 0.12);
      }
      :is(button, input, summary):focus-visible {
        outline: 2px solid var(--primary);
        outline-offset: 2px;
      }
      #settings {
        max-height: inherit;
        padding: 14px;
        overflow: auto;
        overscroll-behavior: contain;
        color: var(--text);
        color-scheme: inherit;
        background: var(--surface);
        border: 1px solid var(--divider);
        border-radius: 4px;
        box-shadow: 0 4px 16px rgba(var(--v-shadow-key-umbra-color, 0, 0, 0), 0.24);
        font-family: inherit;
        font-size: 14px;
        font-weight: 400;
        line-height: 1.5;
        text-align: start;
      }
      header, .row {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      header { font-size: 16px; font-weight: 600; }
      #status, .note { font-size: 12px; color: var(--muted-text); margin: 8px 0; }
      .checks, .actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
      .checks label, summary { cursor: pointer; }
      input[type=checkbox] { accent-color: var(--primary); }
      details { border-top: 1px solid var(--divider); padding: 7px 0; }
      summary { font-weight: 600; }
      summary:hover { background: rgba(var(--v-theme-on-surface), var(--v-hover-opacity, 0.08)); }
      .row { margin: 6px 0; }
      input[type=color] {
        width: 57px;
        height: 29px;
        cursor: pointer;
        background: var(--surface);
        border: 1px solid var(--divider);
        border-radius: 4px;
      }
      #save {
        background: var(--primary);
        color: rgb(var(--v-theme-on-primary));
        border-color: var(--primary);
      }
    </style>
    <div id="settings">
      <header>
        <span id="title">CML colors</span>
        <button type="button" id="close" aria-label="Close color settings" autofocus>&times;</button>
      </header>
      <p id="status" role="status"></p>
      <div class="checks">
        <label><input id="enabled" type="checkbox"> Enable colors</label>
        <label><input id="icons" type="checkbox"> Recolor built-in icons</label>
        <label><input id="interfaceLabels" type="checkbox"> Frame interface labels</label>
      </div>
      <div id="palettes"></div>
      <div class="actions">
        <button type="button" id="save">Save and apply</button>
        <button type="button" id="restore">Restore CML colors</button>
        <button type="button" id="defaults">Reset palettes</button>
      </div>
      <p class="note">Framed interface labels use dark gray text and borders on white. Use CML's Show Link Labels setting to display them.</p>
      <p class="note">Each theme has its own palette in this browser. CML controls custom icons, selected icons, and wireless links.</p>
    </div>
  `;

  const statusLine = shadow.getElementById('status');
  const closeButton = shadow.getElementById('close');
  const enabledField = shadow.getElementById('enabled');
  const iconsField = shadow.getElementById('icons');
  const interfaceLabelsField = shadow.getElementById('interfaceLabels');
  const paletteFields = {light: {}, dark: {}};

  function setStatus(message) {
    if (statusLine.textContent !== message) {
      statusLine.textContent = message;
    }
  }

  function createPaletteFields() {
    for (const [mode, title] of Object.entries(THEMES)) {
      const details = document.createElement('details');
      details.open = mode === theme();
      const summary = document.createElement('summary');
      summary.textContent = title;
      details.append(summary);
      for (const [key, labelText] of Object.entries(LABELS)) {
        const row = document.createElement('label');
        row.className = 'row';
        const input = document.createElement('input');
        input.type = 'color';
        input.id = `${mode}-${key}`;
        input.setAttribute('aria-label', `${title}, ${labelText}`);
        paletteFields[mode][key] = input;
        row.append(labelText, input);
        details.append(row);
      }
      shadow.getElementById('palettes').append(details);
    }
  }

  function syncFields() {
    enabledField.checked = settings.enabled;
    iconsField.checked = settings.icons;
    interfaceLabelsField.checked = settings.interfaceLabels;
    for (const [mode, fields] of Object.entries(paletteFields)) {
      for (const [key, input] of Object.entries(fields)) {
        input.value = settings[mode][key];
      }
    }
  }

  function commitSettings() {
    svgCache.clear();
    syncFields();
    apply();
    try {
      localStorage.setItem(STORAGE, JSON.stringify(settings));
    } catch {
      setStatus('Your changes apply to this tab. Browser storage is unavailable.');
    }
  }

  function saveFields() {
    settings.enabled = enabledField.checked;
    settings.icons = iconsField.checked;
    settings.interfaceLabels = interfaceLabelsField.checked;
    for (const [mode, fields] of Object.entries(paletteFields)) {
      for (const [key, input] of Object.entries(fields)) {
        settings[mode][key] = input.value;
      }
    }
    commitSettings();
  }

  function positionPanel() {
    const rect = toggle.getBoundingClientRect();
    const gap = 8;
    // Align right edges while keeping all controls in the visible viewport.
    const width = Math.min(360, window.innerWidth - 2 * gap);
    const left = Math.max(gap, Math.min(rect.right - width, window.innerWidth - width - gap));
    const top = rect.bottom + gap;
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.maxHeight = `${Math.max(0, window.innerHeight - top - gap)}px`;
  }

  function repositionOpenPanel() {
    if (panel.matches(':popover-open')) {
      positionPanel();
    }
  }

  // Return focus to the toolbar for explicit dismissals. Native light dismissal
  // lets a click outside the panel move focus to the clicked control.
  function closePanel() {
    panel.hidePopover();
    toggle.focus({preventScroll: true});
  }

  panel.addEventListener('beforetoggle', event => {
    const open = event.newState === 'open';
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      positionPanel();
    }
  });
  panel.addEventListener('toggle', event => {
    if (event.newState === 'open') {
      closeButton.focus({preventScroll: true});
    }
  });
  closeButton.addEventListener('click', closePanel);
  toggle.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.stopPropagation();
    }
  });
  shadow.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' && panel.matches(':popover-open')) {
      event.preventDefault();
      closePanel();
    }
  });
  shadow.getElementById('save').addEventListener('click', saveFields);
  shadow.getElementById('restore').addEventListener('click', () => {
    settings.enabled = false;
    commitSettings();
  });
  shadow.getElementById('defaults').addEventListener('click', () => {
    settings = structuredClone(DEFAULTS);
    commitSettings();
  });

  // Prevent CML canvas shortcuts and gestures from handling panel interactions.
  for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel']) {
    shadow.addEventListener(type, event => event.stopPropagation());
  }
  createPaletteFields();
  syncFields();

  function mountToolbar(guide, toolbar) {
    if (!toolbar) {
      toggle.remove();
      panel.remove();
      return;
    }
    let classes = fallbackButtonClasses;
    if (guide) {
      // Inherit theme colors from the toolbar. Match Guide's button classes
      // and the square corners it normally inherits from the slide group.
      const nativeClasses = [...guide.classList].filter(name =>
        name === 'v-btn' || name === 'v-btn--flat'
        || name.startsWith('v-btn--density-') || name.startsWith('v-btn--size-')
        || name.startsWith('v-btn--variant-')
      );
      if (nativeClasses.includes('v-btn')) {
        classes = [...nativeClasses, 'rounded-0'].join(' ');
      }
    }
    if (toggle.className !== classes) {
      toggle.className = classes;
    }
    // Keep Colors outside the horizontally scrolling slide group so the
    // launcher stays reachable when CML collapses the workbench controls.
    if (toggle.parentElement !== toolbar || toggle.nextElementSibling !== panel) {
      toolbar.append(toggle, panel);
    }
  }

  function scan() {
    if (disposed) {
      return;
    }
    const found = graph();
    if (found !== cy) {
      detachGraph();
      cy = found;
      if (cy) {
        cy.on(GRAPH_EVENTS, scheduleApply);
        scheduleApply();
      }
    }
    if (cy && theme() !== lastTheme) {
      scheduleApply();
    }

    // The lab graph and toolbar can mount independently during SPA navigation.
    const toolbar = cy && (document.querySelector('.cml-btn-grp > .v-toolbar__content')
      || document.querySelector('.v-app-bar > .v-toolbar__content'));
    const guide = toolbar?.querySelector('button[data-cy-toolbar="lab-guide"]');
    mountToolbar(guide, toolbar);
  }

  function storageChanged(event) {
    if (event.key === STORAGE || event.key === null) {
      settings = loadSettings();
      syncFields();
      scheduleApply();
    } else if (event.key === 'theme') {
      scan();
    }
  }

  scan();
  // Poll because assigning Cytoscape's private registry emits no DOM mutation.
  const timer = setInterval(scan, 1200);
  window.addEventListener('storage', storageChanged);
  window.addEventListener('resize', repositionOpenPanel);
  // The workbench button group can scroll horizontally on narrower screens.
  window.addEventListener('scroll', repositionOpenPanel, true);
  window[GLOBAL] = Object.freeze({
    getStatus() {
      return {
        version: '1.3.0',
        connected: Boolean(cy),
        enabled: settings.enabled,
        icons: settings.icons,
        interfaceLabels: settings.interfaceLabels,
        theme: theme(),
        applyCount,
        managedElements: originals.size
      };
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      clearInterval(timer);
      clearTimeout(pendingApply);
      window.removeEventListener('storage', storageChanged);
      window.removeEventListener('resize', repositionOpenPanel);
      window.removeEventListener('scroll', repositionOpenPanel, true);
      detachGraph();
      toggle.remove();
      panel.remove();
      toolbarStyle.remove();
      delete window[GLOBAL];
    }
  });
})();
