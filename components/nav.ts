import {defineArrayMember, defineField} from 'sanity'
import {createLinkFields} from './link'

type Link = {label?: string; isInternal?: boolean; externalLink?: string; internalLink?: unknown}
type Dropdown = {fill?: string; seeAllLabel?: string} | undefined

const hasTarget = (link: Link | undefined) =>
  Boolean(link?.isInternal ? link.internalLink : link?.externalLink)

const isFilled = (fill?: string) => fill === 'pages' || fill === 'events'

const navLink = defineArrayMember({
  name: 'navLink',
  title: 'Link',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    ...createLinkFields(),
  ],
  preview: {
    select: {title: 'label'},
    prepare: ({title}: {title?: string}) => ({title, subtitle: 'Link'}),
  },
})

const navDropdown = defineArrayMember({
  name: 'navDropdown',
  title: 'Dropdown',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'fill',
      title: 'Fill from',
      description: 'Entries added to this dropdown automatically.',
      type: 'string',
      options: {
        list: [
          {title: 'Nothing', value: 'none'},
          {title: 'Sub-pages of a page', value: 'pages'},
          {title: 'Events', value: 'events'},
        ],
        layout: 'radio',
      },
      initialValue: 'none',
    }),
    defineField({
      name: 'parentPage',
      title: 'Parent page',
      description: 'The pages directly inside this one are listed, in their "Sidebar order".',
      type: 'reference',
      to: [{type: 'page'}],
      hidden: ({parent}) => parent?.fill !== 'pages',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as Dropdown
          return parent?.fill === 'pages' && !value ? 'Pick a page' : true
        }),
    }),
    defineField({
      name: 'extraLinks',
      title: 'Extra links',
      description: 'Listed as ordinary entries, after any automatic ones.',
      type: 'array',
      of: [navLink],
    }),
    defineField({
      name: 'moreLink',
      title: 'More link',
      description: 'Optional. Shown in its own section with an arrow, for example "Past Events".',
      type: 'object',
      // nothing inside is required on its own: Studio can create this object empty
      fields: [
        defineField({name: 'label', title: 'Label', type: 'string'}),
        ...createLinkFields({required: false}),
      ],
      validation: (Rule) =>
        Rule.custom((value) => {
          const link = value as Link | undefined
          if (!link?.label && !link?.externalLink && !link?.internalLink) return true
          if (!link.label) return 'Enter a label'
          return hasTarget(link) ? true : 'Enter a link'
        }),
    }),
    defineField({
      name: 'seeAllLabel',
      title: '"See all" label',
      description:
        'Optional bottom link, for example "Pages in Events". With an automatic fill it leads to the parent page or the events list.',
      type: 'string',
    }),
    defineField({
      name: 'seeAllLink',
      title: '"See all" link',
      type: 'object',
      fields: createLinkFields({required: false}),
      hidden: ({parent}) => isFilled(parent?.fill),
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as Dropdown
          if (isFilled(parent?.fill) || !parent?.seeAllLabel) return true
          return hasTarget(value as Link | undefined) ? true : 'Enter a link'
        }),
    }),
    defineField({
      name: 'emptyState',
      title: 'When there is nothing to list',
      type: 'object',
      hidden: ({parent}) => !isFilled(parent?.fill),
      fields: [
        defineField({name: 'message', title: 'Message', type: 'string'}),
        defineField({name: 'description', title: 'Description', type: 'string'}),
        ...createLinkFields({required: false}),
      ],
    }),
  ],
  preview: {
    select: {title: 'label', fill: 'fill', parent: 'parentPage.title'},
    prepare({title, fill, parent}: {title?: string; fill?: string; parent?: string}) {
      const source =
        fill === 'pages' ? `sub-pages of ${parent ?? '?'}` : fill === 'events' ? 'events' : ''
      return {title, subtitle: source ? `Dropdown: ${source}` : 'Dropdown'}
    },
  },
})

export const navItemsField = defineField({
  name: 'items',
  title: 'Menu',
  type: 'array',
  of: [navLink, navDropdown],
})
