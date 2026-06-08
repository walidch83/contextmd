import type { RepoContext } from '../types.js'

const MAX_LINES = 150

// ─── Headline builder ─────────────────────────────────────────────────────────

function buildHeadline(ctx: RepoContext): string {
  const { stack, name, description } = ctx
  const parts: string[] = []

  // Framework
  if (stack.framework === 'nextjs') {
    parts.push(`Next.js${stack.isNextAppRouter ? ' (App Router)' : ''}`)
  } else if (stack.framework === 'react') {
    parts.push('React')
  } else if (stack.framework === 'vue') {
    parts.push('Vue')
  } else if (stack.framework === 'svelte') {
    parts.push('SvelteKit')
  } else if (stack.framework === 'express') {
    parts.push('Express')
  } else if (stack.framework === 'fastify') {
    parts.push('Fastify')
  } else if (stack.framework === 'hono') {
    parts.push('Hono')
  }

  if (stack.language === 'typescript') parts.push('TypeScript')

  // Key deps summary
  const keyDeps: string[] = []
  if (stack.database === 'prisma') keyDeps.push('Prisma')
  else if (stack.database === 'drizzle') keyDeps.push('Drizzle')
  else if (stack.database === 'supabase') keyDeps.push('Supabase')
  if (stack.cssApproach === 'tailwind') keyDeps.push('Tailwind')
  if (stack.uiLib === 'shadcn') keyDeps.push('shadcn/ui')
  if (stack.stateLib === 'zustand') keyDeps.push('Zustand')
  else if (stack.stateLib === 'tanstack-query') keyDeps.push('TanStack Query')
  if (stack.deployTarget === 'vercel') keyDeps.push('Vercel')

  const stackStr = parts.join(' + ')
  const depsStr = keyDeps.length > 0 ? ` using ${keyDeps.join(', ')}.` : '.'

  // Use description if it's short and informative, otherwise build from stack
  if (description && description.length < 80 && !description.toLowerCase().includes('undefined')) {
    return `${stackStr}${depsStr} ${description}`
  }

  return `${stackStr}${depsStr}`
}

// ─── Commands section ─────────────────────────────────────────────────────────

function buildCommandsSection(ctx: RepoContext): string[] {
  const lines: string[] = ['## Commands', '']
  const { commands } = ctx

  if (commands.dev) lines.push(`- \`${commands.dev}\` — start dev server`)
  if (commands.build) lines.push(`- \`${commands.build}\` — production build`)
  if (commands.test) lines.push(`- \`${commands.test}\` — run all tests`)
  if (commands.testSingle) lines.push(`- \`${commands.testSingle}\` — run a single test file`)
  if (commands.lint) lines.push(`- \`${commands.lint}\` — lint`)
  if (commands.typecheck) lines.push(`- \`${commands.typecheck}\` — type check`)
  if (commands.format) lines.push(`- \`${commands.format}\` — format`)
  if (commands.dbMigrate) lines.push(`- \`${commands.dbMigrate}\` — run database migrations`)
  if (commands.dbGenerate) lines.push(`- \`${commands.dbGenerate}\` — regenerate database types`)

  if (commands.preCommit) {
    lines.push('')
    lines.push(`Always run \`${commands.preCommit}\` before committing.`)
  }

  return lines
}

// ─── Architecture section ─────────────────────────────────────────────────────

function buildArchSection(ctx: RepoContext): string[] {
  if (ctx.directories.length === 0) return []

  const lines: string[] = ['## Architecture', '']
  for (const dir of ctx.directories) {
    lines.push(`- \`${dir.path}/\` — ${dir.purpose}`)
  }
  return lines
}

// ─── Conventions section ──────────────────────────────────────────────────────

function buildConventionsSection(ctx: RepoContext): string[] {
  if (ctx.conventions.length === 0) return []

  const lines: string[] = ['## Conventions', '']
  for (const c of ctx.conventions) {
    lines.push(`- ${c.rule}`)
  }
  return lines
}

// ─── Testing section ──────────────────────────────────────────────────────────

