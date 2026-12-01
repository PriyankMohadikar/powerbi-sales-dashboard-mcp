// Generates the PBIR pages, visuals and theme for the Sales Analytics dashboard
// from the approved spec in _brief/report-spec.md.
// Usage: node _brief/generate-pbir.js   (run from the project root)
// Re-running is safe: page folders listed in PAGES are regenerated; nothing else is touched.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const REPORT = path.join(ROOT, 'salesanalysis_powerbi.Report');
const DEF = path.join(REPORT, 'definition');

// ---------- schemas (page/report copied from existing files; visualContainer is the CLI default) ----------
const SCHEMA_PAGE = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.0.0/schema.json';
const SCHEMA_VISUAL = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.9.0/schema.json';

// ---------- design tokens ----------
const C = {
  canvas: '#F1F5F9', card: '#FFFFFF', border: '#E2E8F0', ink: '#0F172A', text: '#334155', muted: '#475569',
  net: '#0E7490', gross: '#64748B', profit: '#334155', lost: '#B45309',
  delivered: '#0E7490', shipped: '#94A3B8', returned: '#B45309', cancelled: '#B91C1C',
};
const STATUS_COLORS = { Delivered: C.delivered, Shipped: C.shipped, Returned: C.returned, Cancelled: C.cancelled };
const THEME_NAME = 'SalesCorporateCool';
const THEME_FILE = `${THEME_NAME}-7c3e91a4.json`;

// ---------- grid -> pixels (1920x1080, margin 32, gutter 24; header band fixed at 80px) ----------
const W = 1920, H = 1080, M = 32, G = 24, HEADER_H = 80;
const COLW = (W - 2 * M - 11 * G) / 12;
const BODY_TOP = M + HEADER_H + G;                       // 136
const ROWH = (H - M - BODY_TOP - 10 * G) / 11;           // rows 2..12
const snap = (v) => Math.round(v / 8) * 8;
function rect([c0, r0, c1, r1]) {
  const x = M + (c0 - 1) * (COLW + G);
  const w = (c1 - c0) * COLW + (c1 - c0 - 1) * G;
  let y, h;
  if (r0 === 1 && r1 === 2) { y = M; h = HEADER_H; }
  else { y = BODY_TOP + (r0 - 2) * (ROWH + G); h = (r1 - r0) * ROWH + (r1 - r0 - 1) * G; }
  const sx = snap(x), sy = snap(y);
  return { x: sx, y: sy, width: snap(x + w) - sx, height: snap(y + h) - sy };
}
function slot(r, i, n) { // split region along its longer axis
  const horiz = r.width >= r.height;
  const total = horiz ? r.width : r.height;
  const size = (total - (n - 1) * G) / n;
  const off = (i - 1) * (size + G);
  return horiz
    ? { x: snap(r.x + off), y: r.y, width: snap(size), height: r.height }
    : { x: r.x, y: snap(r.y + off), width: r.width, height: snap(size) };
}

// ---------- expression helpers ----------
const lit = (v) => ({ expr: { Literal: { Value: v } } });
const str = (s) => lit(`'${s.replace(/'/g, "''")}'`);
const num = (n) => lit(`${n}D`);
const bool = (b) => lit(b ? 'true' : 'false');
const color = (hex) => ({ solid: { color: str(hex) } });
const col = (entity, prop) => ({ Column: { Expression: { SourceRef: { Entity: entity } }, Property: prop } });
const msr = (prop) => ({ Measure: { Expression: { SourceRef: { Entity: '_Measures' } }, Property: prop } });
function proj(field, displayName, extra = {}) {
  const k = field.Column ? 'Column' : 'Measure';
  const ent = field[k].Expression.SourceRef.Entity, prop = field[k].Property;
  const p = { field, queryRef: `${ent}.${prop}`, nativeQueryRef: prop, ...extra };
  if (displayName) p.displayName = displayName;
  return p;
}
const qref = (field) => { const k = field.Column ? 'Column' : 'Measure'; return `${field[k].Expression.SourceRef.Entity}.${field[k].Property}`; };
const statusScope = (status) => ({ data: [{ scopeId: { Comparison: { ComparisonKind: 0, Left: col('SalesData', 'Order Status'), Right: { Literal: { Value: `'${status}'` } } } } }] });
const sortBy = (field, direction) => ({ sort: [{ field, direction }], isDefaultSort: true });

