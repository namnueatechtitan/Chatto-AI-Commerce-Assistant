export interface BusinessDay {
  open: boolean;
  start: string;
  end: string;
}
export interface BusinessSchedule {
  individual: boolean;
  days: BusinessDay[];
}
export interface StoreRecord {
  id: string;
  shopName: string;
  businessCategory: string | null;
  description: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  operatingHours: string | null;
  informationRevision: number;
  createdAt: string;
  businessSchedule: BusinessSchedule | null;
  timeZone: string;
  publicContacts: Record<string, boolean> | null;
}
export interface StoreResponse {
  merchant: StoreRecord;
  canEdit: boolean;
}
export interface StaffResponse {
  merchantId: string;
  members: {
    id: string;
    status: string;
    role: { name: string };
    user: {
      name: string;
      email: string | null;
      googlePictureUrl: string | null;
    };
  }[];
  invitations: {
    id: string;
    email: string;
    expiresAt: string;
    status: string;
  }[];
  permissions: Record<string, boolean>;
  revision: number;
  emailDeliveryAvailable: boolean;
  seatLimit: number | null;
}
export class StoreError extends Error {
  constructor(public status: number) {
    super(
      status === 401
        ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่"
        : status === 403
          ? "คุณไม่มีสิทธิ์ดำเนินการนี้"
          : status === 404
            ? "ไม่พบข้อมูลหรือไม่มีสิทธิ์เข้าถึง"
            : status === 409
              ? "ข้อมูลเปลี่ยนแล้ว หรือมีสมาชิก/คำเชิญซ้ำ กรุณาโหลดข้อมูลล่าสุด"
              : status === 400
                ? "ตรวจสอบข้อมูลและเวลาเปิด–ปิด (ไม่รองรับเวลาข้ามคืน)"
                : "ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง",
    );
  }
}
export async function storeRequest<T>(
  id: string,
  suffix: string,
  body?: unknown,
  method = "POST",
  signal?: AbortSignal,
): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new StoreError(400);
  const res = await fetch(`/api/merchants/${id}/${suffix}`, {
    method: body === undefined ? "GET" : method,
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: signal ?? AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new StoreError(res.status);
  return res.json() as Promise<T>;
}
export const categories = [
  ["flowers", "ดอกไม้ / ของขวัญ"],
  ["fashion", "แฟชั่น / เสื้อผ้า"],
  ["beauty", "ความงาม / สุขภาพ"],
  ["food", "อาหาร / เครื่องดื่ม"],
  ["home", "บ้าน / ของใช้"],
  ["electronics", "อิเล็กทรอนิกส์"],
  ["services", "บริการ"],
  ["other", "อื่น ๆ"],
];
export const permissionLabels = [
  ["chat.manage", "ดูและตอบแชทลูกค้า"],
  ["products.manage", "จัดการสินค้า"],
  ["orders.read", "ดูออเดอร์"],
  ["store.edit", "แก้ไขข้อมูลร้าน"],
  ["ai.configure", "ตั้งค่า AI"],
  ["line.configure", "เชื่อมต่อ LINE OA"],
  ["staff.manage", "จัดการพนักงานและสิทธิ์"],
  ["billing.manage", "จัดการแพ็กเกจและการชำระเงิน"],
];
