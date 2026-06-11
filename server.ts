import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { Employee, AttendanceRecord, ScanLog } from "./src/types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const DATA_FILE_PATH = path.join(__dirname, "data_store.json");

// Core Seed Data (Calculated exactly from the provided Excel image)
const SEED_EMPLOYEES: Employee[] = [
  { id: "EMP001", name: "A DUẨN", rate: 600, phone: "0912345601", joinedAt: "2026-01-15" },
  { id: "EMP002", name: "A THEO", rate: 500, phone: "0912345602", joinedAt: "2026-02-10" },
  { id: "EMP003", name: "CHÚ HỞI", rate: 500, phone: "0912345603", joinedAt: "2026-03-01" },
  { id: "EMP04", name: "CHÚ TỰU", rate: 480, phone: "0912345604", joinedAt: "2026-01-20" },
  { id: "EMP005", name: "CHÚ NAM", rate: 470, phone: "0912345605", joinedAt: "2026-04-12" },
  { id: "EMP006", name: "CHÚ RỪNG", rate: 450, phone: "0912345606", joinedAt: "2026-02-28" },
  { id: "EMP007", name: "CHÚ THÀNH", rate: 470, phone: "0912345607", joinedAt: "2026-03-15" },
  { id: "EMP008", name: "A TRUNG", rate: 480, phone: "0912345608", joinedAt: "2026-01-10" },
  { id: "EMP009", name: "CHÚ SÁNG", rate: 400, phone: "0912345609", joinedAt: "2026-05-01" },
  { id: "EMP010", name: "CHÚ CHIẾN", rate: 600, phone: "0912345610", joinedAt: "2026-01-05" },
  { id: "EMP011", name: "ÔNG NGOẠI", rate: 450, phone: "0912345611", joinedAt: "2025-12-01" },
  { id: "EMP012", name: "A KHOA", rate: 480, phone: "0912345612", joinedAt: "2026-02-15" },
  { id: "EMP013", name: "CHÚ TIẾP", rate: 470, phone: "0912345613", joinedAt: "2026-01-30" },
  { id: "EMP014", name: "CHÚ BÌNH", rate: 400, phone: "0912345614", joinedAt: "2026-05-02" },
  { id: "EMP015", name: "A HÒA", rate: 450, phone: "0912345615", joinedAt: "2026-05-04" },
  { id: "EMP016", name: "A HUY", rate: 500, phone: "0912345616", joinedAt: "2026-05-10" },
  { id: "EMP017", name: "CHÚ THU", rate: 380, phone: "0912345617", joinedAt: "2026-05-05" }
];

// Re-generate pre-filled attendance for June 2026 (Days 1 to 11) matching the photo's structure
const SEED_ATTENDANCE: AttendanceRecord[] = [];
const SEED_SCAN_LOGS: ScanLog[] = [];

// Helper to add record
function record(empId: string, day: number, value: number, note?: string) {
  const dayStr = day < 10 ? `0${day}` : `${day}`;
  const date = `2026-06-${dayStr}`;
  SEED_ATTENDANCE.push({
    id: `rec-${empId}-${date}`,
    employeeId: empId,
    date,
    workValue: value,
    checkInTime: value > 0 ? "07:30:00" : undefined,
    synced: true,
    notes: note
  });

  if (value > 0) {
    SEED_SCAN_LOGS.push({
      id: `log-${empId}-${date}`,
      employeeId: empId,
      employeeName: SEED_EMPLOYEES.find(e => e.id === empId)?.name || "Nhân viên",
      timestamp: `${date}T07:30:00.000Z`,
      date,
      workValue: value,
      synced: true,
      mode: "manual"
    });
  }
}

// Filling records precisely based on image
// Employee 1: A DUẨN - days 5 to 11 are 1
for (let d = 5; d <= 11; d++) record("EMP001", d, 1.0);

// Employee 2: A THEO - 1, 1, 1, 1, 0.5, [vắng], 0.5, 1, 1, 0.5, 1
record("EMP002", 1, 1.0);
record("EMP002", 2, 1.0);
record("EMP002", 3, 1.0);
record("EMP002", 4, 1.0);
record("EMP002", 5, 0.5);
record("EMP002", 7, 0.5);
record("EMP002", 8, 1.0);
record("EMP002", 9, 1.0);
record("EMP002", 10, 0.5);
record("EMP002", 11, 1.0);

// Employee 3: CHÚ HỞI - 0.5, 1, 1, 1, [vắng], [vắng], 0.5, 0.5, 1, 1, 0.5
record("EMP003", 1, 0.5);
record("EMP003", 2, 1.0);
record("EMP003", 3, 1.0);
record("EMP003", 4, 1.0);
record("EMP003", 7, 0.5);
record("EMP003", 8, 0.5);
record("EMP003", 9, 1.0);
record("EMP003", 10, 1.0);
record("EMP003", 11, 0.5);

