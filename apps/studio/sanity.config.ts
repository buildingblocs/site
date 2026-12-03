import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'
import {presentationTool} from 'sanity/presentation'
import {resolve} from './presentation/resolve'
import {media} from 'sanity-plugin-media'
import { singletonTools } from 'sanity-plugin-singleton-management'

export default defineConfig({
  name: 'default',
  title: 'Site',

  projectId: 'oovnxnpf',
  dataset: 'production',

  plugins: [
    structureTool({structure}),
    presentationTool({
      resolve,
      previewUrl: {
        origin: process.env.SANITY_STUDIO_PREVIEW_URL || 'http://localhost:4321',
        previewMode: {enable: '/api/draft-mode/enable'},
      },
    }),
    visionTool(),
    media(),
    singletonTools(),
  ],

  schema: {
    types: schemaTypes,
  },
})
