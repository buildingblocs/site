import { defineField } from 'sanity'

// Where a link can point inside the site. Editors pick the document, so they never
// have to type (or keep track of) a slug. The site works out the URL at build time.
export const internalTargets = [{ type: 'page' }, { type: 'event' }]

type Parent = { isInternal?: boolean; externalLink?: string; internalLink?: unknown } | undefined

// Spread into an object's `fields`. Pass `required: false` where the link is optional
// (e.g. behind a "show" toggle).
export const createLinkFields = ({ required = true }: { required?: boolean } = {}) => [
    defineField({
        name: 'isInternal',
        title: 'Link to a page on this site',
        type: 'boolean',
        initialValue: false,
    }),
    defineField({
        name: 'externalLink',
        title: 'External Link',
        type: 'url',
        description: 'Shown with an icon so visitors know they are leaving the site.',
        hidden: ({ parent }) => Boolean(parent?.isInternal),
        validation: (Rule) =>
            Rule.uri({ scheme: ['http', 'https', 'mailto', 'tel'] }).custom((value, context) => {
                const parent = context.parent as Parent
                if (required && !parent?.isInternal && !value) return 'Enter a link'
                return true
            }),
    }),
    defineField({
        name: 'internalLink',
        title: 'Page',
        type: 'reference',
        to: internalTargets,
        hidden: ({ parent }) => !parent?.isInternal,
        validation: (Rule) =>
            Rule.custom((value, context) => {
                const parent = context.parent as Parent
                if (required && parent?.isInternal && !value) return 'Pick a page'
                return true
            }),
    }),
]

export const linkFields = createLinkFields({ required: false })
