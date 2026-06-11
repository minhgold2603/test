import React, { useState, useEffect } from "react";
import { Employee } from "../types";
import { Plus, Download, Printer, UserPlus, Phone, Calendar, Trash2, IdCard, CheckCircle, Edit, Save, X } from "lucide-react";
import QRCode from "qrcode";

interface EmployeeProfilesProps {
  employees: Employee[];
  onAddEmployee: (emp: Employee) => Promise<any>;
}

export default function EmployeeProfiles({ employees, onAddEmployee }: EmployeeProfilesProps) {
  const [qrCodesMap, setQrCodesMap] = useState<Map<string, string>>(new Map());
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  
  // Add Employee Form States
  const [showAddForm, setShowAddForm] = useState(false);
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [newRate, setNewRate] = useState(450);
  const [newPhone, setNewPhone] = useState("");
  const [formSuccess, setFormSuccess] = useState(false);

  // Edit Employee Form States
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editRate, setEditRate] = useState(450);
  const [editPhone, setEditPhone] = useState("");
  const [editSuccess, setEditSuccess] = useState(false);

  // Sync edit form states when selected employee changes
  useEffect(() => {
    if (selectedEmployee) {
      setEditName(selectedEmployee.name);
      setEditRate(selectedEmployee.rate);
      setEditPhone(selectedEmployee.phone || "");
      setIsEditing(false);
    }
  }, [selectedEmployee]);

  const handleSaveEdit = () => {
    if (!selectedEmployee || !editName.trim()) return;

    const updatedWorker: Employee = {
      ...selectedEmployee,
      name: editName.trim().toUpperCase(),
      rate: Number(editRate),
      phone: editPhone.trim() || "Chưa cập nhật",
    };

    onAddEmployee(updatedWorker)
      .then(() => {
        setSelectedEmployee(updatedWorker);
        setEditSuccess(true);
        setIsEditing(false);
        setTimeout(() => {
          setEditSuccess(false);
        }, 3000);
      })
      .catch((err) => {
        console.error("Lỗi cập nhật thợ:", err);
        alert("Lỗi khi kết nối đồng bộ.");
      });
  };

  // Generate QR Code data URLs for all employees locally using standard node-qrcode
  useEffect(() => {
    const generateAllQrs = async () => {
      const map = new Map<string, string>();
      for (const emp of employees) {
        try {
          // Standard text qr of the ID
          const url = await QRCode.toDataURL(emp.id, {
            errorCorrectionLevel: "H",
            margin: 2,
            width: 250,
            color: {
              dark: "#065f46", // elegant green
              light: "#ffffff"
            }
          });
          map.set(emp.id, url);
        } catch (err) {
          console.error("Lỗi khi tạo QR Code cho nhân viên:", emp.name, err);
        }
      }
      setQrCodesMap(map);
      
      // Select first employee as active by default if none selected
      if (employees.length > 0 && !selectedEmployee) {
        setSelectedEmployee(employees[0]);
      }
    };

    generateAllQrs();
  }, [employees]);

  // Form submit
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newId.trim()) return;

    const formattedId = newId.trim().toUpperCase();
    
    // Check duplication
    if (employees.some(emp => emp.id === formattedId)) {
      alert("Mã này đã tồn tại! Vui lòng cho mã nhân viên khác.");
      return;
    }

    const newWorker: Employee = {
      id: formattedId,
      name: newName.trim().toUpperCase(),
      rate: Number(newRate),
      phone: newPhone.trim() || "Chưa cập nhật",
      joinedAt: new Date().toISOString().split("T")[0]
    };

    onAddEmployee(newWorker)
      .then(() => {
        setFormSuccess(true);
        // Clear forms
        setNewName("");
        setNewId("");
        setNewPhone("");
        setNewRate(450);
        
        // Auto select newly created worker
        setSelectedEmployee(newWorker);

        setTimeout(() => {
          setFormSuccess(false);
          setShowAddForm(false);
        }, 1500);
      })
      .catch((err) => {
        console.error("Lỗi tạo nhân viên:", err);
        alert("Lỗi khi kết nối đồng bộ.");
      });
  };

  // Auto generate ID based on count
  const handleAutoFillId = () => {
    const num = employees.length + 1;
    const generated = `EMP${num < 10 ? "0" : ""}${num}`;
    setNewId(generated);
  };

  const activeQrUrl = selectedEmployee ? qrCodesMap.get(selectedEmployee.id) : null;

  // Print function
  const handlePrintCard = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow || !selectedEmployee || !activeQrUrl) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>In Thẻ Chấm Công - ${selectedEmployee.name}</title>
          <style>
            body { font-family: system-ui, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background-color: #f1f5f9; }
            .card { width: 320px; border: 3px solid #047857; border-radius: 16px; padding: 24px; background: white; text-align: center; box-shadow: 0 10px 15px rgba(0,0,0,0.1); }
            .title { font-size: 14px; color: #047857; font-weight: bold; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px; }
            .subtitle { font-size: 10px; color: #64748b; margin-bottom: 20px; }
            .qr { width: 180px; height: 180px; margin: 0 auto; }
            .name { font-size: 20px; font-weight: 800; color: #0f172a; margin: 16px 0 4px 0; text-transform: uppercase; }
            .id { font-family: monospace; font-size: 12px; color: #047857; font-weight: bold; background: #ecfdf5; padding: 4x 12px; border-radius: 9999px; display: inline-block; }
            .footer { border-top: 1px dashed #cbd5e1; margin-top: 20px; padding-top: 12px; font-size: 9px; color: #64748b; }
          </style>
        </head>
        <body onload="window.print()">
          <div class="card">
            <div class="title">Thẻ Điểm Danh Thợ</div>
            <div class="subtitle">BẢNG CHẤM CÔNG QR CLOUD</div>
            <img class="qr" src="${activeQrUrl}" referrerpolicy="no-referrer" />
            <div class="name">${selectedEmployee.name}</div>
            <div class="id">${selectedEmployee.id}</div>
            <div class="footer">Công nghệ Chấm công nhanh bằng điện thoại</div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden" id="employee-profiles-section">
      <div className="p-6 border-b border-slate-100 bg-emerald-700 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-bold text-lg flex items-center gap-2">
            <IdCard className="w-5 h-5 text-emerald-300" />
            <span>Thống Kê Thợ & Thẻ QR</span>
          </h2>
          <p className="text-xs text-emerald-100">Quản lý nhân sự, đơn giá thợ và xuất thẻ QR điểm danh</p>
        </div>

        <button
          onClick={() => {
            setShowAddForm(!showAddForm);
            handleAutoFillId();
          }}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-sm transition shadow-md hover:-translate-y-px active:translate-y-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Thêm Thợ Mới</span>
        </button>
      </div>

      {/* Add Employee Form Drawer style */}
      {showAddForm && (
        <div className="p-6 bg-slate-50 border-b border-slate-150 animate-in slide-in-from-top-2 duration-200">
          <form onSubmit={handleFormSubmit} className="space-y-4 max-w-xl mx-auto">
            <h3 className="font-bold text-sm text-slate-800">CẬP NHẬT THỢ MỚI VÀO BẢNG CHẤM CÔNG Excel</h3>
            
            {formSuccess && (
              <div className="p-3 bg-emerald-100 text-emerald-800 rounded-lg flex items-center gap-2 text-xs font-semibold">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Thêm thợ thành công! Hệ thống đang tự động cập nhật...</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-500 font-bold mb-1">Mã Nhân Viên *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="EMP018"
                    value={newId}
                    onChange={(e) => setNewId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:outline-none text-sm bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAutoFillId}
                    className="px-2 py-1 bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold hover:bg-slate-300 transition"
                  >
                    Tạo mã
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 font-bold mb-1">Họ Tên Thợ *</label>
                <input
                  type="text"
                  required
                  placeholder="Vương Gia Kiệt"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:outline-none text-sm bg-white uppercase"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-500 font-bold mb-1">Đơn Giá Công (K) *</label>
                <input
                  type="number"
                  required
                  min={100}
                  max={2000}
                  placeholder="450"
                  value={newRate}
                  onChange={(e) => setNewRate(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:outline-none text-sm bg-white"
                />
                <span className="text-[10px] text-slate-400 font-medium">Bản Excel gốc dao động từ 380 đến 600</span>
              </div>

              <div>
                <label className="block text-xs text-slate-500 font-bold mb-1">Số điện thoại</label>
                <input
                  type="tel"
                  placeholder="091*******"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-emerald-500 focus:outline-none text-sm bg-white"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition cursor-pointer"
              >
                Lưu Thợ & Sinh Thẻ
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-slate-500 hover:bg-slate-200 rounded-xl text-xs font-semibold transition"
              >
                Hủy bỏ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Two-Column view */}
      <div className="flex flex-col lg:flex-row dividing-slate-100 divide-y lg:divide-y-0 lg:divide-x">
        {/* Left column: List of Employees */}
        <div className="w-full lg:w-2/3 max-h-[480px] overflow-y-auto divide-y divide-slate-100 p-2">
          <div className="p-2 text-xs font-bold text-slate-400 tracking-wider uppercase">Thành viên đội thợ ({employees.length})</div>
          {employees.map((emp) => {
            const isSelected = selectedEmployee?.id === emp.id;
            return (
              <button
                key={emp.id}
                onClick={() => setSelectedEmployee(emp)}
                className={`w-full text-left p-3.5 rounded-xl transition flex items-center justify-between gap-3 cursor-pointer ${
                  isSelected ? "bg-emerald-50 border-l-4 border-emerald-600" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl font-black text-sm flex items-center justify-center ${
                    isSelected ? "bg-emerald-600 text-white shadow" : "bg-emerald-100 text-emerald-800"
                  }`}>
                    {emp.name.split(" ").slice(-1)[0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">{emp.name}</h4>
                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                      <span className="font-mono text-emerald-700 bg-emerald-100/50 px-1.5 py-0.2 rounded font-black">{emp.id}</span>
                      <span>Đơn giá: <strong className="text-slate-600">{emp.rate} k/ngày</strong></span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold block">ĐIỆN THOẠI</span>
                  <span className="text-xs text-slate-600 font-mono">{emp.phone || "Không có"}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right column: Physical QR Card Preview */}
        <div className="w-full lg:w-1/3 p-6 bg-slate-50/50 flex flex-col items-center justify-center">
          {selectedEmployee ? (
            <div className="w-full max-w-[280px] space-y-4">
              <div className="text-xs font-black text-slate-400 text-center uppercase tracking-wider">Thẻ Thợ Điểm Danh QR</div>
              
              {/* Card Container */}
              <div className="bg-white border-2 border-emerald-700 p-5 rounded-2xl shadow-xl flex flex-col items-center text-center space-y-4 relative overflow-hidden group">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-emerald-700"></div>
                
                <span className="text-[10px] tracking-widest font-black text-emerald-800 uppercase">MÃ CHẤM CÔNG THỢ</span>
                
                {/* QR renderer */}
                {activeQrUrl ? (
                  <div className="relative p-2 border border-slate-100 rounded-xl overflow-hidden bg-white shadow-inner">
                    <img
                      src={activeQrUrl}
                      alt={`QR Code of ${selectedEmployee.name}`}
                      className="w-40 h-40 object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-emerald-900/5 opacity-0 group-hover:opacity-100 transition duration-200"></div>
                  </div>
                ) : (
                  <div className="w-40 h-40 bg-slate-100 rounded-xl flex items-center justify-center text-xs text-slate-400">Tạo QR...</div>
                )}

                <div className="space-y-1 w-full">
                  <h4 className="font-extrabold text-slate-800 text-lg uppercase truncate px-2">{selectedEmployee.name}</h4>
                  <div className="inline-block py-0.5 px-3 bg-emerald-50 text-emerald-800 font-bold font-mono text-xs rounded-full">
                    {selectedEmployee.id}
                  </div>
                </div>

                <div className="text-[9px] text-slate-400 font-medium">BẢNG CHẤM CÔNG CLOUD RUN 2026</div>
              </div>

              {/* Printing Controls */}
              <div className="grid grid-cols-2 gap-2">
                {activeQrUrl && (
                  <a
                    href={activeQrUrl}
                    download={`QR_Code_${selectedEmployee.name.replace(/\s+/g, "_")}.png`}
                    className="flex items-center justify-center gap-1.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-medium transition shadow cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Lưu Mã</span>
                  </a>
                )}
                <button
                  onClick={handlePrintCard}
                  className="flex items-center justify-center gap-1.5 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>In Thẻ Thợ</span>
                </button>
              </div>

              {/* Sửa thông tin thợ */}
              <div className="border border-slate-200/80 bg-white p-4 rounded-2xl shadow-sm space-y-3 transition-all">
                {!isEditing ? (
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        setEditPhone(selectedEmployee.phone || "");
                        setEditRate(selectedEmployee.rate || 450);
                        setEditName(selectedEmployee.name || "");
                        setIsEditing(true);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold transition border border-emerald-200 cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Sửa Số ĐT & Đơn Giá</span>
                    </button>
                    {editSuccess && (
                      <p className="text-[11px] text-emerald-600 text-center font-bold">Cập nhật thông tin thành công!</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                        <Edit className="w-3.5 h-3.5 text-emerald-600" /> Sửa thông tin
                      </span>
                      <button 
                        onClick={() => setIsEditing(false)}
                        className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-bold mb-0.5">Họ Tên Thợ</label>
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs bg-white uppercase"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-500 font-bold mb-0.5">Số điện thoại</label>
                        <input
                          type="text"
                          placeholder="091*******"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-500 font-bold mb-0.5">Đơn Giá Công (K)</label>
                        <input
                          type="number"
                          required
                          min={100}
                          max={2000}
                          value={editRate}
                          onChange={(e) => setEditRate(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs bg-white"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        onClick={handleSaveEdit}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        <span>Lưu</span>
                      </button>
                      <button
                        onClick={() => setIsEditing(false)}
                        className="px-3 py-1.5 text-slate-500 hover:bg-slate-150 border border-slate-200 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center p-6 text-slate-400">
              <IdCard className="w-12 h-12 stroke-1 mx-auto mb-2 text-slate-300" />
              <p className="text-xs">Chưa có thợ nào được chọn.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