const id20 = (seed) => crypto.createHash('sha1').update(seed).digest('hex').slice(0, 20);
const filterId = (seed) => 'Filter' + crypto.createHash('sha1').update('f' + seed).digest('hex').slice(0, 24);

// ---------- visual container chrome ----------
function chrome({ title, alt, background = true, border = true, padding = 8 }) {
  const v = {
    padding: [{ properties: { top: num(padding), bottom: num(padding), left: num(padding), right: num(padding) } }],
    background: [{ properties: { show: bool(background), ...(background ? { color: color(C.card), transparency: num(0) } : {}) } }],
    border: [{ properties: { show: bool(border), ...(border ? { color: color(C.border), radius: num(8), width: num(1) } : {}) } }],
    dropShadow: [{ properties: { show: bool(false) } }],
    visualHeader: [{ properties: { show: bool(false) } }],
  };
  if (title) v.title = [{ properties: { show: bool(true), text: str(title), fontSize: num(12), bold: bool(true), fontColor: color(C.ink), heading: str('Heading3') } }];
  else v.title = [{ properties: { show: bool(false) } }];
  if (alt) v.general = [{ properties: { altText: str(alt) } }];
  return v;
}

// ---------- visual builders ----------
let z = 0;
function container(page, id, pos, visual) {
  z += 1000;
  return { id, json: { $schema: SCHEMA_VISUAL, name: id20(page + id), position: { ...pos, z, tabOrder: z }, visual } };
}

function titleBox(page, pos, title, subtitle) {
  return container(page, 'page_title', pos, {
    visualType: 'textbox',
    objects: {
      general: [{ properties: { paragraphs: [
        { textRuns: [{ value: title, textStyle: { fontFamily: 'Segoe UI Semibold', fontSize: '22px', color: C.ink } }], horizontalTextAlignment: 'left' },
        { textRuns: [{ value: subtitle, textStyle: { fontFamily: 'Segoe UI', fontSize: '13px', color: C.muted } }], horizontalTextAlignment: 'left' },
      ] } }],
    },
    visualContainerObjects: chrome({ background: false, border: false, padding: 0 }),
  });
}

function pageNav(page, pos) {
  const st = (sel, fill, font) => [
    { properties: { show: bool(true), fillColor: color(fill), transparency: num(0) }, selector: { id: sel } },
  ];
  return container(page, 'page_nav', pos, {
    visualType: 'pageNavigator',
    objects: {
      fill: [...st('default', C.card), ...st('hover', '#E2E8F0'), ...st('selected', C.net)],
      text: [
        { properties: { show: bool(true), fontSize: num(11), fontColor: color(C.text), fontFamily: str('Segoe UI Semibold') }, selector: { id: 'default' } },
        { properties: { fontColor: color(C.text) }, selector: { id: 'hover' } },
        { properties: { fontColor: color('#FFFFFF') }, selector: { id: 'selected' } },
      ],
      outline: [
        { properties: { show: bool(true) }, selector: { id: 'default' } },
      ],
    },
    visualContainerObjects: chrome({ background: false, border: false, padding: 12, alt: 'Page navigation: Executive Overview, Performance Drivers, Order Health' }),
  });
}

function slicer(page, id, pos, entity, column, label) {
  return container(page, id, pos, {
    visualType: 'slicer',
    query: { queryState: { Values: { projections: [proj(col(entity, column))] } } },
    objects: {
      data: [{ properties: { mode: str('Dropdown') } }],
      header: [{ properties: { show: bool(true), text: str(label) } }],
    },
    visualContainerObjects: chrome({ background: false, border: false, padding: 8 }),
  });
}

