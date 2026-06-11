import { useState, useMemo } from "react";
import { Employee, AttendanceRecord } from "../types";
import { FileDown, RotateCcw, Search, Calendar, ChevronLeft, ChevronRight, Edit3, HelpCircle } from "lucide-react";

interface ExcelSheetProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  currentDate: Date;
  onDateChange: (date: Date) => void;
  onUpdateCell: (employeeId: string, dateStr: string, value: number, note?: string) => void;
  onResetData: () => Promise<void>;
  isSyncing: boolean;
}

export default function ExcelSheet({
  employees,
  attendance,
  currentDate,
  onDateChange,
  onUpdateCell,
  onResetData,
  isSyncing
}: ExcelSheetProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCell, setSelectedCell] = useState<{ empId: string; day: number } | null>(null);
  const [cellNote, setCellNote] = useState("");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  // Calculate days in selected month
  const daysInMonth = useMemo(() => {
    return new Date(year, month, 0).getDate();
  }, [year, month]);

  const daysArray = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => i + 1);
  }, [daysInMonth]);

  // Create a fast lookup map for our attendance records
  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendance.forEach(rec => {
      map.set(`${rec.employeeId}_${rec.date}`, rec);
    });
    return map;
  }, [attendance]);

  // Filter employees based on search
  const filteredEmployees = useMemo(() => {
    return employees.filter(emp =>
      emp.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [employees, searchTerm]);

  // Helper to format currency (rate unit from Excel: e.g., 600 means 600,000 VND)
  const formatCurrency = (value: number) => {
    return (value * 1000).toLocaleString("vi-VN", {
      style: "currency",
      currency: "VND",
    });
  };

  // Helper to change month
  const changeMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    onDateChange(newDate);
  };

  // Handle cell click (select cell for editing)
  const handleCellClick = (empId: string, day: number) => {
    const dayStr = day < 10 ? `0${day}` : `${day}`;
    const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
    const existing = attendanceMap.get(`${empId}_${dateStr}`);
    
    setSelectedCell({ empId, day });
    setCellNote(existing?.notes || "");
  };

  // Double click cell to cycle values: empty -> 1.0 -> 0.5 -> 1.5 -> empty
  const handleCellDoubleClick = (empId: string, day: number) => {
    const dayStr = day < 10 ? `0${day}` : `${day}`;
    const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
    const existing = attendanceMap.get(`${empId}_${dateStr}`);
    
    let nextValue = 1.0;
    if (existing) {
      if (existing.workValue === 1.0) nextValue = 0.5;
      else if (existing.workValue === 0.5) nextValue = 1.5;
      else if (existing.workValue === 1.5) nextValue = 0;
      else nextValue = 1.0;
    }
    
    onUpdateCell(empId, dateStr, nextValue, existing?.notes || "");
    // Keep selection
    setSelectedCell({ empId, day });
  };

  // Safe apply cell update
  const applyCellUpdate = (value: number) => {
    if (!selectedCell) return;
    const { empId, day } = selectedCell;
    const dayStr = day < 10 ? `0${day}` : `${day}`;
    const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
    
    onUpdateCell(empId, dateStr, value, cellNote);
    setSelectedCell(null);
  };

  // Export spreadsheet as CSV representation
  const exportToCSV = () => {
    let csv = `BẢNG CHẤM CÔNG THÁNG ${month} NĂM ${year}\n\n`;
    
    // Header Row
    const headers = ["STT", "Họ Tên", ...daysArray.map(d => `${d}`), "TỔNG CÔNG", "ĐƠN GIÁ (K)", "THÀNH TIỀN (VND)"];
    csv += headers.join(",") + "\n";

    let grandTotalShifts = 0;
    let grandTotalPrice = 0;

    filteredEmployees.forEach((emp, idx) => {
      let empShifts = 0;
      const rowData = [
        `${idx + 1}`,
        `"${emp.name}"`
      ];

      daysArray.forEach(day => {
        const dayStr = day < 10 ? `0${day}` : `${day}`;
        const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
        const rec = attendanceMap.get(`${emp.id}_${dateStr}`);
        const val = rec ? rec.workValue : 0;
        empShifts += val;
        rowData.push(val > 0 ? `${val}` : "");
      });

      const totalPay = empShifts * emp.rate * 1000;
      grandTotalShifts += empShifts;
      grandTotalPrice += totalPay;

      rowData.push(`${empShifts}`, `${emp.rate}`, `${totalPay}`);
      csv += rowData.join(",") + "\n";
    });

    // Total Row
    const totalsRow = ["", "TỔNG CỘNG", ...daysArray.map(() => ""), `${grandTotalShifts}`, "", `${grandTotalPrice}`];
    csv += totalsRow.join(",") + "\n";

    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Bang_Cham_Cong_Thang_${month}_${year}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Calculate grid metrics for spreadsheet bottom metrics row
  const computedMetrics = useMemo(() => {
    let grandTotalShifts = 0;
    let grandTotalPay = 0;
    const employeeMetrics = employees.map(emp => {
      let totalShifts = 0;
      daysArray.forEach(day => {
        const dayStr = day < 10 ? `0${day}` : `${day}`;
        const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
        const rec = attendanceMap.get(`${emp.id}_${dateStr}`);
        if (rec) totalShifts += rec.workValue;
      });
      const payout = totalShifts * emp.rate;
      grandTotalShifts += totalShifts;
      grandTotalPay += payout;
      return { id: emp.id, totalShifts, payout };
    });

    return {
      grandTotalShifts,
      grandTotalPay,
      employeeMetricsMap: new Map(employeeMetrics.map(m => [m.id, m]))
    };
  }, [employees, daysArray, attendanceMap, year, month]);

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden" id="excel-sheet-section">
      {/* Search and Controller Area */}
      <div className="p-4 bg-emerald-50 border-b border-emerald-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Date Selector */}
        <div className="flex items-center gap-3">
          <div className="bg-emerald-600 text-white p-2.5 rounded-xl flex items-center justify-center shadow-md">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-emerald-800 font-medium uppercase tracking-wider">Thùng Dữ Liệu</div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => changeMonth(-1)}
                className="p-1 hover:bg-emerald-100 rounded text-emerald-700 transition"
                title="Tháng trước"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="font-bold text-slate-800 text-base min-w-[130px] text-center">
                Tháng {month} / {year}
              </span>
              <button
                onClick={() => changeMonth(1)}
                className="p-1 hover:bg-emerald-100 rounded text-emerald-700 transition"
                title="Tháng sau"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Action controllers and Search */}
        <div className="flex flex-wrap items-center gap-2 md:self-end">
          {/* Search Box */}
          <div className="relative flex-grow sm:flex-grow-0">
            <input
              type="text"
              placeholder="Tìm kiếm thợ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-48 pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-white shadow-inner"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          </div>

          {/* Export CSV button */}
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm transition shadow-md hover:shadow-lg hover:-translate-y-px active:translate-y-0 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>Xuất Excel</span>
          </button>

          {/* Seed reset button */}
          <button
            onClick={() => {
              if (window.confirm("Bạn có chắc muốn đặt lại dữ liệu chấm công June 2026 về mặc định của ảnh gốc Excel?")) {
                onResetData();
              }
            }}
            disabled={isSyncing}
            className="flex items-center gap-2 px-3 py-2 text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-100 rounded-xl font-medium text-sm transition"
            title="Khôi phục bảng gốc"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Khôi phục mẫu</span>
          </button>
        </div>
      </div>

      {/* Grid Help Info */}
      <div className="px-4 py-2 bg-emerald-50/40 border-b border-emerald-50 text-xs text-slate-500 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <HelpCircle className="w-4 h-4 text-emerald-600" />
          <span><b>Nhấp đúp chuột</b> vào ô trống để tăng công nhanh: Trống ➔ <span className="p-0.5 bg-emerald-100 text-emerald-800 rounded">1.0</span> ➔ <span className="p-0.5 bg-yellow-100 text-yellow-800 rounded">0.5</span> ➔ <span className="p-0.5 bg-purple-100 text-purple-800 rounded">1.5</span> ➔ Trống.</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 bg-emerald-500 rounded-full"></span> <span>Mẫu xanh lá chuẩn Excel</span>
        </div>
      </div>

      {/* Spreadsheet grid container */}
      <div className="overflow-x-auto max-w-full">
        <table className="w-full border-collapse border-slate-200 text-left text-sm">
          <thead>
            {/* Main Excel Title Banner */}
            <tr className="bg-emerald-800 text-white border-b border-emerald-900 shadow-sm text-center">
              <th colSpan={daysInMonth + 5} className="py-2.5 px-4 text-lg font-bold tracking-wider">
                BẢNG CHẤM CÔNG THÁNG {month} NĂM {year}
              </th>
            </tr>
            {/* Headers titles */}
            <tr className="bg-emerald-700 text-white font-medium uppercase text-xs border-b border-emerald-800 dividing-emerald-600/20 divide-x">
              <th className="py-2 px-3 text-center min-w-[40px] sticky left-0 bg-emerald-700 shadow-sm z-20">STT</th>
              <th className="py-2 px-4 min-w-[150px] sticky left-[40px] bg-emerald-700 shadow-[2px_0_5px_rgba(0,0,0,0.1)] z-20">
                Họ và Tên
              </th>
              {daysArray.map(day => (
                <th key={day} className="py-1.5 px-1 text-center min-w-[34px] font-semibold">
                  {day}
                </th>
              ))}
              <th className="py-2 px-3 text-center min-w-[80px] bg-emerald-800">TỔNG CÔNG</th>
              <th className="py-2 px-3 text-center min-w-[90px] bg-emerald-800">ĐƠN GIÁ</th>
              <th className="py-2 px-4 text-right min-w-[130px] bg-emerald-800">THÀNH TIỀN</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800 divide-x divide-slate-100">
            {filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={daysInMonth + 5} className="py-12 text-center text-slate-400 font-medium">
                  Không tìm thấy nhân viên nào khớp với từ khóa tìm kiếm.
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp, index) => {
                const metrics = computedMetrics.employeeMetricsMap.get(emp.id) || { totalShifts: 0, payout: 0 };
                
                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50 transition-colors focus-within:bg-emerald-50/30 group divide-x divide-slate-100"
                  >
                    {/* Index */}
                    <td className="py-2 px-1 fill-emerald-50 text-center text-slate-400 font-mono text-xs sticky left-0 bg-white group-hover:bg-slate-50 z-10 border-r border-slate-100 font-medium">
                      {index + 1}
                    </td>

                    {/* Name column inside sticky frame */}
                    <td className="py-2 px-4 shadow-[2px_0_5px_rgba(0,0,0,0.02)] sticky left-[40px] bg-white group-hover:bg-slate-50 z-10 font-semibold text-slate-800 truncate text-emerald-950">
                      <div className="flex items-center justify-between">
                        <span>{emp.name}</span>
                        {/* Short indicator */}
                        {emp.role && <span className="text-[10px] text-slate-400 font-normal italic">({emp.role})</span>}
                      </div>
                    </td>

                    {/* Checkin cells (1 to 31) */}
                    {daysArray.map(day => {
                      const dayStr = day < 10 ? `0${day}` : `${day}`;
                      const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
                      const rec = attendanceMap.get(`${emp.id}_${dateStr}`);
                      const value = rec ? rec.workValue : 0;
                      const hasNote = rec?.notes && rec.notes.trim().length > 0;

                      // Decide style color based on shift value
                      let valString = "";
                      let cellClass = "cursor-pointer select-none transition-all duration-100 text-center font-bold text-xs p-1 relative min-h-[36px] min-w-[34px] ";
                      
                      if (value === 1.0) {
                        valString = "1";
                        cellClass += "bg-emerald-50 text-emerald-700 hover:bg-emerald-100";
                      } else if (value === 0.5) {
                        valString = "0.5";
                        cellClass += "bg-yellow-50 text-amber-700 hover:bg-yellow-100";
                      } else if (value === 1.5) {
                        valString = "1.5";
                        cellClass += "bg-purple-50 text-purple-700 hover:bg-purple-100";
                      } else {
                        valString = "";
                        cellClass += "hover:bg-slate-100 text-slate-300";
                      }

                      // Is currently clicked?
                      const isSelected = selectedCell?.empId === emp.id && selectedCell?.day === day;
                      if (isSelected) {
                        cellClass += " ring-2 ring-emerald-500 z-10 bg-emerald-100/10";
                      }

                      return (
                        <td
                          key={day}
                          className={cellClass}
                          onClick={() => handleCellClick(emp.id, day)}
                          onDoubleClick={() => handleCellDoubleClick(emp.id, day)}
                          title={`${emp.name}, ngày ${day}/${month}. Nhấp đúp để chỉnh nhanh, nhấp đơn để đổi công/chú thích.`}
                        >
                          <div className="w-full h-full flex items-center justify-center min-h-[24px]">
                            {valString}
                          </div>
                          {hasNote && (
                            <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-rose-500 rounded-full" title={rec.notes}></span>
                          )}
                        </td>
                      );
                    })}

                    {/* Total work calculation */}
                    <td className="py-2 px-3 text-center font-bold text-slate-800 bg-emerald-50/40 text-sm font-mono border-l-2 border-emerald-100">
                      {metrics.totalShifts > 0 ? metrics.totalShifts : "-"}
                    </td>

                    {/* Employee wage rate config */}
                    <td className="py-2 px-2 text-center text-slate-500 font-mono text-xs">
                      {emp.rate}
                    </td>

                    {/* Result money earned */}
                    <td className="py-2 px-4 text-right font-bold font-mono text-xs text-emerald-700 bg-emerald-50/20">
                      {metrics.payout > 0 ? formatCurrency(metrics.payout) : "-"}
                    </td>
                  </tr>
                );
              })
            )}

            {/* Total Footer Row mirroring standard Excel design perfectly */}
            <tr className="bg-emerald-100/60 font-bold text-slate-800 divide-x divide-slate-200 border-t-2 border-emerald-300 divide-y divide-emerald-100">
              <td className="py-3 px-1 sticky left-0 bg-emerald-100/80 z-10 border-r border-slate-200"></td>
              <td className="py-3 px-4 shadow-[2px_0_5px_rgba(0,0,0,0.03)] sticky left-[40px] bg-emerald-100/80 z-10 text-emerald-900 border-r border-slate-200">
                TỔNG CỘNG LƯƠNG
              </td>
              {/* Empty spaces for days */}
              {daysArray.map(day => (
                <td key={day} className="py-1 px-1 bg-slate-50/20"></td>
              ))}
              {/* Global Total Shifts - in June 2026 prefilled model it is 139.5 */}
              <td className="py-3 px-3 text-center text-sm font-mono font-black text-slate-900 bg-emerald-200/50">
                {computedMetrics.grandTotalShifts}
              </td>
              <td className="py-3 px-2 bg-slate-50/20"></td>
              {/* Global Total payout amount in Vietnam Dong */}
              <td className="py-3 px-4 text-right text-sm font-mono font-black text-emerald-900 bg-emerald-200/50">
                {formatCurrency(computedMetrics.grandTotalPay)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Floating cell custom modal/details control pane when clicking cells */}
      {selectedCell && (
        <div className="p-4 border-t border-slate-100 bg-slate-100/40 divide-y divide-slate-150 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-3">
            <div className="p-1.5 bg-emerald-600 text-white rounded-lg">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Chỉnh sửa công ngày {selectedCell.day}/{month}/{year}</div>
              <div className="text-sm font-bold text-slate-800">
                {employees.find(e => e.id === selectedCell.empId)?.name}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">Hệ số công:</span>
            <button
              onClick={() => applyCellUpdate(1.0)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            >
              1.0 Công
            </button>
            <button
              onClick={() => applyCellUpdate(0.5)}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            >
              0.5 Công
            </button>
            <button
              onClick={() => applyCellUpdate(1.5)}
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            >
              1.5 Công (Tăng ca)
            </button>
            <button
              onClick={() => applyCellUpdate(0)}
              className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              Nghỉ (0)
            </button>
          </div>

          <div className="flex items-center gap-2 flex-grow max-w-sm">
            <input
              type="text"
              placeholder="Ghi chú thêm (ví dụ: Tăng ca tối...)"
              value={cellNote}
              onChange={(e) => setCellNote(e.target.value)}
              className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
            />
            <button
              onClick={() => {
                // Apply current select with notes
                const dayStr = selectedCell.day < 10 ? `0${selectedCell.day}` : `${selectedCell.day}`;
                const dateStr = `${year}-${month < 10 ? `0${month}` : month}-${dayStr}`;
                const rec = attendanceMap.get(`${selectedCell.empId}_${dateStr}`);
                onUpdateCell(selectedCell.empId, dateStr, rec ? rec.workValue : 0, cellNote);
                setSelectedCell(null);
              }}
              className="px-3 py-1.5 bg-slate-800 text-white text-xs font-bold rounded-lg hover:bg-slate-700 transition cursor-pointer"
            >
              Lưu chú
            </button>
            <button
              onClick={() => setSelectedCell(null)}
              className="px-2 py-1.5 text-slate-500 hover:bg-slate-200 rounded-lg text-xs transition cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
