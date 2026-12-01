# Power BI Sales Dashboard — built end-to-end with Claude Code + Power BI MCP

A 3-page executive sales dashboard in **Power BI Project (PBIP)** format, where the semantic-model measures, report pages, visuals and theme were authored by **Claude Code** through the **Power BI Modeling MCP server** and the **Power BI report-authoring CLI**, then validated and screenshot-checked live in Power BI Desktop. No visuals were dragged and dropped by hand.

![Executive Overview](_brief/screenshots/Executive%20Overview.png)

---

## Dashboard pages

| Page | Question it answers | Visuals |
|---|---|---|
| **Executive Overview** | How much did we really sell and earn after cancellations and returns? | 6 KPI cards · Net vs Gross sales by month · Net sales by category · Net sales by region · Net profit margin by month |
| **Performance Drivers** | Which regions, categories, channels, reps and products drive net sales? | Ranked bars by region / category / channel / product · Sales-rep scorecard table |
| **Order Health** | How big is the cancellation/return problem and where is it concentrated? | 5 status KPIs · Orders by status · Monthly orders by status · Lost sales by category · Cancelled & returned order list |

Every page has a page navigator and dropdown slicers (Region, Sales Channel, Customer Segment) in the header band.

<details>
<summary><b>Performance Drivers</b></summary>

![Performance Drivers](_brief/screenshots/Performance%20Drivers.png)
</details>

<details>
<summary><b>Order Health</b></summary>

![Order Health](_brief/screenshots/Order%20Health.png)
</details>

### Key findings (Jan – 18 Nov 2025, 50 orders)

- **₹14.31 L** booked, but **38.6 % (₹5.52 L)** was lost to cancelled and returned orders, leaving **₹8.79 L net sales** at a **24.6 % net margin**.
- **24 %** of orders were cancelled and **14 %** returned; delivery rate is **44 %**.
- **South** and **Electronics** lead net sales; Electronics also loses the most revenue to cancellations and returns.
- **Ananya Rao** is the top sales rep by net sales.

---

## Semantic model

Star schema: one fact table and a calendar table, with all measures in a dedicated `_Measures` table.

| Table | Role |
|---|---|
| `SalesData` | Fact table: 50 orders, 22 columns (region, city, segment, rep, channel, category, product, quantity, price, discount, sales, cost, profit, payment method, order status) |
| `Date` | DAX calendar table marked as the date table; 1 relationship `SalesData[Order Date] → Date[Date]` |
| `_Measures` | 30 measures, organised in display folders |

**Measures added by the automation** (existing measures were not modified):

| Measure | Definition |
|---|---|
| Net Sales | `CALCULATE([Total Sales], KEEPFILTERS(NOT SalesData[Order Status] IN {"Cancelled","Returned"}))` |
| Net Profit | Same filter applied to `[Total Profit]` |
| Net Profit Margin % | `DIVIDE([Net Profit], [Net Sales])` |
| Net Orders | Same filter applied to `[Total Orders]` |
| Net Average Order Value | `DIVIDE([Net Sales], [Net Orders])` |
| Lost Sales | `[Total Sales]` for Cancelled + Returned orders |
| Lost Sales % | `DIVIDE([Lost Sales], [Total Sales])` |
| Shipped Orders | Orders with status Shipped |
| Cancellation Rate % | `DIVIDE(COALESCE([Cancelled Orders],0), [Total Orders])` |
| Return Rate % | `DIVIDE(COALESCE([Returned Orders],0), [Total Orders])` |

Each new measure was checked with DAX queries against the live model: no measure errors, and `Net Sales + Lost Sales = Total Sales`.

---

## How the automation works

```
            ┌──────────────────────────────┐
            │          Claude Code          │
            │  (plans, writes, verifies)    │
            └──────┬───────────────┬────────┘
                   │               │
   Power BI Modeling MCP     powerbi-report-author CLI
   (semantic model, DAX)     (PBIR validate / preview / screenshot)
                   │               │
                   ▼               ▼
        ┌───────────────────────────────────┐
        │   Power BI Desktop (PBIP project)  │
        │   live model  +  Desktop bridge    │
        └───────────────────────────────────┘
                   │
                   ▼
   TMDL files (model)  +  PBIR JSON files (report)  →  Git
```

