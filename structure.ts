import type {StructureResolver} from 'sanity/structure'

// Sidebar order. When you add a new document type to the schema, add a line for it here,
// otherwise it won't show up in Studio.
export const structure: StructureResolver = (S, context) =>
  S.list()
    .title('Content')
    .items([
      // The site information document already exists under its own id, so look it up
      // rather than assuming the id is "siteInfo" (which would open an empty new document).
      S.listItem()
        .id('siteInfo')
        .title('Site Information')
        .schemaType('siteInfo')
        .child(async () => {
          const existing = await context
            .getClient({apiVersion: '2024-01-01'})
            .withConfig({perspective: 'raw'})
            .fetch<string | null>(`*[_type == "siteInfo"][0]._id`)
          return S.document()
            .schemaType('siteInfo')
            .documentId(existing ? existing.replace(/^drafts\./, '') : 'siteInfo')
        }),
      S.divider(),
      S.documentTypeListItem('page').title('Pages'),
      S.listItem()
        .id('events')
        .title('Events')
        .child(
          S.documentTypeList('event')
            .title('Events')
            .defaultOrdering([{field: 'startDate', direction: 'desc'}]),
        ),
      S.documentTypeListItem('partners').title('Sponsors'),
    ])