function card(page, id, pos, measure, label, accent) {
  return container(page, id, pos, {
    visualType: 'cardVisual',
    query: { queryState: { Data: { projections: [proj(msr(measure))] } } },
    objects: {
      value: [{ properties: { fontSize: num(28), fontColor: color(C.ink) }, selector: { id: 'default' } }],
      label: [{ properties: { show: bool(true), text: str(label), fontSize: num(13), fontColor: color(C.muted) }, selector: { id: 'default' } }],
      padding: [{ properties: { paddingUniform: num(8) }, selector: { id: 'default' } }],
      layout: [{ properties: { paddingUniform: num(0) }, selector: { id: 'default' } }],
      outline: [{ properties: { show: bool(false) }, selector: { id: 'default' } }],
      accentBar: [{ properties: { show: bool(true), position: str('Left'), width: num(6), color: color(accent) }, selector: { id: 'default' } }],
    },
    visualContainerObjects: {
      ...chrome({ alt: `${label} KPI card` }),
      spacing: [{ properties: { customizeSpacing: bool(true), verticalSpacing: num(2) } }],
    },
  });
}

function bar(page, id, pos, { category, y, title, alt, colorHex, sortField, series, seriesColors, labelsShow = true, visualType = 'barChart' }) {
  const qs = { Category: { projections: [proj(category, null, { active: true })] }, Y: { projections: [proj(y)] } };
  if (series) qs.Series = { projections: [proj(series)] };
  const objects = {
    labels: [{ properties: { show: bool(labelsShow), fontSize: num(10), color: color(C.text) } }],
    categoryAxis: [{ properties: { fontSize: num(11), labelColor: color(C.text) } }],
  };
  if (seriesColors) {
    objects.dataPoint = Object.entries(seriesColors).map(([k, hex]) => ({ properties: { fill: color(hex) }, selector: statusScope(k) }));
    if (series) objects.legend = [{ properties: { show: bool(true), position: str('Top'), fontSize: num(10), labelColor: color(C.text) } }];
  } else {
    objects.dataPoint = [{ properties: { defaultColor: color(colorHex) } }];
  }
  return container(page, id, pos, {
    visualType,
    query: { queryState: qs, sortDefinition: sortBy(sortField || y, sortField && sortField.Column ? 'Ascending' : 'Descending') },
    objects,
    visualContainerObjects: chrome({ title, alt }),
  });
}

function line(page, id, pos, { ys, title, alt, labels = false }) {
  const yProj = ys.map(([f, name]) => proj(f, name));
  return container(page, id, pos, {
    visualType: 'lineChart',
    query: {
      queryState: { Category: { projections: [proj(col('Date', 'Year-Month'), 'Month', { active: true })] }, Y: { projections: yProj } },
      sortDefinition: sortBy(col('Date', 'Year-Month'), 'Ascending'),
    },
    objects: {
      dataPoint: ys.map(([f, , hex]) => ({ properties: { fill: color(hex) }, selector: { metadata: qref(f) } })),
      lineStyles: [{ properties: { strokeWidth: num(3), lineChartType: str('linear'), areaShow: bool(false), showMarker: bool(true) } }],
      labels: [{ properties: { show: bool(labels), fontSize: num(10), color: color(C.text) } }],
      legend: [{ properties: { show: bool(ys.length > 1), position: str('Top'), fontSize: num(10), labelColor: color(C.text) } }],
      categoryAxis: [{ properties: { fontSize: num(10), labelColor: color(C.text) } }],
      valueAxis: [{ properties: { fontSize: num(10), labelColor: color(C.text) } }],
    },
    visualContainerObjects: chrome({ title, alt }),
  });
}

function table(page, id, pos, { columns, sortField, title, alt, filters }) {
  const v = {
    visualType: 'tableEx',
    query: { queryState: { Values: { projections: columns.map(([f, name]) => proj(f, name)) } }, sortDefinition: sortBy(sortField, 'Descending') },
    objects: {
      columnHeaders: [{ properties: { columnAdjustment: str('growToFit'), autoSizeColumnWidth: bool(true), fontSize: num(11), fontColor: color(C.ink), backColor: color('#F1F5F9'), bold: bool(true) } }],
      values: [{ properties: { fontSize: num(11), backColorPrimary: color('#FFFFFF'), backColorSecondary: color('#F8FAFC'), fontColorPrimary: color(C.text), fontColorSecondary: color(C.text) } }],
    },
    visualContainerObjects: { ...chrome({ title, alt }), stylePreset: [{ properties: { name: str('None') } }] },
  };
  const c = container(page, id, pos, v);
  if (filters) c.json.filterConfig = { filters };
  return c;
}

