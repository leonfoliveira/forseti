# Webapp application agent guide

This file applies to `applications/webapp/` and all of its source and test files.

## Project overview

- React 19 and TypeScript single-page application built with Vite 8.
- Redux Toolkit stores application and dashboard state.
- React Router 7 provides slug-based contest routes.
- Tailwind CSS 4 and Shadcn-style components provide styling and UI primitives.
- React Hook Form and Joi validate and manage forms.
- i18next provides English and Portuguese translations.
- Axios is the HTTP adapter; browser local storage, SSE, and the console logger are the other infrastructure adapters.
- Run commands from this directory:

  ```bash
  cd applications/webapp
  npm ci
  ```

## Source layout

- `src/app/`: React pages, layouts, providers, routing, hooks, Redux store, shared components, and application entry points.
- `src/app/[slug]/`: contest-slug routes and role-specific dashboard pages.
- `src/app/_lib/component/`: reusable display, form, layout, feedback, i18n, and Shadcn components.
- `src/app/_lib/store/`: Redux store and slices.
- `src/service/`: application use-case implementations.
- `src/port/input/usecase/`: input use-case interfaces.
- `src/port/output/`: repository, SSE, and logger output interfaces.
- `src/port/dto/`: request and response DTOs.
- `src/adapter/`: Axios, S3, local-storage, SSE, and console logger implementations.
- `src/domain/`: enums and domain exception types.
- `src/util/`: shared pure utilities.
- `src/config/composition.ts`: dependency composition for services, repositories, and listeners.
- `src/config/env.ts`: Vite environment variables.
- `src/config/routes.ts`: route path definitions.
- `public/locales/en/` and `public/locales/pt/`: translation JSON.
- `test/`: Jest tests, with source packages mirrored where practical.

The app follows an adaptation of hexagonal architecture:

1. UI components depend on input use-case interfaces and Redux state. Output ports with no application logic (SSE listeners, `KeyValueRepository`, `Logger`) may be exposed directly through the composition root.
2. Services implement input use-cases and orchestrate output repositories.
3. Infrastructure adapters implement repository/listener output interfaces.
4. `config/composition.ts` is the runtime composition root.

Do not have UI components or services import Axios, S3, EventSource, or browser APIs directly, and log through the `Logger` port instead of `console`. Put infrastructure behavior behind `port/output`.

## Setup and package management

Use Node.js 26, matching CI. Install exactly from the lockfile:

```bash
npm ci
```

Do not hand-edit `package-lock.json`; use `npm install <package>` or `npm install --save-dev <package>` and commit the lockfile changes.

## Common commands

```bash
# Start Vite on port 5173
npm run dev

# Type-check and produce the production build
npm run build

# Run ESLint
npm run lint

# Apply the configured ESLint fixes, then format with Prettier
npm run format

# Run all Jest tests
npm run test

# Run Jest in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Validate i18next usage and English/Portuguese key consistency
npm run i18n:lint

# Run the Vite preview server
npm run preview
```

Run focused Jest tests while developing:

```bash
npm run test -- test/service/ContestService.test.ts
npm run test -- test/app/'[slug]'/signIn/SignInPage.test.tsx
```

CI runs `npm ci`, `npm run lint`, `npm run i18n:lint`, `npm run test:coverage`, and `npm run build` (see `.github/workflows/check-webapp.yaml`).

## TypeScript, imports, and React conventions

- Keep strict TypeScript enabled and avoid introducing avoidable `any` casts.
- Use the `@/` alias for source imports and `@/test/` for test imports.
- ESLint enforces sorted imports and exports. Let `npm run format` organize them.
- ESLint also rejects unused imports.
- React function components and hooks use typed props/interfaces.
- Use Redux Toolkit slices and typed `useAppDispatch`, `useAppSelector`, and `useAppStore` hooks.
- Preserve lazy loading for route-level pages in `src/app/Router.tsx`.
- Route paths belong in `src/config/routes.ts`; do not duplicate hardcoded contest paths in feature code.
- Keep `public/locales/en/translation.json` and `public/locales/pt/translation.json` consistent. i18n lint and `script/check-translations.js` reject missing or extra keys.
- Use the existing i18n formatting components for dates, durations, numbers, and messages.
- Reuse shared components under `src/app/_lib/component/` and the Shadcn primitives under `_lib/component/shadcn/` before creating one-off UI.
- Use Sonner through `useToast` for user notifications.
- Use existing loading, error, confirmation, and disconnection patterns.
- Dashboard providers render `ListenerStatusMarker`, a hidden `listener-status` element whose
  `data-status` is the live-update listener status. Regression tests wait on it; keep it in
  every dashboard provider.
- Every button that trigger an async action should use the `AsyncButton` component to handle loading and error states consistently.

## Accessibility

