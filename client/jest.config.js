/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  testEnvironment: 'jsdom',
  globals: {
    __APP_MODE__: 'test',
    __GRAPHQL_URL__: '',
    __FIREBASE_CONFIG__: '',
    __FIREBASE_AUTH_EMULATOR_HOST__: ''
  },
  roots: ['<rootDir>/src'],
  setupFiles: ['<rootDir>/src/test/fetchPolyfill.js'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.{js,jsx,ts,tsx}',
    '<rootDir>/src/**/*.{spec,test}.{js,jsx,ts,tsx}'
  ],
  transform: {
    /* D.17: the privacy policy Markdown, imported as text (Vite ?raw) */
    '^.+\\.md$': '<rootDir>/src/test/rawMarkdown.js',
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: {
          rootDir: 'src',
          module: 'commonjs',
          esModuleInterop: true,
          jsx: 'react-jsx',
          isolatedModules: true,
          resolveJsonModule: true
        }
      }
    ]
  },
  moduleNameMapper: {
    /* D.17: Vite ?raw imports resolve to the Markdown file, read as text by the transform */
    '^(.*\\.md)\\?raw$': '$1',
    '\\.(css|scss|sass)$': '<rootDir>/src/test/styleMock.js',
    '^react-router/dom$':
      '<rootDir>/node_modules/react-router/dist/development/dom-export.js',
    /* jsdom picks the package's ESM "browser" build; Jest runs CommonJS (#177) */
    '^@vercel/analytics/react$':
      '<rootDir>/node_modules/@vercel/analytics/dist/react/index.js',
    /* cobe is ESM-only; tests never need a real globe */
    '^cobe$': '<rootDir>/src/test/cobeMock.js',
    /* Vite's ?worker imports (#207): tests never start the speech model's worker */
    '\\?worker$': '<rootDir>/src/test/workerMock.js',
    /* Firebase Auth: tests never load the SDK (jest.mock replaces these where needed) */
    '^firebase/app$': '<rootDir>/src/test/firebaseAppMock.js',
    '^firebase/auth$': '<rootDir>/src/test/firebaseFake.ts'
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  coveragePathIgnorePatterns: ['/node_modules/', 'src/setupTests.ts'],
  resetMocks: true,
  /* The axe and full-list tests run 3-5s locally and slower on CI runners; 5s (the default) flaked on main after #299/#302 */
  testTimeout: 20000
}
