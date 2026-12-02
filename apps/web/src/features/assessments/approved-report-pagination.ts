/** The same media readiness check is used by the client and isolated print
 *  browser. A bad optional catalog image does not invalidate the report. */
export async function waitForApprovedReportMedia(root?: HTMLElement) {
  await document.fonts.ready;
  await Promise.all(Array.from((root ?? document).querySelectorAll("img"), async image => {
    try {
      await image.decode();
    } catch (error) {
      if (!image.hasAttribute("data-ar-product-image")) throw error;
      image.remove();
    }
  }));
}

/** Paginate the approved template without clipping approved wording. Repeat a
 *  clinician table's column headers and drug-class group on a continuation. */
export function paginateApprovedReport(root?: HTMLElement) {
  const report = root ?? document.querySelector<HTMLElement>(".niq-approved-report");
  if (!report) throw new Error("Approved report markup missing");
  const sources = Array.from(report.children) as HTMLElement[];
  const pages: HTMLElement[] = [];
  report.replaceChildren();

  for (const source of sources) {
    if (source.classList.contains("ar-cover")) {
      report.append(source);
      pages.push(source);
      continue;
    }
    const title = source.dataset.reportTitle ?? "Report";
    const body = source.querySelector<HTMLElement>(":scope > .ar-page-body")!;
    const footer = source.querySelector<HTMLElement>(":scope > .ar-foot")!;
    const children = Array.from(body.children) as HTMLElement[];
    let pageCount = 0;
    const newPage = () => {
      const page = source.cloneNode(false) as HTMLElement;
      const content = body.cloneNode(false) as HTMLElement;
      if (pageCount++) {
        const continued = document.createElement("h2");
        continued.className = "ar-continued-title";
        continued.textContent = title + " · continued";
        content.append(continued);
      }
      page.append(content, footer.cloneNode(true));
      report.append(page);
      pages.push(page);
      return content;
    };
    let current = newPage();
    const fits = () => current.scrollHeight <= current.clientHeight + 1;
    const hasContent = () => Array.from(current.children).some(child => !child.matches(".ar-continued-title"));
    const elementTooTall = () => new Error(`Approved report element is taller than one A4 page in “${title}”`);

    // Fit the largest available prefix using the real print layout. Keep the
    // original text and markup, splitting between words whenever possible.
    const takePriorityText = (remaining: HTMLElement, target: HTMLElement, splitLongWord: boolean) => {
      const nodes = document.createTreeWalker(remaining, NodeFilter.SHOW_TEXT);
      const words: Array<{ node: Text; offset: number }> = [];
      while (nodes.nextNode()) {
        const node = nodes.currentNode as Text;
        for (const match of node.data.matchAll(/\S+\s*|\s+/gu)) {
          words.push({ node, offset: match.index + match[0].length });
        }
      }
      const range = document.createRange();
      range.setStart(remaining, 0);
      const lastFit = (cuts: typeof words) => {
        let low = 0;
        let high = cuts.length;
        while (low < high) {
          const middle = Math.floor((low + high) / 2);
          const { node, offset } = cuts[middle]!;
          range.setEnd(node, offset);
          target.replaceChildren(range.cloneContents());
          if (fits()) low = middle + 1;
          else high = middle;
        }
        return cuts[low - 1];
      };
      let cut = lastFit(words);
      if (!cut && splitLongWord && words[0]) {
        const first = words[0];
        const letters: typeof words = [];
        let offset = 0;
        for (const letter of first.node.data.slice(0, first.offset)) {
          offset += letter.length;
          letters.push({ node: first.node, offset });
        }
        cut = lastFit(letters);
      }
      if (!cut) return false;
      range.setEnd(cut.node, cut.offset);
      target.replaceChildren(range.extractContents());
      return true;
    };

    // An unusually long priority gets a wider reading area. Repeat the
    // priority title and the owner of any action that spans pages.
    const placeLongPriority = (row: HTMLTableRowElement, table: HTMLTableElement) => {
      const title = row.cells[1]!.textContent;
      const actionCell = row.cells[3]!;
      const ruleActions = actionCell.querySelector(":scope > .ar-rule-owner");
      const actionParts = ruleActions ? Array.from(ruleActions.children) : [actionCell];
      const headings = table.tHead!.rows[0]!.cells;
      const parts = [
        { label: headings[2]!.textContent, content: row.cells[2]! },
        ...actionParts.map(content => ({ label: headings[3]!.textContent, content })),
      ];
      let detail: HTMLElement | undefined;
      let lastLabel: string | null = null;

      for (const { label, content } of parts) {
        const remaining = document.createElement("div");
        remaining.append(...Array.from(content.childNodes, node => node.cloneNode(true)));
        const owner = remaining.querySelector(":scope > .ar-chip");
        owner?.remove();
        if (!remaining.textContent?.trim() && !owner) continue;

        while (true) {
          if (!detail) {
            detail = document.createElement("section");
            detail.className = "ar-priority-detail ar-flow-block";
            const heading = document.createElement("h3");
            heading.className = "ar-h2";
            heading.textContent = title;
            detail.append(heading);
            current.append(detail);
          }
          const firstPart = detail.children.length === 1;
          const part = document.createElement("div");
          part.className = "ar-priority-detail-part";
          if (label !== lastLabel) {
            const heading = document.createElement("h4");
            heading.textContent = label;
            part.append(heading);
          }
          if (owner) part.append(owner.cloneNode(true));
          const target = document.createElement("div");
          target.className = "ar-priority-detail-text ar-rule-priority-text";
          target.append(...Array.from(remaining.childNodes, node => node.cloneNode(true)));
          part.append(target);
          detail.append(part);
          if (fits()) {
            lastLabel = label;
            break;
          }
          if (takePriorityText(remaining, target, firstPart)) {
            if (!remaining.textContent?.trim()) {
              lastLabel = label;
              break;
            }
          } else {
            part.remove();
            if (firstPart) detail.remove();
            if (!hasContent()) throw elementTooTall();
          }
          current = newPage();
          detail = undefined;
          lastLabel = null;
        }
      }
    };

    const placeTable = (wrapper: HTMLElement, table: HTMLTableElement) => {
      const rows = Array.from(table.tBodies).flatMap(group => Array.from(group.rows));
      let chunk!: HTMLElement;
      let chunkRows!: HTMLTableSectionElement;
      let currentGroup: HTMLTableRowElement | undefined;
      let copiedGroup: HTMLTableRowElement | undefined;
      let placed = 0;

      const startChunk = () => {
        const tableCopy = table.cloneNode(false) as HTMLTableElement;
        for (const part of table.children) if (part.tagName !== "TBODY") tableCopy.append(part.cloneNode(true));
        chunkRows = tableCopy.createTBody();
        chunk = wrapper === table ? tableCopy : wrapper.cloneNode(false) as HTMLElement;
        if (wrapper !== table) {
          for (const part of wrapper.children) chunk.append(part === table ? tableCopy : part.cloneNode(true));
        }
        current.append(chunk);
        placed = 0;
        copiedGroup = undefined;
      };
      const addRow = (row: HTMLTableRowElement) => {
        if (currentGroup && copiedGroup !== currentGroup) {
          chunkRows.append(currentGroup.cloneNode(true));
        }
        chunkRows.append(row);
      };
      startChunk();
      for (const row of rows) {
        if (row.classList.contains("ar-table-group")) { currentGroup = row; continue; }
        const count = chunkRows.rows.length;
        addRow(row);
        if (!fits()) {
          while (chunkRows.rows.length > count) chunkRows.rows[chunkRows.rows.length - 1]!.remove();
          if (!placed) chunk!.remove();
          if (!hasContent()) throw elementTooTall();
          current = newPage();
          startChunk();
          addRow(row);
          if (!fits()) {
            if (!table.classList.contains("ar-priority-table")) throw elementTooTall();
            chunk.remove();
            placeLongPriority(row, table);
            startChunk();
            continue;
          }
        }
        copiedGroup = currentGroup;
        placed++;
      }
      if (!placed) chunk!.remove();
    };

    const placeList = (container: HTMLElement) => {
      let list: HTMLElement | undefined;
      for (const item of Array.from(container.children)) {
        if (!list) {
          list = container.cloneNode(false) as HTMLElement;
          current.append(list);
        }
        list.append(item);
        if (fits()) continue;
        item.remove();
        if (!list.children.length) list.remove();
        if (!hasContent()) throw elementTooTall();
        current = newPage();
        list = container.cloneNode(false) as HTMLElement;
        list.append(item);
        current.append(list);
        if (!fits()) throw elementTooTall();
      }
    };

    const placeCycleChart = (container: HTMLElement) => {
      const [axis, grid, ...rows] = Array.from(container.children);
      if (!axis || !grid) throw new Error("Cycle chart axis missing");
      const beginChart = () => {
        const chart = container.cloneNode(false) as HTMLElement;
        chart.append(axis.cloneNode(true), grid.cloneNode(true));
        current.append(chart);
        return chart;
      };

      let chart = beginChart();
      for (const row of rows) {
        chart.append(row);
        if (fits()) continue;
        row.remove();
        if (chart.children.length === 2) chart.remove();
        if (!hasContent()) throw elementTooTall();
        current = newPage();
        chart = beginChart();
        chart.append(row);
        if (!fits()) throw elementTooTall();
      }
    };

    const placeColumns = (container: HTMLElement) => {
      const columns = Array.from(container.children).map(column => {
        const [heading, ...items] = Array.from(column.children);
        return { column, heading, items };
      });
      while (columns.some(column => column.items.length)) {
        const chunk = container.cloneNode(false) as HTMLElement;
        const slots = columns.map(({ column }) => column.cloneNode(false) as HTMLElement);
        chunk.append(...slots);
        current.append(chunk);
        let placed = false;
        columns.forEach(({ heading, items }, index) => {
          if (!items.length) return;
          const slot = slots[index]!;
          if (heading) slot.append(heading.cloneNode(true));
          for (const item of items) {
            slot.append(item);
            if (!fits()) {
              item.remove();
              break;
            }
          }
          const count = slot.children.length - (heading ? 1 : 0);
          if (count > 0) {
            placed = true;
            items.splice(0, count);
          } else {
            slot.replaceChildren();
          }
        });
        if (!placed) {
          chunk.remove();
          if (!hasContent()) throw elementTooTall();
        }
        if (columns.some(column => column.items.length)) current = newPage();
      }
    };

    const place = (element: HTMLElement) => {
      current.append(element);
      if (fits()) return;
      element.remove();
      const table = element.matches("table") ? element as HTMLTableElement : element.querySelector<HTMLTableElement>(":scope > table");
      if (table?.tBodies[0] && (table.tBodies[0].rows.length > 1 || table.classList.contains("ar-priority-table"))) {
        placeTable(element, table);
        return;
      }
      if (element.hasAttribute("data-ar-list") && element.children.length > 1) {
        placeList(element);
        return;
      }
      if (element.hasAttribute("data-ar-cycle-chart")) {
        placeCycleChart(element);
        return;
      }
      if (element.hasAttribute("data-ar-columns")) {
        placeColumns(element);
        return;
      }
      if (hasContent()) current = newPage();
      current.append(element);
      if (fits()) return;
      element.remove();
      if (element.hasAttribute("data-ar-grid") && element.children.length > 1) {
        for (const child of Array.from(element.children) as HTMLElement[]) place(child);
        return;
      }
      throw elementTooTall();
    };
    for (const child of children) place(child);
  }
  pages.forEach((page, index) => {
    const number = page.querySelector(".ar-foot-number");
    if (number) number.textContent = String(index + 1);
  });
}