// Employee 4: CHÚ TỰU - 1 on days 1 to 11
for (let d = 1; d <= 11; d++) record("EMP04", d, 1.0);

// Employee 5: CHÚ NAM - all empty. No records generated.

// Employee 6: CHÚ RỪNG - 1.5, 1, 1, 1, 1, 1, 1, 0.5, 1, 1, 1
record("EMP006", 1, 1.5, "Tăng ca sáng");
for (let d = 2; d <= 7; d++) record("EMP006", d, 1.0);
record("EMP006", 8, 0.5);
for (let d = 9; d <= 11; d++) record("EMP006", d, 1.0);

// Employee 7: CHÚ THÀNH - 1.5, 1, 1, 1, 0.5, 1, 1, 1, 1, 1, 1
record("EMP007", 1, 1.5, "Tăng ca sáng");
record("EMP007", 2, 1.0);
record("EMP007", 3, 1.0);
record("EMP007", 4, 1.0);
record("EMP007", 5, 0.5);
for (let d = 6; d <= 11; d++) record("EMP007", d, 1.0);

// Employee 8: A TRUNG - 1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
record("EMP008", 1, 1.5, "Tăng ca sáng");
for (let d = 2; d <= 11; d++) record("EMP008", d, 1.0);

// Employee 9: CHÚ SÁNG - 1, 1, 1, 1, [vắng], 1, 1, 1, 1, 1, 1
for (let d = 1; d <= 4; d++) record("EMP009", d, 1.0);
for (let d = 6; d <= 11; d++) record("EMP009", d, 1.0);

// Employee 10: CHÚ CHIẾN - 1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
record("EMP010", 1, 1.5, "Đặc cách ca sớm");
for (let d = 2; d <= 11; d++) record("EMP010", d, 1.0);

// Employee 11: ÔNG NGOẠI - 1.5, 1, 0.5, [vắng onwards]
record("EMP011", 1, 1.5);
record("EMP011", 2, 1.0);
record("EMP011", 3, 0.5);

// Employee 12: A KHOA - 1 on days 1 to 11
for (let d = 1; d <= 11; d++) record("EMP012", d, 1.0);

// Employee 13: CHÚ TIẾP - 1 on days 1 to 11
for (let d = 1; d <= 11; d++) record("EMP013", d, 1.0);

// Employee 14: CHÚ BÌNH - 1 on days 5 to 11
for (let d = 5; d <= 11; d++) record("EMP014", d, 1.0);

// Employee 15: A HÒA - 1 on days 5 to 11
for (let d = 5; d <= 11; d++) record("EMP015", d, 1.0);

// Employee 16: A HUY - 1 on days 5 to 10
for (let d = 5; d <= 10; d++) record("EMP016", d, 1.0);

// Employee 17: CHÚ THU - 1 on days 5 to 11
for (let d = 5; d <= 11; d++) record("EMP017", d, 1.0);


// In-memory Database matching JSON representation
interface DBStructure {
  employees: Employee[];
  attendance: AttendanceRecord[];
  scanLogs: ScanLog[];
  lastSynced: string;
}

const DEFAULT_DB: DBStructure = {
  employees: SEED_EMPLOYEES,
  attendance: SEED_ATTENDANCE,
  scanLogs: SEED_SCAN_LOGS,
  lastSynced: new Date().toISOString()
};

// JSON helper functions to load/save
function loadDB(): DBStructure {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      const raw = fs.readFileSync(DATA_FILE_PATH, "utf-8");
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error("Lỗi khi đọc file db local, đổi về seed data ban đầu:", err);
  }
  
  // Create default db file if not existing
  saveDB(DEFAULT_DB);
  return DEFAULT_DB;
}

function saveDB(db: DBStructure) {
  try {
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(db, null, 2), "utf-8");
  } catch (err) {
    console.error("Lỗi khi lưu DB local:", err);
  }
}

// Express Core Configuration & Middlewares
app.use(express.json());

// API: Lấy danh sách nhân viên
app.get("/api/employees", (req, res) => {
  const db = loadDB();
  res.json(db.employees);
});

// API: Thêm mới hoặc cập nhật thông tin nhân viên
app.post("/api/employees", (req, res) => {
  const db = loadDB();
  const worker: Employee = req.body;
  if (!worker.id || !worker.name) {
    return res.status(400).json({ error: "Thiếu mã NV hoặc Họ Tên nhân viên" });
  }

  const existingIdx = db.employees.findIndex(e => e.id === worker.id);
  if (existingIdx >= 0) {
    db.employees[existingIdx] = { ...db.employees[existingIdx], ...worker };
  } else {
    db.employees.push(worker);
  }

  saveDB(db);
  res.json({ success: true, employee: worker });
});

