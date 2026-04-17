# Force Explorer

A VS Code extension for exploring Salesforce org data natively — browse the data model, metadata, records, and Tooling API objects without leaving the editor.

## Features

- **Schema** — Browse all SObjects, their fields (with type, length, relationships) and child relationships. Lazy-loaded with a 5-minute cache.
- **Metadata** — Explore metadata types and components (Apex classes, Flows, Profiles, Custom Objects, …). Retrieve any component directly into your workspace.
- **Data** — Run SOQL queries and browse results as an expandable tree.
- **Tooling API** — Quick-access preset queries (Apex classes, triggers, debug logs, code coverage) plus a custom Tooling SOQL runner.

## Requirements

- [Salesforce CLI (`sf`)](https://developer.salesforce.com/tools/salesforcecli) installed and on `PATH`
- At least one org authenticated via `sf org login web` or `sf org login jwt`

## Usage

1. Open the **Force Explorer** panel in the Activity Bar (cloud icon).
2. Click the status bar item or run **Force Explorer: Set Active Org** to pick an authenticated org.
3. Expand **Schema**, **Metadata**, **Data**, or **Tooling** to start browsing.

| Action | How |
|---|---|
| Switch org | Click `☁ <alias>` in the status bar |
| Refresh a view | Click the ↺ icon in the view title bar |
| Copy a field API name | Right-click a field → **Copy API Name** |
| Retrieve a metadata component | Right-click a component → **Retrieve** |
| Run SOQL | Click ▶ in the Data view title bar |
| Run Tooling SOQL | Click ▶ in the Tooling view title bar, or select a preset |

## Extension Settings

| Setting | Default | Description |
|---|---|---|
| `forceExplorer.defaultOrg` | — | Default org alias on startup |
| `forceExplorer.schemaCacheTtlSeconds` | `300` | Schema describe cache TTL |
| `forceExplorer.metadataCacheTtlSeconds` | `120` | Metadata list cache TTL |
