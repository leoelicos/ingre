/* D.17: Jest stand-in for Vite ?raw imports; reads the Markdown file as text. */
const { readFileSync } = require('fs')
module.exports = {
  process(sourceText, sourcePath) {
    return {
      code:
        'module.exports = ' + JSON.stringify(readFileSync(sourcePath, 'utf8'))
    }
  }
}