// ---------- pages ----------
const PAGE_IDS = { overview: '6aa2ff639236d0a48656', drivers: id20('page:drivers'), health: id20('page:health') };
const SUB = 'Jan – 18 Nov 2025 · Net = excluding cancelled & returned orders';

function overview() {
  const p = PAGE_IDS.overview; z = 0;
  const R = {
    header: rect([1, 1, 6, 2]), nav: rect([6, 1, 9, 2]), filters: rect([9, 1, 13, 2]), kpis: rect([1, 2, 13, 4]),
    trend: rect([1, 4, 8, 9]), drivers: rect([8, 4, 13, 9]), regions: rect([1, 9, 7, 13]), margin: rect([7, 9, 13, 13]),
  };
  const kpis = [
    ['kpi_net_sales', 'Net Sales', 'Net Sales', C.net], ['kpi_net_profit', 'Net Profit', 'Net Profit', C.profit],
    ['kpi_net_margin', 'Net Profit Margin %', 'Net Profit Margin', C.profit], ['kpi_net_orders', 'Net Orders', 'Net Orders', C.profit],
    ['kpi_net_aov', 'Net Average Order Value', 'Net Avg Order Value', C.gross], ['kpi_lost_sales', 'Lost Sales', 'Lost to Cancellations & Returns', C.lost],
  ];
  return [
    titleBox(p, R.header, 'Net sales ₹8.79 L after 39% lost to cancellations & returns', SUB),
    pageNav(p, R.nav),
    slicer(p, 'region_slicer', slot(R.filters, 1, 2), 'SalesData', 'Region', 'Region'),
    slicer(p, 'channel_slicer', slot(R.filters, 2, 2), 'SalesData', 'Sales Channel', 'Sales Channel'),
    ...kpis.map(([id, m, l, c], i) => card(p, id, slot(R.kpis, i + 1, 6), m, l, c)),
    line(p, 'net_vs_gross_trend', R.trend, {
      ys: [[msr('Net Sales'), 'Net Sales', C.net], [msr('Total Sales'), 'Gross Sales', C.gross]],
      title: 'Net vs gross sales by month', alt: 'Line chart comparing monthly net sales with gross booked sales, January to November 2025. The gap is revenue lost to cancellations and returns.',
    }),
    bar(p, 'net_sales_by_category', R.drivers, { category: col('SalesData', 'Category'), y: msr('Net Sales'), colorHex: C.net, title: 'Net sales by category', alt: 'Bar chart ranking product categories by net sales; Electronics leads.' }),
    bar(p, 'net_sales_by_region', R.regions, { category: col('SalesData', 'Region'), y: msr('Net Sales'), colorHex: C.net, title: 'Net sales by region', alt: 'Bar chart ranking regions by net sales; South leads.' }),
    line(p, 'net_margin_trend', R.margin, {
      ys: [[msr('Net Profit Margin %'), 'Net Profit Margin', C.profit]], labels: true,
      title: 'Net profit margin by month', alt: 'Line chart of monthly net profit margin percentage, January to November 2025.',
    }),
  ];
}

