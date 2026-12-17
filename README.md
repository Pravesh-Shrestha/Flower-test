# Flower

An interactive 3D bouquet studio that runs in the browser (WebGL2): 18 flower species in several colours,
ready-made bouquets, wrapping paper and ribbon choices, butterflies, falling petals, a card message,
share links and picture export. The original `pygame` animation lives in `flower.py`.

## Host on GitHub Pages

The site is plain static files at the repository root, with no build step.

1. Push to `main`.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.

The site appears at `https://<user>.github.io/<repository>/` after a minute or two.

## Preview locally

ES modules do not load from `file://`, so serve the folder:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

### Web controls
- Drag to rotate, scroll or pinch to zoom
- Click a bloom to replace it with the selected flower
- `Space`: pause / play, `R`: replay, `C`: auto spin, `F`: fullscreen

## Desktop animation

```bash
pip install -r requirements.txt
python flower.py
```

`Space` pauses, `R` restarts, `S` / `Shift+S` exports MP4 (needs `imageio[ffmpeg]`), `Esc` quits.
