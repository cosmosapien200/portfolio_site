# cosmosapien.in

Personal site and blog, built with [Astro](https://astro.build). Every page is static HTML.

```bash
bun install
bun run dev       # http://localhost:4321
bun run build     # type check, then build to dist/
bun run preview   # serve the build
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
| Colours, type, spacing | `src/styles/global.css` |
| Resume | `public/resume.pdf` |
| Redirects from old URLs | `vercel.json` |

Deploys to Vercel as a static Astro site. No environment variables are needed.
