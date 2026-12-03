import { defineType, defineField } from "sanity";
import { richTextBlock } from "../components/block";
import { shareImageField } from "../components/shareImage";

export const eventType = defineType({
    name: "event",
    title: "Event",
    type: "document",
    orderings: [
        {
            title: "Start Date, newest first",
            name: "startDateDesc",
            by: [{ field: "startDate", direction: "desc" }]
        }
    ],
    preview: {
        select: { title: "name", subtitle: "startDate" }
    },
    fields: [
        defineField({
            name: "name",
            title: "Event Name",
            type: "string",
            validation: (Rule) => Rule.required()
        }),
        defineField({
            title: "Slug",
            name: "slug",
            type: "slug",
            options: {
                source: "name",
                maxLength: 200, // will be ignored if slugify is set
                slugify: input => input
                    .toLowerCase()
                    .replace(/\s+/g, "-")
                    .slice(0, 200)
            },
            validation: (Rule) => Rule.required()
        }),
        shareImageField,
        defineField({
            name: "startDate",
            title: "Start Date",
            type: "date",
            description: "First day of the event. Events are listed newest first by this date.",
            validation: (Rule) => Rule.required()
        }),
        defineField({
            name: "signupForm",
            title: "Signup Link",
            type: "url"
        }),
        defineField({
            name: "status",
            type: "string",
            options: {
                list: [
                    { title: "Registration Open", value: "open" },
                    { title: "Registration Closed", value: "closed" },
                    { title: "Event Over", value: "over" }
                ],
                layout: "radio"
            },
            validation: (Rule) => Rule.required()
        }),
        defineField({
            type: "array",
            name: "links",
            of: [
                {
                    type: "object",
                    preview: { select: { title: "title", subtitle: "url" } },
                    fields: [
                        { name: "title", type: "string" },
                        { name: "url", type: "url", title: "URL" }
                    ]
                }
            ]
        }),
        defineField({
            type: "array",
            name: "sponsors",
            validation: (Rule) =>
                Rule.custom((sponsors?: Array<{ sponsor?: { _ref?: string } }>) => {
                    const seen = new Set<string>();
                    for (const item of sponsors ?? []) {
                        const ref = item.sponsor?._ref;
                        if (!ref) continue;
                        if (seen.has(ref)) return "The same sponsor is listed twice";
                        seen.add(ref);
                    }
                    return true;
                }),
            of: [
                {
                    type: "object",
                    preview: {
                        select: {
                            title: "sponsor.name",
                            subtitle: "tier",
                            media: "sponsor.logo"
                        }
                    },
                    fields: [
                        {
                            name: "sponsor",
                            type: "reference",
                            to: [{ type: "partners" }],
                            validation: (Rule) => Rule.required()
                        },
                        {
                            name: "tier",
                            type: "string",
                            options: {
                                list: ["Gold", "Silver", "Bronze"],
                                layout: "radio"
                            }
                        }
                    ]
                }
            ]
        }),
        defineField({
            title: "Excerpts",
            name: "excerpts",
            type: "object",
            fields: [
                {
                    name: "excerpt",
                    type: "text",
                    title: "Excerpt",
                    description: "Excerpt that will be shown when sending the page on social media"
                },
                {
                    name: "openExcerpt",
                    type: "string",
                    title: "Nav Bar Description, Registration Open",
                    description: "Shown under the event name in the nav bar while registration is open"
                },
                {
                    name: "closedExcerpt",
                    type: "string",
                    title: "Nav Bar Description, Registration Closed",
                    description: "Shown under the event name in the nav bar once registration has closed but the event is not over yet (e.g. while it is running). Often the same as the Event Over one."
                },
                {
                    name: "overExcerpt",
                    type: "string",
                    title: "Nav Bar Description, Event Over",
                    description: "Shown under the event name in the nav bar after the event has ended. Often the same as the Registration Closed one."
                }
            ]
        }),
        defineField({
            name: "directions",
            title: "Directions",
            type: "array",
            of: [{
                type: "object",
                title: "Day",
                preview: { select: { title: "day" } },
                fields: [
                    { name: "day", type: "string" },
                    {
                        name: "tracks", type: "array", of: [{
                            type: "object",
                            title: "Track",
                            preview: { select: { title: "track" } },
                            fields: [
                                { name: "track", type: "string" },
                                {
                                    name: "methods",
                                    type: "array",
                                    of: [{
                                        type: "object",
                                        title: "Method",
                                        preview: { select: { title: "methodName" } },
                                        fields: [
                                            { name: "methodName", type: "string", title: "Way of getting there" },
                                            {
                                                name: "steps", type: "array", of: [{
                                                    type: "object",
                                                    title: "Step",
                                                    preview: { select: { title: "step", media: "image" } },
                                                    fields: [
                                                        { name: "image", type: "image", title: "Image" },
                                                        { name: "step", type: "string", title: "Step" }
                                                    ]
                                                }]
                                            }
                                        ]
                                    }]
                                }
                            ]
                        }]
                    }
                ]
            }]
        }),
        defineField({
            name: "prospectus",
            title: "Prospectus",
            type: "array",
            of: [{ type: "image" }]
        }),
        defineField({
            name: "details",
            title: "Key Details",
            type: "array",
            of: [{ type: "string" }]
        }),
        defineField({
            title: "Description",
            name: "description",
            type: "array",
            of: [richTextBlock]
        }),
        defineField({
            title: "FAQ",
            name: "faqs",
            type: "array",
            of: [{
                type: "object",
                preview: { select: { title: "question", subtitle: "answer" } },
                fields: [
                    { name: "question", type: "string", title: "Question" },
                    { name: "answer", type: "text", title: "Answer" }
                ]
            }]
        }),
        defineField({
            name: "schedule",
            title: "Schedule",
            type: "array",
            of: [
                {
                    name: "timeline",
                    title: "Track",
                    type: "object",
                    preview: { select: { title: "track" } },
                    fields: [
                        {
                            name: "track",
                            title: "Track",
                            type: "string"
                        },
                        {
                            name: "days",
                            title: "Days",
                            type: "array",
                            of: [
                                {
                                    name: "dayItem",
                                    title: "Day",
                                    type: "object",
                                    preview: { select: { title: "day" } },
                                    fields: [
                                        {
                                            name: "day",
                                            title: "Day",
                                            type: "string"
                                        },
                                        {
                                            name: "daySchedule",
                                            title: "Day Schedule",
                                            type: "array",
                                            of: [
                                                {
                                                    title: "Schedule Item",
                                                    type: "object",
                                                    preview: {
                                                        select: {
                                                            title: "title",
                                                            subtitle: "timing",
                                                        }
                                                    },
                                                    fields: [
                                                        {
                                                            name: "timing",
                                                            title: "Timing",
                                                            type: "string"
                                                        },
                                                        {
                                                            name: "title",
                                                            title: "Title",
                                                            type: "string"
                                                        },
                                                        {
                                                            name: "desc",
                                                            title: "Description",
                                                            type: "text"
                                                        },
                                                        {
                                                            name: "author",
                                                            title: "Author",
                                                            type: "string"
                                                        }
                                                    ]
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        })
    ]
});
