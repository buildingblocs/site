import {at, defineMigration, insertAfter, patch, set} from 'sanity/migrate'

const pageId = '663295f5-48bb-4e1d-8c34-a92124061bed'
const studentFile = '1TOkEnN0CJ1wy8AVstc38wXoHdi6ZbBXh'
const studentUrl = `https://colab.research.google.com/drive/${studentFile}`
const answersUrl = 'https://colab.research.google.com/drive/1Aqh75SKJ7pOU4sBBTIZ9WaT-0sAiO5tB'

const answers = {
  _key: 'mplseabans',
  _type: 'block',
  style: 'normal',
  children: [
    {
      _key: 'mplseabanss',
      _type: 'span',
      marks: ['mplseabansm'],
      text: 'seaborn-student-answers.ipynb',
    },
  ],
  markDefs: [{_key: 'mplseabansm', _type: 'link', isInternal: false, externalLink: answersUrl}],
}

type Block = {
  _key: string
  markDefs?: {_key: string; externalLink?: string}[]
}

export default defineMigration({
  title: 'Link both Seaborn notebooks in Colab for the Matplotlib and Seaborn workshop',
  documentTypes: ['page'],
  filter: `_id in ["${pageId}", "drafts.${pageId}"]`,
  migrate: {
    document(doc) {
      const blocks = doc.content as Block[] | undefined
      const student = blocks?.find((block) => block._key === 'mplseablk')
      const link = student?.markDefs?.find((mark) => mark._key === 'mplseablkm')
      if (!blocks || !student || !link?.externalLink?.includes(studentFile)) return

      const changes = []
      if (link.externalLink !== studentUrl) {
        const path = [
          'content',
          {_key: student._key},
          'markDefs',
          {_key: link._key},
          'externalLink',
        ]
        changes.push(at(path, set(studentUrl)))
      }
      const hasAnswers = blocks.some(
        (block) =>
          block._key === answers._key || block.markDefs?.some((m) => m.externalLink === answersUrl),
      )
      if (!hasAnswers) {
        changes.push(at('content', insertAfter(answers, {_key: student._key})))
      }
      if (changes.length) return patch(doc._id, changes, {ifRevision: doc._rev})
    },
  },
})
