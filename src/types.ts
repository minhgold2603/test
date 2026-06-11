export interface Employee {
  id: string;
  name: string;
  rate: number; // đơn giá (in thousands of VND, e.g., 600 = 600k VND)
  avatar?: string;
  phone?: string;
  joinedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; // format YYYY-MM-DD
  workValue: number; // 0, 0.5, 1, 1.5 (vắng, nửa công, một công, tăng ca)
  checkInTime?: string; // format HH:MM:SS
  checkOutTime?: string;
  synced: boolean;
  notes?: string;
}

export interface ScanLog {
  id: string;
  employeeId: string;
  employeeName: string;
  timestamp: string;
  date: string;
  workValue: number;
  synced: boolean;
  mode: "in" | "out" | "manual" | "qr";
}

export interface MonthlySummary {
  month: number; // 1-12
  year: number;
  records: AttendanceRecord[];
}
