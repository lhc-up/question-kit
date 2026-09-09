import { Table } from '@tiptap/extension-table'
import type { CapabilityDescriptor } from './types.js'

const tableExtensions: readonly unknown[] = Object.freeze([Table])

export const tableCapability: CapabilityDescriptor = Object.freeze({
  id: 'table',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['table', 'tableRow', 'tableCell', 'tableHeader'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
  extensions: tableExtensions,
  official: '@tiptap/extension-table',
})
