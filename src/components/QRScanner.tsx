import { useEffect, useState, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Employee, ScanLog } from "../types";
import { Camera, Scan, AlertTriangle, CheckCircle, Volume2, ShieldCheck, Zap } from "lucide-react";

interface QRScannerProps {
  employees: Employee[];
  onCheckIn: (employeeId: string, workValue: number, mode: "in" | "out" | "qr", timestamp?: string) => Promise<any>;
}

export default function QRScanner({ employees, onCheckIn }: QRScannerProps) {
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [scannedEmployee, setScannedEmployee] = useState<Employee | null>(null);
  const [selectedWorkValue, setSelectedWorkValue] = useState<number>(1.0);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [autoSubmit, setAutoSubmit] = useState<boolean>(true);

  const qrCodeRef = useRef<Html5Qrcode | null>(null);
  const scannerId = "qr-reader-canvas";

  // Audio beep synthesis helper using Web Audio API (cross-device safe, no asset files needed!)
  const playChime = (type: "success" | "error") => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === "success") {
        // High pitched pleasant beep
        osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else {
        // Low pitched error alarm
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, ctx.currentTime); 
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      }
    } catch (e) {
      console.warn("Web Audio API not supported/interacted yet:", e);
    }
  };

  // Start QR scanning
  const startCamera = async () => {
    setErrorMessage(null);
    setSuccessBanner(null);
    try {
      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        throw new Error("Không tìm thấy camera trên thiết bị của bạn.");
      }

      // Default back camera if possible, otherwise use the first one
      let cameraId = devices[0].id;
      const backCamera = devices.find(d => {
        const label = d.label.toLowerCase();
        return label.includes("back") || label.includes("rear") || label.includes("môi trường");
      });
      if (backCamera) {
        cameraId = backCamera.id;
      }

      const qr = new Html5Qrcode(scannerId);
      qrCodeRef.current = qr;
      setCameraActive(true);
      setIsScanning(true);

      await qr.start(
        cameraId,
        {
          fps: 10,
          qrbox: (width, height) => {
            const size = Math.min(width, height) * 0.7;
            return { width: size, height: size };
          }
        },
        (decodedText) => {
          handleDecodedQr(decodedText);
        },
        (err) => {
          // Silent scan frames errors...
        }
      );
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Không thể cấp quyền truy cập camera.");
      setCameraActive(false);
      setIsScanning(false);
    }
  };

  // Stop camera scanning
  const stopCamera = async () => {
    if (qrCodeRef.current && qrCodeRef.current.isScanning) {
      try {
        await qrCodeRef.current.stop();
        qrCodeRef.current = null;
      } catch (err) {
        console.error(err);
      }
    }
    setCameraActive(false);
    setIsScanning(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (qrCodeRef.current && qrCodeRef.current.isScanning) {
        qrCodeRef.current.stop().catch(err => console.error(err));
      }
    };
  }, []);

  // Handle scanned token
  const handleDecodedQr = (text: string) => {
    playChime("success");
    setScanResult(text);
    
    // Find employee
    const worker = employees.find(e => e.id === text || e.name.toLowerCase() === text.trim().toLowerCase());
    
    if (worker) {
      setScannedEmployee(worker);
      setErrorMessage(null);
      
      // Auto submit with 1.0 công
      if (autoSubmit) {
        stopCamera();
        onCheckIn(worker.id, selectedWorkValue, "qr")
          .then(() => {
            setSuccessBanner(`Chấm công tự động thành công cho ${worker.name}: +${selectedWorkValue} Công!`);
            // Flash banner and reset state
            setTimeout(() => {
              setSuccessBanner(null);
              setScanResult(null);
              setScannedEmployee(null);
              startCamera(); // restart scanning automatically
            }, 3000);
          })
          .catch(err => {
            playChime("error");
            setErrorMessage("Đồng bộ ghi nhận thất bại!");
          });
      } else {
        // Pause scanning to let manager manually confirm or adjust
        stopCamera();
      }
    } else {
      playChime("error");
      setErrorMessage(`Mã QR không khớp với nhân viên nào (${text}).`);
      // Keep camera going to let them scan again
    }
  };

  // Manual submission when autoSubmit is false
  const submitCheckInManually = () => {
    if (!scannedEmployee) return;
    
    onCheckIn(scannedEmployee.id, selectedWorkValue, "qr")
      .then(() => {
        setSuccessBanner(`Ghi nhận chấm công thành công cho ${scannedEmployee.name}: +${selectedWorkValue} Công!`);
        setScanResult(null);
        setScannedEmployee(null);
        
        // Restart camera
        setTimeout(() => {
          setSuccessBanner(null);
          startCamera();
        }, 2500);
      })
      .catch(() => {
        playChime("error");
        setErrorMessage("Lỗi khi gửi dữ liệu chấm công.");
      });
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden" id="qr-scanner-section">
      <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white/20 rounded-xl">
            <Scan className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="font-bold text-lg">Máy Quét QR Chấm Công</h2>
            <p className="text-xs text-emerald-100">Tìm camera thợ quét thẻ nhận công tức thì</p>
          </div>
        </div>

        {/* Speedy configuration toggle */}
        <div className="flex items-center gap-2 bg-emerald-700/50 p-1.5 rounded-xl border border-emerald-500/20">
          <Zap className={`w-4 h-4 ${autoSubmit ? "text-yellow-300 fill-yellow-300" : "text-white/40"}`} />
          <span className="text-xs font-semibold select-none hidden sm:inline">Quét nhanh tự động:</span>
          <button
            onClick={() => setAutoSubmit(!autoSubmit)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${
              autoSubmit ? "bg-emerald-400" : "bg-slate-500"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                autoSubmit ? "translate-x-4.5" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      <div className="p-6 flex flex-col md:flex-row gap-6 items-center md:items-start">
        {/* Left Side: Camera Area / Overlay */}
        <div className="w-full md:w-1/2 flex flex-col items-center">
          <div className="relative w-full max-w-[325px] aspect-square bg-slate-930 rounded-3xl overflow-hidden border-4 border-slate-800 shadow-2xl flex flex-col items-center justify-center text-white">
            {/* Standard html5-qrcode renderer element */}
            <div id={scannerId} className={`w-full h-full ${cameraActive ? "block" : "hidden"}`}></div>

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900">
                <div className="p-4 bg-slate-800 rounded-full mb-4 animate-bounce text-slate-400">
                  <Camera className="w-10 h-10" />
                </div>
                <h3 className="font-bold text-sm text-slate-200 mb-1">Máy ảnh đang tắt</h3>
                <p className="text-xs text-slate-400 max-w-[200px] mb-4">Nhấp nút bên dưới để mở camera quét mã QR</p>
                <button
                  onClick={startCamera}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-xs font-bold rounded-xl transition shadow-lg shadow-emerald-900/40 cursor-pointer"
                >
                  Bật Camera Quét Mã
                </button>
              </div>
            )}

            {/* Simulated frame scanner laser */}
            {cameraActive && isScanning && (
              <div className="absolute left-[10%] right-[10%] h-0.5 bg-red-500 shadow-[0_0_8px_#ef4444] animate-bounce top-[20%] pointer-events-none z-10" style={{ animationDuration: "2s" }}></div>
            )}
            
            {/* Standard frame guidelines */}
            {cameraActive && (
              <div className="absolute inset-[15%] border-2 border-dashed border-emerald-400/60 rounded-xl pointer-events-none z-10 flex items-center justify-center">
                <span className="text-[10px] text-emerald-300 font-semibold bg-emerald-900/60 px-2 py-0.5 rounded backdrop-blur-sm">Đặt mã QR vào đây</span>
              </div>
            )}
          </div>

          {cameraActive && (
            <button
              onClick={stopCamera}
              className="mt-4 px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold rounded-lg transition"
            >
              Tắt Camera
            </button>
          )}
        </div>

        {/* Right Side: Scan metrics / form */}
        <div className="w-full md:w-1/2 space-y-4">
          {/* Status banner alerts */}
          {errorMessage && (
            <div className="p-4 bg-rose-50 border-l-4 border-rose-500 text-rose-800 rounded-xl flex items-start gap-3 animate-in fade-in duration-200">
              <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm">Lỗi nhận diện máy quét</div>
                <p className="text-xs text-rose-700 mt-1">{errorMessage}</p>
              </div>
            </div>
          )}

          {successBanner && (
            <div className="p-4 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-900 rounded-xl flex items-start gap-3 animate-in fade-in duration-200">
              <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm">Điểm danh thành công!</div>
                <p className="text-xs text-emerald-800 mt-1">{successBanner}</p>
              </div>
            </div>
          )}

          {/* Configuration before scanning */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <h3 className="font-bold text-sm text-slate-700 mb-3 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-emerald-600" />
              <span>Thiết lập ca chấm mặc định</span>
            </h3>

            <div>
              <label className="block text-xs text-slate-500 font-medium mb-1.5">Mức công tính khi quét thành công:</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: "1.0 Công", val: 1.0, color: "hover:border-emerald-500 active:bg-emerald-50" },
                  { label: "0.5 Công", val: 0.5, color: "hover:border-yellow-500 active:bg-yellow-50" },
                  { label: "1.5 Ca", val: 1.5, color: "hover:border-purple-500 active:bg-purple-50" },
                  { label: "Vắng", val: 0, color: "hover:border-slate-400 active:bg-slate-100" }
                ].map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setSelectedWorkValue(item.val);
                      playChime("success");
                    }}
                    className={`p-2 border text-center rounded-xl text-xs font-bold transition flex flex-col justify-center items-center cursor-pointer ${
                      selectedWorkValue === item.val
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white text-slate-600 " + item.color
                    }`}
                  >
                    <span>{item.val}</span>
                    <span className="text-[10px] font-normal text-slate-400">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scan result manual card (rendered when autoSubmit: false, camera paused) */}
          {scannedEmployee && !autoSubmit && (
            <div className="p-5 border-2 border-emerald-500 bg-emerald-50/20 rounded-2xl animate-in zoom-in-95 duration-200 space-y-4 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-emerald-600 text-white font-bold rounded-xl flex items-center justify-center text-sm shadow-md">
                  {scannedEmployee.name.split(" ").slice(-1)[0]}
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Tìm Thấy Nhân Viên</div>
                  <h4 className="font-bold text-slate-800 text-base">{scannedEmployee.name}</h4>
                  <div className="text-xs text-slate-500 font-medium">Đơn giá: {scannedEmployee.rate} k/Ngày</div>
                </div>
                <div className="ml-auto bg-emerald-100 text-emerald-800 text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Xác minh</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={submitCheckInManually}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition shadow-md shadow-emerald-700/20 cursor-pointer"
                >
                  Xác nhận +{selectedWorkValue} Công
                </button>
                <button
                  onClick={() => {
                    setScanResult(null);
                    setScannedEmployee(null);
                    startCamera();
                  }}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl font-medium text-xs transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
              </div>
            </div>
          )}

          {/* Quick instructions */}
          <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100/80 text-xs text-slate-500 space-y-1">
            <h4 className="font-bold text-slate-700 text-xs mb-1">Hướng dẫn nhanh Máy Quét QR:</h4>
            <p>1. Chọn mức tính công mặc định (vd: 1.0 công).</p>
            <p>2. Đưa mã QR in trên Thẻ Thợ trước mắt camera điện thoại từ 15-30cm.</p>
            <p>3. Khi có tín hiệu <b>"Bíp"</b> phát ra, hệ thống tự động ghi công và mở lại máy quét tiếp tục cho thợ tiếp theo!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
