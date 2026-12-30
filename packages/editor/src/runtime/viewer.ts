import type { EditorMode } from '../capabilities/types.js'
import {
    createRuntime,
    type EditorRuntime,
    type EditorRuntimeOptions,
} from './editor.js'

function createModeFactory(mode: EditorMode) {
    return (options: EditorRuntimeOptions = {}): EditorRuntime =>
        createRuntime(options, mode)
}

export const createViewer = createModeFactory('viewer')
export const createReadonly = createModeFactory('readonly')
export const createInteractive = createModeFactory('interactive')
