import {defineType, defineField} from 'sanity'
import {customBlock} from '../components/block'
import {shareImageField} from '../components/shareImage'

// URLs every event already has under /events/<slug>/
const reservedEventSlugs = ['directions', 'links']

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
      // events have a name instead of a title
      parentTitle: 'parent.title',
      parentName: 'parent.name',
      grandparentTitle: 'parent.parent.title',
      grandparentName: 'parent.parent.name',
    },
    // "About Us / Team", so editors can see where the page lives
    prepare({title, parentTitle, parentName, grandparentTitle, grandparentName}: Record<string, string | undefined>) {
      const path = [grandparentTitle ?? grandparentName, parentTitle ?? parentName]
      return {
        title,
        subtitle: path.filter(Boolean).join(' / ') || undefined,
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
        description: 'The page or event this page sits inside. Its URL starts with theirs.',
        type: 'reference',
        to: [
            { type: 'page' },
            { type: 'event' }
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

          const client = context.getClient({apiVersion: '2024-01-01'})

          if (parentRef && reservedEventSlugs.includes(trimmed.toLowerCase())) {
            const parentType = await client.fetch<string | null>(`*[_id == $parent][0]._type`, {
              parent: parentRef,
            })
            if (parentType === 'event') {
              return `Every event already has a "${trimmed}" page. Pick another slug.`
            }
          }

          // two pages in the same place can't share a URL
          const id = (context.document?._id ?? '').replace(/^drafts\./, '')
          const siblings = await client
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
    defineField({
      name: 'contentWidth',
      title: 'Content width',
      description:
        'How wide the content below can get on large screens. Phones always use the full screen. Pages in a documentation section keep the documentation layout.',
      type: 'string',
      options: {
        list: [
          {title: 'Narrow (768px), for reading', value: 'narrow'},
          {title: 'Default (1152px)', value: 'default'},
          {title: 'Wide (1400px)', value: 'wide'},
          {title: 'Full width', value: 'full'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 'default',
      hidden: ({document}) => Boolean(document?.showList || document?.docsMode),
    }),
    customBlock,
  ],
})
