# Cellfie

A browser photobooth by **@tipandtale**, directed by eight unruly monkey pose references.

## What it does

- Randomly shuffles all eight pose references for every new session
- Uses a unique pose for each shot with no repeats inside a strip
- Offers two-photo and four-photo booking strips
- Applies five gritty booking-camera grades with baked-in grain
- Exports a clean booking strip as PNG
- Exports a square Alcatraz cellblock mugshot scene as JPG
- Bakes the @tipandtale credit directly into every exported image
- Supports camera capture, image upload, download, sharing and printing
- Processes photographs locally in the browser

## Run locally

```bash
npm install
npm run dev
```

Open the local address shown in the terminal and allow camera access.

## Production build

```bash
npm run build
```

The finished private deployment is created in `dist/`.

## Deploy without publishing the code

1. Run `npm run build`.
2. Open Netlify and choose **Add new project → Deploy manually**.
3. Drag the `dist` folder into Netlify Drop.

Only the compiled website is uploaded. The editable source does not need to be
placed in a public GitHub repository.
