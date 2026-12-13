<p align="center">
  <img src="docs/assets/logo.png" width="88" alt="">
</p>

<h1 align="center">CML Colors for Cisco Modeling Labs</h1>

<p align="center">
  Customize wired links, node icons and interface labels in the CML workbench with Tampermonkey.
</p>

<p align="center">
  <a href="https://github.com/victorlish/cml-icon-coloring/releases/latest"><img src="https://img.shields.io/github/v/release/victorlish/cml-icon-coloring?style=flat-square&amp;label=release" alt="Latest GitHub release"></a>
  <a href="#compatibility"><img src="https://img.shields.io/badge/tested_CML-2.10-087e8b?style=flat-square" alt="Tested with CML 2.10"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/browser-Chrome-176b45?style=flat-square" alt="Browser: Chrome"></a>
  <a href="https://www.tampermonkey.net/"><img src="https://img.shields.io/badge/userscript-Tampermonkey-343a40?style=flat-square" alt="Userscript for Tampermonkey"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache_2.0-365d9c?style=flat-square" alt="Apache License 2.0"></a>
</p>

<p align="center">
  <strong><a href="https://raw.githubusercontent.com/victorlish/cml-icon-coloring/main/cml_color.user.js">Install CML Colors</a></strong> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#color-settings">Color settings</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://victorlish.github.io/cml-icon-coloring/">Project website</a>
</p>

> **Disclaimer**
>
> CML Colors is an unofficial community project for Cisco Modeling Labs, developed and maintained independently of Cisco.

| Default CML colors | Custom colors and framed labels |
| :---: | :---: |
| ![Lab topology with the default CML colors](docs/assets/before.png) | ![Lab topology with a custom link and icon palette](docs/assets/after.png) |

## Quick start

1. Install [Tampermonkey](https://www.tampermonkey.net/) in Chrome. Open **Extensions → Manage Extensions → Tampermonkey → Details** and enable **Allow User Scripts**. [Tampermonkey help](https://www.tampermonkey.net/faq.php?locale=en&q=Q209)
2. [Install CML Colors](https://raw.githubusercontent.com/victorlish/cml-icon-coloring/main/cml_color.user.js) and confirm the installation in Tampermonkey.
3. In the Tampermonkey dashboard, open **CML Colors → Settings → Includes/Excludes → User matches → Add**. Enter `https://cml.example.com/*` with **your CML hostname or IP address** in place of `cml.example.com`. Keep `/*` so the script also runs when you open a lab from the dashboard. Add one match for each server.
4. Reload CML, open a lab and select **Colors** beside **Guide**. To try icon colors, select **Recolor built-in icons**, choose an icon foreground color and select **Apply**.

![Workbench toolbar with Colors beside Guide](docs/assets/toolbar.png)

<details>
<summary>Where do I enter the server address?</summary>

In the script's Tampermonkey settings, use **Add** under **User matches**. Replace the example hostname below with your server's address.

![Tampermonkey User matches showing the example URL pattern https://cml.example.com/*](docs/assets/user-matches.png)

</details>

<details>
<summary>Upgrading from 1.2.x</summary>

Version 1.3.0 introduced a new script name and namespace. Disable the old Tampermonkey entry, follow the quick start and open your usual CML address in the same browser profile. When a single earlier palette is available, CML Colors loads it automatically. Select **Apply** to save it for the current version.

</details>

## Color settings

<p align="center"><img src="docs/assets/settings.png" width="360" alt="Color Settings with the dark palette expanded, icon recoloring enabled and interface labels framed"></p>

| To change | In the panel |
| --- | --- |
| Wired links | Choose separate colors for regular links, selected links and started endpoints. |
| Built-in icons | Enable **Recolor built-in icons** to change foregrounds, backgrounds and borders. CML retains its styling for selected nodes, custom icons and wireless links. |
| Interface names | Enable **Show Link Labels** in CML. **Frame interface labels** gives each visible interface name a white background and a dark border. |

The panel follows the active CML theme. Expand **Light theme** or **Dark theme** to edit either palette. **Apply** saves your changes. **Restore CML Defaults** switches off recoloring and keeps your palettes. **Reset Settings** restores the original palettes and options for both themes.

## Compatibility

| Tested environment | Result |
| --- | --- |
| Cisco Modeling Labs 2.10 | Workbench, light and dark themes, toolbar and palette controls verified |
| Google Chrome with Tampermonkey | Installation, user matches and saved settings verified |

The script uses Vuetify toolbar elements and Cytoscape rendering internals that can change between CML releases.

## FAQ

<details>
<summary>Why is the Colors button missing?</summary>

Check that the userscript is enabled and that **User matches** covers the address in Chrome. The bundled hostname is an example. Reload the page after changing the match and wait for the lab canvas to load.

</details>

<details>
<summary>Where are my palettes saved?</summary>

The script stores palettes in the browser's local storage for the CML origin. A different protocol, hostname, port or browser profile has its own settings. CML Colors changes the browser display. The userscript sends no palette or lab data to GitHub.

</details>

<details>
<summary>Will a script update keep my server matches?</summary>

Yes. Tampermonkey stores **User matches** separately from the downloaded script.

</details>

## Roadmap

- Import and export palettes across CML hosts.
- Provide presets for presentations and color vision accessibility.
- Verify compatibility with additional CML releases.

[Suggest a use case](https://github.com/victorlish/cml-icon-coloring/issues)

## Contributing

[victorlish](https://github.com/victorlish) maintains CML Colors. Issues and pull requests are welcome. [View contributors](https://github.com/victorlish/cml-icon-coloring/graphs/contributors)

For a bug report, include the CML, Chrome, Tampermonkey and userscript versions, reproduction steps and the expected result. Remove private hostnames and lab details from screenshots. Check UI changes in both CML themes. [Report an issue](https://github.com/victorlish/cml-icon-coloring/issues)

For a distributed fork, use a distinct namespace and point the update and download URLs to the fork. Keep applicable copyright and attribution notices and mark modified files as required by the license.

## License

Copyright 2026 victorlish. [Apache License 2.0](LICENSE) · [Attribution notice](NOTICE)
