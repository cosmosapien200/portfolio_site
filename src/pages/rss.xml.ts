import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { getPosts } from '../data/content'
import { site } from '../data/site'

export const GET = async (context: APIContext) =>
  rss({
    title: `${site.name}, blog`,
    description: 'Notes on embedded systems, machine learning and things I had to figure out.',
    site: context.site!,
    items: (await getPosts()).map((p) => ({
      title: p.data.title,
      description: p.data.excerpt,
      pubDate: p.data.date,
      link: `/blog/${p.id}`,
    })),
  })