The webapp targets WCAG 2.2 AA, including use with a screen reader and keyboard only.

- Render every page through `Page`, which provides the `<main>` landmark the skip link targets and moves focus to it after navigation. Pass `heading` unless the page renders its own visible `<h1>`.
- Give every icon-only control a translated `aria-label`; Lucide icons are `aria-hidden`, so a tooltip alone does not name a button. A tooltip trigger must be focusable (a button).
- Do not convey information only through colour, symbols or position: add `sr-only` text (and `aria-hidden` on the symbols) as `ProblemStatusBadge` does.
- Name every form control. `ControlledField` links its label, description and error; controls rendered without a visible label, such as table cells, need an `aria-label`.
- Use `role="alert"` for urgent banners and `role="status"` for informational ones; toasts are already announced.
- Use the theme tokens and keep text at 4.5:1 and control borders and focus rings at 3:1 in both themes; do not lower the opacity of text or focus-ring colours.
- `npm run lint` applies `eslint-plugin-jsx-a11y` (strict). Add an `expectNoA11yViolations` check (`test/a11y/axe.ts`, jest-axe) to tests of new pages and shared components.

## Styling

- Tailwind CSS 4 is configured through Vite.
- Global styles live in `src/app/globals.css`.
- Shadcn components are source-owned components under `_lib/component/shadcn/`.
- Keep Tailwind utility classes readable and let `npm run format` order them with the Tailwind Prettier plugin.
- Use existing theme/provider patterns instead of introducing independent theme state.

## HTTP, SSE, and state conventions

- `src/adapter/axios/AxiosClient.ts` is the common HTTP client.
- Axios repositories should only translate typed DTOs and API paths; application logic belongs in services.
- Signed upload/download behavior belongs in attachment adapters and service helpers. Upload URLs are signed for the exact `size` and `contentType` sent when requesting them, so upload the same `File` unchanged; `S3BucketRepository.upload` throws when the bucket refuses it.
- Preserve API base paths beginning with `/v1` and the core application's route contracts.
- DTO types in `src/port/dto/` follow the JSON Schemas in `contracts/api/`. `test/contract/ApiContract.test.ts`
  validates the mocks in `test/mock/response/MockDTOs.ts` against them, so keep the mocks typed and complete.
- SSE listener interfaces live in `src/port/output/sse/`; implementations live in `src/adapter/sse/`.
- Update the composition root when adding or replacing a repository, service, or listener.
- Environment variables must use Vite's `VITE_*` names in `src/config/env.ts`.
- Do not commit secrets or telemetry collector credentials.

## Testing

Jest uses:

- `jsdom`
- `ts-jest`
- tests under `test/`
- the `@/` and `@/test/` module aliases
- CSS module mocking through `identity-obj-proxy`
- `test/jest.setup.tsx` for global DOM/UUID/router/component mocks
- 90% global line and branch coverage thresholds

Test conventions:

- Mirror source paths under `test/`, for example `src/service/ContestService.ts` to `test/service/ContestService.test.ts`.
- Use Testing Library and `renderWithProviders` or `renderHookWithProviders` for components/hooks that need Redux, i18n, router, or tooltip context.
- Mock `@/config/composition` through the global Jest setup unless a test explicitly replaces it.
- Use `jest-mock-extended` and existing `MockDTOs` for typed mocks and response fixtures.
- Use fake timers where asynchronous UI timing or countdown behavior requires them.
- Keep tests UTC; Jest setup sets `process.env.TZ = "UTC"`.
- Test role-specific dashboard pages and shared pages separately where behavior differs.
- Test success and expected error/loading branches for services and UI flows.

Coverage excludes the generated Shadcn components, `src/config`, `src/domain`, and `src/port` by design. Keep 90% line and branch coverage for the remaining collected source.

## Adding or changing a feature

1. Search for a similar page/service/repository pair and preserve its package placement.
2. Update DTOs and input/output interfaces before changing services or adapters.
3. Implement or update the service and Axios/local-storage/SSE adapter.
4. Wire dependencies in `src/config/composition.ts`.
5. Add or update routes, role-specific pages, Redux slices/providers, and shared components.
6. Add matching English and Portuguese translation keys.
7. Add mirrored unit/component tests and update mocks where needed.
8. Run the focused test, lint, i18n lint, coverage, and build.

## Before completing a change

- Run `npm run lint`.
- Run `npm run i18n:lint` for any copy or locale change.
- Run the smallest relevant Jest test, then `npm run test:coverage`.
- Run `npm run build` to validate TypeScript and Vite bundling.
- Review `public/locales/en/translation.json` and `public/locales/pt/translation.json` for matching keys.
- Do not edit `coverage/`, `dist/`, `build/`, or `tsconfig.tsbuildinfo` as source.
