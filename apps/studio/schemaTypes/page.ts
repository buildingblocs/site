import {defineType, defineField} from 'sanity'
import {customBlock} from '../components/block'
import {shareImageField} from '../components/shareImage'

const reservedSlugs = [
  'events',
  'past-years',
  '2017',
  '2018',
  '2019',
  '2020',
  '2021',
  '2022',
  '2023',
  '2024',
]

export const pageType = defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  preview: {
    select: {
      title: 'title',
      parent: 'parent.title',
      grandparent: 'parent.parent.title',
    },
    // "About Us / Team", so editors can see where the page lives
    prepare({title, parent, grandparent}: {title?: string; parent?: string; grandparent?: string}) {
      return {
        title,
        subtitle: [grandparent, parent].filter(Boolean).join(' / ') || undefined,
      }
    },
  },
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'desc',
      title: 'Description',
      description: 'Also used as the preview text when the page is shared and in search results.',
      type: 'text',
    }),
    defineField({
      name: 'showList',
      title: 'Show List of Pages',
      description: 'Show list of pages in the directory rather than custom content. Note that this will replace the content field.',
      type: 'boolean',
    }),
    defineField({
      name: 'docsMode',
      title: 'Documentation section',
      description:
        'Tick this on the top page of a section (for example "December Conference"). It and every page inside it get a documentation layout: a sidebar listing the whole section, and Previous / Next links.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'sidebarOrder',
      title: 'Sidebar order',
      description:
        'Position among the pages in the same directory, in the sidebar, in directory lists and in navbar dropdowns: 1 comes first. Pages without a number come last, in their usual order.',
      type: 'number',
      validation: (Rule) => Rule.integer().min(0),
    }),
    defineField({
        name: 'parent',
        title: 'Directory',
        type: 'reference',
        to: [
            { type: 'page' }
        ],
    }),
    defineField({
      title: 'Slug',
      name: 'slug',
      type: 'slug',
      options: {
        source: 'title',
        maxLength: 200, // will be ignored if slugify is set
        slugify: (input) => input.toLowerCase().replace(/\s+/g, '-').slice(0, 200),
      },
      validation: (Rule) =>
        Rule.required().custom(async (slug, context) => {
          const current = slug?.current ?? ''
          const trimmed = current.replace(/^\/+|\/+$/g, '')

          // "/" on its own is the home page; anything else is a single segment,
          // because the parent directory already supplies the rest of the path
          if (current !== '/' && trimmed.includes('/')) {
            return 'A slug is one word, without "/". Use the Directory field to put the page inside another.'
          }

          const parentRef = (context.document?.parent as {_ref?: string} | undefined)?._ref

          // pages inside a directory get a prefixed URL, so they can't clash with built-in routes
          if (!parentRef && reservedSlugs.includes(trimmed.toLowerCase())) {
            return `"${trimmed}" is already used by the site. Pick another slug or a Directory.`
          }

          // two pages in the same place can't share a URL
          const id = (context.document?._id ?? '').replace(/^drafts\./, '')
          const siblings = await context
            .getClient({apiVersion: '2024-01-01'})
            .fetch<Array<{title?: string; slug?: string}>>(
              `*[_type == "page" && !(_id in [$id, "drafts." + $id]) && ((defined($parent) && parent._ref == $parent) || (!defined($parent) && !defined(parent)))]{title, "slug": slug.current}`,
              {id, parent: parentRef ?? null},
            )
          const clash = siblings.find(
            (page) => (page.slug ?? '').replace(/^\/+|\/+$/g, '').toLowerCase() === trimmed.toLowerCase(),
          )
          if (clash) {
            return `"${clash.title ?? trimmed}" already uses this slug in the same place.`
          }
          return true
        }),
    }),
    defineField({
      name: 'useImageHero',
      title: 'Hero with Background Image',
      type: 'boolean',
    }),
    defineField({
      name: 'imageHero',
      title: 'Images for Hero',
      type: 'array',
      of: [{type: 'image'}],
      hidden: ({document}) => !document?.useImageHero,
    }),
    shareImageField,
    customBlock,
  ],
})
