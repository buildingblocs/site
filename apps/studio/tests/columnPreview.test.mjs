import test from 'node:test'
import assert from 'node:assert/strict'
import {checkColumnWidths, previewColumn, previewColumnLayout} from '../components/columnPreview.ts'

const text = (value) => ({_type: 'block', children: [{text: value}]})
const image = {_type: 'blockImage', alt: 'Team photo', asset: {_ref: 'image-abc'}}

test('column shows its first text and what it holds', () => {
  assert.deepEqual(previewColumn({content: [image, text('  Who   we are '), image]}), {
    title: 'Team photo',
    subtitle: 'Auto width · 3 blocks · Image, Text',
    media: image,
  })
})

test('column with only a partners block names the kind', () => {
  const preview = previewColumn({content: [{_type: 'partnersBlock'}]})
  assert.equal(preview.title, 'Partners')
  assert.equal(preview.subtitle, 'Auto width · 1 block · Partners')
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

test('column subtitle shows its width', () => {
  assert.equal(previewColumn({width: 40, content: [text('Hi')]}).subtitle, '40% · 1 block · Text')
  assert.equal(previewColumn({content: [text('Hi')]}).subtitle, 'Auto width · 1 block · Text')
})

test('layout subtitle shows set widths', () => {
  const preview = previewColumnLayout({columns: [{width: 70, content: [text('Main')]}, {content: [image]}]})
  assert.equal(preview.subtitle, 'Main (70%)  |  Team photo')
})

test('widths are optional', () => {
  assert.equal(checkColumnWidths([{}, {}]), true)
})

test('every width set must add up to 100', () => {
  assert.equal(checkColumnWidths([{width: 33.3}, {width: 33.3}, {width: 33.4}]), true)
  assert.match(checkColumnWidths([{width: 30}, {width: 30}]), /add up to 60%/)
})

test('empty columns need room left over', () => {
  assert.equal(checkColumnWidths([{width: 70}, {}]), true)
  assert.match(checkColumnWidths([{width: 50}, {width: 45}, {}]), /too little room/)
})
