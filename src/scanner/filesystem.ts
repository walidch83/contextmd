import { readdirSync, statSync, existsSync, readFileSync } from 'fs'
import { join, relative } from 'path'
import type { DirectoryEntry, StackInfo } from '../types.js'

// Directories we always skip
const SKIP_ALWAYS = new Set([
  'node_modules', '.git', '.next', '.nuxt', '.svelte-kit',
  'dist', 'build', 'out', '.turbo', '.cache', 'coverage',
  '.vercel', '.netlify', '__pycache__', '.pytest_cache',
])

// ─── Purpose map ─────────────────────────────────────────────────────────────
// Maps directory name patterns → human-readable purpose

const PURPOSE_MAP: Array<[RegExp | string, string]> = [
  ['src/app',        'App Router pages, layouts, and server components'],
  ['src/pages',      'Next.js pages and API routes'],
  ['app',            'App Router pages, layouts, and server components'],
  ['pages',          'Next.js pages and API routes'],
  ['src/components', 'React components'],
  ['components',     'React components'],
  ['src/components/ui', 'shadcn/ui primitive components'],
  ['components/ui',  'shadcn/ui primitive components'],
  ['src/lib',        'Shared utilities and helper functions'],
  ['src/utils',      'Shared utility functions'],
  ['lib',            'Shared utilities'],
  ['utils',          'Utility functions'],
  ['src/hooks',      'Custom React hooks'],
  ['hooks',          'Custom React hooks'],
  ['src/types',      'TypeScript type definitions'],
  ['types',          'TypeScript type definitions'],
  ['src/stores',     'State management stores'],
  ['stores',         'State management stores'],
  ['src/server',     'Server-side code and API handlers'],
  ['src/api',        'API route handlers'],
  ['server',         'Server-side code'],
  ['api',            'API endpoints'],
  ['src/db',         'Database schema, queries, and migrations'],
  ['src/database',   'Database schema and queries'],
  ['db',             'Database schema and queries'],
  ['database',       'Database layer'],
  ['supabase',       'Supabase local config, migrations, and edge functions'],
  ['prisma',         'Prisma schema and generated client'],
  ['drizzle',        'Drizzle ORM schema and migrations'],
  ['migrations',     'Database migration files'],
  ['public',         'Static assets served as-is'],
  ['static',         'Static assets'],
  ['assets',         'Images, fonts, and other static assets'],
  ['styles',         'Global styles and CSS variables'],
  ['src/styles',     'Global styles'],
  ['src/config',     'App configuration'],
  ['config',         'Configuration files'],
  ['src/middleware',  'Express/Next.js middleware'],
  ['middleware',     'Request middleware'],
  ['src/services',   'Business logic and external service clients'],
  ['services',       'Service layer'],
  ['src/actions',    'Server actions'],
  ['actions',        'Server actions'],
  ['src/context',    'React context providers'],
  ['context',        'React context providers'],
  ['scripts',        'Build and maintenance scripts'],
  ['tests',          'Test files'],
  ['__tests__',      'Test files'],
  ['e2e',            'End-to-end tests'],
  ['docs',           'Documentation'],
  ['.claude',        'Claude Code configuration and rules'],
  ['.github',        'GitHub Actions and workflows'],
]

function getPurpose(relPath: string): string | undefined {
  // Exact match first, then pattern
  for (const [key, purpose] of PURPOSE_MAP) {
    if (typeof key === 'string') {
      if (relPath === key) return purpose
    } else {
      if (key.test(relPath)) return purpose
    }
  }
  return undefined
}

// Fallback: infer a generic purpose from a directory name
function inferPurposeFromName(name: string): string | undefined {
  const lower = name.toLowerCase()
  const map: Record<string, string> = {
    scanner: 'File and repo analysis modules',
    generator: 'Output generators',
    generators: 'Output generators',
    parser: 'Parsing utilities',
    parsers: 'Parsing utilities',
    writer: 'File writing utilities',
    writers: 'File writing utilities',
    command: 'CLI command handlers',
    commands: 'CLI command handlers',
    handler: 'Request or event handlers',
    handlers: 'Request or event handlers',
    controller: 'Route controllers',
    controllers: 'Route controllers',
    model: 'Data models',
    models: 'Data models',
    schema: 'Data schemas',
    schemas: 'Data schemas',
    resolver: 'GraphQL resolvers',
    resolvers: 'GraphQL resolvers',
    route: 'Route definitions',
    routes: 'Route definitions',
    plugin: 'Plugin modules',
    plugins: 'Plugin modules',
    provider: 'React context providers',
    providers: 'React context providers',
    helper: 'Helper utilities',
    helpers: 'Helper utilities',
    test: 'Test files',
    tests: 'Test files',
    spec: 'Test files',
    specs: 'Test files',
    fixture: 'Test fixtures',
    fixtures: 'Test fixtures',
    mock: 'Mock modules for testing',
    mocks: 'Mock modules for testing',
    constant: 'Constants and enums',
    constants: 'Constants and enums',
    enum: 'TypeScript enums',
    enums: 'TypeScript enums',
    event: 'Event definitions',
    events: 'Event definitions',
    job: 'Background jobs',
    jobs: 'Background jobs',
    queue: 'Job queue definitions',
    queues: 'Job queue definitions',
    dto: 'Data transfer objects',
    dtos: 'Data transfer objects',
    entity: 'Database entities',
    entities: 'Database entities',
    repository: 'Data access repositories',
    repositories: 'Data access repositories',
  }
  return map[lower]
}

