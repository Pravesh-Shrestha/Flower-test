# Flower

Procedural ASCII/terminal-styled 3D lily bouquet and morpho butterfly animation rendered with `pygame-ce` and `numpy`.

## Run Locally

```bash
pip install -r requirements.txt
python flower.py
```

### Controls
- `Space`: Pause / resume
- `R`: Restart animation
- `S` / `Shift+S`: Export lossless or social MP4 (requires `imageio[ffmpeg]`)
- `Esc`: Quit

## Web Build (pygbag)

```bash
pip install pygbag
python -m pygbag --ume_block 0 --width 486 --height 864 --title "Flower" main.py
```

GitHub Actions automatically builds and deploys the WebAssembly bundle to GitHub Pages on every push to `main`.
