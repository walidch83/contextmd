import type { StackInfo, Convention } from '../types.js'

// ─── Inference rules ──────────────────────────────────────────────────────────
// Each rule: { condition, convention?, doNot? }
// Applied in order. First match wins within each category.

interface Rule {
  condition: (stack: StackInfo, deps: Record<string, string>) => boolean
  convention?: string
  doNot?: string
  inferredFrom: string
}

const RULES: Rule[] = [
  // ── State management ────────────────────────────────────────────────────
  {
    condition: s => s.stateLib === 'zustand',
    doNot: 'Do not introduce Redux or Redux Toolkit — state management is Zustand',
    inferredFrom: 'dep:zustand',
  },
  {
    condition: s => s.stateLib === 'tanstack-query',
    doNot: 'Do not store server state in useState or useReducer — use TanStack Query',
    inferredFrom: 'dep:@tanstack/react-query',
  },
  {
    condition: s => s.stateLib === 'jotai',
    doNot: 'Do not use Redux or Zustand — state management is Jotai',
    inferredFrom: 'dep:jotai',
  },

  // ── Database ────────────────────────────────────────────────────────────
  {
    condition: s => s.database === 'prisma',
    doNot: 'Do not write raw SQL — use Prisma ORM for all database access',
    inferredFrom: 'dep:prisma',
  },
  {
    condition: s => s.database === 'drizzle',
    doNot: 'Do not write raw SQL — use Drizzle ORM for all database access',
    inferredFrom: 'dep:drizzle-orm',
  },
  {
    condition: s => s.database === 'supabase',
    convention: 'Supabase client is configured in one place (e.g. src/supabase.js or @/lib/supabase) — import from there',
    doNot: 'Do not call createClient() directly — use the shared Supabase client',
    inferredFrom: 'dep:@supabase/supabase-js',
  },

  // ── CSS / styling ────────────────────────────────────────────────────────
  {
    condition: s => s.cssApproach === 'tailwind',
    doNot: 'Do not use inline styles or CSS-in-JS — styling is Tailwind utility classes',
    inferredFrom: 'dep:tailwindcss',
  },
  {
    condition: s => s.cssApproach === 'css-modules',
    doNot: 'Do not use inline styles — use CSS Modules (*.module.css)',
    inferredFrom: 'css-modules detected',
  },
  {
    condition: s => s.cssApproach === 'styled-components',
    convention: 'Styling uses styled-components — keep component styles co-located',
    inferredFrom: 'dep:styled-components',
  },

  // ── UI lib ───────────────────────────────────────────────────────────────
  {
    condition: s => s.uiLib === 'shadcn',
    convention: 'UI primitives live in @/components/ui — use them before creating new components',
    inferredFrom: 'src/components/ui detected',
  },
  {
    condition: s => s.uiLib === 'chakra',
    convention: 'UI components use Chakra UI — do not mix with other component libraries',
    inferredFrom: 'dep:@chakra-ui/react',
  },

  // ── Next.js ─────────────────────────────────────────────────────────────
  {
    condition: s => s.isNextAppRouter,
    convention: 'This is a Next.js App Router project — use Server Components by default, add "use client" only when needed',
    inferredFrom: 'nextjs app/ directory detected',
  },
  {
    condition: s => s.isNextAppRouter,
    doNot: 'Do not create files in a pages/ directory — this project uses App Router',
    inferredFrom: 'nextjs app/ directory detected',
  },

  // ── Path aliases ──────────────────────────────────────────────────────────
  {
    condition: s => !!s.pathAlias,
    convention: s => `Use the ${s.pathAlias} path alias for imports — do not use relative paths like ../../`,
    inferredFrom: 'tsconfig paths',
  },

  // ── Monorepo ─────────────────────────────────────────────────────────────
  {
    condition: s => s.hasMonorepo,
    convention: 'Monorepo: run commands from the workspace root with --filter or --workspace flags',
    inferredFrom: 'monorepo config detected',
  },

  // ── Commit conventions ───────────────────────────────────────────────────
  {
    condition: s => s.commitConvention === 'conventional-commits',
    convention: "Commits follow Conventional Commits: type(scope): description (e.g. feat(auth): add OAuth login)",
    inferredFrom: 'dep:@commitlint',
  },
  {
    condition: s => s.commitConvention === 'gitmoji',
    convention: 'Commits use gitmoji prefix (e.g. ✨ new feature, 🐛 bug fix)',
    inferredFrom: 'dep:gitmoji-cli',
  },

  // ── TypeScript ───────────────────────────────────────────────────────────
  {
    condition: (s, deps) => s.language === 'typescript' && 'typescript' in deps,
    doNot: 'Do not use @ts-ignore or any — fix type errors properly',
    inferredFrom: 'dep:typescript',
  },

  // ── Testing ──────────────────────────────────────────────────────────────
  {
    condition: s => s.testRunner === 'vitest',
    convention: 'Tests use Vitest — co-locate test files as *.test.ts beside the file they test',
    inferredFrom: 'dep:vitest',
  },
]

// Convention condition can be a function (for dynamic messages) or a string
type ConventionCondition = Rule['convention']
function resolveConvention(c: ConventionCondition, stack: StackInfo): string | undefined {
  if (typeof c === 'function') return (c as (s: StackInfo) => string)(stack)
  return c
}

export function inferConventions(
  stack: StackInfo,
  allDeps: Record<string, string>
): { conventions: Convention[]; doNots: string[] } {
  const conventions: Convention[] = []
  const doNots: string[] = []

  for (const rule of RULES) {
    if (!rule.condition(stack, allDeps)) continue

    if (rule.convention) {
      const text = resolveConvention(rule.convention, stack)
      if (text) conventions.push({ rule: text, inferredFrom: rule.inferredFrom })
    }
    if (rule.doNot) {
      doNots.push(rule.doNot)
    }
  }

  return { conventions, doNots }
}
