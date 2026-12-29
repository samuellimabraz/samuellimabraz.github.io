# samuellimabraz.github.io

My personal site, with the projects I built, the drone competitions I took part in and a small neural network playground. It is published at [samuellimabraz.github.io](https://samuellimabraz.github.io/).

It is a static site made with [Astro](https://astro.build) and TypeScript. The pages are plain HTML and CSS, and the scripts of the interactive parts are only downloaded when they are close to the screen.

## Run it

You need Node 24.

```bash
npm install
npm run dev                          # work on it at http://localhost:4321
npm run build                        # the finished site goes to dist/
npm run preview -- --host            # open the finished site, also from a phone on the same Wi-Fi
```

The first build makes every size of every picture and takes a few minutes. The next ones take seconds.

## Add a project

1. Create `src/content/projects/<name>.mdx`. The name becomes the address, `/projects/<name>/`. The easiest way is to copy one that is similar.
2. Put its pictures in `src/media/photos/`, as large as you have them. The build makes the smaller sizes.
3. If it has video, follow the next section.

The top of the file has the title, the summary, the numbers and the links, and `src/content.config.ts` explains each field. The text below it is Markdown, and it can use these pieces:

| Piece | What it does |
|---|---|
| `<Photo name="..." caption="..." />` | A picture. Add `fit` for plots, screens and drawings, which stay whole on a white background, and `zoom` for a large diagram that should open in full size |
| `<Clip id="..." caption="..." />` | A video |
| `<Drawing name="..." caption="..." />` | An SVG from `src/media/drawings/` |
| `<Row>` | Puts pictures and clips side by side |
| `<Side>` | Text on the left, and on the right the picture or clip marked with `slot="media"` |
| `<Diagram name="..." />` | Boxes and arrows, or a drawing with steps, from `src/components/diagrams/` |
| `<Table caption="...">` | A Markdown table with a title |
| `<Try name="..." />` | An interactive piece or a chart from `src/components/widgets/` |

A competition is a page with the field `competition`, and it also appears on the timeline. Software registered at INPI goes in the field `registrations` of its competition. A project with the field `featured` gets a larger card. The build stops with a clear message if a field, a picture or a clip is missing.

## Add or replace a video

The original recordings are not in this repository. They stay in a folder beside it, `../portfolio-media/clips/`, or in the one set in `PORTFOLIO_MEDIA`.

1. Save the recording there with the name of the clip, for example `imav24-landing.mp4`. To replace a clip with a better recording, use the same name.
2. For a new clip, add a line to `media/clips.json` with the seconds to keep. The other options are explained in `scripts/media.mjs`.
3. Run `npm run media`. It only works on what changed.

The command needs `ffmpeg`. It makes each clip in the sizes the site uses and a sharp still, removes the location and other hidden data, and never enlarges a recording.

## The horse

The horse that runs across the page when someone presses H is drawn by `scripts/horse.mjs`, one picture for each of the ten steps of the gallop. `npm run horse` writes them again to `src/media/rider/`, and the phrases are in `src/scripts/gallop.ts`.

## Test it

```bash
npm run check                        # types, lint and unit tests
npx playwright install               # only once, downloads the test browsers
npm run test:e2e                     # after a build, in three browsers and three screen sizes
npm run lighthouse                   # after a build, on a phone and on a computer
```

On Linux, WebKit also needs some system libraries, which `sudo npx playwright install-deps webkit` installs.

## Where things are

- `src/content/projects/` has the text of every project and competition
- `src/data/` has the other texts, such as experience, education and publications
- `src/components/` and `src/styles/` have the parts of the pages and their styles
- `src/scripts/` has what runs in the browser
- `src/lib/nn/` is the neural network library, with no dependencies, and `src/lib/playground/` is the playground that uses it
- `src/lib/aruco/` finds the angle of a marker from its corners
- `public/` is published as it is, with the resume, the certificates and the finished clips

The branches and the deploy are explained in [GIT_WORKFLOW.md](GIT_WORKFLOW.md).

## License

This project is licensed under the MIT License.
