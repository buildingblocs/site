import { defineField } from 'sanity'
import { createLinkFields } from './link'

// Text block whose links can point at a page/event (no slugs to remember) or an outside URL.
export const richTextBlock = {
    type: 'block',
    marks: {
        annotations: [
            {
                name: 'link',
                type: 'object',
                title: 'Link',
                fields: [
                    // Links made before internal links existed; only shown while one is still set.
                    {
                        name: 'href',
                        type: 'url',
                        title: 'Old link (replace using the fields below)',
                        hidden: ({ value }: { value?: string }) => !value,
                    },
                    ...createLinkFields({ required: false }),
                ],
            },
        ],
    },
};

const blockImage = {
    type: 'image',
    name: 'blockImage',
    title: 'Image',
    fields: [
        {
            name: 'alt',
            type: 'string',
            title: 'Alternative text',
            description: 'Important for SEO and accessiblity.',
        },
    ]
};

const blockImageCover = {
    type: 'object',
    name: 'imageCover',
    title: 'Image Cover',
    fields: [
        defineField({
            name: 'image',
            title: 'Image',
            type: 'image',
            validation: (Rule) => Rule.required()
        }),
        defineField({
            name: 'altText',
            title: "Alt Text",
            type: 'string',
            validation: (Rule) => Rule.required()
        }),
        defineField({
            name: 'name',
            title: 'Name',
            type: 'string',
            validation: (Rule) => Rule.required()
        }),
        // Links made before internal links existed; only shown while one is still set.
        defineField({
            name: 'link',
            title: 'Old link (replace using the fields below)',
            type: 'url',
            hidden: ({ value }) => !value
        }),
        ...createLinkFields(),
        defineField({
            name: 'desc',
            title: 'Description',
            type: 'text',
            validation: (Rule) => Rule.required()
        })
    ],
    preview: {
        select: {
            title: 'name',
            subtitle: 'desc',
            media: 'image'
        }
    }
};

const blockCta = {
    type: 'object',
    title: 'Click-to-action',
    name: 'cta',
    fields: [
        {
            name: 'title',
            type: 'string'
        },
        {
            name: 'desc',
            type: 'text',
            title: 'Description'
        },
        {
            name: 'primaryButton',
            type: 'object',
            title: 'Primary Button',
            fields: [
                { name: 'text', type: 'string' },
                ...createLinkFields({ required: false })
            ]
        },
        {
            name: 'secondaryButton',
            type: 'object',
            title: 'Secondary Button',
            fields: [
                { name: 'text', type: 'string' },
                ...createLinkFields({ required: false })
            ]
        }
    ]
}

const blockPartners = {
    type: 'object',
    name: 'partnersBlock',
    title: 'Partners',
    fields: [
        defineField({
            name: 'eventRef',
            title: 'Event',
            type: 'reference',
            to: [{ type: 'event' }],
            description: "Show this event's sponsors",
            validation: (Rule) => Rule.required()
        })
    ],
    preview: {
        select: {
            event: 'eventRef.name'
        },
        prepare({ event }: { event?: string }) {
            return { title: 'Partners', subtitle: event ?? 'No event selected' }
        }
    }
};

// Same rule as parseDatabaseId in apps/site/src/lib/team.ts: keep the two in step.
// The ID ends the last path segment of a link ("Organisers-List-<id>"); "?v=..." is a view id.
const ID_AT_END = /(?:^|[^0-9a-f])([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const hasNotionId = (value?: string) => {
    const text = (value ?? '').trim()
    let segment = text
    if (text.includes('/')) {
        try {
            const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`)
            segment = url.pathname.split('/').filter(Boolean).pop() ?? ''
        } catch {
            return false
        }
    }
    return ID_AT_END.test(segment)
}

const blockOurTeam = {
    type: 'object',
    name: 'ourTeam',
    title: 'Our Team',
    fields: [
        defineField({
            name: 'databaseId',
            title: 'Notion database ID or link',
            type: 'string',
            description: 'Paste the link to the original Organisers database in Notion (not a linked view). Ticking "Hide on site" in Notion hides a person.',
            validation: (Rule) =>
                Rule.required().custom((value?: string) =>
                    !value || hasNotionId(value) ? true : 'This does not look like a Notion database ID or link.'
                )
        })
    ],
    preview: {
        select: {
            databaseId: 'databaseId'
        },
        prepare({ databaseId }: { databaseId?: string }) {
            return { title: 'Our Team', subtitle: databaseId || 'No database set' }
        }
    }
};

export const customBlock = defineField({
    title: 'Content',
    name: 'content',
    type: 'array',
    of: [
        richTextBlock,
        blockImage,
        blockImageCover,
        blockCta,
        blockPartners,
        blockOurTeam,
        {
            type: 'object',
            name: 'columnLayout',
            title: 'Column Layout',
            fields: [
                defineField({
                    name: 'columns',
                    title: 'Columns',
                    type: 'array',
                    of: [
                        {
                            type: 'object',
                            name: 'column',
                            title: 'Column',
                            fields: [
                                defineField({
                                    name: 'content',
                                    title: 'Column Content',
                                    type: 'array',
                                    of: [
                                        richTextBlock,
                                        blockImage,
                                        blockImageCover,
                                        blockCta,
                                        blockPartners,
                                        blockOurTeam
                                    ],
                                })
                            ],
                            preview: {
                                prepare() {
                                    return { title: 'Column Section' }
                                }
                            }
                        }
                    ],
                    validation: (Rule) => Rule.min(2).max(4)
                })
            ],
            preview: {
                select: {
                    columns: 'columns'
                },
                prepare({ columns }) {
                    const count = columns?.length || 0;
                    return {
                        title: 'Column Layout',
                        subtitle: `${count} Column${count === 1 ? '' : 's'}`
                    }
                }
            }
        }
    ]
})
