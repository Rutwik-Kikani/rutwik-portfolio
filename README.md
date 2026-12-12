# Rutwik Kikani: portfolio

My personal site. I have fun building. More fun when it works.

**Live: [rutwik-kikani.netlify.app](https://rutwik-kikani.netlify.app)**

[![Opening screen of the site](docs/desktop-hero.jpg)](https://rutwik-kikani.netlify.app)

## A look inside

| Why I build | What I do |
|---|---|
| ![Why I build section](docs/desktop-why.jpg) | ![What I do section](docs/desktop-what.jpg) |
| **Selected work** | **Contact** |
| ![Selected work section](docs/desktop-work.jpg) | ![Contact section](docs/desktop-contact.jpg) |

### On a phone

<img src="docs/phone-hero.jpg" alt="Opening screen on a phone" width="260"> <img src="docs/phone-why.jpg" alt="Why I build section on a phone" width="260">

## Built with

- HTML, CSS and vanilla JavaScript: no framework, no build step
- [GSAP](https://gsap.com) and ScrollTrigger for animation, [Lenis](https://lenis.darkroom.engineering) for smooth scrolling
- Background clips generated with Higgsfield (Seedance 2.5)
- Hosted on Netlify, which redeploys on every push to `main`

## Good to know

- Each video loads only when its section is near. Phones get lighter versions.
- With "reduce motion" turned on, visitors see a still picture instead of video.
- Project pictures are stylised renders with made-up numbers, not real client data.

## Run it locally

```
python -m http.server 5173
```

Then open http://localhost:5173.

## Files

| Path | What it is |
|---|---|
| `index.html` | All the content |
| `style.css` | Design, colours and layout |
| `script.js` | Animation, video playback and interactions |
| `assets/` | Videos, images, icons and résumé |
| `docs/` | Screenshots for this README |
