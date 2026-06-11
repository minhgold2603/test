import { useState } from "react";
import { ScanLog } from "../types";
import { CloudLightning, CloudLightning as CloudIcon, Wifi, WifiOff, RefreshCw, Layers, CheckCircle2, AlertCircle } from "lucide-react";

interface CloudSyncStatusProps {
  scanLogs: ScanLog[];
  offlineQueue: { records: any[]; logs: ScanLog[] };
  onForceSync: () => Promise<void>;
  isOfflineMode: boolean;
  onToggleOfflineMode: () => void;
  isSyncing: boolean;
  lastSyncedTime: string | null;
}

export default function CloudSyncStatus({
  scanLogs,
  offlineQueue,
  onForceSync,
  isOfflineMode,
  onToggleOfflineMode,
  isSyncing,
  lastSyncedTime
}: CloudSyncStatusProps) {
  const [syncStatusText, setSyncStatusText] = useState<string | null>(null);

  const pending_count = offlineQueue.records.length;

  const handleSyncClick = async () => {
    if (isOfflineMode) {
      alert("Vui lòng tắt Chế độ Ngoại tuyến trước khi đồng bộ đám mây!");
      return;
    }
    
    setSyncStatusText("Xác thực cổng mạng đám mây...");
    setTimeout(async () => {
      try {
        setSyncStatusText("Đang đồng bộ dữ liệu thợ & công lên Cloud Run...");
        await onForceSync();
        setSyncStatusText("Đồng bộ hoàn tất 100%!");
        setTimeout(() => setSyncStatusText(null), 3000);
      } catch (err) {
        setSyncStatusText("Lỗi máy chủ ranh giới - Hãy thử lại.");
        setTimeout(() => setSyncStatusText(null), 4000);
      }
    }, 1000);
  };

  // Helper to format ISO dates
  const formatTime = (isoString?: string) => {
    if (!isoString) return "--:--";
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch {
      return "--:--";
    }
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch {
      return "";
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden" id="cloud-sync-status-section">
      <div className="p-6 border-b border-slate-100 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl flex items-center justify-center ${isOfflineMode ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400"}`}>
            {isOfflineMode ? <WifiOff className="w-6 h-6" /> : <Wifi className="w-6 h-6" />}
          </div>
          <div>
            <h2 className="font-bold text-lg">Đồng Bộ Đám Mây</h2>
            <p className="text-xs text-slate-400">Trạng thái kết nối máy chủ Cloud Run & Hộp lưu tạm</p>
          </div>
        </div>

        {/* Offline Mode Toggler */}
        <button
          onClick={onToggleOfflineMode}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 border cursor-pointer ${
            isOfflineMode
              ? "bg-amber-500 border-amber-600 text-slate-950 shadow-md hover:bg-amber-400"
              : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
          }`}
          title="Bật để thử nghiệm tính năng chấm công offline khi mất sóng công trường"
        >
          {isOfflineMode ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
          <span>Chế độ: {isOfflineMode ? "Ngoại tuyến (Offline)" : "Trực tuyến (Online)"}</span>
        </button>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Sync Controls Box */}
        <div className="md:col-span-1 space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-4 text-center">
            <div className="mx-auto w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700">
              <CloudIcon className={`w-6 h-6 ${isSyncing ? "animate-spin" : ""}`} />
            </div>

            <div>
              <div className="text-xs text-slate-400 font-bold uppercase">Hàng Chờ Chờ Đồng Bộ</div>
              <div className="text-3xl font-black text-slate-800 font-mono mt-1">
                {pending_count} <span className="text-xs font-semibold text-slate-400">bản ghi</span>
              </div>
            </div>

            <button
              onClick={handleSyncClick}
              disabled={isSyncing || isOfflineMode}
              className={`w-full py-3 rounded-xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                isOfflineMode
                  ? "bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed shadow-none"
                  : pending_count > 0
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse"
                  : "bg-slate-800 hover:bg-slate-700 text-white"
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
              <span>{isSyncing ? "Đang gửi..." : "Đồng Bộ Ngay"}</span>
            </button>

            {syncStatusText && (
              <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                {syncStatusText}
              </div>
            )}

            {isOfflineMode && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex gap-1.5 items-start text-left text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>
                  <b>Chế độ Không Số đang bật:</b> Các chấm công mới được lưu trữ an toàn trong tủ đệm trình duyệt và có tích đỏ, chờ bạn chuyển sang Online để Sync lên Cloud!
                </span>
              </div>
            )}

            <div className="text-[10px] text-slate-400 font-semibold border-t border-slate-150 pt-3">
              ĐỒNG BỘ LẦN CUỐI: {lastSyncedTime ? `${formatTime(lastSyncedTime)} - ${formatDate(lastSyncedTime)}` : "Chưa có"}
            </div>
          </div>
        </div>

        {/* Sync logs history */}
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>Sổ tay Điểm danh / Quét QR thời gian thực</span>
            </span>
            <span className="text-xs text-slate-500 font-semibold">{scanLogs.length} sự kiện gần đây</span>
          </div>

          <div className="max-h-[280px] overflow-y-auto border border-slate-150 rounded-2xl divide-y divide-slate-100 bg-slate-50/50">
            {scanLogs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                Sổ tay điểm danh trống. Hãy bắt đầu quét thẻ QR hoặc chấm công trên Excel!
              </div>
            ) : (
              scanLogs.map((log) => (
                <div key={log.id} className="p-3 hover:bg-white transition flex items-center justify-between gap-3 bg-white/70">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      log.workValue === 1.5 ? "bg-purple-500" : log.workValue === 1.0 ? "bg-emerald-500" : log.workValue === 0.5 ? "bg-yellow-500" : "bg-slate-400"
                    }`}></div>
                    <div>
                      <div className="text-sm font-bold text-slate-800">
                        {log.employeeName} <span className="text-[10px] font-mono font-normal text-slate-400">({log.employeeId})</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                        <span className="bg-slate-100 px-1 py-0.2 rounded font-mono font-semibold">
                          {log.mode === "in" || log.mode === "qr" ? "Quét thẻ QR" : "Chỉnh tay"}
                        </span>
                        <span>Đã ghi: <b>{log.workValue} công</b></span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end">
                    <span className="text-xs font-mono font-semibold text-slate-600">{formatTime(log.timestamp)}</span>
                    <span className="text-[10px] text-slate-400">{log.date}</span>
                    {log.synced ? (
                      <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded-full mt-1 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Cloud</span>
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.2 rounded-full mt-1 flex items-center gap-1">
                        <CloudLightning className="w-3 h-3 animate-pulse" />
                        <span>Chờ sync</span>
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
