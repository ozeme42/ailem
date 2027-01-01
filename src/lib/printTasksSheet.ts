import {
  format,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isWeekend,
} from 'date-fns';
import { tr } from 'date-fns/locale';
import { FamilyMember, Task, PrayerProgress, getTaskStars } from './data';

export type PrintPeriod = 'weekly' | 'monthly';

export interface PrintTasksOptions {
  period: PrintPeriod;
  /** Reference date inside the target week or month */
  referenceDate: Date;
  members: FamilyMember[];
  tasks: Task[];
  prayerProgress?: PrayerProgress[];
  includeHabits: boolean;
  includeOneOffTasks: boolean;
  includePrayers: boolean;
  prefillCompleted: boolean;
  extraBlankRows: number;
  familyTitle?: string;
}

const DAY_SHORT: Record<number, string> = {
  0: 'Pz',
  1: 'Pt',
  2: 'Sa',
  3: 'Ça',
  4: 'Pe',
  5: 'Cu',
  6: 'Ct',
};

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getPrintPeriodDays(period: PrintPeriod, referenceDate: Date): Date[] {
  if (period === 'weekly') {
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }
  const start = startOfMonth(referenceDate);
  const end = endOfMonth(referenceDate);
  return eachDayOfInterval({ start, end });
}

export function getPrintPeriodTitle(period: PrintPeriod, referenceDate: Date): string {
  const days = getPrintPeriodDays(period, referenceDate);
  if (period === 'weekly') {
    return `${format(days[0], 'd MMMM', { locale: tr })} - ${format(days[days.length - 1], 'd MMMM yyyy', { locale: tr })}`;
  }
  return format(referenceDate, 'MMMM yyyy', { locale: tr });
}

interface SheetRow {
  label: string;
  tag: string;
  stars: number;
  type: 'habit' | 'task' | 'prayer' | 'blank';
  isDoneOn: (day: Date) => boolean;
}

function buildRowsForMember(
  member: FamilyMember,
  options: PrintTasksOptions
): SheetRow[] {
  const rows: SheetRow[] = [];
  const memberTasks = options.tasks.filter((t) => t.assigneeId === member.id);

  if (options.includeHabits) {
    memberTasks
      .filter((t) => t.isRecurring)
      .forEach((h) => {
        const doneSet = new Set((h.completedDates || []).map((d) => d.slice(0, 10)));
        rows.push({
          label: h.title,
          tag: 'Alışkanlık',
          stars: getTaskStars(h),
          type: 'habit',
          isDoneOn: (d) => doneSet.has(format(d, 'yyyy-MM-dd')),
        });
      });
  }

  if (options.includeOneOffTasks) {
    memberTasks
      .filter((t) => !t.isRecurring)
      .forEach((t) => {
        const dueKey = t.dueDate ? t.dueDate.slice(0, 10) : '';
        rows.push({
          label: t.title,
          tag: t.category || 'Görev',
          stars: getTaskStars(t),
          type: 'task',
          isDoneOn: (d) => {
            if (!t.completed) return false;
            return dueKey ? dueKey === format(d, 'yyyy-MM-dd') : false;
          },
        });
      });
  }

  if (options.includePrayers) {
    const memberPrayer = options.prayerProgress?.find((p) => p.memberId === member.id);
    const prayers = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
    prayers.forEach((pName) => {
      rows.push({
        label: `${pName} Namazı`,
        tag: 'Namaz',
        stars: 1,
        type: 'prayer',
        isDoneOn: (d) => {
          const key = format(d, 'yyyy-MM-dd');
          return Boolean(memberPrayer?.completions?.[key]?.includes(pName));
        },
      });
    });
  }

  for (let i = 0; i < Math.max(0, options.extraBlankRows); i++) {
    rows.push({
      label: '',
      tag: '',
      stars: 0,
      type: 'blank',
      isDoneOn: () => false,
    });
  }

  return rows;
}

