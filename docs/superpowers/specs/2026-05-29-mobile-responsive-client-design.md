# Mobile Responsive Pass — Client

**Date:** 2026-05-29
**Approach:** A — Targeted fixes following existing repo patterns.

## Problem

Client UI (React + Vite + Mantine + Bootstrap/reactstrap) does not display well on
mobile. Goal: full responsive across all pages (phone portrait ~360px, tablet ~768px,
desktop) without introducing new dependencies or large refactors.

## Root causes found

| # | Location | Problem |
|---|----------|---------|
| 1 | `src/layout/layout.tsx` header (`padding: '10px 40px'`) | 80px fixed horizontal padding eats space on phones; logo + burger + theme + logout crowd a 360px row |
| 2 | 8 quantity table components + `pages/index.tsx`, `pages/lostBranch.tsx` | Bare `<Table>` with no `Table.ScrollContainer` overflows the viewport and breaks page width on mobile |
| 3 | `src/index.css` | Crude `@media (max-width: 500px)` with magic padding; breakpoint does not match Mantine `sm` (768) |
| 4 | `src/pages/login.tsx` (`Box width: 70%`) | Fixed 70% card width is cramped on phones; double-nested Grid + 20px padding compounds it |

The 4 dashboard quantity components (`quantityDay`, `quantityHour`, `quantityMonth`,
`quantityYear`) already wrap their tables in `Table.ScrollContainer` — this is the
canonical pattern to copy for the others.

The map page (`pages/map.tsx`) already adapts to mobile via `getInitialPanelState`
(`window.innerWidth < 768`). It is out of scope except for verifying panel tables.

## Changes

### 1. Header — `src/layout/layout.tsx`
- Replace fixed `padding: '10px 40px'` with responsive horizontal padding: small on
  mobile (~8–12px), 40px on `sm+`. Use Mantine responsive style props or a CSS class.
- Shrink logo on mobile: `w={70}` at `base`, `100` at `sm+`.
- Keep the title `visibleFrom="sm"` (already correct).
- Success: burger + logo + theme toggle + logout fit one row with no horizontal
  overflow at 360px.

### 2. Tables → horizontal scroll
Wrap each bare `<Table>` in `<Table.ScrollContainer minWidth={…}>`, mirroring the
existing pattern in `quantityDay`/`quantityHour`/`quantityMonth`/`quantityYear`.
Pick `minWidth` per table so columns stay legible (≈ existing natural width, e.g.
`600`–`800`).

Files:
- `src/components/quantityDailyNT.tsx`
- `src/components/quantityDailyNTSX.tsx`
- `src/components/quantityDailyTB.tsx`
- `src/components/quantityMonthlyNT.tsx`
- `src/components/quantityMonthlyNTSX.tsx`
- `src/components/quantityMonthlyTB.tsx`
- `src/components/quantityYearlyNT.tsx`
- `src/components/quantityYearlyTB.tsx`
- `src/pages/index.tsx`
- `src/pages/lostBranch.tsx`

Map panel tables (`tableCurrentDataMap.tsx`, `tableCurrentPressureDataMap.tsx`,
`lostWaterMap.tsx`): inspect first; only wrap if they overflow inside their panel.

### 3. Global CSS — `src/index.css`
- Replace `@media (max-width: 500px)` with `@media (max-width: 48em)` (768px, matches
  Mantine `sm`).
- Reduce `.main` / `#content` mobile padding so content is not double-padded against
  AppShell `padding="md"`.

### 4. Login — `src/pages/login.tsx`
- Card width responsive instead of fixed `70%`:
  `base: '95%', sm: '70%', md: '50%', lg: 420` (use a max-width so it never gets huge).
- Remove redundant inner Grid nesting if it can be flattened without behaviour change.

## Out of scope
- Map page panel open/close logic.
- Chart modal internals (reactstrap `Modal` `size` already adapts).
- Any data / GraphQL / business-logic change.
- New dependencies.
- Converting tables to card layouts (explicitly chose horizontal scroll).

## Testing
Manual browser viewport check at 360 / 414 / 768 / 1280px:
- No horizontal page overflow at 360px on any page.
- Header controls fit one row.
- Tables scroll horizontally within their container, page does not.
- Login card readable and centered.

Pure CSS/layout changes — no unit tests added.
