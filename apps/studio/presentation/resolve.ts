import {defineLocations} from 'sanity/presentation'
import type {PresentationPluginOptions} from 'sanity/presentation'
import {pagePath} from './pagePath'

const trim = (s?: string | null) => (s ?? '').replace(/^\/+|\/+$/g, '')

export const resolve: PresentationPluginOptions['resolve'] = {
  mainDocuments: [
    {
      route: '/events/:slug',
      filter: `_type == "event" && slug.current in [$slug, "/" + $slug, $slug + "/", "/" + $slug + "/"]`,
    },
  ],
  locations: {
    event: defineLocations({
      select: {title: 'title', slug: 'slug.current'},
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
      },
      resolve: (doc) => {
        if (!doc) return null
        return {
          locations: [
            {
              title: doc.title || 'Untitled',
              href: pagePath([doc.slug, doc.p1, doc.p2, doc.p3, doc.p4]),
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
