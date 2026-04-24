import { HostMessage } from '../protocol';

interface FieldRow {
  name: string;
  label: string;
  type: string;
  required: boolean;
}

type SortDirection = 'asc' | 'desc' | 'none';
type SortableColumn = 'name' | 'label' | 'type';

/**
 * Webview-side rendering class for the SObject Inspector panel.
 *
 * Lifecycle:
 *   1. init() — sends 'ready' to host, registers message listener
 *   2. host sends { type: 'loading', loading: true }  → show loading state
 *   3. host sends { type: 'setData', ... }            → render inspector
 *   4. host sends { type: 'loading', loading: false } → hide loading state
 *
 * XSS policy: ALL Salesforce-origin strings (field names, labels, describe JSON)
 * are inserted via .textContent — never .innerHTML.
 */
export class SObjectInspectorView {
  private readonly _vscode = acquireVsCodeApi();
  private _allFields: FieldRow[] = [];
  private _filterValue = '';
  private _sortColumn: SortableColumn | null = null;
  private _sortDirection: SortDirection = 'none';

  init(): void {
    // Signal readiness — triggers host to flush queued messages (D-02)
    this._vscode.postMessage({ type: 'ready' });

    window.addEventListener('message', (event: MessageEvent) => {
      const msg = event.data as HostMessage;
      switch (msg.type) {
        case 'loading':
          this._setLoading(msg.loading);
          break;
        case 'setData':
          this._render(msg.sobjectName, msg.describe);
          break;
      }
    });
  }

  // ─── Loading State ────────────────────────────────────────────────────────

  private _setLoading(isLoading: boolean): void {
    const existing = document.getElementById('fe-loading');
    if (isLoading) {
      if (!existing) {
        const el = document.createElement('div');
        el.id = 'fe-loading';
        el.className = 'state-message';
        el.textContent = 'Loading fields…';
        document.body.insertBefore(el, document.body.firstChild);
      }
    } else {
      existing?.remove();
    }
  }

  // ─── Main Render ──────────────────────────────────────────────────────────

  private _render(
    sobjectName: string,
    describe: {
      name: string; label: string; keyPrefix?: string | null;
      createable: boolean; updateable: boolean; deletable: boolean;
      fields: Array<{ name: string; label: string; type: string; nillable: boolean }>;
    }
  ): void {
    this._filterValue = '';
    this._sortColumn = null;
    this._sortDirection = 'none';

    this._allFields = describe.fields.map(f => ({
      name: f.name,
      label: f.label,
      type: f.type,
      required: !f.nillable
    }));

    // Clear body — textContent = '' never innerHTML = '' (XSS policy)
    document.body.textContent = '';

    const container = document.createElement('div');
    container.id = 'fe-container';

    container.appendChild(this._buildObjectInfo(describe, sobjectName));
    container.appendChild(this._buildFilterInput());
    container.appendChild(this._buildTableContainer());

    document.body.appendChild(container);

    this._renderTableBody();
    // NOTE: _updateLoadingMessage() is intentionally absent.
    // After textContent = '' the fe-loading element is gone; any call would be a no-op.
  }

  // ─── Object Info Section ──────────────────────────────────────────────────

