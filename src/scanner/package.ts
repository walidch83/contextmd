import { readFileSync, existsSync } from 'fs'
import { join } from 'path'
import type {
  StackInfo, CommandSet, PackageManager,
  Framework, TestRunner, Database, StateLib,
  CssApproach, UiLib, CommitConvention, DeployTarget
} from '../types.js'

interface PkgJson {
  name?: string
  description?: string
  version?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  workspaces?: string[] | { packages: string[] }
}

export interface PackageScanResult {
  name: string
  description?: string
  version?: string
  scripts: Record<string, string>
  allDeps: Record<string, string>
  stack: StackInfo
  commands: CommandSet
}

export function scanPackage(cwd: string): PackageScanResult {
  const pkgPath = join(cwd, 'package.json')
  if (!existsSync(pkgPath)) {
    throw new Error('No package.json found. Run contextmd from the root of your project.')
  }

  const pkg: PkgJson = JSON.parse(readFileSync(pkgPath, 'utf-8'))
  const scripts = pkg.scripts ?? {}

  const allDeps: Record<string, string> = {
    ...(pkg.dependencies ?? {}),
    ...(pkg.devDependencies ?? {}),
    ...(pkg.peerDependencies ?? {}),
  }

  const has = (name: string) => name in allDeps
  const hasPattern = (re: RegExp) => Object.keys(allDeps).some(k => re.test(k))

  // ── Package manager ──────────────────────────────────────────────────────
  let packageManager: PackageManager = 'npm'
  if (existsSync(join(cwd, 'bun.lockb'))) packageManager = 'bun'
  else if (existsSync(join(cwd, 'pnpm-lock.yaml'))) packageManager = 'pnpm'
  else if (existsSync(join(cwd, 'yarn.lock'))) packageManager = 'yarn'

  const runCmd = packageManager === 'npm' ? 'npm run' : packageManager

  // ── Framework ────────────────────────────────────────────────────────────
  let framework: Framework | undefined
  let isNextAppRouter = false
  if (has('next')) {
    framework = 'nextjs'
    isNextAppRouter =
      existsSync(join(cwd, 'app')) ||
      existsSync(join(cwd, 'src/app'))
  } else if (has('react') || has('react-dom')) {
    framework = 'react'
  } else if (has('vue') || has('@vue/core')) {
    framework = 'vue'
  } else if (has('@sveltejs/kit') || has('svelte')) {
    framework = 'svelte'
  } else if (has('express')) {
    framework = 'express'
  } else if (has('fastify')) {
    framework = 'fastify'
  } else if (has('hono')) {
    framework = 'hono'
  }

  // ── Test runner ──────────────────────────────────────────────────────────
  let testRunner: TestRunner | undefined
  if (has('vitest')) testRunner = 'vitest'
  else if (has('jest') || has('@jest/core') || has('ts-jest')) testRunner = 'jest'
  else if (has('mocha')) testRunner = 'mocha'

  // ── Database / ORM ───────────────────────────────────────────────────────
  let database: Database | undefined
  if (has('@prisma/client') || has('prisma')) database = 'prisma'
  else if (has('drizzle-orm')) database = 'drizzle'
  else if (has('@supabase/supabase-js') || has('@supabase/ssr')) database = 'supabase'
  else if (has('mongoose')) database = 'mongoose'
  else if (has('typeorm')) database = 'typeorm'
  else if (has('pg') || has('postgres')) database = 'pg'
  else if (has('better-sqlite3')) database = 'better-sqlite3'

  // ── State management ─────────────────────────────────────────────────────
  let stateLib: StateLib | undefined
  if (has('zustand')) stateLib = 'zustand'
  else if (has('@reduxjs/toolkit') || has('redux')) stateLib = 'redux'
  else if (has('@tanstack/react-query') || has('@tanstack/query-core')) stateLib = 'tanstack-query'
  else if (has('jotai')) stateLib = 'jotai'
  else if (has('recoil')) stateLib = 'recoil'

  // ── CSS ──────────────────────────────────────────────────────────────────
  let cssApproach: CssApproach | undefined
  if (has('tailwindcss')) cssApproach = 'tailwind'
  else if (has('styled-components')) cssApproach = 'styled-components'
  else if (has('@emotion/styled') || has('@emotion/react')) cssApproach = 'emotion'
  else if (has('sass') || has('node-sass')) cssApproach = 'sass'

  // ── UI lib ───────────────────────────────────────────────────────────────
  let uiLib: UiLib | undefined
  if (
    existsSync(join(cwd, 'src/components/ui')) ||
    existsSync(join(cwd, 'components/ui'))
  ) {
    uiLib = 'shadcn'
  } else if (hasPattern(/@radix-ui\//)) {
    uiLib = 'radix'
  } else if (has('@chakra-ui/react')) {
    uiLib = 'chakra'
  } else if (has('@mantine/core')) {
    uiLib = 'mantine'
  } else if (has('@mui/material')) {
    uiLib = 'mui'
  }

  // ── Linter / formatter ───────────────────────────────────────────────────
  const linter = has('eslint') ? 'eslint' as const : has('biome') ? 'biome' as const : undefined
  const formatter = has('prettier') ? 'prettier' as const : has('biome') ? 'biome' as const : undefined

  // ── Commit conventions ───────────────────────────────────────────────────
  let commitConvention: CommitConvention | undefined
  if (has('@commitlint/cli') || has('commitlint') || has('commitizen') || has('@commitlint/config-conventional')) {
    commitConvention = 'conventional-commits'
  } else if (has('gitmoji-cli')) {
    commitConvention = 'gitmoji'
  }

  // ── Deploy target ────────────────────────────────────────────────────────
  let deployTarget: DeployTarget | undefined
  if (existsSync(join(cwd, 'vercel.json')) || existsSync(join(cwd, '.vercel'))) deployTarget = 'vercel'
  else if (existsSync(join(cwd, 'netlify.toml'))) deployTarget = 'netlify'
  else if (existsSync(join(cwd, 'fly.toml'))) deployTarget = 'fly'
  else if (existsSync(join(cwd, 'Dockerfile')) || existsSync(join(cwd, 'docker-compose.yml'))) deployTarget = 'docker'

  // ── Path alias (from tsconfig) ───────────────────────────────────────────
  let pathAlias: string | undefined
  const tsconfigPath = join(cwd, 'tsconfig.json')
  if (existsSync(tsconfigPath)) {
    try {
      const tsconfig = JSON.parse(readFileSync(tsconfigPath, 'utf-8'))
      const paths = tsconfig?.compilerOptions?.paths
      if (paths) {
        const aliases = Object.keys(paths)
        const atAlias = aliases.find(a => a.startsWith('@/') || a === '@/*')
        if (atAlias) pathAlias = '@/'
        else if (aliases.length > 0) pathAlias = aliases[0].replace('/*', '/')
      }
    } catch {
      // tsconfig parse failure is non-fatal
    }
  }

  // ── Monorepo ─────────────────────────────────────────────────────────────
  const hasMonorepo = !!(
    pkg.workspaces ||
    existsSync(join(cwd, 'turbo.json')) ||
    existsSync(join(cwd, 'nx.json')) ||
    existsSync(join(cwd, 'lerna.json')) ||
    existsSync(join(cwd, 'pnpm-workspace.yaml'))
  )

  const hasSupabaseLocal = existsSync(join(cwd, 'supabase'))

  // ── Command set ──────────────────────────────────────────────────────────
  const findScript = (...names: string[]) =>
    names.find(n => n in scripts)

  const devScript = findScript('dev', 'start:dev', 'develop')
  const buildScript = findScript('build', 'compile')
  const testScript = findScript('test', 'test:unit', 'test:all')
  const lintScript = findScript('lint', 'eslint')
  const typecheckScript = findScript('typecheck', 'type-check', 'tsc', 'check:types')
  const formatScript = findScript('format', 'fmt', 'prettier')
  const dbMigrateScript = findScript('db:migrate', 'db:push', 'prisma:migrate', 'drizzle-kit:push')
  const dbGenerateScript = findScript('db:generate', 'prisma:generate', 'drizzle-kit:generate')
  const huskyPreCommit = existsSync(join(cwd, '.husky/pre-commit'))

  // single-file test invocation
  let testSingle: string | undefined
  if (testRunner === 'vitest') testSingle = 'vitest run <path/to/file.test.ts>'
  else if (testRunner === 'jest') testSingle = 'jest <path/to/file.test.ts>'

  // pre-commit directive — what to always run before committing
  let preCommit: string | undefined
  if (huskyPreCommit) {
    preCommit = `${runCmd} lint && ${runCmd} typecheck` // safe default
    if (typecheckScript && lintScript) {
      preCommit = `${runCmd} ${lintScript} && ${runCmd} ${typecheckScript}`
    }
  } else if (typecheckScript && lintScript) {
    preCommit = `${runCmd} ${lintScript} && ${runCmd} ${typecheckScript}`
  } else if (typecheckScript) {
    preCommit = `${runCmd} ${typecheckScript}`
  }

  const commands: CommandSet = {
    dev: devScript ? `${runCmd} ${devScript}` : undefined,
    build: buildScript ? `${runCmd} ${buildScript}` : undefined,
    test: testScript ? `${runCmd} ${testScript}` : undefined,
    testSingle,
    lint: lintScript ? `${runCmd} ${lintScript}` : undefined,
    typecheck: typecheckScript ? `${runCmd} ${typecheckScript}` : undefined,
    format: formatScript ? `${runCmd} ${formatScript}` : undefined,
    preCommit,
    dbMigrate: dbMigrateScript ? `${runCmd} ${dbMigrateScript}` : undefined,
    dbGenerate: dbGenerateScript ? `${runCmd} ${dbGenerateScript}` : undefined,
  }

  const stack: StackInfo = {
    framework,
    language: (has('typescript') || existsSync(tsconfigPath)) ? 'typescript' : 'javascript',
    testRunner,
    database,
    stateLib,
    cssApproach,
    uiLib,
    packageManager,
    linter,
    formatter,
    commitConvention,
    deployTarget,
    isNextAppRouter,
    hasMonorepo,
    hasSupabaseLocal,
    pathAlias,
  }

  return {
    name: pkg.name ?? 'untitled',
    description: pkg.description,
    version: pkg.version,
    scripts,
    allDeps,
    stack,
    commands,
  }
}
