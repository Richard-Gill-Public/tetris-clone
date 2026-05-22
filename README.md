# Tetris Clone (photo mosaic)

Browser Tetris with a photo revealed on locked cells. Rust (Axum) serves static assets.

## Local play

```bash
cargo run
```

Open http://127.0.0.1:3000 — landing at `/`, game at `/game.html`.

## Mosaic image

Replace `static/mosaic.png` with your own image (landscape works best). Commit and redeploy.

## Deploy on Render

Connect this repo to a new Render Web Service. Settings are in `render.yaml`:

- Build: `cargo build --release`
- Start: `./target/release/tetris-server`
- `PORT` is set automatically by Render
