# Team C11 Portal

A front-end planning and demonstration portal for a **proposed usage-based billing and management platform**. Explore the product problem, epics, user stories, sprint plan, requirements, and conceptual system design in one place.

> **Project status:** This is a front-end prototype with illustrative, locally defined sample data. It is not a live billing service: there is no backend, API, authentication, payment processing, or persistent storage. Stories, prices, and architecture are proposals, not approved implementation decisions.

![React](https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)

## Product flow

The animation illustrates the **conceptual** path from application setup through usage metering and billing. It describes the proposed product, not a running backend workflow.

![Animated illustration of the conceptual usage-to-billing flow](assets/usage-billing-flow.gif)

## Explore the portal

| Page | What it covers |
| --- | --- |
| Overview | Product summary, epic/story counts, and stories-per-epic chart |
| Problem | Example challenges the proposed platform aims to address |
| Workflow | Play, pause, step through, and restart a conceptual workflow |
| Epics and user stories | Eight epics and 36 proposed stories across two sprints |
| Story details | User story, proposed requirements, acceptance criterion, edge case, dependencies, and suggested tasks |
| Evaluations | AI-suggested 10-mark evaluations, editable criteria, an overview dashboard, and story comparisons |
| Sprint planning | Story allocation for the two proposed sprints |
| Use case | An illustrative usage-pricing example in Indian rupees |
| Architecture | Interactive conceptual component diagrams |
| Tasks, requirements, docs, and team guide | Suggested work breakdown, searchable requirements, glossary, and onboarding notes |

Use the sidebar to navigate. The portal also includes global search, story-board filtering and sorting, light/dark mode, and print-friendly story details. Evaluation records are saved in the current browser's local storage and are not shared with teammates; initial scores are AI suggestions pending team review, not official marks. Other UI state, including task checkboxes, is not saved.

## Conceptual architecture

The diagram below is a product sketch. It does not imply these services, integrations, or persistence mechanisms have been implemented.

```mermaid
flowchart LR
    app["Applications and customers"] --> events["Usage events"]
    events --> validate["Validate and deduplicate"]
    validate --> meter["Aggregate usage"]
    meter --> pricing["Apply a price version"]
    pricing --> billing["Create billing records"]
    billing --> dashboard["Dashboard and reporting"]
    app --> access["Entitlements and credits"]
    access --> dashboard
    payments["Payment provider sandbox"] <--> billing
```

## Run locally

### Requirements

- Node.js and npm

### Install and start

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite.

### Production build

```bash
npm run build
npm run preview
```

The build runs the TypeScript check before bundling the app with Vite.

## Tech stack

- React 18 and TypeScript
- Vite 6
- React Router for client-side navigation
- Tailwind CSS for styling
- Recharts for the overview chart
- `@xyflow/react` for interactive architecture diagrams

## Project layout

```text
src/
  Arch.tsx      Interactive conceptual architecture diagrams
  data.ts       Sample epics and user stories
  index.css     Global styles
  main.tsx      Application, routes, and overview pages
  pages.tsx     Requirements, tasks, documentation, and guide views
assets/
  usage-billing-flow.gif
```