  private _buildObjectInfo(
    describe: {
      name: string; label: string; keyPrefix?: string | null;
      createable: boolean; updateable: boolean; deletable: boolean;
    },
    sobjectName: string
  ): HTMLElement {
    const section = document.createElement('div');
    section.className = 'section-block';
    section.id = 'fe-object-info';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:8px;';

    const triangle = document.createElement('span');
    triangle.id = 'fe-disclosure';
    triangle.textContent = '▶';
    triangle.style.cssText = 'font-size:1.1em;font-weight:600;';

    const titleEl = document.createElement('span');
    titleEl.style.cssText = 'font-size:1.1em;font-weight:600;flex:1;';
    titleEl.textContent = sobjectName;

    const expandBtn = document.createElement('button');
    expandBtn.id = 'fe-expand-btn';
    expandBtn.className = 'text-link';
    expandBtn.textContent = 'Show full describe';
    expandBtn.setAttribute('aria-expanded', 'false');

    header.appendChild(triangle);
    header.appendChild(titleEl);
    header.appendChild(expandBtn);
    section.appendChild(header);

    const metaGrid = document.createElement('div');
    metaGrid.id = 'fe-meta-grid';
    metaGrid.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:4px 8px;';

    const metaRows: Array<[string, string | boolean]> = [
      ['API Name', describe.name],
      ['Label', describe.label],
      ['Key Prefix', describe.keyPrefix ?? '—'],
      ['Createable', describe.createable],
      ['Updateable', describe.updateable],
      ['Deleteable', describe.deletable]
    ];

    for (const [key, value] of metaRows) {
      const keyEl = document.createElement('span');
      keyEl.style.fontWeight = '600';
      keyEl.textContent = key;

      const valEl = document.createElement('span');
      if (typeof value === 'boolean') {
        valEl.textContent = value ? '✓' : '✗';
        valEl.className = value ? 'bool-true' : 'bool-false';
      } else {
        valEl.textContent = value;
      }

      metaGrid.appendChild(keyEl);
      metaGrid.appendChild(valEl);
    }
    section.appendChild(metaGrid);

    const fullDescribe = document.createElement('div');
    fullDescribe.id = 'fe-full-describe';
    fullDescribe.style.display = 'none';

    const pre = document.createElement('pre');
    pre.style.marginTop = '8px';
    pre.textContent = JSON.stringify(describe, null, 2);
    fullDescribe.appendChild(pre);
    section.appendChild(fullDescribe);

    expandBtn.addEventListener('click', () => {
      const isExpanded = fullDescribe.style.display !== 'none';
      fullDescribe.style.display = isExpanded ? 'none' : 'block';
      triangle.textContent = isExpanded ? '▶' : '▼';
      expandBtn.textContent = isExpanded ? 'Show full describe' : 'Hide full describe';
      expandBtn.setAttribute('aria-expanded', String(!isExpanded));
    });

    return section;
  }

  // ─── Filter Input ─────────────────────────────────────────────────────────

