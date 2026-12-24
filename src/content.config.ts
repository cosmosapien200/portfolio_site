import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { glob } from 'astro/loaders'

const link = z.object({ label: z.string(), url: z.url() })

const projects = defineCollection({
  // One folder per project. The folder name is the URL.
  loader: glob({ pattern: '*/index.md', base: './src/content/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.strictObject({
      title: z.string(),
      tagline: z.string(),
      summary: z.string(),
      category: z.enum(['embedded', 'ai', 'software', 'hardware']),
      status: z.enum(['completed', 'active', 'prototype', 'archived']).optional(),
      date: z.coerce.date().optional(),
      featured: z.number().optional(),
      draft: z.boolean().default(false),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      thumb: image().optional(), // stands in for the cover in lists only
      logo: image().optional(),
      video: z
        .union([
          z.strictObject({ youtube: z.string(), length: z.string().optional() }),
          z.strictObject({ src: z.string().startsWith('/'), length: z.string().optional() }),
        ])
        .optional(),
      demo: z.url().optional(),
      repos: z.array(link).default([]),
      links: z.array(link).default([]),
      metrics: z.array(z.strictObject({ value: z.string(), label: z.string() })).default([]),
      stack: z.array(z.string()).default([]),
      team: z.array(z.string()).default([]),
    }),
})

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog', generateId: ({ entry }) => entry.replace(/\.md$/, '') }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    excerpt: z.string(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
})

export const collections = { projects, blog }
