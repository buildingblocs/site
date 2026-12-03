import type { SanityClient } from "@sanity/client";
import type { SanityImageSource } from "@sanity/image-url";
import type { Event } from "@bbcs/sanity-types";
import type { Day } from "@/components/eventpage/UniversalDirections";
import { cached } from "@/lib/cache";
import { trimSlug } from "@/lib/utils";

// Newest event first. Events saved before they had a date fall back to when they were created.
export const EVENT_ORDER = "order(startDate desc, _createdAt desc)";

export const SPONSOR_TIERS = ["Gold", "Silver", "Bronze"] as const;

export type EventSponsor = {
    _key: string;
    tier?: (typeof SPONSOR_TIERS)[number];
    sponsor: Sponsor | null;
};

export type Sponsor = {
    _id?: string;
    name: string;
    logo?: { asset?: SanityImageSource };
    link?: string;
    description?: string;
};

// Editors can publish with most of these missing, hence the optional fields.
export type EventPage = Omit<
    Event,
    | "name"
    | "slug"
    | "excerpts"
    | "details"
    | "sponsors"
    | "faqs"
    | "prospectus"
    | "schedule"
    | "links"
    | "directions"
> & {
    name: string;
    slug: { current: string };
    excerpts?: { excerpt?: string };
    details?: string[];
    sponsors?: EventSponsor[];
    faqs?: Array<{ _key: string; question: string; answer: string }>;
    links?: Array<{ _key: string; title?: string; url?: string }>;
    directions?: Day[];
    prospectus?: Array<{
        asset?: SanityImageSource;
        dimensions?: {
            width: number;
            height: number;
        };
    }>;
    schedule?: Array<{
        _key: string;
        track?: string;
        days?: Array<{
            _key: string;
            day: string;
            daySchedule?: Array<{
                _key: string;
                timing?: string;
                title: string;
                desc?: string;
                author?: string;
            }>;
        }>;
    }>;
};

// Every event that has a URL, with slug.current already trimmed.
export const getEvents = cached(async (client): Promise<EventPage[]> => {
    const events = await client.fetch<EventPage[]>(
        `*[_type == "event" && defined(slug.current)] | ${EVENT_ORDER} {
            ...,
            prospectus[]{
                ...,
                "dimensions": asset->metadata.dimensions{
                    width,
                    height
                }
            },
            sponsors[]{
                _key,
                tier,
                sponsor->{
                    name,
                    logo
                }
            }
        }`,
    );

    return events.map((event) => ({
        ...event,
        slug: { ...event.slug, current: trimSlug(event.slug.current) },
    }));
});

// Shared by every route under /events/[slug].
export async function getEventPaths(client: SanityClient) {
    const events = await getEvents(client);

    return events.map((event) => ({
        params: { slug: event.slug.current },
        props: { pageData: event },
    }));
}

// Every sponsor that has appeared at any event, once each.
export const getAllSponsors = cached(async (client): Promise<Sponsor[]> => {
    const list = await client.fetch<Array<Sponsor | null>>(
        `(*[_type == "event"] | ${EVENT_ORDER}).sponsors[].sponsor->{ _id, name, logo, link, description }`,
    );
    return [...new Map((list ?? []).flatMap((s) => (s?._id ? [[s._id, s] as const] : []))).values()];
});
