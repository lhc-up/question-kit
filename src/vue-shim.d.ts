declare module '*.vue' {
    const component: import('./shell.js').CompatibleComponent
    export default component
}
