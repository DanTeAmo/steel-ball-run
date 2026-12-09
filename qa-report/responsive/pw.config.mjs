// Runs the e2e suite against this session's own preview (port 4179), phone project only.
import base from '../../playwright.config.ts'
export default { ...base, testDir: '../../tests/e2e', webServer: undefined, use: { ...base.use, baseURL: 'http://localhost:4179' }, projects: base.projects.filter((p) => p.name === 'mobile') }
