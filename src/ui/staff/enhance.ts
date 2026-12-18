/**
 * Responsive tables for the staff pages that still render a plain <table> (antd Table, hand-written tables).
 * Under 600px of container width the CSS in staff.css turns every row into a card and prints each cell's column name
 * above its value, read from `data-label`. This module only sets those attributes (and the `stf-cards` class); it never
 * moves or hides content, so desktop layout and all behaviour are unchanged. Tables that already carry `adm-table`
 * (the admin kit's DataTable) do their own labelling and are skipped.
 */
export function labelTables(root: ParentNode): number {
  let n = 0;
  for (const table of Array.from(root.querySelectorAll('table'))) {
    if (table.classList.contains('adm-table') || table.hasAttribute('data-no-cards')) continue;
    // antd keeps the header in the table's own thead; a scroll.y table splits it off, so fall back to the sibling header
    let heads = Array.from(table.querySelectorAll('thead th'));
    if (!heads.length) {
      const wrap = table.closest('.ant-table');
      heads = Array.from(wrap?.querySelectorAll('.ant-table-header thead th') ?? []);
    }
    const labels: string[] = [];
    for (const th of heads) {
      const span = Number(th.getAttribute('colspan') || 1);
      const text = (th.textContent ?? '').replace(/\s+/g, ' ').trim();
      for (let i = 0; i < span; i++) labels.push(text);
    }
    table.classList.add('stf-cards');
    for (const tr of Array.from(table.querySelectorAll('tbody > tr'))) {
      const cells = Array.from(tr.children).filter((c) => c.tagName === 'TD') as HTMLElement[];
      cells.forEach((td, i) => {
        if (td.getAttribute('colspan')) return;
        if (!td.hasAttribute('data-label')) td.setAttribute('data-label', labels[i] ?? '');
        if (i === 0) td.setAttribute('data-primary', 'true');
      });
    }
    n++;
  }
  // a table that scrolls sideways must be reachable by keyboard (axe: scrollable-region-focusable)
  for (const sc of Array.from(root.querySelectorAll<HTMLElement>('.ant-table-content, .ant-table-body'))) {
    if (sc.scrollWidth > sc.clientWidth + 1 && !sc.hasAttribute('tabindex')) {
      sc.setAttribute('tabindex', '0');
      sc.setAttribute('role', 'region');
      sc.setAttribute('aria-label', 'Table, scrolls sideways');
    }
  }
  return n;
}