  private _buildFilterInput(): HTMLElement {
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'fe-filter';
    input.placeholder = 'Filter fields by API name or label…';
    input.setAttribute('aria-label', 'Filter fields');
    input.style.cssText = 'display:block;width:100%;margin-bottom:16px;';

    input.addEventListener('input', () => {
      this._filterValue = input.value;
      this._renderTableBody();
    });

    input.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        input.value = '';
        this._filterValue = '';
        this._renderTableBody();
      }
    });

    return input;
  }

  // ─── Fields Table ─────────────────────────────────────────────────────────

  private _buildTableContainer(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.id = 'fe-table-wrapper';

    const table = document.createElement('table');
    table.id = 'fe-table';

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');

    const columns: Array<{ label: string; key: SortableColumn | null }> = [
      { label: 'API Name', key: 'name' },
      { label: 'Label', key: 'label' },
      { label: 'Type', key: 'type' },
      { label: 'Required', key: null }
    ];

    for (const col of columns) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.dataset.colKey = col.key ?? '';
      th.style.cursor = col.key ? 'pointer' : 'default';
      th.setAttribute('aria-sort', 'none');

      const labelSpan = document.createElement('span');
      labelSpan.className = 'col-label';
      labelSpan.textContent = col.label;

      const indicatorSpan = document.createElement('span');
      indicatorSpan.className = 'sort-indicator';
      indicatorSpan.id = `fe-sort-indicator-${col.key ?? 'required'}`;

      th.appendChild(labelSpan);
      th.appendChild(indicatorSpan);
      headerRow.appendChild(th);

      if (col.key) {
        const colKey = col.key;
        th.addEventListener('click', () => this._onSortClick(colKey, th));
      }
    }

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    tbody.id = 'fe-tbody';
    table.appendChild(tbody);

    wrapper.appendChild(table);
    return wrapper;
  }

  private _onSortClick(colKey: SortableColumn, _th: HTMLTableCellElement): void {
    // 3-state cycle: none → asc → desc → none (per UI-SPEC.md Sort behavior)
    if (this._sortColumn === colKey) {
      if (this._sortDirection === 'none') {
        this._sortDirection = 'asc';
      } else if (this._sortDirection === 'asc') {
        this._sortDirection = 'desc';
      } else {
        this._sortDirection = 'none';
        this._sortColumn = null;
      }
    } else {
      this._sortColumn = colKey;
      this._sortDirection = 'asc';
    }

    const allThs = document.querySelectorAll<HTMLTableCellElement>('#fe-table th');
    allThs.forEach(t => {
      const key = t.dataset.colKey;
      const indicator = t.querySelector('.sort-indicator');
      if (key === this._sortColumn && this._sortDirection !== 'none') {
        t.setAttribute('aria-sort', this._sortDirection === 'asc' ? 'ascending' : 'descending');
        if (indicator) { indicator.textContent = this._sortDirection === 'asc' ? ' ▲' : ' ▼'; }
      } else {
        t.setAttribute('aria-sort', 'none');
        if (indicator) { indicator.textContent = ''; }
      }
    });

    this._renderTableBody();
  }

  // ─── Table Body Render ────────────────────────────────────────────────────

  private _renderTableBody(): void {
    const tbody = document.getElementById('fe-tbody');
    if (!tbody) { return; }

    const query = this._filterValue.toLowerCase();

    let visible = query
      ? this._allFields.filter(
          f => f.name.toLowerCase().includes(query) || f.label.toLowerCase().includes(query)
        )
      : [...this._allFields];

    if (this._sortColumn && this._sortDirection !== 'none') {
      const col = this._sortColumn;
      const dir = this._sortDirection;
      visible.sort((a, b) => {
        const av = a[col].toLowerCase();
        const bv = b[col].toLowerCase();
        const cmp = av < bv ? -1 : av > bv ? 1 : 0;
        return dir === 'asc' ? cmp : -cmp;
      });
    }

    const wrapper = document.getElementById('fe-table-wrapper');
    if (!wrapper) { return; }

    wrapper.querySelector('.state-message')?.remove();

    if (this._allFields.length === 0) {
      tbody.textContent = '';
      const msg = document.createElement('div');
      msg.className = 'state-message';
      msg.textContent = 'This object has no fields to display.';
      wrapper.appendChild(msg);
      return;
    }

    if (visible.length === 0 && query) {
      tbody.textContent = '';
      const msg = document.createElement('div');
      msg.className = 'state-message';

      const textNode = document.createTextNode('No fields match "');
      const querySpan = document.createElement('span');
      querySpan.textContent = this._filterValue;
      const textNode2 = document.createTextNode('". ');
      const clearBtn = document.createElement('button');
      clearBtn.className = 'text-link';
      clearBtn.textContent = 'Clear filter.';

      clearBtn.addEventListener('click', () => {
        const filterInput = document.getElementById('fe-filter') as HTMLInputElement | null;
        if (filterInput) { filterInput.value = ''; }
        this._filterValue = '';
        this._renderTableBody();
      });

      msg.appendChild(textNode);
      msg.appendChild(querySpan);
      msg.appendChild(textNode2);
      msg.appendChild(clearBtn);
      wrapper.appendChild(msg);
      return;
    }

    const frag = document.createDocumentFragment();
    visible.forEach(field => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = field.name;

      const tdLabel = document.createElement('td');
      tdLabel.textContent = field.label;

      const tdType = document.createElement('td');
      tdType.textContent = field.type;

      const tdRequired = document.createElement('td');
      if (field.required) {
        tdRequired.className = 'bool-true';
        tdRequired.style.fontWeight = '600';
        tdRequired.textContent = '✓';
      }

      tr.appendChild(tdName);
      tr.appendChild(tdLabel);
      tr.appendChild(tdType);
      tr.appendChild(tdRequired);
      frag.appendChild(tr);
    });

    tbody.textContent = '';
    tbody.appendChild(frag);
  }
}
