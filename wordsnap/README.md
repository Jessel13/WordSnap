# WordSnap 📖

Kindle-style word lookup for physical books. Snap a page, tap any word, get the definition instantly — no typing required.

## How it works

1. **Snap** a page from your physical book using your phone camera
2. **Wait** ~2–5 seconds while on-device OCR reads the text
3. **Tap** any word directly on the photo
4. **Read** the definition in the card that slides up

## Tech stack

| Layer | Technology |
|---|---|
| OCR | [Tesseract.js](https://github.com/naptha/tesseract.js) (on-device, WebAssembly) |
| Dictionary | [Free Dictionary API](https://dictionaryapi.dev) |
| Camera | Browser `getUserMedia` API |
| Fonts | Lora + DM Sans (Google Fonts) |

## Privacy

- Photo is **never saved** to your device — lives in memory only
- OCR runs **fully on-device** — no image is sent to any server
- Dictionary lookups are the only network requests made

## Project structure

```
wordsnap/
├── index.html       # App shell & markup
├── css/
│   └── style.css    # All styles
├── js/
│   └── app.js       # Camera, OCR, overlay & dictionary logic
└── README.md
```

## Deploying to GitHub Pages

1. Push this repo to GitHub
2. Go to **Settings → Pages**
3. Set source to `main` branch, `/ (root)`
4. Your app will be live at `https://<username>.github.io/<repo-name>`

## Running locally

Just open `index.html` in a browser. Camera access requires either:
- `localhost` (any local server), or
- HTTPS (required for `getUserMedia` on real devices)

Quick local server:
```bash
npx serve .
# or
python3 -m http.server 8080
```

## Roadmap / Future updates

- [ ] Vocabulary journal — save looked-up words per book
- [ ] Multiple dictionary sources
- [ ] Offline dictionary support
- [ ] Dark mode
- [ ] Pinch-to-zoom on captured photo