| Tool | What it did in this project |
|---|---|
| **Power BI Modeling MCP** (`powerbi-modeling-mcp`) | Connected to the model running in Power BI Desktop, profiled the data with DAX queries, created the 10 new measures, checked them for errors and exported the model back to TMDL |
| **powerbi-report-author CLI** (`@microsoft/powerbi-report-authoring-cli`) | Looked up visual roles and formatting properties, validated every PBIR file (0 errors / 0 warnings), opened the PBIP in Desktop and captured page screenshots |
| **Power BI Desktop bridge** (Desktop 2.157+) | Lets the CLI open the PBIP in Desktop, check its status and capture rendered pages |
| **Node.js generator** ([`_brief/generate-pbir.js`](_brief/generate-pbir.js)) | Turns the approved spec into PBIR pages, visuals, theme and filters, so the whole report can be rebuilt with one command |

### Workflow followed

1. **Inspect.** Verified the PBIP/PBIR structure, the tables, the relationship and the existing measures, and checked that the tools worked.
2. **Plan.** Settled the audience, sales basis, page plan and look, then wrote a locked spec with a grid layout contract per page ([`_brief/report-spec.md`](_brief/report-spec.md)) and approved it before building.
3. **Model.** Added the measures through the MCP, checked them with DAX, and persisted them to TMDL.
4. **Author.** Generated the theme (`SalesCorporateCool`), 3 pages and 40 visuals as PBIR JSON.
5. **Validate.** Ran `powerbi-report-author validate`, which reports schema, role-binding, formatting and theme errors.
6. **Preview and review.** Opened the report in Desktop, screenshotted every page and reviewed them. Two issues found this way were fixed: a reversed month axis and over-smoothed trend lines.

---

## Repository structure

```
salesanalysis_powerbi.pbip              ← open this in Power BI Desktop
salesanalysis_powerbi.SemanticModel/    ← model as TMDL (tables, relationship, measures)
salesanalysis_powerbi.Report/           ← report as PBIR JSON (pages, visuals, theme)
_brief/
  report-spec.md                        ← approved spec + canonical design contract (YAML)
  generate-pbir.js                      ← regenerates all pages/visuals/theme
  theme-base.json                       ← theme source
  screenshots/                          ← rendered pages from Power BI Desktop
```

## Run it yourself

1. Install **Power BI Desktop** (version 2.157 or later for the automation bridge).
2. Open `salesanalysis_powerbi.pbip`.
3. **Data source:** the `SalesData` query reads an Excel file (`PowerBI_Sales_Dashboard_Test_Data.xlsx`, sheet `SalesData`). The data file is not in this repo. To refresh, point the query's file path at your own copy.

To rebuild the report pages from the spec (with Desktop closed):

```bash
node _brief/generate-pbir.js
npm install -g @microsoft/powerbi-report-authoring-cli@latest
powerbi-report-author validate salesanalysis_powerbi.Report
powerbi-report-author preview salesanalysis_powerbi.pbip --host desktop
```

## Lessons learned

- **Work on the PBIP, not a PBIX backup.** The MCP connects to whichever model Desktop has open.
- **Don't save in Desktop while report files are being generated.** Desktop's save writes its in-memory report over the PBIR files on disk. The generator makes recovering from that a single command.
- Recent Desktop builds report `hasUnsavedChanges: true` even for an untouched PBIP, so loading new PBIR means restarting Desktop instead of reloading it.
- In PBIR, `cardVisual` uses the `Data` role (not `Fields`), single-series bars need `dataPoint.defaultColor`, and the theme's internal `name` must match the registered file name.

## Tech stack

Power BI Desktop (PBIP · PBIR · TMDL) · DAX · Power Query (M) · Power BI Modeling MCP · Power BI report-authoring CLI · Claude Code · Node.js
