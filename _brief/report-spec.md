# Report Spec — Sales Analytics Dashboard

Status: **APPROVED 2026-11-18 — built**. Build notes: header band uses cols 1–5 for the title and 3 columns for the page navigator so page names fit; KPI cards show the value and label only (card reference labels were not implemented; the context values appear in neighbouring visuals). Generator: `_brief/generate-pbir.js` + `_brief/theme-base.json`.

## Report identity
- Report name: salesanalysis_powerbi (existing PBIP report)
- Semantic model: salesanalysis_powerbi.SemanticModel (local TMDL, 3 tables: SalesData, Date, _Measures)
- Audience: Executives / leadership
- Primary purpose: Track sales performance at a glance (net vs gross sales, profit, margin, monthly trend), see which regions/categories/reps drive results, and spot order-health risks (cancellations, returns).
- Delivery target: Local PBIP only. **No publishing.**

## Semantic model binding
- Entry mode:          Local Model
- Workspace name:      n/a
- Workspace ID:        n/a
- Model name:          salesanalysis_powerbi
- Model ID:            n/a
- connectionString:    byPath ../salesanalysis_powerbi.SemanticModel (already set in definition.pbir — unchanged)

## User decisions and constraints
- Scope: 3-page executive dashboard (overview + drill). Phase 1/2 work is not redone.
- Page count: 3
- Interactivity: page navigator on every page (primary navigation); 2–3 dropdown slicers per page in the header band; default cross-filtering between visuals; no drillthrough or bookmarks in the first build.
- Design direction: Corporate Cool (cool grey canvas, slate text, single cyan accent).
- Publishing: none.
- Tooling: powerbi-report-author CLI 0.5.0 (validate/preview/screenshot), Power BI Desktop 2.159 bridge, Power BI Modeling MCP (live model).
- Model edit permissions: ADD new measures only. No existing measure, column, table, or relationship is modified or deleted.
- Accessibility: WCAG AA contrast on text, alt text on every chart, human-readable labels everywhere, % formats on rates.
- Data caveats:
  - Only one year (2025) of data, Jan 1 – Nov 18 2025. November is a partial month. A Year slicer would have one value, so none is used.
  - The Date table covers all of 2025; December has no sales. Trend visuals use only measures that are blank in December, so December drops off the axis.
  - Total Sales / Total Profit (existing) are **gross** and include Cancelled and Returned orders (19 of 50 orders, ₹5.52 L = 38.6% of bookings). The new **Net** measures exclude them and drive the headline.
  - 50 rows only: charts are kept to simple ranked bars and monthly lines; no small multiples or scatter.
  - Page titles state figures for the full, unfiltered period (Jan–Nov 2025); they are static text and do not change with slicers.

## Narrative
- Core story: ₹14.31 L was booked in Jan–Nov 2025, but 39% was lost to cancellations and returns, leaving ₹8.79 L net sales at a 24.6% net margin. South and Electronics drive most net sales; Electronics also loses the most to cancellations and returns.
- Audience promise: In under 10 seconds an executive sees net performance, the trend, the top drivers, and the size of the order-loss problem.
- Key questions answered:
  1. How much did we really sell and earn after cancellations and returns?
  2. How did net sales and margin move month by month?
  3. Which regions, categories, channels, reps, and products drive net sales?
  4. How healthy is order fulfilment, and where do cancellations/returns concentrate?

