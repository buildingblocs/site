import {defineLocations} from 'sanity/presentation'
import type {PresentationPluginOptions} from 'sanity/presentation'
import {pagePath} from './pagePath'

const trim = (s?: string | null) => (s ?? '').replace(/^\/+|\/+$/g, '')

// a page can sit inside an event, whose pages live under /events/
const segment = (slug?: string, type?: string) =>
  type === 'event' && trim(slug) ? `events/${trim(slug)}` : slug

export const resolve: PresentationPluginOptions['resolve'] = {
  mainDocuments: [
    {
      route: '/events/:slug',
      filter: `_type == "event" && slug.current in [$slug, "/" + $slug, $slug + "/", "/" + $slug + "/"]`,
    },
  ],
  locations: {
    event: defineLocations({
      select: {title: 'name', slug: 'slug.current'},
      resolve: (doc) => {
        const slug = trim(doc?.slug)
        return slug
          ? {locations: [{title: doc?.title || 'Untitled', href: `/events/${slug}`}]}
          : null
      },
    }),
    page: defineLocations({
      select: {
        title: 'title',
        slug: 'slug.current',
        p1: 'parent.slug.current',
        p2: 'parent.parent.slug.current',
        p3: 'parent.parent.parent.slug.current',
        p4: 'parent.parent.parent.parent.slug.current',
        t1: 'parent._type',
        t2: 'parent.parent._type',
        t3: 'parent.parent.parent._type',
        t4: 'parent.parent.parent.parent._type',
      },
      resolve: (doc) => {
        if (!doc) return null
        return {
          locations: [
            {
              title: doc.title || 'Untitled',
              href: pagePath([
                doc.slug,
                segment(doc.p1, doc.t1),
                segment(doc.p2, doc.t2),
                segment(doc.p3, doc.t3),
                segment(doc.p4, doc.t4),
              ]),
            },
          ],
        }
      },
    }),
    siteInfo: defineLocations({
      locations: [{title: 'Every page', href: '/'}],
    }),
  },
}
