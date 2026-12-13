# CML Colors

> **Disclaimer**
>
> CML Colors is an unofficial community project for Cisco Modeling Labs, developed and maintained independently of Cisco.

CML Colors adds a **Colors** button beside **Guide** in the Cisco Modeling Labs (CML) workbench. Customize wired links, built-in node icons and interface labels with separate palettes for light and dark mode. The script changes how the lab looks in your browser. It makes no changes to the lab on the CML server.

## Install in Chrome

1. Install [Tampermonkey](https://www.tampermonkey.net/). In Chrome, open **Extensions → Manage Extensions → Tampermonkey → Details** and enable [Allow User Scripts](https://www.tampermonkey.net/faq.php?locale=en&q=Q209).
2. [Install CML Colors](https://raw.githubusercontent.com/victorlish/cml-icon-coloring/main/cml_color.user.js) and confirm the installation in Tampermonkey.
3. In the Tampermonkey dashboard, open **CML Colors → Settings → Includes/Excludes → User matches**. Select **Add** and enter your CML server's URL pattern. For example, replace the hostname in `https://cml.example.com/*` with your server's hostname or IP address. Keep `/*` so the script loads when you open a lab from the dashboard.
4. Reload CML and open a lab. Select **Colors** in the workbench toolbar.

The bundled `@match` is an example. Add a separate user match for each server you use. Tampermonkey keeps these settings separate from the source when it downloads updates from this repository.

### Upgrading from 1.2.x

Version 1.3.0 introduced a new script name and namespace. Disable the old entry in Tampermonkey, install the current version and add your server under **User matches**. Reload the same CML address in the same browser profile. When a single earlier palette is available, CML Colors loads it automatically. Select **Apply** to save it under the new key.

## Use the color panel

- Icon recoloring is off by default. Select **Recolor built-in icons** to enable it. Custom icons, selected nodes and wireless links keep CML's styling.
- Expand **Light theme** or **Dark theme** and choose the colors for links, started endpoints and icons. Select **Apply** to save your settings. CML Colors follows the active CML theme.
- Enable **Show Link Labels** in CML to see interface names. **Frame interface labels** adds a white background and a dark border.
- **Restore CML Defaults** turns off recoloring and keeps your palettes. **Reset Settings** restores the script's original colors and options for both themes.

The script saves preferences in the browser's `localStorage` for each CML origin. A different protocol, hostname or port uses separate settings. The script sends no palette or lab data to GitHub.

## Compatibility and support

Tested with the CML 2.10 workbench in Chrome with Tampermonkey. CML Colors uses Vuetify toolbar elements and Cytoscape rendering internals that can change between CML releases.

If **Colors** is missing, check that the script is enabled, the user match covers the address in your browser, and the lab canvas has loaded. Reload the page after changing a match.

For [bug reports](https://github.com/victorlish/cml-icon-coloring/issues), include your CML, browser, Tampermonkey and script versions, the steps to reproduce the issue and the expected result. Remove private hostnames and lab details from screenshots.

## Forks and contributions

Pull requests are welcome. Check your change in both CML themes. If you distribute a fork, give it a distinct namespace and point the update and download URLs at your own distribution. Keep the applicable copyright and attribution notices and mark modified files as required by the license.

## License

Copyright 2026 victorlish. Licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution.
