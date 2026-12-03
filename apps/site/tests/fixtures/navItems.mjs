const page = (id) => ({ isInternal: true, internalLink: { _ref: id } });
export const PARTNERS = "6deefcaa-0db7-4333-ae86-d211c83714c7";
export const ABOUT = "779e422c-ddb8-4502-a55d-2ab600fd9daf";
export const ARCHIVE = "9f231d23-377e-4e9d-bbf5-a4dc4b8253e4";
export const NOTION = "https://buildingblocs.notion.site/343104f6313d80c8a3f2da6bded7b2cf";
export default [
    { _key: "p", _type: "navLink", label: "Our Partners", ...page(PARTNERS) },
    { _key: "a", _type: "navDropdown", label: "About Us", fill: "none",
      extraLinks: [{ _key: "ar", _type: "navLink", label: "Archive", ...page(ARCHIVE) }],
      moreLink: { isInternal: false },
      seeAllLabel: "Pages in About Us", seeAllLink: page(ABOUT) },
    { _key: "e", _type: "navDropdown", label: "Events", fill: "events",
      moreLink: { label: "Past Events", ...page(ARCHIVE) },
      seeAllLabel: "Pages in Events",
      emptyState: { message: "Coming soon", description: "Join the newsletter to get notified", isInternal: false, externalLink: NOTION } },
];
