import test from 'node:test'
import assert from 'node:assert/strict'
import {pagePath} from '../presentation/pagePath.ts'

test('nested', () => assert.equal(pagePath(['/archive/', 'about-us', null]), '/about-us/archive'))
test('home', () => assert.equal(pagePath(['']), '/'))
