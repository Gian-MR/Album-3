# Keepsake

A local scrapbook editor and a gift website for one couple. The book opens on the first memories. A recipient can turn pages, browse a filtered gallery and open photos or videos without signing in.

## Run locally

Use Node.js 22.12+ or 24 with npm. From this repository run

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The first visit shows a fictional sample album. Select **Edit album**, then **Start fresh** to create your own, or replace the example prints in place.

For a phone on a trusted local network, run `npm run dev -- --host` and open the network address Vite prints. The phone and laptop will each have their own draft.

## Create a gift

1. Open **Cover**. Set your title, dedication, material, color, trim and ribbon. Clear the dedication to skip the introduction. Select the lettering on the cover to style it.
2. Choose **New page** or the plus beside **Pages**. Begin with an empty sheet, a print layout or a collage. Change the layout later from **Layouts**. Applying Blank to an existing page asks before clearing it.
3. Select **Media**, tap an empty frame or drop files on the page. Drops onto existing prints replace them. Batch imports fill available frames and add more pages as needed. Photos can go on the cover. Add playable videos inside the book.
4. Drag a layer to position it. The corner handle scales, the side handles resize, and the circular handle rotates. Use the sidebar for precise dimensions and layer order. On phones, select an item and use **Edit**. On a keyboard, arrows nudge the selection, Shift increases the step and Delete removes it. Undo and redo stay available in the current session.
5. Set page names, places, dates, people and notes. Individual photos and videos inherit the page’s place, date and people until you supply their own. Search by memory name, notes or handwritten text. Select **Both** in the gallery to find photos and videos of the couple together. Choose **Flowers** to customize an arrangement for the current page.
6. Select **Preview** to view the current page in 3D. Use the book icon in the reader to return to the cover. Select **Back to editor** to continue working.

## Read the album

Pull the ribbon or select **Open album**. Swipe or use the arrow buttons or arrow keys to turn pages. Tap a print to enlarge it. Pinch, scroll or use the zoom controls, then drag to pan. Select Rotate and drag to tilt the book. Reset returns it to reading distance. Select the page number to read the page details and access a list of its prints. The **Memories** gallery filters by date range, location, person, media type and search text. Choose a result to return to the matching print.

A wide screen shows a spread. A phone in portrait shows one page. Reduced motion skips the entrance and turning animations. A 2D reader is available without WebGL 2. Videos start muted. Tap the speaker icon in the video controls to hear the audio.

Tap **Keepsake** once to return to the cover, twice for animal visitors, or three times for **Our Garden**. The pressed sunflower and the invitation at the end of the book also open the garden. A full day and night lasts 12 minutes. In the garden, tap an animal, tap the grass to call nearby pets over, or brush through the flowers. Each single tap on **Keepsake** cycles the music from Golden Hour to Honeylight to off. The garden starts silent. Select **Back to album**, triple-tap again or press Escape to return to the same album view. The garden is still with reduced motion or without WebGL 2.

## Share a read-only website

1. In the editor, select **Export site → Prepare website → Download website**.
2. Unzip the archive and upload its contents to a separate private GitHub repository. Put `index.html`, `vercel.json`, `album.json`, `assets/` and `media/` (when present) at the repository root.
3. Import the published album repository from Vercel’s **New Project** screen. Set **Root Directory** to `./` and **Application Preset** to **Other**. Leave the Build Command blank and use `.` as the Output Directory if prompted. Choose **Deploy** and share the production URL.
4. To update the album, export again and replace the hosted repository’s files, including removing obsolete media. Vercel builds from the connected branch.

The editor shows the total size of the extracted files. The [100 MB Vercel Hobby limit](https://vercel.com/docs/limits#static-file-uploads) applies to CLI source uploads. For the GitHub workflow, [GitHub’s browser uploader](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) limits each file to 25 MiB. Use GitHub Desktop for larger files up to GitHub’s regular Git limit of 100 MiB per file.

To check an unzipped copy before publishing, run `python3 -m http.server 8080 --bind 127.0.0.1` in the folder containing `index.html`, then open [localhost:8080](http://localhost:8080). Opening the HTML directly from disk will not load the site’s modules and data.

**Privacy and storage.** Anyone with the public URL can retrieve the album, notes, original media and embedded metadata. There is no authentication. Export only what you want to share. Do not publish the editor build as the gift. Exporting creates a read-only snapshot, with no import or cloud sync. The editable draft lives in IndexedDB for the exact browser profile, device and origin. Changing ports, clearing site data or using private browsing can make it unavailable. Keep original files elsewhere and wait for saving to finish before closing the tab.

If the browser cannot open an original, the reader shows its preview and offers a download. Media playback depends on each browser’s codecs. JPEG, PNG and MP4 with H.264 are practical choices across devices. The archive is built in the browser, so available memory and storage can limit large video collections. The standard ZIP writer has a size guard below 4 GiB.

## Development

- `npm run typecheck` checks all code and tests.
- `npm test` checks layout preservation, metadata filters, selection, publication, multi-file insertion and the flower buffers.
- `npx playwright install chromium webkit` installs the browser test runners. `npm run test:e2e` builds the app, starts a dedicated loopback preview and exercises the editor and reader. The export test records a short test video and serves the ZIP on another origin.
- `npm run build` produces the authoring app in `dist/`. The reader is built independently from `reader.html` into `public/reader/` before development and production builds. Run `npm run reader` after changing reader code during development to refresh the export bundle.

The shared painter in `src/album` renders the same coordinates to the editing canvas and the 3D leaves. `src/scene` contains the Three.js book, simulated ribbon, fold animation and textured bedding. The phone and desktop readers share `src/viewer`. Draft persistence and ZIP creation are isolated in `src/editor`.

The flower generators and bloom shader are adapted from [Gian-MR/Flowers at a3378d9](https://github.com/Gian-MR/Flowers/blob/a3378d996cc49e457eef211b56889bb72c68741c/index.html). They run in a worker and use sampled point and line buffers. [Asset notes](docs/asset-prompts.md) describe the locally bundled example prints, paper, fabric and pressed plants.

### Publish directly to the existing Vercel album

On macOS, open Keepsake at `http://localhost:5173` with `npm run dev`. Sign in to the
Vercel CLI once with `npx vercel login` if needed. In the editor, open **Export site** and
select **Publish to Vercel**. It updates `https://keepsake-album.vercel.app` under
`gian-miranda-s-projects`, using your local Vercel credentials.

Publishing resizes still images, converts supported video to 720p MP4, and reuses
conversions stored in the ignored `.vercel-media-cache/` folder. The editable
draft stays intact. The local helper accepts exports up to 512 MB and checks that
the optimized deployment fits the 100 MB Vercel Hobby limit before uploading.

### Garden performance

With the development server running, use `node scripts/garden-benchmark.mjs /tmp/keepsake-benchmark` to capture matched resting screenshots and animated WebGL measurements. Set `URL` if the server is on a different port. Compare two output directories on the same machine. The phone profile uses a narrow WebKit viewport and 2× display scaling. Chromium uses software rendering in this headless configuration.

Each run warms up for 5.5 seconds and records six seconds of draw calls, submitted vertices (including repeated indices and instances), frame cadence and drawing buffer width. The default garden targets 30 FPS. The album uses its own resolution and cadence. These measurements describe rendering workload, not power consumption.