// API: Lấy toàn bộ dữ liệu bảng chấm công
app.get("/api/attendance", (req, res) => {
  const db = loadDB();
  res.json(db.attendance);
});

// API: Reset dữ liệu hoàn toàn về mặc định ban đầu
app.post("/api/reset", (req, res) => {
  saveDB(DEFAULT_DB);
  res.json({ success: true, message: "Reset về bảng chấm công Excel gốc thành công" });
});

// API: Lấy lịch sử quét mã QR
app.get("/api/scan-logs", (req, res) => {
  const db = loadDB();
  // Return logs sorted by timestamp desc
  const sorted = [...db.scanLogs].sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  res.json(sorted);
});

// API: Chấm công thủ công / hoặc quét QR lẻ
app.post("/api/checkin", (req, res) => {
  const db = loadDB();
  const { employeeId, date, workValue, notes, mode, timestamp } = req.body;

  if (!employeeId || !date) {
    return res.status(400).json({ error: "Thiếu thông tin employeeId và date" });
  }

  const emp = db.employees.find(e => e.id === employeeId);
  if (!emp) {
    return res.status(404).json({ error: "Không tìm thấy nhân viên" });
  }

  const recordId = `rec-${employeeId}-${date}`;
  const existingRecordIdx = db.attendance.findIndex(r => r.id === recordId);

  const newRecord: AttendanceRecord = {
    id: recordId,
    employeeId,
    date,
    workValue: Number(workValue),
    checkInTime: timestamp ? timestamp.split("T")[1]?.slice(0, 8) : new Date().toTimeString().slice(0, 8),
    synced: true,
    notes: notes || ""
  };

  if (existingRecordIdx >= 0) {
    db.attendance[existingRecordIdx] = newRecord;
  } else {
    db.attendance.push(newRecord);
  }

  // Log scan event
  const isQrScan = mode === "in" || mode === "out" || mode === "qr";
  const newLog: ScanLog = {
    id: `log-${Date.now()}-${employeeId}`,
    employeeId,
    employeeName: emp.name,
    timestamp: timestamp || new Date().toISOString(),
    date,
    workValue: Number(workValue),
    synced: true,
    mode: isQrScan ? "in" : "manual"
  };

  db.scanLogs.push(newLog);
  saveDB(db);
  res.json({ success: true, record: newRecord, log: newLog });
});

// API: Đồng bộ dữ liệu offline từ điện thoại lên "Đám Mây" 
app.post("/api/sync", (req, res) => {
  const db = loadDB();
  const { records, logs } = req.body;

  if (!Array.isArray(records) && !Array.isArray(logs)) {
    return res.status(400).json({ error: "Dữ liệu đồng bộ không hợp lệ" });
  }

  let syncedRecordsCount = 0;
  let syncedLogsCount = 0;

  // Sync records
  if (Array.isArray(records)) {
    records.forEach((newRec: AttendanceRecord) => {
      const recId = newRec.id || `rec-${newRec.employeeId}-${newRec.date}`;
      const existingIdx = db.attendance.findIndex(r => r.id === recId || (r.employeeId === newRec.employeeId && r.date === newRec.date));
      const finalizedRec = { ...newRec, id: recId, synced: true };
      
      if (existingIdx >= 0) {
        db.attendance[existingIdx] = finalizedRec;
      } else {
        db.attendance.push(finalizedRec);
      }
      syncedRecordsCount++;
    });
  }

  // Sync scan logs
  if (Array.isArray(logs)) {
    logs.forEach((newLog: ScanLog) => {
      const logIdx = db.scanLogs.findIndex(l => l.id === newLog.id);
      const finalizedLog = { ...newLog, synced: true };
      if (logIdx >= 0) {
        db.scanLogs[logIdx] = finalizedLog;
      } else {
        db.scanLogs.push(finalizedLog);
      }
      syncedLogsCount++;
    });
  }

  db.lastSynced = new Date().toISOString();
  saveDB(db);

  res.json({
    success: true,
    syncedRecordsCount,
    syncedLogsCount,
    lastSynced: db.lastSynced,
    employees: db.employees,
    attendance: db.attendance,
    scanLogs: db.scanLogs
  });
});

// Serve frontend and handle development/production modes
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Bảng Chấm Công Cloud] Express server is running on http://localhost:${PORT}`);
  });
}

startServer();
