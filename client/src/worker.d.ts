/* Vite's `?worker` imports (#207): the default export constructs the bundled worker. */
declare module '*?worker' {
  const WorkerConstructor: new () => Worker
  export default WorkerConstructor
}

/* Vite ?raw imports (D.17: the privacy policy Markdown): the default export is the file text. */
declare module '*?raw' {
  const text: string
  export default text
}