export function scanFilesystem(cwd: string, stack: StackInfo): DirectoryEntry[] {
  const entries: DirectoryEntry[] = []
  const seen = new Set<string>()

  function walk(dir: string, depth: number) {
    if (depth > 3) return
    let items: string[]
    try {
      items = readdirSync(dir)
    } catch {
      return
    }

    for (const item of items) {
      if (item.startsWith('.') && item !== '.claude' && item !== '.github') continue
      if (SKIP_ALWAYS.has(item)) continue

      const full = join(dir, item)
      const rel = relative(cwd, full)

      try {
        const stat = statSync(full)
        if (!stat.isDirectory()) continue
      } catch {
        continue
      }

      if (seen.has(rel)) continue
      seen.add(rel)

      const purpose = getPurpose(rel)
      if (purpose) {
        entries.push({ path: rel, purpose, isKey: depth <= 2 })
        // Don't recurse into directories we've already mapped
        continue
      }

      // Recurse into src/, packages/, apps/ to find their children
      if (item === 'src' || item === 'packages' || item === 'apps' || item === 'lib') {
        walk(full, depth + 1)
        continue
      }

      // For depth-1+ unknown dirs under src/, make a best-effort inference from name
      if (depth >= 1) {
        const inferred = inferPurposeFromName(item)
        if (inferred) {
          entries.push({ path: rel, purpose: inferred, isKey: true })
        }
      }
    }
  }

  walk(cwd, 0)

  // Sort: key entries first, then shorter paths, then alphabetically
  entries.sort((a, b) => {
    if (a.isKey !== b.isKey) return a.isKey ? -1 : 1
    const aDepth = a.path.split('/').length
    const bDepth = b.path.split('/').length
    if (aDepth !== bDepth) return aDepth - bDepth
    return a.path.localeCompare(b.path)
  })

  // Deduplicate overlapping entries
  const deduped: DirectoryEntry[] = []
  for (const entry of entries) {
    const isSubpathOfExisting = deduped.some(
      e => entry.path.startsWith(e.path + '/') && entry.path !== e.path
    )
    const isNotable = entry.path.includes('/ui') || entry.path === 'supabase' || entry.path.startsWith('.claude')
    if (!isSubpathOfExisting || isNotable) {
      deduped.push(entry)
    }
  }

  // If no directories were found, fall back to mapping key files in src/
  const srcDir = join(cwd, 'src')
  if (deduped.length === 0 && existsSync(srcDir)) {
    try {
      const srcFiles = readdirSync(srcDir)
        .filter(f => !f.startsWith('.') && /\.(jsx?|tsx?)$/.test(f))
        .sort()
      for (const file of srcFiles) {
        const purpose = inferFilePurpose(file)
        if (purpose) {
          deduped.push({ path: `src/${file}`, purpose, isKey: true })
        }
      }
    } catch {
      // non-fatal
    }
  }

  return deduped
    .filter(e => e.isKey)
    .slice(0, 12)
    .concat(deduped.filter(e => !e.isKey).slice(0, 3))
    .slice(0, 12)
}

// Infer purpose of individual source files (fallback for flat src/ structures)
function inferFilePurpose(filename: string): string | undefined {
  const lower = filename.toLowerCase().replace(/\.(jsx?|tsx?)$/, '')
  const map: Record<string, string> = {
    main:         'Application entry point',
    index:        'Application entry point',
    app:          'Root application component',
    router:       'Client-side routing',
    routes:       'Route definitions',
    supabase:     'Supabase client configuration',
    auth:         'Authentication logic',
    authgate:     'Authentication guard component',
    login:        'Login component',
    store:        'Application state store',
    api:          'API utilities',
    config:       'Application configuration',
    theme:        'Theme and style tokens',
    constants:    'App-wide constants',
    utils:        'Utility functions',
    helpers:      'Helper functions',
    types:        'TypeScript type definitions',
    hooks:        'Custom React hooks',
    context:      'React context provider',
  }
  return map[lower]
}

export function detectMcpServers(cwd: string): string[] {
  const servers: string[] = []
  const claudeDir = join(cwd, '.claude')
  if (!existsSync(claudeDir)) return servers

  try {
    const files = readdirSync(claudeDir)
    for (const file of files) {
      if (!file.endsWith('.json')) continue
      const content = readFileSync(join(claudeDir, file), 'utf-8')
      const parsed = JSON.parse(content)
      if (parsed.mcpServers) {
        servers.push(...Object.keys(parsed.mcpServers))
      }
    }
  } catch {
    // non-fatal
  }

  // Also check claude_desktop_config.json at root
  const desktopConfig = join(cwd, 'claude_desktop_config.json')
  if (existsSync(desktopConfig)) {
    try {
      const parsed = JSON.parse(readFileSync(desktopConfig, 'utf-8'))
      if (parsed.mcpServers) servers.push(...Object.keys(parsed.mcpServers))
    } catch {
      // non-fatal
    }
  }

  return [...new Set(servers)]
}
