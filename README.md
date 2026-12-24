<div align="center">

# Rushi’s portfolio

**One sentence that fills the screen, and makes room for me.**<br>
Every word is a loose piece of type. Drag my portrait, or open a project, and the sentence sets itself again around it.

[![Live site: rushhiii.vercel.app](https://img.shields.io/badge/Live%20site-rushhiii.vercel.app-e2a898?style=for-the-badge&labelColor=450d19)](https://rushhiii.vercel.app)
[![Hosted on Vercel](https://img.shields.io/badge/Hosted%20on-Vercel-7a1f2b?style=for-the-badge&labelColor=450d19&logo=vercel&logoColor=f6d6ca)](https://vercel.com)<br>
![Built with plain JavaScript](https://img.shields.io/badge/Plain-JavaScript-7a1f2b?style=for-the-badge&labelColor=450d19&logo=javascript&logoColor=f6d6ca)
![No build step](https://img.shields.io/badge/Build%20step-none-7a1f2b?style=for-the-badge&labelColor=450d19)
[![All rights reserved](https://img.shields.io/badge/Rights-reserved-7a1f2b?style=for-the-badge&labelColor=450d19)](LICENSE)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/hero-still.webp">
  <img src=".github/assets/hero.webp" alt="The sentence parting as Viora, CyberEnsō and Bashfolio are opened one after another" width="800">
</picture>

[What’s in it](#whats-in-it) · [How it works](#how-it-works) · [Run it](#run-it) · [Structure](#structure)

</div>

## What’s in it

Seven projects, each a dotted word in the sentence: [Viora](https://viorastack.vercel.app), [Scriptable iOS Widgets](https://scriptablehub.vercel.app), [CyberEnsō](https://cyberenso.vercel.app), [Bashfolio](https://rushi-bashfolio.netlify.app), [readme-cards](https://rushhiii-cards.vercel.app), [KlyvantaDocs](https://klyvanta-docs.vercel.app) and [Marginalia](https://rushis-confluence.vercel.app). Open all seven and the ending of the sentence changes.

There are three portraits. Your device draws one at random on the first visit and keeps it, so a friend may see a different one. Now and then I pin one for everybody; when the pin runs out, each device goes back to its own.

<div align="center">

| Mirror | Film | Profile, at night |
| :---: | :---: | :---: |
| <img src=".github/assets/portrait-mirror.webp" alt="The page with a portrait in a white T-shirt" width="260"> | <img src=".github/assets/portrait-film-bold.webp" alt="The page with a portrait in a black T-shirt" width="260"> | <img src=".github/assets/portrait-profile.webp" alt="The night page with a portrait in profile" width="260"> |

</div>

## How it works

- **The typesetter** ([`setter.js`](sentence/setter.js)) puts words on lines around whatever is in the way. It finds the largest size that fits the screen, then tries slightly smaller ones for more even lines.
- **The portraits** are cutouts with an outline measured in 72 slices ([`portrait.js`](sentence/portrait.js)), so the words follow the hair and shoulders instead of a box.
- **Two inks.** The page is rose and burgundy, and Night swaps them. It follows your system until you choose.
- **Nothing third party.** Fonts, pictures and scripts are all served from here, under a strict content security policy in [`vercel.json`](vercel.json).

## Run it

There is nothing to install or build. Serve the folder and open <http://localhost:8000>:

```sh
python -m http.server 8000
```

The pin needs Vercel, a private Blob store and a `PORTRAIT_KEY`; without them the portrait is always the random one.

Vercel serves the same files as they are. [`.vercelignore`](.vercelignore) lists what it uploads.

## Structure

| Path | What it holds |
| --- | --- |
| `index.html` | The sentence, the seven projects and the link previews |
| `sentence/` | Styles, scripts, fonts, pictures and portraits |
| `api/`, `key/` | The portrait pin, and the locked page that sets it |
| `links/` | The links page at `/links`, and the locked page that edits it, opened with the same key |
| `sentence/portraits/archive/` | A portrait the site doesn’t use |
| `assets/rushi_tech_resume.pdf` | My resume, linked from the page |
| `assets/`, everything else | Files from the previous site, not uploaded |

## Credits

- [Libre Caslon Condensed](https://fonts.google.com/specimen/Libre+Caslon+Condensed) and [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans), both under the SIL Open Font License. The links page adds [Archivo Black](https://fonts.google.com/specimen/Archivo+Black), under the same licence, and [Tabler Icons](https://tabler.io/icons), under MIT. The licences are next to the files.
- CyberEnsō’s idea comes from [Utsob’s ensō generator](https://enso.utsob.me/), and readme-cards builds on [github-readme-stats](https://github.com/anuraghazra/github-readme-stats).

## Rights and contact

The site, its words and my photos are [all rights reserved](LICENSE). Fixes are welcome as pull requests. You can reach me from the [site](https://rushhiii.vercel.app) or on [LinkedIn](https://www.linkedin.com/in/rushhiii).
