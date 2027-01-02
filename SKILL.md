---
name: react-code-organizer
description: Modify, extend, refactor or reorganize existing React JS/TS source code while keeping a clean, feature-based folder and file structure. Use whenever the user shares or points to an existing React project and asks to add a feature, fix a bug, change UI, split a large component, rename or move files, or clean up project structure, even if they do not mention folders or architecture.
---

# React Code Organizer

Change existing React code so the result is clean, easy to navigate, and still works exactly as before except for what was requested.

## Priorities

When rules conflict, the earlier one wins:

1. The user's current request.
2. Do not break existing behavior.
3. Follow the project's existing conventions.
4. Apply the structure and rules below.

## Step 1: Read before editing

- Print the file tree (skip `node_modules`, `dist`, `build`, `.next`).
- Read `package.json` to find the framework (Vite, CRA, Next.js), language (JS or TS), styling, routing, state and data libraries, and scripts.
- Read the files you will touch, plus everything that imports them.
- Record the current conventions: file naming, export style, import aliases.
- Run the build and tests once, so you know which errors existed before you started.

Keep the project's language and libraries. Do not convert JS to TS, swap styling systems, or add dependencies unless asked.

## Step 2: Choose the scope

- **Feature or fix:** change only what is needed. Put new files in the right place, but do not move old ones. Mention structural problems you notice at the end.
- **Refactor or reorganize:** show the old-to-new file map first and wait for approval before moving files.

## Step 3: Folder structure

Use this for new code, or when asked to reorganize.

```
src/
├── app/                  # App entry, router, providers, global layout
├── features/             # One folder per business feature
│   └── products/
│       ├── api/          # productApi.js
│       ├── components/   # ProductCard.jsx, ProductList.jsx
│       ├── hooks/        # useProducts.js
│       ├── utils/        # formatProductPrice.js
│       ├── ProductsPage.jsx
│       └── index.js      # Public exports of this feature
├── components/           # Shared UI used by 2+ features
│   ├── ui/               # Button, Input, Modal
│   └── layout/           # Header, Sidebar
├── hooks/                # Shared hooks
├── lib/                  # Configured clients (axios, query client)
├── utils/                # Shared pure functions
├── constants/
├── assets/
└── styles/
```

- Start code inside its feature. Move it to a shared folder only when a second feature needs it.
- Create a folder only when there is a file to put in it.
- Features import from shared folders. To use another feature, import from its `index.js`.
- Shared folders never import from `features/`.

**Next.js:** keep routing in `app/` or `pages/` as the framework requires. Route files stay thin and render components from `features/`. Preserve `"use client"` boundaries.

## Naming

Apply these only where the project has no convention of its own.

| Item | Style | Example |
|---|---|---|
| Component file | PascalCase | `ProductCard.jsx` |
| Hook | camelCase with `use` | `useProducts.js` |
| Util or API file | camelCase | `formatPrice.js` |
| Folder | kebab-case | `order-history/` |
| Constant | UPPER_SNAKE_CASE | `MAX_UPLOAD_SIZE` |
| Event handler | `handle` + event | `handleSubmit` |
| Boolean | `is`, `has`, `can` | `isLoading` |

## Component rules

- One exported component per file.
- Split a component when it mixes data fetching, logic and a lot of markup. Around 150 lines is a signal to check, not a hard limit.
- Move reusable stateful logic into hooks, and HTTP calls into `api/`.
- Compute derived values during render instead of syncing them with `useEffect`.
- Use stable keys in lists, not the array index, when items can move.
- Handle loading, empty and error states for fetched data.

## Step 4: Edit safely

- Make small, focused changes. Do not reformat untouched code.
- Move files with `git mv` when the project uses Git, then update every import, including dynamic imports, test mocks and CSS paths.
- Do not delete code that looks unused until a search confirms it.

## Step 5: Verify and report

Run whichever scripts exist: lint, type check, test, build. Compare with the results from step 1.

Report briefly:

- What changed and why.
- Files added, moved or removed, as a short tree.
- What you verified, and what you could not run.
- Problems noticed but left alone.s