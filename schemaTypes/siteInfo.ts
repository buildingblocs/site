import {defineType, defineField} from 'sanity'
import {linkFields} from '../components/link'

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
      title: 'Footer',
      name: 'footer',
      type: 'object',
      fields: [
        // {
        //   name: 'main',
        //   type: 'array',
        //   title: 'Main Links',
        //   of: [
        //     {
        //       type: 'object',
        //       fields: [
        //         {
        //           type: 'string',
        //           name: 'title',
        //         },
        //         ...linkFields,
        //       ],
        //     },
        //   ],
        // },
        // {
        //   name: 'section',
        //   type: 'array',
        //   title: 'Sections',
        //   of: [
        //     {
        //       type: 'object',
        //       fields: [
        //         {
        //           type: 'string',
        //           name: 'title',
        //         },
        //         {
        //           type: 'array',
        //           name: 'links',
        //           of: [
        //             {
        //               type: 'object',
        //               fields: [
        //                 {
        //                   type: 'string',
        //                   name: 'title',
        //                 },
        //                 ...linkFields,
        //               ],
        //             },
        //           ],
        //         },
        //       ],
        //     },
        //   ],
        // },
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
        {
          type: 'object',
          name: 'navItem',
          title: 'Nav Item',
          fields: [
            {
              type: 'boolean',
              name: 'isPageURL',
              title: 'Use URL',
              description: 'Use this if the page has not yet been migrated to Pages folder',
              initialValue: false,
            },
            {
              name: 'pageRef',
              title: 'Page',
              type: 'reference',
              to: [{ type: 'page' }],
              hidden: ({ parent }) => Boolean(parent?.isPageURL),
              validation: (Rule) =>
                Rule.custom((value, context) => {
                  const parent = context.parent as { isPageURL?: boolean } | undefined

                  if (parent?.isPageURL) return true
                  if (!value) return 'Required'

                  return true
                }),
            },
            {
              name: 'pageURL',
              title: 'Link to Page',
              type: 'url',
              hidden: ({ parent }) => !Boolean(parent?.isPageURL),
              validation: (Rule) =>
                Rule.custom((value, context) => {
                  const parent = context.parent as { isPageURL?: boolean } | undefined

                  if (!parent?.isPageURL) return true
                  if (!value) return 'Required'

                  return true
                }),
            },
            {
              name: 'title',
              type: 'string',
              description: '(Optional) Set a custom title for this navbar item',
            },
          ],

          preview: {
            select: {
              customTitle: 'title',
              pageTitle: 'pageRef.title',
              pageURL: 'pageURL',
              isPageURL: 'isPageURL',
            },
            prepare({ customTitle, pageTitle, pageURL, isPageURL }) {
              return {
                title:
                  customTitle ||
                  pageTitle ||
                  pageURL ||
                  'Untitled nav item',

                subtitle: isPageURL
                  ? 'Manual URL'
                  : 'Page reference',
              }
            },
          },
        }
      ],
    }),
  ],
})
