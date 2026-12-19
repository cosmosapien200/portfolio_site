import { getCollection, type CollectionEntry } from 'astro:content'

export type Project = CollectionEntry<'projects'>
const visible = ({ data }: { data: { draft: boolean } }) => import.meta.env.DEV || !data.draft

// Highlighted projects first, then newest, then undated.
export const getProjects = async () =>
  (await getCollection('projects', visible)).sort(
    (a, b) =>
      (a.data.featured ?? Infinity) - (b.data.featured ?? Infinity) ||
      (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0) ||
      a.data.title.localeCompare(b.data.title),
  )

export const getPosts = async () =>
  (await getCollection('blog', visible)).sort((a, b) => b.data.date.getTime() - a.data.date.getTime())

export const categories = { embedded: 'Embedded', ai: 'AI', software: 'Software', hardware: 'Hardware' } as const
export const statuses = { completed: 'Completed', active: 'In development', prototype: 'Prototype', archived: 'Archived' } as const

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