function drivers() {
  const p = PAGE_IDS.drivers; z = 0;
  const R = {
    header: rect([1, 1, 6, 2]), nav: rect([6, 1, 9, 2]), filters: rect([9, 1, 13, 2]),
    by_region: rect([1, 2, 5, 7]), by_cat: rect([5, 2, 9, 7]), by_chan: rect([9, 2, 13, 7]),
    reps: rect([1, 7, 7, 13]), products: rect([7, 7, 13, 13]),
  };
  return [
    titleBox(p, R.header, 'South and Electronics lead net sales; Ananya Rao tops reps', SUB),
    pageNav(p, R.nav),
    slicer(p, 'region_slicer', slot(R.filters, 1, 3), 'SalesData', 'Region', 'Region'),
    slicer(p, 'segment_slicer', slot(R.filters, 2, 3), 'SalesData', 'Customer Segment', 'Customer Segment'),
    slicer(p, 'channel_slicer', slot(R.filters, 3, 3), 'SalesData', 'Sales Channel', 'Sales Channel'),
    bar(p, 'rank_region', R.by_region, { category: col('SalesData', 'Region'), y: msr('Net Sales'), colorHex: C.net, title: 'Net sales by region', alt: 'Bar chart ranking the four regions by net sales.' }),
    bar(p, 'rank_category', R.by_cat, { category: col('SalesData', 'Category'), y: msr('Net Sales'), colorHex: C.net, title: 'Net sales by category', alt: 'Bar chart ranking the five product categories by net sales.' }),
    bar(p, 'rank_channel', R.by_chan, { category: col('SalesData', 'Sales Channel'), y: msr('Net Sales'), colorHex: C.net, title: 'Net sales by sales channel', alt: 'Bar chart ranking the three sales channels by net sales.' }),
    table(p, 'rep_scorecard', R.reps, {
      columns: [[col('SalesData', 'Sales Representative'), 'Sales Rep'], [msr('Net Sales')], [msr('Net Profit')], [msr('Net Profit Margin %'), 'Net Margin %'], [msr('Net Orders')]],
      sortField: msr('Net Sales'), title: 'Sales rep scorecard', alt: 'Table of the seven sales representatives with net sales, net profit, net margin and net orders, sorted by net sales.',
    }),
    bar(p, 'rank_product', R.products, { category: col('SalesData', 'Product'), y: msr('Net Sales'), colorHex: C.net, title: 'Net sales by product', alt: 'Bar chart ranking products by net sales.' }),
  ];
}

function health() {
  const p = PAGE_IDS.health; z = 0;
  const R = {
    header: rect([1, 1, 6, 2]), nav: rect([6, 1, 9, 2]), filters: rect([9, 1, 13, 2]), kpis: rect([1, 2, 13, 4]),
    status_mix: rect([1, 4, 7, 8]), status_mo: rect([7, 4, 13, 8]), loss_cat: rect([1, 8, 7, 13]), exceptions: rect([7, 8, 13, 13]),
  };
  const kpis = [
    ['kpi_total_orders', 'Total Orders', 'Total Orders', C.profit], ['kpi_delivery_rate', 'Delivery Rate %', 'Delivery Rate', C.delivered],
    ['kpi_cancel_rate', 'Cancellation Rate %', 'Cancellation Rate', C.cancelled], ['kpi_return_rate', 'Return Rate %', 'Return Rate', C.returned],
    ['kpi_lost_pct', 'Lost Sales %', 'Share of Bookings Lost', C.lost],
  ];
  const statusFilter = {
    name: filterId('health:exception_orders'),
    field: col('SalesData', 'Order Status'),
    type: 'Categorical',
    filter: {
      Version: 2,
      From: [{ Name: 's', Entity: 'SalesData', Type: 0 }],
      Where: [{ Condition: { In: {
        Expressions: [{ Column: { Expression: { SourceRef: { Source: 's' } }, Property: 'Order Status' } }],
        Values: [[{ Literal: { Value: "'Cancelled'" } }], [{ Literal: { Value: "'Returned'" } }]],
      } } }],
    },
    howCreated: 'User',
  };
  return [
    titleBox(p, R.header, '24% of orders cancelled, 14% returned — Electronics loses most', SUB),
    pageNav(p, R.nav),
    slicer(p, 'region_slicer', slot(R.filters, 1, 2), 'SalesData', 'Region', 'Region'),
    slicer(p, 'channel_slicer', slot(R.filters, 2, 2), 'SalesData', 'Sales Channel', 'Sales Channel'),
    ...kpis.map(([id, m, l, c], i) => card(p, id, slot(R.kpis, i + 1, 5), m, l, c)),
    bar(p, 'orders_by_status', R.status_mix, { category: col('SalesData', 'Order Status'), y: msr('Total Orders'), seriesColors: STATUS_COLORS, title: 'Orders by fulfilment status', alt: 'Bar chart of order counts by status: Delivered, Cancelled, Shipped and Returned.' }),
    bar(p, 'status_by_month', R.status_mo, { visualType: 'columnChart', category: col('Date', 'Year-Month'), y: msr('Total Orders'), series: col('SalesData', 'Order Status'), seriesColors: STATUS_COLORS, sortField: col('Date', 'Year-Month'), labelsShow: false, title: 'Monthly orders by status', alt: 'Stacked column chart of monthly order counts split by fulfilment status.' }),
    bar(p, 'lost_by_category', R.loss_cat, { category: col('SalesData', 'Category'), y: msr('Lost Sales'), series: col('SalesData', 'Order Status'), seriesColors: { Returned: C.returned, Cancelled: C.cancelled }, sortField: msr('Lost Sales'), labelsShow: false, title: 'Lost sales by category (cancelled vs returned)', alt: 'Stacked bar chart of revenue lost to cancellations and returns by product category; Electronics loses the most.' }),
    table(p, 'exception_orders', R.exceptions, {
      columns: [[col('SalesData', 'Order ID')], [col('Date', 'Date'), 'Order Date'], [col('SalesData', 'Region')], [col('SalesData', 'Product')], [col('SalesData', 'Sales Representative'), 'Sales Rep'], [col('SalesData', 'Order Status'), 'Status'], [msr('Total Sales'), 'Order Value']],
      sortField: msr('Total Sales'), title: 'Cancelled and returned orders', alt: 'Table listing every cancelled or returned order with date, region, product, sales rep, status and order value.',
      filters: [statusFilter],
    }),
  ];
}

