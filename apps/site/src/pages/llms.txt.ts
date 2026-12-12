import type { APIRoute } from "astro";
import { sanityClient } from "sanity:client";
import { getSiteData } from "@/lib/site";

export const GET: APIRoute = async ({ site }) => {
    const { events } = await getSiteData(sanityClient);
    const eventLinks = events.flatMap((event) => {
        const name = event.name?.trim();
        if (!name || !event.slug.current) return [];
        const title = name.replace(/\s+/g, " ").replace(/[\\[\]]/g, "\\$&");
        const url = new URL(`/events/${encodeURIComponent(event.slug.current)}/`, site);
        return [`- [${title}](${url})`];
    });

    const lines = [
        "# BuildingBloCS",
        "",
        "> BuildingBloCS is a student-led computing outreach programme in Singapore. It began at Dunman High School in 2017 and gives students hands-on ways to learn about computing.",
        "",
        "Students organise workshops and conferences throughout the year on topics such as Python, AI, game development, and data analytics. Some editions pair workshops with a hackathon or competition so participants can apply what they learn.",
        "",
        "All BuildingBloCS events are free and open to students from Secondary 1 through university. Some workshops are designed for complete beginners.",
        "",
        "## Events",
        "",
        "Start with the Events page. Check the individual event page for dates, venue, prerequisites, schedule, and registration. URLs without a year can be reused across editions. Use the archive to find a specific past edition.",
        "",
        `- [Events overview](${new URL("/events/", site)})`,
        ...eventLinks,
        "",
        "## Learning resources",
        "",
        "The public June Jam material includes slides, setup guides, and exercises on tools and topics such as Python, Pygame, C#, Unity, game design, and Blender.",
        "",
        "- [June Jam workshop resources](https://content.buildingblocs.sg/docs/content/resources/)",
        "",
        "## About and contact",
        "",
        `- [BuildingBloCS homepage](${new URL("/", site)})`,
        `- [About BuildingBloCS and its organisers](${new URL("/about-us/", site)})`,
        `- [Archive of past editions](${new URL("/about-us/archive/", site)})`,
        "- [Email the organisers](mailto:hello@buildingblocs.sg)",
        "",
        "## Optional",
        "",
        "- [Projects from the 2026 June Jam](https://old.buildingblocs.sg/junejam26-showcase/)",
        `- [Programme partners](${new URL("/partners/", site)})`,
        "- [BuildingBloCS on GitHub](https://github.com/buildingblocs)",
        "",
    ];

    return new Response(lines.join("\n"), {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
};
