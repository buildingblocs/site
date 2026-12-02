import { defineField } from 'sanity'

// Picture shown when a link to the page is shared (chat apps, social media, search results).
export const shareImageField = defineField({
    name: 'shareImage',
    title: 'Share Image',
    type: 'image',
    description:
        'Shown when this page is shared. Use a wide image (1200 x 630 works best); it is cropped to that shape, so set the hotspot on the important part. Leave empty to use the site-wide image.',
    options: { hotspot: true },
})
