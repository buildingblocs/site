const pages = [
    { _id: "workshops", title: "Workshop Content", slug: { current: "content" }, showList: true },
    {
        _id: "csharp", title: "C# for Beginners", slug: { current: "c#-for-beginners" },
        parent: { _ref: "workshops" }, desc: "Write your first C# program.",
    },
    { _id: "empty", title: "Coming soon", slug: { current: "empty" } },
    {
        _id: "blank", title: "Blank", slug: { current: "blank" },
        content: [{ _type: "block", children: [{ _type: "span", text: "   " }] }],
    },
    {
        _id: "hidden", title: "Hidden", slug: { current: "hidden" },
        useImageHero: true, desc: "This description only appears in metadata.",
    },
];
const steps = [{ _key: "s", step: "Take the stairs to level 2." }];
const events = import.meta.env.EMPTY_EVENTS ? [] : [
    {
        _id: "unfinished", name: "Unfinished", slug: { current: "unfinished" },
        startDate: "2026-12-12", status: "closed", links: [{ _key: "l", title: "Coming soon" }],
        directions: [{ _key: "d", day: "Monday" }],
    },
    {
        _id: "june", name: "June Jam", slug: { current: "june" },
        directions: [{ _key: "d", day: "Monday", tracks: [{ _key: "t", track: "Python", steps }] }],
    },
    {
        _id: "december", name: "December Conference", slug: { current: "december" },
        directions: [{ _key: "d", day: "Tuesday", tracks: [
            { _key: "t", track: "Data", methods: [{ _key: "m", methodName: "Walk", steps }] },
        ] }],
    },
];

// Replace only the Sanity API. The real routes and layout render the fixture.
export const sanityClient = {
    projectId: "test",
    dataset: "production",
    async fetch(query) {
        if (query.includes('"pages":')) return { pages, events, siteInfo: null };
        if (query.includes('_type == "page"')) return pages;
        if (query.includes('_type == "event"')) return events;
        throw new Error(`Unexpected Sanity query: ${query}`);
    },
};