export function generateTasksPrintHTML(options: PrintTasksOptions): string {
  const days = getPrintPeriodDays(options.period, options.referenceDate);
  const periodTitle = getPrintPeriodTitle(options.period, options.referenceDate);
  const isMonthly = options.period === 'monthly';
  const orientation = isMonthly ? 'landscape' : 'portrait';

  const pagesHtml = options.members
    .map((member, pageIdx) => {
      const rows = buildRowsForMember(member, options);
      const isLast = pageIdx === options.members.length - 1;
      const maxStarsPerDay = rows.reduce((sum, r) => sum + (r.type === 'blank' ? 0 : r.stars), 0);

      const dayHeaders = days
        .map((d) => {
          const wknd = isWeekend(d);
          const dayShort = DAY_SHORT[d.getDay()];
          const dayNum = format(d, 'd');
          return `<th class="day-col ${wknd ? 'weekend' : ''}">
            <div class="dh-name">${dayShort}</div>
            <div class="dh-num">${dayNum}</div>
          </th>`;
        })
        .join('');

      const bodyRows = rows
        .map((row, rIdx) => {
          const cells = days
            .map((d) => {
              const wknd = isWeekend(d);
              const done = options.prefillCompleted && row.type !== 'blank' && row.isDoneOn(d);
              return `<td class="check-cell ${wknd ? 'weekend' : ''} ${done ? 'done-cell' : ''}">
                ${done ? '<span class="check-mark">✓</span>' : '<span class="check-box"></span>'}
              </td>`;
            })
            .join('');

          const typeClass =
            row.type === 'habit'
              ? 'badge-habit'
              : row.type === 'prayer'
              ? 'badge-prayer'
              : row.type === 'task'
              ? 'badge-task'
              : '';

          return `<tr class="${rIdx % 2 === 1 ? 'alt-row' : ''} ${row.type === 'blank' ? 'blank-row' : ''}">
            <td class="idx-cell">${rIdx + 1}</td>
            <td class="task-cell">
              <div class="task-name">${escapeHtml(row.label)}</div>
              ${!isMonthly && row.tag ? `<span class="row-tag ${typeClass}">${escapeHtml(row.tag)}</span>` : ''}
            </td>
            <td class="star-cell">${row.type === 'blank' ? '' : `${row.stars > 0 ? `+${row.stars}` : '0'}`}</td>
            ${cells}
            <td class="sum-cell"></td>
          </tr>`;
        })
        .join('');

      const dailyTotalCells = days
        .map((d) => `<td class="foot-cell ${isWeekend(d) ? 'weekend' : ''}"></td>`)
        .join('');

      const memberAvatar = escapeHtml(member.avatar || member.name.charAt(0).toUpperCase());

      return `
      <div class="sheet-page ${!isLast ? 'page-break' : ''}">
        <div class="sheet-header">
          <div class="header-left">
            <div class="avatar-circle" style="border-color:${escapeHtml(member.color || '#4f46e5')};">
              ${memberAvatar}
            </div>
            <div>
              <div class="brand-line">${escapeHtml(options.familyTitle || 'AİLEM YAŞAM ASİSTANI')} • ${isMonthly ? 'AYLIK TAKİP TABLOSU' : 'HAFTALIK TAKİP TABLOSU'}</div>
              <h1 class="member-title">${escapeHtml(member.name)} — Görev &amp; Alışkanlık Çizelgesi</h1>
            </div>
          </div>
          <div class="header-right">
            <div class="period-pill">${escapeHtml(periodTitle)}</div>
            <div class="meta-line">Rol: ${escapeHtml(member.role)} &nbsp;|&nbsp; Mevcut Yıldız: <strong>${member.starBalance ?? 0} ⭐</strong> &nbsp;|&nbsp; Günlük Maks: <strong>${maxStarsPerDay} ⭐</strong></div>
          </div>
        </div>

        <table class="excel-table ${isMonthly ? 'monthly-table' : 'weekly-table'}">
          <thead>
            <tr>
              <th class="idx-col">#</th>
              <th class="task-col">Görev / Alışkanlık</th>
              <th class="star-col">⭐</th>
              ${dayHeaders}
              <th class="sum-col">Top.</th>
            </tr>
          </thead>
          <tbody>
            ${bodyRows || `<tr><td colspan="${days.length + 4}" class="empty-msg">Bu kişi için seçili filtrede görev bulunamadı.</td></tr>`}
          </tbody>
          <tfoot>
            <tr class="foot-row">
              <td colspan="3" class="foot-label">Günlük Yapılan (Adet)</td>
              ${dailyTotalCells}
              <td class="sum-cell foot-total"></td>
            </tr>
            <tr class="foot-row foot-stars">
              <td colspan="3" class="foot-label">Günlük Kazanılan Yıldız ⭐</td>
              ${dailyTotalCells}
              <td class="sum-cell foot-total"></td>
            </tr>
          </tfoot>
        </table>

        <div class="sheet-footer">
          <div class="notes-box">
            <div class="box-title">NOTLAR &amp; HAFTALIK / AYLIK DEĞERLENDİRME</div>
            <div class="note-lines"></div>
            <div class="note-lines"></div>
          </div>
          <div class="sign-box">
            <div class="box-title">TOPLAM &amp; ONAY</div>
            <div class="sign-row">Toplam İşaret: <span class="blank-line"></span></div>
            <div class="sign-row">Toplam Yıldız: <span class="blank-line"></span></div>
            <div class="sign-row">Ödül / İmza: <span class="blank-line"></span></div>
          </div>
        </div>

        <div class="tip-bar">
          💡 Yazdırdıktan sonra her tamamlanan gün için ilgili kutucuğu <strong>✓</strong> ile işaretleyebilirsiniz. • Oluşturulma: ${format(new Date(), 'd MMMM yyyy HH:mm', { locale: tr })}
        </div>
      </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <title>Görev Takip Çizelgesi - ${escapeHtml(periodTitle)}</title>
  <style>
    @page { size: A4 ${orientation}; margin: 8mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #0f172a;
      font-family: 'Segoe UI', Inter, Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .no-print {
      position: sticky;
      top: 0;
      z-index: 100;
      background: #0f172a;
      color: #fff;
      padding: 10px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
    }
    .no-print button {
      background: #4f46e5;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 700;
      cursor: pointer;
      margin-left: 8px;
    }
    .no-print button.secondary {
      background: #334155;
    }
    .sheet-page {
      padding: 10px;
      background: #fff;
    }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    .sheet-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border: 1.5px solid #94a3b8;
      border-bottom: 3px solid #4f46e5;
      border-radius: 10px 10px 0 0;
      padding: 10px 14px;
      background: #f8fafc;
      margin-bottom: 0;
      gap: 12px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .avatar-circle {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      border: 2px solid #4f46e5;
      background: #f1f5f9;
      color: #0f172a;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      font-weight: 900;
      flex-shrink: 0;
    }
    .brand-line {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #4338ca;
    }
    .member-title {
      margin: 2px 0 0;
      font-size: 17px;
      font-weight: 900;
      color: #0f172a;
    }
    .header-right {
      text-align: right;
    }
    .period-pill {
      display: inline-block;
      background: #e0e7ff;
      color: #312e81;
      border: 1px solid #a5b4fc;
      padding: 3px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 800;
      text-transform: capitalize;
    }
    .meta-line {
      margin-top: 4px;
      font-size: 10.5px;
      color: #475569;
    }
    table.excel-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 1.5px solid #475569;
      border-top: none;
    }
    .excel-table th, .excel-table td {
      border: 1px solid #94a3b8;
      padding: 0;
      vertical-align: middle;
    }
    .excel-table thead th {
      background: #eef2ff;
      color: #1e293b;
      font-weight: 800;
      text-align: center;
      padding: 6px 2px;
      border-color: #94a3b8;
    }
    .excel-table thead th.weekend {
      background: #dde5ff;
      color: #312e81;
    }
    .excel-table thead th.weekend .dh-name { color: #4338ca; }
    .dh-name { font-size: 9px; color: #475569; text-transform: uppercase; }
    .dh-num { font-size: 11px; font-weight: 900; color: inherit; margin-top: 1px; }
    .monthly-table .dh-name { font-size: 7.5px; }
    .monthly-table .dh-num { font-size: 9.5px; }
    .idx-col { width: 24px; font-size: 10px; }
    .weekly-table .task-col { width: 34%; text-align: left; padding-left: 8px !important; font-size: 11px; }
    .monthly-table .task-col { width: 175px; text-align: left; padding-left: 6px !important; font-size: 10px; }
    .star-col { width: 30px; font-size: 11px; }
    .sum-col { width: 36px; font-size: 10px; }
    .idx-cell { text-align: center; font-size: 9.5px; color: #64748b; font-weight: 700; background: #f8fafc; }
    .task-cell { padding: 6px 8px !important; }
    .monthly-table .task-cell { padding: 5px 6px !important; }
    .task-name { font-weight: 700; color: #0f172a; line-height: 1.25; font-size: 11.5px; }
    .monthly-table .task-name { font-size: 9.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row-tag {
      display: inline-block;
      margin-top: 2px;
      font-size: 8.5px;
      font-weight: 800;
      padding: 1px 5px;
      border-radius: 4px;
      background: #e2e8f0;
      color: #334155;
    }
    .badge-habit { background: #ffedd5; color: #9a3412; border: 1px solid #fdba74; }
    .badge-prayer { background: #ccfbf1; color: #115e59; border: 1px solid #5eead4; }
    .badge-task { background: #e0e7ff; color: #3730a3; border: 1px solid #a5b4fc; }
    .star-cell { text-align: center; font-size: 10px; font-weight: 800; color: #92400e; background: #fffbeb; }
    .alt-row { background: #f8fafc; }
    .blank-row .task-cell { height: 26px; }
    .check-cell { text-align: center; height: 30px; background: #fff; }
    .monthly-table .check-cell { height: 24px; }
    .excel-table td.weekend { background: #f4f6ff; }
    .excel-table td.done-cell { background: #ecfdf5; }
    .excel-table td.done-cell.weekend { background: #ecfdf5; }
    .check-box {
      display: inline-block;
      width: 15px;
      height: 15px;
      border: 1.4px solid #475569;
      border-radius: 3px;
      background: #fff;
      vertical-align: middle;
    }
    .monthly-table .check-box {
      width: 12px;
      height: 12px;
      border-width: 1.2px;
      border-radius: 2px;
    }
    .check-mark {
      color: #047857;
      font-weight: 900;
      font-size: 14px;
    }
    .sum-cell { background: #f1f5f9; text-align: center; font-weight: 800; font-size: 10px; }
    .foot-row td { border-top: 2px solid #334155; height: 25px; }
    .foot-label { text-align: right; padding-right: 8px !important; font-size: 10px; font-weight: 800; color: #1e293b; background: #f1f5f9; }
    .foot-stars .foot-label { background: #fef3c7; color: #92400e; }
    .foot-total { background: #e2e8f0; }
    .empty-msg { text-align: center; padding: 20px !important; color: #64748b; font-style: italic; }
    .sheet-footer {
      display: flex;
      gap: 12px;
      margin-top: 10px;
    }
    .notes-box, .sign-box {
      border: 1.5px solid #94a3b8;
      border-radius: 8px;
      padding: 8px 12px;
      background: #fff;
    }
    .notes-box { flex: 1.6; }
    .sign-box { flex: 1; }
    .box-title { font-size: 9px; font-weight: 900; color: #4f46e5; letter-spacing: 0.06em; margin-bottom: 6px; }
    .note-lines { border-bottom: 1px dashed #cbd5e1; height: 18px; }
    .sign-row { font-size: 10px; font-weight: 700; color: #334155; display: flex; align-items: center; margin-top: 6px; }
    .blank-line { flex: 1; border-bottom: 1px solid #64748b; margin-left: 6px; height: 12px; }
    .tip-bar {
      margin-top: 6px;
      font-size: 9.5px;
      color: #475569;
      text-align: center;
    }
    @media print {
      .no-print { display: none !important; }
      .sheet-page { padding: 0; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <div><strong>📊 Yazdırılabilir Görev Çizelgesi</strong> — ${options.members.length} kişi • ${escapeHtml(periodTitle)} (${isMonthly ? 'Yatay A4' : 'Dikey A4'})</div>
    <div>
      <button onclick="window.print()">🖨️ Yazdır / PDF Kaydet</button>
      <button class="secondary" onclick="window.close()">Kapat</button>
    </div>
  </div>
  ${pagesHtml}
</body>
</html>`;
}

export function openTasksPrintWindow(options: PrintTasksOptions): boolean {
  if (typeof window === 'undefined') return false;
  const html = generateTasksPrintHTML(options);
  const win = window.open('', '_blank', 'width=1200,height=850');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
}

export function downloadTasksExcelCSV(options: PrintTasksOptions): void {
  const days = getPrintPeriodDays(options.period, options.referenceDate);
  const periodLabel = getPrintPeriodTitle(options.period, options.referenceDate);
  const headers = ['Kişi', 'Tür', 'Görev / Alışkanlık', 'Yıldız', ...days.map((d) => `${format(d, 'dd.MM')} (${DAY_SHORT[d.getDay()]})`), 'Toplam'];

  const lines: string[] = [headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(';')];

  options.members.forEach((member) => {
    const rows = buildRowsForMember(member, options);
    rows.forEach((row) => {
      const cells = days.map((d) =>
        options.prefillCompleted && row.type !== 'blank' && row.isDoneOn(d) ? '✓' : '☐'
      );
      const line = [
        member.name,
        row.tag,
        row.label,
        row.type === 'blank' ? '' : String(row.stars),
        ...cells,
        '',
      ];
      lines.push(line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'));
    });
  });

  // UTF-8 BOM ensures Turkish characters open cleanly in Excel
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ailem-gorev-cizelgesi-${options.period}-${format(options.referenceDate, 'yyyy-MM-dd')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
