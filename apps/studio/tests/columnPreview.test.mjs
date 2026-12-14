import test from 'node:test'
import assert from 'node:assert/strict'
import {previewColumn, previewColumnLayout} from '../components/columnPreview.ts'

const text = (value) => ({_type: 'block', children: [{text: value}]})
const image = {_type: 'blockImage', alt: 'Team photo', asset: {_ref: 'image-abc'}}

test('column shows its first text and what it holds', () => {
  assert.deepEqual(previewColumn({content: [image, text('  Who   we are '), image]}), {
    title: 'Team photo',
    subtitle: '3 blocks · Image, Text',
    media: image,
  })
})

test('column with only a partners block names the kind', () => {
  const preview = previewColumn({content: [{_type: 'partnersBlock'}]})
  assert.equal(preview.title, 'Partners')
  assert.equal(preview.subtitle, '1 block · Partners')
  assert.equal(preview.media, undefined)
})

test('empty column', () => {
  assert.equal(previewColumn({}).title, 'Empty column')
})

test('image cover uses its nested image as media', () => {
  const cover = {_type: 'imageCover', name: 'Venue', image: {asset: {_ref: 'image-x'}}}
  assert.equal(previewColumn({content: [cover]}).media, cover.image)
})

test('layout lists each column', () => {
  const preview = previewColumnLayout({
    columns: [{content: [text('Left side')]}, {content: []}, {content: [image]}],
  })
  assert.equal(preview.title, 'Column Layout · 3 columns')
  assert.equal(preview.subtitle, 'Left side  |  Empty  |  Team photo')
  assert.equal(preview.media, image)
})

test('layout with no columns', () => {
  assert.equal(previewColumnLayout({}).subtitle, 'No columns yet')
})
