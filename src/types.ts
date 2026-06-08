// ─── Stack ──────────────────────────────────────────────────────────────────

export type Framework = 'nextjs' | 'react' | 'vue' | 'svelte' | 'express' | 'fastify' | 'hono' | 'node'
export type TestRunner = 'vitest' | 'jest' | 'mocha'
export type Database = 'prisma' | 'drizzle' | 'supabase' | 'mongoose' | 'typeorm' | 'pg' | 'better-sqlite3'
export type StateLib = 'zustand' | 'redux' | 'tanstack-query' | 'jotai' | 'recoil'
export type CssApproach = 'tailwind' | 'css-modules' | 'styled-components' | 'emotion' | 'sass'
export type UiLib = 'shadcn' | 'radix' | 'chakra' | 'mantine' | 'antd' | 'mui'
export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun'
export type CommitConvention = 'conventional-commits' | 'gitmoji'
export type DeployTarget = 'vercel' | 'netlify' | 'aws' | 'gcp' | 'docker' | 'fly'

export interface StackInfo {
  framework?: Framework
  language: 'typescript' | 'javascript'
  testRunner?: TestRunner
  database?: Database
  stateLib?: StateLib
  cssApproach?: CssApproach
  uiLib?: UiLib
  packageManager: PackageManager
  linter?: 'eslint' | 'biome' | 'oxc'
  formatter?: 'prettier' | 'biome'
  commitConvention?: CommitConvention
  deployTarget?: DeployTarget
  isNextAppRouter: boolean
  hasMonorepo: boolean
  hasSupabaseLocal: boolean
  pathAlias?: string
}

// ─── Commands ────────────────────────────────────────────────────────────────

export interface CommandSet {
  dev?: string
  build?: string
  test?: string
  testSingle?: string
  lint?: string
  typecheck?: string
  format?: string
  preCommit?: string
  dbMigrate?: string
  dbGenerate?: string
}

// ─── Directory map ───────────────────────────────────────────────────────────

export interface DirectoryEntry {
  path: string
  purpose: string
  isKey: boolean
}

// ─── Git info ────────────────────────────────────────────────────────────────

export interface GitInfo {
  commitFormat?: string
  recentExamples: string[]
  defaultBranch?: string
  hasHusky: boolean
}

// ─── Conventions ─────────────────────────────────────────────────────────────

export interface Convention {
  rule: string
  inferredFrom: string
}

// ─── Full repo context ───────────────────────────────────────────────────────

export interface RepoContext {
  name: string
  description?: string
  version?: string
  stack: StackInfo
  scripts: Record<string, string>
  commands: CommandSet
  directories: DirectoryEntry[]
  git: GitInfo
  conventions: Convention[]
  doNots: string[]
  mcpServers: string[]
  hasDatabaseNotes: boolean
  hasSupabaseLocal: boolean
  cwd: string
  allDeps: Record<string, string>
}

// ─── Generator output ────────────────────────────────────────────────────────

export interface GeneratedFiles {
  claude: string    // content of the generated CLAUDE.md file
  agents: string    // content of the generated AGENTS.md file
  rulerFiles?: Record<string, string>
}

// ─── Score ───────────────────────────────────────────────────────────────────

export interface ScoreResult {
  total: number
  checks: ScoreCheck[]
}

export interface ScoreCheck {
  name: string
  passed: boolean
  score: number
  feedback: string
}