## Design identity (from the `design` mode Step 1)
- Tone: Corporate Cool — cool grey surface #F1F5F9, white cards with 1px #E2E8F0 border and 8px radius, slate type, Segoe UI Semibold display / Segoe UI body, modular ratio 1.333, low-opacity solid gridlines.
- Signature: Cyan accent (#0E7490) reserved for Net Sales on every page; everything else slate, with amber/red used only for order-loss status.
- Brownfield delta: n/a. The report has one blank page (Page 1, 1280×720) with the default theme; it is reused as page 1 and resized to 1920×1080.

## Page plan
1. **Executive Overview**
   - Archetype: Executive Summary
   - Layout variant: B (KPI-Strip). Six net KPIs of comparable importance; no single hero metric.
   - Purpose: Net performance at a glance plus trend and top drivers.
   - Visuals: 6 KPI cards (Net Sales, Net Profit, Net Profit Margin %, Net Orders, Net Average Order Value, Lost Sales); line chart of Net vs Gross Sales by month; bar chart of Net Sales by Category; bar chart of Net Sales by Region; line chart of Net Profit Margin % by month.
   - Fields/measures: listed in YAML.
   - Slicers/interactions: Region, Sales Channel dropdowns; page navigator.
2. **Performance Drivers**
   - Archetype: Analytical Canvas
   - Layout variant: B (Inline-Slicers). Three slicers is a small filter set, so the content gets full width.
   - Purpose: Rank who and what drives net sales.
   - Visuals: ranked bars of Net Sales by Region, Category, Sales Channel; sales-rep table (Net Sales, Net Profit, Net Profit Margin %, Net Orders); ranked bar of Net Sales by Product.
   - Slicers/interactions: Region, Customer Segment, Sales Channel dropdowns; page navigator.
3. **Order Health**
   - Archetype: Operational Monitor
   - Layout variant: A (4-Up Status). Desk viewing; status KPIs plus four triage panels.
   - Purpose: Size the cancellation/return problem and show where it concentrates.
   - Visuals: 5 KPI cards (Total Orders, Delivery Rate %, Cancellation Rate %, Return Rate %, Lost Sales %); orders by status bar; monthly orders by status stacked column; Lost Sales by Category split by status; exception table of cancelled/returned orders.
   - Slicers/interactions: Region, Sales Channel dropdowns; page navigator.

## Design system summary
- Theme name + base palette: "Sales Corporate Cool", adapted from base.json. Canvas #F1F5F9, cards #FFFFFF, text #0F172A / #334155, cues #CBD5E1.
- Color semantics: Net Sales #0E7490 (cyan); Gross/Total Sales #64748B (slate-500, context only); Net Profit & margin #334155 (slate-700); Lost Sales #B45309 (amber); status: Delivered #0E7490, Shipped #94A3B8, Returned #B45309, Cancelled #B91C1C.
- Typography pairing: Segoe UI Semibold (titles 22pt, KPI values 28pt) + Segoe UI (body/labels 11–12pt).
- Layout pattern: 1920×1080 FHD, 12×12 grid, margin 32, gutter 24, snap 8; header band (title | page navigator | slicers) on row 1.
- Accessibility commitments: AA text contrast, ≥3:1 for chart marks against white, alt text on all charts, no colour-only status cues (status names on axes/legends), rates as %.

## Model requirements
- Existing measures (used, unchanged): Total Sales, Total Orders, Delivered Orders, Returned Orders, Cancelled Orders, Delivery Rate %, Units Sold.
- New measures (home table `_Measures`, all with descriptions and format strings):

| Measure | DAX | Format | Folder |
|---|---|---|---|
| Net Sales | `CALCULATE ( [Total Sales], KEEPFILTERS ( NOT SalesData[Order Status] IN { "Cancelled", "Returned" } ) )` | ₹#,0.00 | Net |
| Net Profit | `CALCULATE ( [Total Profit], KEEPFILTERS ( NOT SalesData[Order Status] IN { "Cancelled", "Returned" } ) )` | ₹#,0.00 | Net |
| Net Profit Margin % | `DIVIDE ( [Net Profit], [Net Sales] )` | 0.0% | Net |
| Net Orders | `CALCULATE ( [Total Orders], KEEPFILTERS ( NOT SalesData[Order Status] IN { "Cancelled", "Returned" } ) )` | #,0 | Net |
| Net Average Order Value | `DIVIDE ( [Net Sales], [Net Orders] )` | ₹#,0 | Net |
| Lost Sales | `CALCULATE ( [Total Sales], KEEPFILTERS ( SalesData[Order Status] IN { "Cancelled", "Returned" } ) )` | ₹#,0.00 | Order Status |
| Lost Sales % | `DIVIDE ( [Lost Sales], [Total Sales] )` | 0.0% | Order Status |
| Shipped Orders | `CALCULATE ( [Total Orders], KEEPFILTERS ( SalesData[Order Status] = "Shipped" ) )` | #,0 | Order Status |
| Cancellation Rate % | `DIVIDE ( COALESCE ( [Cancelled Orders], 0 ), [Total Orders] )` | 0.0% | Order Status |
| Return Rate % | `DIVIDE ( COALESCE ( [Returned Orders], 0 ), [Total Orders] )` | 0.0% | Order Status |

- Expected values (full period, already checked with a read-only DAX query): Net Sales ₹8,79,240.69; Net Profit ₹2,16,713.66; Net Profit Margin 24.6%; Net Orders 31; Net AOV ₹28,363; Lost Sales ₹5,51,903.12 (38.6%); Cancellation Rate 24.0%; Return Rate 14.0%.
- New calculated columns: none.
- Relationship/sort requirements: none. Existing sorts (Month Name → Month Number, Year-Month → YearMonthSort) are reused.

## Canonical design contract

```yaml
Design Brief:
  generated_by: powerbi-report-cli
  contract_version: 1
  mode: greenfield
  design_identity:
    tone: "Corporate Cool — cool grey canvas #F1F5F9, white bordered cards (1px #E2E8F0, radius 8), slate type #0F172A/#334155, Segoe UI Semibold display + Segoe UI body, ratio 1.333, low-opacity solid gridlines #E2E8F0"
    signature: "Cyan #0E7490 reserved for Net Sales on every page; all other measures slate; amber/red only for order-loss status"
  archetype: Executive
  navigation_model: page_navigator
  color_map:
    - measure: _Measures[Net Sales]
      color: "#0E7490"
      tint: "#CFFAFE"
    - measure: _Measures[Total Sales]
      color: "#64748B"
      tint: "#E2E8F0"
    - measure: _Measures[Net Profit]
      color: "#334155"
      tint: "#E2E8F0"
    - measure: _Measures[Net Profit Margin %]
      color: "#334155"
      tint: "#E2E8F0"
    - measure: _Measures[Lost Sales]
      color: "#B45309"
      tint: "#FEF3C7"
    - measure: _Measures[Total Orders]
      color: "#334155"
      tint: "#E2E8F0"
  status_colors:
    Delivered: "#0E7490"
    Shipped: "#94A3B8"
    Returned: "#B45309"
    Cancelled: "#B91C1C"
  pages:
    - name: Executive Overview
      role: landing
      archetype: Executive
      layout_variant: B
      variant_rationale: "Six net KPIs of comparable importance with no single hero metric, so the KPI strip carries the message and two analysis rows explain it."
      reuse_existing_page: "6aa2ff639236d0a48656 (rename 'Page 1' -> 'Executive Overview', resize 1280x720 -> 1920x1080; page is blank)"
      navigation:
        - element: page_navigator
          action: PageNavigation
          target: all pages
          label: "Executive Overview | Performance Drivers | Order Health"
      page_background: "#F1F5F9"
      layout_summary: "Header band (title, navigator, 2 slicers); 6-card net KPI strip; Net vs Gross monthly trend beside Net Sales by Category; Net Sales by Region beside Net Profit Margin % trend."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:   [1,  1,  6,  2]
            nav:      [6,  1,  9,  2]
            filters:  [9,  1, 13,  2]
            kpis:     [1,  2, 13,  4]
            trend:    [1,  4,  8,  9]
            drivers:  [8,  4, 13,  9]
            regions:  [1,  9,  7, 13]
            margin:   [7,  9, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Net sales ₹8.79 L after 39% lost to cancellations & returns"
            purpose: "State the headline before any chart."
          - id: page_nav
            region: nav
            kind: pageNavigator
            purpose: "Move between the three pages."
          - id: region_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Region]
            slicer_type: dropdown
            slot: 1
            of: 2
          - id: channel_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Sales Channel]
            slicer_type: dropdown
            slot: 2
            of: 2
          - id: kpi_net_sales
            region: kpis
            kind: cardVisual
            purpose: "What did we actually sell after cancellations and returns?"
            field_bindings: { value: _Measures[Net Sales], reference_label: _Measures[Total Sales] }
            insight_basis: "Reference label shows gross booked sales for net-vs-gross context."
            color_strategy: measure_match
            slot: 1
            of: 6
          - id: kpi_net_profit
            region: kpis
            kind: cardVisual
            purpose: "What did we earn on fulfilled and in-flight orders?"
            field_bindings: _Measures[Net Profit]
            color_strategy: measure_match
            slot: 2
            of: 6
          - id: kpi_net_margin
            region: kpis
            kind: cardVisual
            purpose: "How profitable are net sales?"
            field_bindings: _Measures[Net Profit Margin %]
            color_strategy: measure_match
            slot: 3
            of: 6
          - id: kpi_net_orders
            region: kpis
            kind: cardVisual
            purpose: "How many orders were not cancelled or returned?"
            field_bindings: { value: _Measures[Net Orders], reference_label: _Measures[Total Orders] }
            insight_basis: "Reference label shows total orders placed."
            color_strategy: measure_match
            slot: 4
            of: 6
          - id: kpi_net_aov
            region: kpis
            kind: cardVisual
            purpose: "What is the typical value of a kept order?"
            field_bindings: _Measures[Net Average Order Value]
            color_strategy: none
            slot: 5
            of: 6
          - id: kpi_lost_sales
            region: kpis
            kind: cardVisual
            purpose: "How much booked revenue was lost?"
            field_bindings: { value: _Measures[Lost Sales], reference_label: _Measures[Lost Sales %] }
            insight_basis: "Reference label shows lost share of gross bookings."
            color_strategy: measure_match
            slot: 6
            of: 6
          - id: net_vs_gross_trend
            region: trend
            kind: lineChart
            purpose: "How did net sales track against gross bookings month by month?"
            field_bindings: { Category: Date[Year-Month], Y: [_Measures[Net Sales], _Measures[Total Sales]] }
            sort_policy: natural_order
            color_strategy: measure_match
            display_names: { "_Measures[Total Sales]": "Gross Sales" }
          - id: net_sales_by_category
            region: drivers
            kind: barChart
            purpose: "Which categories drive net sales?"
            field_bindings: { Category: SalesData[Category], X: _Measures[Net Sales] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: net_sales_by_region
            region: regions
            kind: barChart
            purpose: "Which regions drive net sales?"
            field_bindings: { Category: SalesData[Region], X: _Measures[Net Sales] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: net_margin_trend
            region: margin
            kind: lineChart
            purpose: "Is net profitability stable month to month?"
            field_bindings: { Category: Date[Year-Month], Y: _Measures[Net Profit Margin %] }
            sort_policy: natural_order
            color_strategy: measure_match
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region: { name: trend, pct_of_content: 27 }
          balance_rationale: "KPI strip (18%) carries the headline; the net-vs-gross trend is the widest panel because it explains the gap; three supporting panels of 18-19% each stay readable. No dead bands."

    - name: Performance Drivers
      role: detail
      archetype: Analytical
      layout_variant: B
      variant_rationale: "Three low-cardinality slicers (Region 4, Segment 3, Channel 3) do not justify a filter rail, so content uses full width."
      navigation:
        - element: page_navigator
          action: PageNavigation
          target: all pages
          label: "Executive Overview | Performance Drivers | Order Health"
      page_background: "#F1F5F9"
      layout_summary: "Header band (title, navigator, 3 slicers); three ranked net-sales bars (Region, Category, Channel); sales-rep scorecard table beside ranked product bar."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:    [1,  1,  6,  2]
            nav:       [6,  1,  9,  2]
            filters:   [9,  1, 13,  2]
            by_region: [1,  2,  5,  7]
            by_cat:    [5,  2,  9,  7]
            by_chan:   [9,  2, 13,  7]
            reps:      [1,  7,  7, 13]
            products:  [7,  7, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "South and Electronics lead net sales; Ananya Rao tops reps"
            purpose: "State the leaders before the evidence."
          - id: page_nav
            region: nav
            kind: pageNavigator
            purpose: "Move between the three pages."
          - id: region_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Region]
            slicer_type: dropdown
            slot: 1
            of: 3
          - id: segment_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Customer Segment]
            slicer_type: dropdown
            slot: 2
            of: 3
          - id: channel_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Sales Channel]
            slicer_type: dropdown
            slot: 3
            of: 3
          - id: rank_region
            region: by_region
            kind: barChart
            purpose: "Which regions contribute the most net sales?"
            field_bindings: { Category: SalesData[Region], X: _Measures[Net Sales] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: rank_category
            region: by_cat
            kind: barChart
            purpose: "Which product categories contribute the most net sales?"
            field_bindings: { Category: SalesData[Category], X: _Measures[Net Sales] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: rank_channel
            region: by_chan
            kind: barChart
            purpose: "Which sales channels contribute the most net sales?"
            field_bindings: { Category: SalesData[Sales Channel], X: _Measures[Net Sales] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: rep_scorecard
            region: reps
            kind: tableEx
            purpose: "How does each sales rep perform on net sales, profit, margin and kept orders?"
            field_bindings: [SalesData[Sales Representative], _Measures[Net Sales], _Measures[Net Profit], _Measures[Net Profit Margin %], _Measures[Net Orders]]
            sort_policy: value_desc
            color_strategy: gradient
            conditional_formatting: "Data bar on Net Sales using #0E7490"
          - id: rank_product
            region: products
            kind: barChart
            purpose: "Which products generate the most net sales?"
            field_bindings: { Category: SalesData[Product], X: _Measures[Net Sales] }
            sort_policy: value_desc
            color_strategy: measure_match
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region: { name: reps, pct_of_content: 27 }
          balance_rationale: "Three equal ranking panels (15% each) give dimension leaders equal weight; rep table and product ranking (27% each) get more room because they hold 7 and 12 rows."

    - name: Order Health
      role: detail
      archetype: Operational
      layout_variant: A
      variant_rationale: "Desk-viewed page combining status surveillance (rate KPIs) with triage (where losses concentrate and which orders), matching the 4-Up Status pattern."
      navigation:
        - element: page_navigator
          action: PageNavigation
          target: all pages
          label: "Executive Overview | Performance Drivers | Order Health"
      page_background: "#F1F5F9"
      layout_summary: "Header band (title, navigator, 2 slicers); 5 status KPIs; orders by status beside monthly status mix; lost sales by category beside cancelled/returned order list."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:     [1,  1,  6,  2]
            nav:        [6,  1,  9,  2]
            filters:    [9,  1, 13,  2]
            kpis:       [1,  2, 13,  4]
            status_mix: [1,  4,  7,  8]
            status_mo:  [7,  4, 13,  8]
            loss_cat:   [1,  8,  7, 13]
            exceptions: [7,  8, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "24% of orders cancelled, 14% returned — Electronics loses most"
            purpose: "State the order-health problem."
          - id: page_nav
            region: nav
            kind: pageNavigator
            purpose: "Move between the three pages."
          - id: region_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Region]
            slicer_type: dropdown
            slot: 1
            of: 2
          - id: channel_slicer
            region: filters
            kind: slicer
            field_bindings: SalesData[Sales Channel]
            slicer_type: dropdown
            slot: 2
            of: 2
          - id: kpi_total_orders
            region: kpis
            kind: cardVisual
            purpose: "How many orders were placed?"
            field_bindings: _Measures[Total Orders]
            color_strategy: measure_match
            slot: 1
            of: 5
          - id: kpi_delivery_rate
            region: kpis
            kind: cardVisual
            purpose: "What share of orders were delivered?"
            field_bindings: { value: _Measures[Delivery Rate %], reference_label: _Measures[Delivered Orders] }
            insight_basis: "Reference label shows delivered order count."
            color_strategy: semantic
            slot: 2
            of: 5
          - id: kpi_cancel_rate
            region: kpis
            kind: cardVisual
            purpose: "What share of orders were cancelled?"
            field_bindings: { value: _Measures[Cancellation Rate %], reference_label: _Measures[Cancelled Orders] }
            insight_basis: "Reference label shows cancelled order count."
            color_strategy: semantic
            slot: 3
            of: 5
          - id: kpi_return_rate
            region: kpis
            kind: cardVisual
            purpose: "What share of orders were returned?"
            field_bindings: { value: _Measures[Return Rate %], reference_label: _Measures[Returned Orders] }
            insight_basis: "Reference label shows returned order count."
            color_strategy: semantic
            slot: 4
            of: 5
          - id: kpi_lost_pct
            region: kpis
            kind: cardVisual
            purpose: "What share of booked revenue was lost?"
            field_bindings: { value: _Measures[Lost Sales %], reference_label: _Measures[Lost Sales] }
            insight_basis: "Reference label shows lost rupee value."
            color_strategy: measure_match
            slot: 5
            of: 5
          - id: orders_by_status
            region: status_mix
            kind: barChart
            purpose: "How are orders split across fulfilment statuses?"
            field_bindings: { Category: SalesData[Order Status], X: _Measures[Total Orders] }
            sort_policy: value_desc
            color_strategy: semantic
          - id: status_by_month
            region: status_mo
            kind: columnChart
            purpose: "Are cancellations and returns rising or falling month by month?"
            field_bindings: { Category: Date[Year-Month], Y: _Measures[Total Orders], Series: SalesData[Order Status] }
            sort_policy: natural_order
            color_strategy: semantic
            chart_variant: stacked
          - id: lost_by_category
            region: loss_cat
            kind: barChart
            purpose: "Which categories lose the most revenue to cancellations and returns?"
            field_bindings: { Category: SalesData[Category], X: _Measures[Lost Sales], Series: SalesData[Order Status] }
            sort_policy: value_desc
            color_strategy: semantic
            chart_variant: stacked
          - id: exception_orders
            region: exceptions
            kind: tableEx
            purpose: "Which specific orders were cancelled or returned?"
            field_bindings: [SalesData[Order ID], Date[Date], SalesData[Region], SalesData[Product], SalesData[Sales Representative], SalesData[Order Status], _Measures[Total Sales]]
            visual_filter: "SalesData[Order Status] in {Cancelled, Returned}"
            sort_policy: value_desc
            color_strategy: semantic
            display_names: { "Date[Date]": "Order Date", "_Measures[Total Sales]": "Order Value" }
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region: { name: loss_cat, pct_of_content: 23 }
          balance_rationale: "Status KPI strip (18%) for surveillance, two 18% status panels, and two 23% triage panels; the exception table gets 5 rows for its 19 orders."
  interaction_pattern:
    drill_targets: []
    cross_filter_rules: "Default Filter between data visuals on the same page; slicers filter all visuals on their page only."
  accessibility:
    alt_text_strategy: "headline+trend for line charts, chart+structure for bars and tables"
    contrast_notes: "Text #0F172A/#334155 on #FFFFFF and #F1F5F9 passes AA. Chart marks #0E7490, #64748B, #334155, #B45309, #B91C1C are each at least 3:1 against white. #94A3B8 (Shipped) is under 3:1, so status is always labelled by name on axes and legends."
  theme:
    base: "references/design/assets/base.json adapted to Corporate Cool (name: Sales Corporate Cool)"
    user_overrides: "None; report currently uses the default CY25SU10 base theme with no custom theme."
```

## Implementation notes
- Model changes: add the 10 measures above to `_Measures` through the Modeling MCP on the live Desktop model, check each one with DAX against the expected values, then persist them to TMDL (`_Measures.tmdl`). Existing objects are untouched.
- PBIR/report authoring: reuse existing page `6aa2ff639236d0a48656` as Executive Overview (rename and resize to 1920×1080) and add Performance Drivers and Order Health. Register the adapted custom theme. Use CLI catalog/formatting metadata for every visual.
- Validation: `powerbi-report-author validate` after each logical batch (theme, each page).
- Desktop screenshot verification: status check, then reload into Desktop (including the model after the TMDL measure changes), then screenshot all three pages and review.
- Publishing boundary: none. Everything stays local.
- Risks: static page titles with numbers go out of date if the data changes; sparse data (50 orders) makes per-month panels uneven; Desktop may need the model reloaded or reopened before the new measures appear.