// ---------- write ----------
function writeJson(file, obj) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n'); }

function writePage(pageId, displayName, visuals) {
  const dir = path.join(DEF, 'pages', pageId);
  fs.rmSync(path.join(dir, 'visuals'), { recursive: true, force: true });
  writeJson(path.join(dir, 'page.json'), {
    $schema: SCHEMA_PAGE, name: pageId, displayName, displayOption: 'FitToPage', height: H, width: W,
    objects: { background: [{ properties: { color: color(C.canvas), transparency: num(0) } }], outspace: [{ properties: { color: color(C.canvas), transparency: num(0) } }] },
  });
  for (const v of visuals) writeJson(path.join(dir, 'visuals', v.json.name, 'visual.json'), v.json);
}

function writeTheme() {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'theme-base.json'), 'utf8'));
  const dir = path.join(REPORT, 'StaticResources', 'RegisteredResources');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith(THEME_NAME + '-') && f !== THEME_FILE) fs.rmSync(path.join(dir, f));
  writeJson(path.join(dir, THEME_FILE), base);

  const reportFile = path.join(DEF, 'report.json');
  const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
  report.themeCollection.customTheme = { name: THEME_FILE, reportVersionAtImport: report.themeCollection.baseTheme.reportVersionAtImport, type: 'RegisteredResources' };
  report.resourcePackages = report.resourcePackages.filter((r) => r.type !== 'RegisteredResources');
  report.resourcePackages.push({ name: 'RegisteredResources', type: 'RegisteredResources', items: [{ name: THEME_FILE, path: THEME_FILE, type: 'CustomTheme' }] });
  writeJson(reportFile, report);
}

writeTheme();
writePage(PAGE_IDS.overview, 'Executive Overview', overview());
writePage(PAGE_IDS.drivers, 'Performance Drivers', drivers());
writePage(PAGE_IDS.health, 'Order Health', health());
const pagesFile = path.join(DEF, 'pages', 'pages.json');
const pages = JSON.parse(fs.readFileSync(pagesFile, 'utf8'));
pages.pageOrder = [PAGE_IDS.overview, PAGE_IDS.drivers, PAGE_IDS.health];
pages.activePageName = PAGE_IDS.overview;
writeJson(pagesFile, pages);
console.log('Generated pages:', JSON.stringify(PAGE_IDS));
