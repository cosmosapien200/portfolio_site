# cosmosapien.in

Personal site and blog, built with [Astro](https://astro.build). Every page is static HTML.

```bash
bun install
bun run dev       # http://localhost:4321
bun run build     # type check, then build to dist/
bun run preview   # serve the build
bun run bake      # light the exhibition (a few minutes)
```

## Add a project

Create `src/content/projects/<slug>/index.md`. The folder name becomes the URL. Put images in the same folder.

```yaml
---
# Required
title: My Project
tagline: One short line
summary: One or two sentences shown at the top of the page.
category: embedded          # embedded | ai | software | hardware

# Optional. Anything you leave out is not shown.
status: active              # completed | active | prototype | archived
date: 2026-12-01
featured: 2                 # shows on the homepage; 1 is the large one
draft: true                 # visible in dev, left out of the build
cover: ./cover.jpg          # 16:9, at least 1600 px wide
coverAlt: What the picture shows
thumb: ./thumb.png          # used in lists when there is no cover
logo: ./logo.png            # square
video: { youtube: VIDEO_ID, length: '5:00' }
demo: https://example.com
repos:
  - { label: firmware, url: https://github.com/... }
links:
  - { label: Paper, url: https://... }
metrics:
  - { value: 1.65 ms, label: per inference }
stack: [ESP32, C]
team: [Name, Name]
---

The long description, in Markdown.
```

Without a cover, the site draws one from the project's name: each row is a letter as it would look on a serial line.

**Videos:** prefer YouTube for new ones. To self-host, put the file in `public/video/` and use `video: { src: /video/file.mp4 }`. Each one stays in the Git history for good, so keep them small.

**Demos:** a project gets an interactive demo when it has an entry in `src/data/demos.ts`, markup in `src/components/demos/`, a script in `src/scripts/demos/`, and a line for each in `src/components/Demo.astro`. The script loads only when the visitor scrolls near it.

## The exhibition

`/exhibition` is a three.js hall. Each project with a station in the hall has an exhibit there. Every project also gets its page and its entry in the list at `/projects`, with or without a station.

`src/data/hall.ts` is the single source for the floor plan, the 3D room, collisions and lighting. After changing it, run `bun run bake` again.

To add an exhibit:

1. Add a station to `stations` in `src/data/hall.ts`, using the project's folder name as `id`.
2. Write `src/exhibition/exhibits/<id>.ts`. It default-exports a `Build` that returns an `Exhibit` (see `src/exhibition/kit.ts`).
3. Add a line for it to `builders` in `src/exhibition/engine.ts`.
4. Run `bun run bake`. It takes a few minutes and rewrites `src/exhibition/light-day.webp` and `src/exhibition/light-night.webp`.

The two pictures on the homepage, `src/assets/hall-day.jpg` and `src/assets/hall-night.jpg`, are screenshots taken from the `poster` position in `hall.ts`. Retake them if the hall changes.

Links into the hall:

- `/exhibition#<id>` starts at that exhibit.
- `/exhibition#enter` goes straight in past the opening screen.
- `?night` or `?day` on the URL forces the lighting. Without either, it follows the system setting.

**Diagrams:** the "How it fits together" drawings are data in `src/data/diagrams.ts`. A project without one simply leaves the section out.

## Write a post

Create `src/content/blog/<slug>.md`:

```yaml
---
title: "My post"
date: "2026-12-01"
excerpt: "One sentence for the list."
tags: ["ESP32"]
---
```

A missing required field, a misspelled project field or a broken image path fails the build with a message naming the file.

## Everything else

| What | Where |
|---|---|
| Name, intro, links, experience, skills, education | `src/data/site.ts` |
| Exhibition floor plan, 3D room, lighting | `src/data/hall.ts` |
| Colours, type, spacing | `src/styles/global.css` |
| Resume | `public/resume.pdf` |
| Redirects from old URLs | `vercel.json` |

Deploys to Vercel as a static Astro site. No environment variables are needed.
