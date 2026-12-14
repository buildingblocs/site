// Builds Studio previews for the Column Layout block, so editors can tell columns apart
// without opening each one. Kept free of `sanity` imports so it can be tested with node --test.

type Item = {
    _type?: string
    children?: { text?: string }[]
    alt?: string
    altText?: string
    name?: string
    title?: string
    asset?: unknown
    image?: { asset?: unknown }
}

type Column = { content?: Item[]; width?: number }

const KIND: Record<string, string> = {
    block: 'Text',
    blockImage: 'Image',
    imageCover: 'Image cover',
    cta: 'Call to action',
    partnersBlock: 'Partners',
    ourTeam: 'Our Team',
}

const kindOf = (item: Item) => KIND[item._type ?? ''] ?? 'Block'

const clean = (text?: string) => (text ?? '').replace(/\s+/g, ' ').trim()

// The words an editor would recognise an item by, or '' when it has none.
const labelOf = (item: Item): string => {
    switch (item._type) {
        case 'block':
            return clean(item.children?.map((child) => child.text ?? '').join(''))
        case 'blockImage':
            return clean(item.alt)
        case 'imageCover':
            return clean(item.name) || clean(item.altText)
        case 'cta':
            return clean(item.title)
        default:
            return ''
    }
}

const imageOf = (item: Item) => {
    if (item._type === 'blockImage' && item.asset) return item
    if (item._type === 'imageCover' && item.image?.asset) return item.image
    return undefined
}

const firstImage = (items: Item[]) => {
    for (const item of items) {
        const image = imageOf(item)
        if (image) return image
    }
    return undefined
}

// "Hello world" for the first item with words; else the kind of the first item.
const headline = (items: Item[]) => {
    for (const item of items) {
        const label = labelOf(item)
        if (label) return label
    }
    return items.length ? kindOf(items[0]) : ''
}

const widthLabel = (width?: number) => (width ? `${width}%` : 'Auto width')

export function previewColumn({ content, width }: Column) {
    const items = content ?? []
    if (!items.length) return { title: 'Empty column', subtitle: `${widthLabel(width)} · No content yet` }

    const kinds = [...new Set(items.map(kindOf))].join(', ')
    return {
        title: headline(items),
        subtitle: `${widthLabel(width)} · ${items.length} block${items.length === 1 ? '' : 's'} · ${kinds}`,
        media: firstImage(items),
    }
}

export function previewColumnLayout({ columns }: { columns?: Column[] }) {
    const list = columns ?? []
    const count = list.length
    return {
        title: `Column Layout · ${count} column${count === 1 ? '' : 's'}`,
        subtitle: count
            ? list
                  .map((column) => {
                      const name = headline(column.content ?? []) || 'Empty'
                      return column.width ? `${name} (${column.width}%)` : name
                  })
                  .join('  |  ')
            : 'No columns yet',
        media: firstImage(list.flatMap((column) => column.content ?? [])),
    }
}

const MIN_AUTO_WIDTH = 10

// apps/site/src/lib/columns.ts turns these widths into grid tracks, trusting this check.
export function checkColumnWidths(columns?: Column[]): true | string {
    const list = columns ?? []
    const set = list.filter((column) => column.width)
    if (!set.length) return true

    const total = set.reduce((sum, column) => sum + (column.width ?? 0), 0)
    const auto = list.length - set.length
    if (!auto) {
        return Math.abs(total - 100) < 0.05 ? true : `Column widths add up to ${Math.round(total * 10) / 10}%. Make them add up to 100%, or leave one empty to take the rest.`
    }
    const left = 100 - total
    return left >= MIN_AUTO_WIDTH * auto
        ? true
        : `Column widths add up to ${Math.round(total * 10) / 10}%, leaving too little room for the ${auto === 1 ? 'column' : `${auto} columns`} without a width. Lower a width or set one on every column.`
}
