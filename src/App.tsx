import { useState, useEffect, useMemo } from "react";
import { Employee, AttendanceRecord, ScanLog } from "./types";
import ExcelSheet from "./components/ExcelSheet";
import QRScanner from "./components/QRScanner";
import EmployeeProfiles from "./components/EmployeeProfiles";
import CloudSyncStatus from "./components/CloudSyncStatus";
import { 
  FileSpreadsheet, 
  ScanQrCode, 
  Users, 
  Cloud, 
  Wifi, 
  WifiOff, 
  CheckCircle,
  TrendingUp,
  Wallet,
  CalendarDays,
  Menu,
  Clock
} from "lucide-react";

export default function App() {
  // Tabs config
  const [activeTab, setActiveTab] = useState<"excel" | "scanner" | "employees" | "sync">("excel");
  
  // Roster lists
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);
  
  // Filter settings
  const [currentDate, setCurrentDate] = useState<Date>(new Date("2026-06-11")); // June 2026 default to align with user's snapshot
  
  // Offline simulation states
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<{ records: AttendanceRecord[]; logs: ScanLog[] }>(() => {
    try {
      const saved = localStorage.getItem("attendance_offline_queue");
      return saved ? JSON.parse(saved) : { records: [], logs: [] };
    } catch {
      return { records: [], logs: [] };
    }
  });

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(() => {
    return localStorage.getItem("attendance_last_synced") || new Date().toISOString();
  });

  // Current system clock
  const [systemTime, setSystemTime] = useState<string>(new Date().toLocaleTimeString("vi-VN"));

  useEffect(() => {
    const timer = setInterval(() => {
      setSystemTime(new Date().toLocaleTimeString("vi-VN"));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync state with localStorage
  useEffect(() => {
    localStorage.setItem("attendance_offline_queue", JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  // Read backend db values on mount
  const fetchAllData = async () => {
    try {
      const empRes = await fetch("/api/employees");
      if (empRes.ok) {
        const data = await empRes.json();
        setEmployees(data);
      }
      
      const attRes = await fetch("/api/attendance");
      if (attRes.ok) {
        const data = await attRes.json();
        setAttendance(data);
      }

      const logsRes = await fetch("/api/scan-logs");
      if (logsRes.ok) {
        const data = await logsRes.json();
        setScanLogs(data);
      }
    } catch (err) {
      console.warn("Máy chủ ngoại tuyến hoặc đang khởi động, tải dữ liệu offline...");
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Formatted date string for inputs: YYYY-MM-DD
  const todayStr = useMemo(() => {
    const d = currentDate;
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return `${year}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}`;
  }, [currentDate]);

  // Handle cell/QR update
  const handleUpdateAttendanceCell = async (
    employeeId: string, 
    dateStr: string, 
    workValue: number, 
    note: string = ""
  ) => {
    const recordId = `rec-${employeeId}-${dateStr}`;
    const targetEmployeeName = employees.find(e => e.id === employeeId)?.name || "N/A";

    const localRecord: AttendanceRecord = {
      id: recordId,
      employeeId,
      date: dateStr,
      workValue,
      checkInTime: new Date().toTimeString().slice(0, 8),
      synced: !isOfflineMode,
      notes: note
    };

    const localLog: ScanLog = {
      id: `log-${Date.now()}-${employeeId}`,
      employeeId,
      employeeName: targetEmployeeName,
      timestamp: new Date().toISOString(),
      date: dateStr,
      workValue,
      synced: !isOfflineMode,
      mode: "manual"
    };

    if (isOfflineMode) {
      // CACHE LOCALLY IN OFFLINE STATE
      setOfflineQueue(prev => {
        // Remove existing duplicates from offline records queue
        const filteredRecords = prev.records.filter(r => r.employeeId !== employeeId || r.date !== dateStr);
        return {
          records: [...filteredRecords, localRecord],
          logs: [localLog, ...prev.logs]
        };
      });

      // Optimistically update React State
      setAttendance(prev => {
        const filtered = prev.filter(r => r.id !== recordId);
        return [...filtered, localRecord];
      });

      setScanLogs(prev => [localLog, ...prev]);
    } else {
      // SUBMIT IMMEDIATELY TO EXPRESS CLOUD
      try {
        const res = await fetch("/api/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId,
            date: dateStr,
            workValue,
            notes: note,
            mode: "manual",
            timestamp: new Date().toISOString()
          })
        });

        if (res.ok) {
          const finished = await res.json();
          // Update client with returned server state
          setAttendance(prev => {
            const filtered = prev.filter(r => r.id !== recordId);
            return [...filtered, finished.record];
          });
          setScanLogs(prev => [finished.log, ...prev]);
        }
      } catch (err) {
        console.error("Lỗi mạng đồng bộ tức thì, chuyển tiếp lưu offline:", err);
        // Fallback to offline queue
        setOfflineQueue(prev => ({
          records: [...prev.records, { ...localRecord, synced: false }],
          logs: [{ ...localLog, synced: false }, ...prev.logs]
        }));
      }
    }
  };

  // CheckIn QR trigger
  const handleCheckInByQRValue = async (
    employeeId: string, 
    workValue: number, 
    mode: "in" | "out" | "qr",
    timestamp?: string
  ) => {
    const scanTime = timestamp || new Date().toISOString();
    const dateStr = scanTime.substring(0, 10);
    const recordId = `rec-${employeeId}-${dateStr}`;
    const empName = employees.find(e => e.id === employeeId)?.name || "Nhân viên";

    const localRecord: AttendanceRecord = {
      id: recordId,
      employeeId,
      date: dateStr,
      workValue,
      checkInTime: scanTime.split("T")[1]?.slice(0, 8),
      synced: !isOfflineMode
    };

    const localLog: ScanLog = {
      id: `log-${Date.now()}-${employeeId}`,
      employeeId,
      employeeName: empName,
      timestamp: scanTime,
      date: dateStr,
      workValue,
      synced: !isOfflineMode,
      mode: "qr"
    };

    if (isOfflineMode) {
      setOfflineQueue(prev => {
        const filteredRecords = prev.records.filter(r => r.employeeId !== employeeId || r.date !== dateStr);
        return {
          records: [...filteredRecords, localRecord],
          logs: [localLog, ...prev.logs]
        };
      });

      setAttendance(prev => {
        const filtered = prev.filter(r => r.id !== recordId);
        return [...filtered, localRecord];
      });

      setScanLogs(prev => [localLog, ...prev]);
      return Promise.resolve();
    } else {
      try {
        const response = await fetch("/api/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId,
            date: dateStr,
            workValue,
            mode,
            timestamp: scanTime
          })
        });

        if (response.ok) {
          const data = await response.json();
          setAttendance(prev => {
            const filtered = prev.filter(r => r.id !== recordId);
            return [...filtered, data.record];
          });
          setScanLogs(prev => [data.log, ...prev]);
          return Promise.resolve(data);
        } else {
          return Promise.reject("Lỗi phản hồi máy chủ");
        }
      } catch (err) {
        // Fallback save offline
        setOfflineQueue(prev => ({
          records: [...prev.records, { ...localRecord, synced: false }],
          logs: [{ ...localLog, synced: false }, ...prev.logs]
        }));
        return Promise.resolve();
      }
    }
  };

  // Add Employee trigger
  const handleAddNewEmployee = async (worker: Employee) => {
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(worker)
      });
      if (res.ok) {
        setEmployees(prev => {
          const index = prev.findIndex(e => e.id === worker.id);
          if (index >= 0) {
            const updated = [...prev];
            updated[index] = worker;
            return updated;
          }
          return [...prev, worker];
        });
      }
    } catch {
      // Offline fallback
      setEmployees(prev => [...prev, worker]);
    }
  };

  // Reset to original seeded photo values
  const handleResetToSeedData = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (res.ok) {
        await fetchAllData();
        setOfflineQueue({ records: [], logs: [] });
      }
    } catch (err) {
      alert("Không kết nối được server để reset mẫu.");
    } finally {
      setIsSyncing(false);
    }
  };

  // Trigger Bulk Offline Queue Upload Sync
  const handleForceSyncWithServer = async () => {
    setIsSyncing(true);
    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          records: offlineQueue.records,
          logs: offlineQueue.logs
        })
      });

      if (response.ok) {
        const result = await response.json();
        // Set all arrays returned by server to maintain full integrity
        setEmployees(result.employees);
        setAttendance(result.attendance);
        setScanLogs(result.scanLogs);

        // Clear local cache offline storage queue upon successful response
        setOfflineQueue({ records: [], logs: [] });
        const timeNow = new Date().toISOString();
        setLastSyncedTime(timeNow);
        localStorage.setItem("attendance_last_synced", timeNow);
      } else {
        throw new Error("Lỗi API đồng bộ");
      }
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setIsSyncing(false);
    }
  };

  // Dynamic metrics calculator for Top KPIs
  const kpis = useMemo(() => {
    // 1. Total Shifts in month
    let totalShiftsInMonth = 0;
    let totalPayMonth = 0;

    const selectedFilterMonth = currentDate.getMonth() + 1;
    const selectedFilterYear = currentDate.getFullYear();

    attendance.forEach(rec => {
      const recDate = new Date(rec.date);
      if (recDate.getMonth() + 1 === selectedFilterMonth && recDate.getFullYear() === selectedFilterYear) {
        totalShiftsInMonth += rec.workValue;
        // find employee rate
        const empRate = employees.find(e => e.id === rec.employeeId)?.rate || 450;
        totalPayMonth += rec.workValue * empRate;
      }
    });

    // 2. Active workforce today (currentDate select)
    let workerActiveToday = 0;
    attendance.forEach(rec => {
      if (rec.date === todayStr && rec.workValue > 0) {
        workerActiveToday++;
      }
    });

    return {
      totalShiftsInMonth,
      totalPayMonth,
      workerActiveToday
    };
  }, [attendance, employees, todayStr, currentDate]);

  return (
    <div className="min-h-screen pb-20 md:pb-8 flex flex-col bg-slate-50">
      
      {/* Dynamic Status Header */}
      <header className="bg-slate-900 text-white shadow-xl sticky top-0 z-50 transition border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 hover:bg-emerald-500 text-white p-2.5 rounded-2xl flex items-center justify-center shadow-lg transition">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-lg tracking-tight">Hộp Chấm Công QR</h1>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-extrabold px-2 py-0.5 rounded-full border border-emerald-500/30 uppercase">
                  Excel Cloud
                </span>
              </div>
              <p className="text-xs text-slate-400">Ứng dụng điểm danh tự động dựa trên bảng điểm công</p>
            </div>
          </div>

          {/* Connection Mode Status Widget */}
          <div className="flex items-center gap-4">
            {/* Live Clock */}
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 font-mono bg-slate-800/60 px-3 py-1.5 rounded-xl border border-slate-700/40">
              <Clock className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span>{systemTime}</span>
            </div>

            {/* Simulated Banner */}
            <div className={`px-3 py-1.5 rounded-xl flex items-center gap-2 border text-xs font-bold ${
              isOfflineMode 
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse" 
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
            }`}>
              {isOfflineMode ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
              <span className="hidden xs:inline">Chế độ:</span>
              <span className="uppercase">{isOfflineMode ? "Ngoại tuyến" : "Mạng Đám mây"}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Roster Metrics Dashboard Container */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {/* KPI Cards section */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-panel">
          {/* Card 1: Month Active Shifts */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
            <div className="p-3.5 bg-emerald-100 text-emerald-800 rounded-2xl">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-slate-400 font-bold block uppercase tracking-wider">Tổng Ngày Công (Tháng)</span>
              <strong className="text-2xl font-black text-slate-800 font-mono mt-0.5 block">{kpis.totalShiftsInMonth} công</strong>
              <span className="text-[10px] text-slate-400 font-normal mt-0.5 block">Hệ số công tích lũy tháng {currentDate.getMonth() + 1}</span>
            </div>
          </div>

          {/* Card 2: Estimated Payroll calculated exactly as photo */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
            <div className="p-3.5 bg-emerald-100 text-emerald-800 rounded-2xl">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-slate-400 font-bold block uppercase tracking-wider">Tổng Quỹ Lương (Tháng)</span>
              <strong className="text-2xl font-black text-emerald-700 font-mono mt-0.5 block">
                {(kpis.totalPayMonth * 1000).toLocaleString("vi-VN")} đ
              </strong>
              <span className="text-[10px] text-emerald-600 font-normal mt-0.5 block">≈ {(kpis.totalPayMonth / 1000).toFixed(2)} triệu VNĐ</span>
            </div>
          </div>

          {/* Card 3: Todays Swipes */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
            <div className="p-3.5 bg-sky-100 text-sky-800 rounded-2xl">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-slate-400 font-bold block uppercase tracking-wider">Đội thợ thi công hôm nay</span>
              <strong className="text-2xl font-black text-slate-800 font-mono mt-0.5 block">{kpis.workerActiveToday} thợ</strong>
              <span className="text-[10px] text-slate-400 font-normal mt-0.5 block">Có mặt điểm danh ngày {todayStr}</span>
            </div>
          </div>

          {/* Card 4: Local Storage synchronization queue */}
          <div className={`p-5 rounded-2xl border shadow-sm flex items-center gap-4 transition hover:shadow-md ${
            offlineQueue.records.length > 0 
              ? "bg-amber-50 border-amber-200" 
              : "bg-white border-slate-100"
          }`}>
            <div className={`p-3.5 rounded-2xl ${
              offlineQueue.records.length > 0 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
            }`}>
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-slate-400 font-bold block uppercase tracking-wider">Bản Ghi Chờ Đồng Bộ</span>
              <strong className="text-2xl font-black text-slate-800 font-mono mt-0.5 block">{offlineQueue.records.length} hàng chờ</strong>
              {offlineQueue.records.length > 0 ? (
                <button
                  onClick={() => setActiveTab("sync")}
                  className="text-[10px] text-amber-700 font-bold underline hover:text-amber-800 text-left cursor-pointer"
                >
                  Nhấp để đồng bộ ngay!
                </button>
              ) : (
                <span className="text-[10px] text-emerald-600 font-semibold block flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 h-full inline" /> Cloud đã đồng nhất
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Navigation Tabs (Centered pills on desktop) */}
        <section className="hidden md:flex justify-center border-b border-slate-200 pb-2">
          <div className="bg-slate-200/60 p-1.5 rounded-2xl flex gap-1 border border-slate-200/40">
            <button
              onClick={() => setActiveTab("excel")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === "excel" ? "bg-white text-emerald-800 shadow" : "text-slate-600 hover:bg-white/50"
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Bảng Chấm Công Excel</span>
            </button>
            <button
              onClick={() => setActiveTab("scanner")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === "scanner" ? "bg-white text-emerald-800 shadow" : "text-slate-600 hover:bg-white/50"
              }`}
            >
              <ScanQrCode className="w-4 h-4" />
              <span>Quét Thẻ QR</span>
            </button>
            <button
              onClick={() => setActiveTab("employees")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === "employees" ? "bg-white text-emerald-800 shadow" : "text-slate-600 hover:bg-white/50"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Thành Viên & Thẻ QR</span>
            </button>
            <button
              onClick={() => setActiveTab("sync")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === "sync" ? "bg-white text-emerald-800 shadow" : "text-slate-600 hover:bg-white/50"
              }`}
            >
              <Cloud className="w-4 h-4" />
              <span>Cổng Đồng Bộ Cloud ({offlineQueue.records.length})</span>
            </button>
          </div>
        </section>

        {/* Dynamic Panel Renderer with micro-animation transitions */}
        <section className="animate-in fade-in slide-in-from-bottom-4 duration-300">
          {activeTab === "excel" && (
            <ExcelSheet
              employees={employees}
              attendance={attendance}
              currentDate={currentDate}
              onDateChange={setCurrentDate}
              onUpdateCell={handleUpdateAttendanceCell}
              onResetData={handleResetToSeedData}
              isSyncing={isSyncing}
            />
          )}

          {activeTab === "scanner" && (
            <QRScanner
              employees={employees}
              onCheckIn={handleCheckInByQRValue}
            />
          )}

          {activeTab === "employees" && (
            <EmployeeProfiles
              employees={employees}
              onAddEmployee={handleAddNewEmployee}
            />
          )}

          {activeTab === "sync" && (
            <CloudSyncStatus
              scanLogs={scanLogs}
              offlineQueue={offlineQueue}
              onForceSync={handleForceSyncWithServer}
              isOfflineMode={isOfflineMode}
              onToggleOfflineMode={() => setIsOfflineMode(!isOfflineMode)}
              isSyncing={isSyncing}
              lastSyncedTime={lastSyncedTime}
            />
          )}
        </section>
      </main>

      {/* Tactile Native Mobile Bottom bar Navigation for touch targets */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 py-2 px-4 shadow-[0_-5px_15px_rgba(0,0,0,0.04)] flex justify-around items-center z-50">
        <button
          onClick={() => setActiveTab("excel")}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-all cursor-pointer ${
            activeTab === "excel" ? "text-emerald-600 scale-105" : "text-slate-400 hover:text-slate-500"
          }`}
        >
          <FileSpreadsheet className="w-5 h-5" />
          <span>Bảng Công</span>
        </button>
        <button
          onClick={() => setActiveTab("scanner")}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-all cursor-pointer ${
            activeTab === "scanner" ? "text-emerald-600 scale-105" : "text-slate-400 hover:text-slate-500"
          }`}
        >
          <div className="p-2.5 bg-emerald-600 text-white rounded-full -mt-6 shadow-md shadow-emerald-600/30">
            <ScanQrCode className="w-5 h-5" />
          </div>
          <span>Quét Mã</span>
        </button>
        <button
          onClick={() => setActiveTab("employees")}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-all cursor-pointer ${
            activeTab === "employees" ? "text-emerald-600 scale-105" : "text-slate-400 hover:text-slate-500"
          }`}
        >
          <Users className="w-5 h-5" />
          <span>Thợ thẻ</span>
        </button>
        <button
          onClick={() => setActiveTab("sync")}
          className={`relative flex flex-col items-center gap-1 text-[10px] font-bold transition-all cursor-pointer ${
            activeTab === "sync" ? "text-emerald-600 scale-105" : "text-slate-400 hover:text-slate-500"
          }`}
        >
          <Cloud className="w-5 h-5" />
          <span>Đồng bộ</span>
          {offlineQueue.records.length > 0 && (
            <span className="absolute -top-1 -right-1.5 w-4 h-4 bg-amber-500 text-slate-950 font-mono font-black text-[9px] rounded-full flex items-center justify-center animate-bounce">
              {offlineQueue.records.length}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
}
