import {defineType, defineField} from 'sanity'
import {linkFields} from '../components/link'
import {shareImageField} from '../components/shareImage'
import {navItemsField} from '../components/nav'

export const siteInfoType = defineType({
  name: 'siteInfo',
  title: 'Site Information',
  type: 'document',
  options: {
    singleton: true, // Identify this document as a singleton
  },
  fields: [
    defineField({
      name: 'name',
      title: 'Page Name',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      ...shareImageField,
      name: 'defaultShareImage',
      title: 'Default Share Image',
      description:
        'Used when a page or event has no share image of its own. Use a wide image (1200 x 630 works best).',
    }),
    defineField({
      title: 'Footer',
      name: 'footer',
      type: 'object',
      fields: [
        {
          name: 'social',
          type: 'array',
          title: 'Social Media',
          of: [
            {
              type: 'object',
              fields: [
                {
                  type: 'string',
                  name: 'title',
                },
                {
                  type: 'url',
                  name: 'link',
                },
                {
                  name: 'icon',
                  type: 'image',
                },
              ],
            },
          ],
        },
      ],
    }),
    defineField({
      title: 'Navigation Bar',
      name: 'nav',
      type: 'object',
      fields: [
        {
          type: 'object',
          name: 'featured',
          title: 'Featured Link',
          fields: [
            {
              type: 'boolean',
              name: 'showFeatured',
              title: 'Show Featured Link',
            },
            {
              type: 'string',
              name: 'message',
              title: 'Message',
            },
            {
              type: 'string',
              name: 'smallMessage',
              title: 'Message for smaller screens',
            },
            ...linkFields,
          ],
        },
        {
          type: 'object',
          name: 'banner',
          title: 'Banner',
          fields: [
            {
              type: 'boolean',
              name: 'showBanner',
              title: 'Show Banner',
            },
            {
              type: 'string',
              name: 'message',
              title: 'Message',
            },
            {
              name: 'type',
              title: 'Banner Type',
              type: 'string',
              options: {
                list: [
                  {title: 'Informative', value: 'info'},
                  {title: 'Alert', value: 'alert'},
                  {title: 'Warning', value: 'warn'},
                ],
                layout: 'radio',
              },
            },
          ],
        },
        navItemsField,
      ],
    }),
  ],
})