function buildTestingSection(ctx: RepoContext): string[] {
  const { stack, commands } = ctx
  if (!stack.testRunner) return []

  const lines: string[] = ['## Testing', '']

  if (stack.testRunner === 'vitest') {
    lines.push(`Uses Vitest. Run all: \`${commands.test ?? 'vitest'}\``)
    if (commands.testSingle) lines.push(`Run one file: \`${commands.testSingle}\``)
  } else if (stack.testRunner === 'jest') {
    lines.push(`Uses Jest. Run all: \`${commands.test ?? 'jest'}\``)
    if (commands.testSingle) lines.push(`Run one file: \`${commands.testSingle}\``)
  } else if (stack.testRunner === 'mocha') {
    lines.push(`Uses Mocha. Run: \`${commands.test ?? 'mocha'}\``)
  }

  return lines
}

// ─── Git section ──────────────────────────────────────────────────────────────

function buildGitSection(ctx: RepoContext): string[] {
  const { git } = ctx
  const lines: string[] = []

  if (!git.commitFormat && git.recentExamples.length === 0) return lines

  lines.push('## Git', '')

  if (git.commitFormat) {
    lines.push(`Commit format: \`${git.commitFormat}\``)
  }

  if (git.recentExamples.length > 0 && git.commitFormat) {
    lines.push('')
    lines.push('Examples:')
    for (const ex of git.recentExamples.slice(0, 2)) {
      lines.push(`- \`${ex.slice(0, 72)}\``)
    }
  }

  return lines
}

// ─── Do NOT section ───────────────────────────────────────────────────────────

function buildDoNotSection(ctx: RepoContext): string[] {
  if (ctx.doNots.length === 0) return []

  const lines: string[] = ['## Do NOT', '']
  for (const doNot of ctx.doNots) {
    lines.push(`- ${doNot}`)
  }
  return lines
}

// ─── MCP section (optional) ───────────────────────────────────────────────────

function buildMcpSection(ctx: RepoContext): string[] {
  if (ctx.mcpServers.length === 0) return []

  const lines: string[] = ['## MCP Servers', '']
  lines.push('Available in this project:')
  for (const srv of ctx.mcpServers) {
    lines.push(`- ${srv}`)
  }
  return lines
}

// ─── Database section (optional) ─────────────────────────────────────────────

function buildDatabaseSection(ctx: RepoContext): string[] {
  if (!ctx.hasDatabaseNotes) return []

  const lines: string[] = ['## Database', '']

  if (ctx.stack.database === 'prisma') {
    lines.push('Schema is in `prisma/schema.prisma`.')
    if (ctx.commands.dbMigrate) lines.push(`Run migrations: \`${ctx.commands.dbMigrate}\``)
    if (ctx.commands.dbGenerate) lines.push(`Regenerate client: \`${ctx.commands.dbGenerate}\``)
  } else if (ctx.stack.database === 'drizzle') {
    lines.push('Schema is in `drizzle/` or `src/db/`.')
    if (ctx.commands.dbMigrate) lines.push(`Apply migrations: \`${ctx.commands.dbMigrate}\``)
  } else if (ctx.stack.hasSupabaseLocal) {
    lines.push('Uses Supabase local development stack.')
    lines.push('Start local: `supabase start`')
    lines.push('Apply migrations: `supabase db push`')
    if (ctx.commands.dbGenerate) lines.push(`Generate types: \`${ctx.commands.dbGenerate}\``)
  }

  return lines
}

// ─── Main generator ───────────────────────────────────────────────────────────

export function generateClaude(ctx: RepoContext): string {
  const sections: string[][] = [
    [`# ${ctx.name}`, '', buildHeadline(ctx), ''],
    [...buildCommandsSection(ctx), ''],
    [...buildArchSection(ctx), ''],
    [...buildConventionsSection(ctx), ''],
    [...buildTestingSection(ctx), ''],
    [...buildGitSection(ctx), ''],
    [...buildDoNotSection(ctx), ''],
    [...buildMcpSection(ctx), ''],
    [...buildDatabaseSection(ctx), ''],
  ]

  const allLines = sections
    .flat()
    .join('\n')
    .split('\n')

  // Trim trailing empty lines per section, then enforce 150-line cap
  const trimmed = allLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')  // max 2 consecutive blank lines
    .trim()

  const lines = trimmed.split('\n')

  if (lines.length <= MAX_LINES) {
    return trimmed + '\n'
  }

  // Soft cap: truncate at 150 lines with a note
  const capped = lines.slice(0, MAX_LINES - 3).join('\n')
  return capped + '\n\n<!-- contextmd: output capped at 150 lines. Run with --depth for extended output. -->\n'
}
