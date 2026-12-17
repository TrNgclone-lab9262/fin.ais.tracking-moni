export interface RoomZoneSpec {
  id: string;
  code: string; // '01'..'08'
  name: string;
  shortName: string;
  x: number; // tâm X (mét)
  z: number; // tâm Z (mét)
  width: number;
  depth: number;
  ceilingHeight: number;
  floorMaterial: "CHANGYIH_TILE" | "WOOD_TILE" | "BATH_MARBLE" | "LOGGIA_GREY";
  developerNote: string;
}

export interface WallSegmentSpec {
  id: string;
  label: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness: number;
  height: number;
  structural: boolean; // true = tường chịu lực/bao che (chỉ đổi bề mặt), false = vách ngăn phi kết cấu
  cutawaySide?: "SOUTH" | "EAST" | "WEST" | "NORTH" | "INTERIOR";
  isCurvedCorner?: boolean;
  roomSide?: "WC" | "LOGGIA" | "STANDARD";
  isLouverWall?: boolean;
}

export interface StructuralShaftSpec {
  id: string;
  label: string;
  x: number; // center X
  z: number; // center Z
  width: number;
  depth: number;
  height: number;
}

export interface DoorSwingArcSpec {
  hingeX: number;
  hingeZ: number;
  radius: number;
  startAngleDeg: number; // 0 = +X, 90 = +Z (SVG screen coords)
  endAngleDeg: number;
}

export interface OpeningSpec {
  id: string;
  kind: "MAIN_DOOR" | "SLIDING_BALCONY" | "WINDOW" | "INTERIOR_DOOR" | "LOGGIA_DOOR" | "WC_WINDOW";
  label: string;
  wallId?: string;
  x: number;
  z: number;
  width: number;
  height: number;
  sillHeight: number;
  rotationY: number;
  customizableDoor?: boolean;
  swingArc?: DoorSwingArcSpec;
}

/**
 * Mặt bằng chuẩn CAD Loại A2 — 2 Phòng ngủ, 1 WC (DT sử dụng 51.0 m², xây dựng 55.3 m²)
 * Hệ tọa độ: 1 unit = 1 mét. X: -3.80 (trái/Lô gia) -> +3.80 (phải/Sofa+Bếp).
 * Z: -3.70 (trên/Ban công hướng Đông-Đông Nam) -> +3.70 (dưới/Cửa chính Lecmax).
 */
export const SKYONE_A2_BOUNDS = {
  minX: -3.8,
  maxX: 3.8,
  minZ: -3.7,
  maxZ: 3.7,
  totalWidth: 7.6,
  totalDepth: 7.4,
};

export const SKYONE_A2_ROOMS: readonly RoomZoneSpec[] = [
  {
    id: "room_living_dining",
    code: "02",
    name: "Phòng khách & Bàn ăn",
    shortName: "Phòng khách",
    x: 2.0,
    z: -0.25,
    width: 3.3,
    depth: 5.0,
    ceilingHeight: 2.85,
    floorMaterial: "CHANGYIH_TILE",
    developerNote: "Gạch Changyih khổ lớn, trần giật cấp 2.85m, sẵn dây chờ line đèn",
  },
  {
    id: "room_corridor",
    code: "01",
    name: "Sảnh cửa chính & Hành lang",
    shortName: "Sảnh vào",
    x: 0.55,
    z: 1.95,
    width: 1.5,
    depth: 3.3,
    ceilingHeight: 2.85,
    floorMaterial: "CHANGYIH_TILE",
    developerNote: "Cửa chống cháy Lecmax 2 cánh 1.2m, khóa thông minh Hafele 4 chức năng",
  },
  {
    id: "room_balcony",
    code: "03",
    name: "Ban công Đông Nam (2.4m²)",
    shortName: "Ban công",
    x: 2.25,
    z: -3.15,
    width: 2.8,
    depth: 0.95,
    ceilingHeight: 2.85,
    floorMaterial: "LOGGIA_GREY",
    developerNote: "Cửa lùa 3 cánh 2.4m, lan can sắt 1.4m, hộp kỹ thuật góc trái",
  },
  {
    id: "room_kitchen",
    code: "07",
    name: "Bếp chữ L Hafele",
    shortName: "Bếp chữ L",
    x: 2.45,
    z: 2.75,
    width: 2.4,
    depth: 1.7,
    ceilingHeight: 2.85,
    floorMaterial: "CHANGYIH_TILE",
    developerNote: "CĐT bàn giao sẵn: Tủ trên Acrylic, tủ dưới HDF, bếp từ 3 vùng + hút mùi + chậu vòi Hafele",
  },
  {
    id: "room_master",
    code: "04",
    name: "Phòng ngủ Master",
    shortName: "PN Master",
    x: -0.95,
    z: -2.1,
    width: 3.1,
    depth: 3.0,
    ceilingHeight: 2.7,
    floorMaterial: "WOOD_TILE",
    developerNote: "Sàn gạch giả gỗ, trần 2.7m, tường cách âm 20cm, cửa sổ kính lớn",
  },
  {
    id: "room_wc",
    code: "06",
    name: "WC 3 phân khu Hafele",
    shortName: "WC Hafele",
    x: -1.35,
    z: 0.4,
    width: 2.3,
    depth: 2.0,
    ceilingHeight: 2.55,
    floorMaterial: "BATH_MARBLE",
    developerNote: "CĐT bàn giao trọn bộ Hafele: WC riêng, phòng tắm kính đứng có cửa sổ, Lavabo tách rời",
  },
  {
    id: "room_05",
    code: "05",
    name: "Phòng Đa năng (PN2 / Dual Studio)",
    shortName: "Phòng 05",
    x: -1.8,
    z: 2.5,
    width: 3.6,
    depth: 2.2,
    ceilingHeight: 2.7,
    floorMaterial: "WOOD_TILE",
    developerNote: "Sàn gạch giả gỗ, tường bo góc an toàn tiếp giáp WC, cửa thông lô gia lấy sáng tự nhiên",
  },
  {
    id: "room_loggia",
    code: "08",
    name: "Lô gia giặt phơi độc lập",
    shortName: "Lô gia",
    x: -3.15,
    z: -0.7,
    width: 1.15,
    depth: 4.3,
    ceilingHeight: 2.7,
    floorMaterial: "LOGGIA_GREY",
    developerNote: "Sân phơi độc lập, sẵn ổ cắm điện, cấp/thoát nước riêng cho máy giặt",
  },
];

export const SKYONE_A2_PLINTH_POLYGON: readonly { x: number; z: number }[] = [
  { x: -3.72, z: -2.85 },
  { x: -2.55, z: -2.85 },
  { x: -2.55, z: -3.60 },
  { x: 0.65, z: -3.60 },
  { x: 0.65, z: -3.45 },
  { x: 3.65, z: -3.45 },
  { x: 3.65, z: 3.60 },
  { x: 1.15, z: 3.60 },
  { x: 1.15, z: 3.48 },
  { x: -0.05, z: 3.48 },
  { x: -0.05, z: 3.60 },
  { x: -3.72, z: 3.60 },
];

export const SKYONE_A2_SHAFTS: readonly StructuralShaftSpec[] = [
  {
    id: "shaft_wc_top_left",
    label: "Hộp kỹ thuật MEP WC (trên)",
    x: -2.30,
    z: -0.36,
    width: 0.36,
    depth: 0.36,
    height: 2.55,
  },
  {
    id: "shaft_wc_bot_left",
    label: "Hộp kỹ thuật thoát sàn WC (dưới)",
    x: -2.35,
    z: 0.94,
    width: 0.26,
    depth: 0.26,
    height: 2.55,
  },
  {
    id: "shaft_balcony_corner",
    label: "Hộp kỹ thuật góc Ban công",
    x: 0.82,
    z: -2.84,
    width: 0.36,
    depth: 0.38,
    height: 2.85,
  },
];

export const SKYONE_A2_WALLS: readonly WallSegmentSpec[] = [
  { id: "w_north_master", label: "Tường cửa sổ PN Master", x1: -2.55, z1: -3.6, x2: 0.65, z2: -3.6, thickness: 0.2, height: 2.7, structural: true, cutawaySide: "NORTH" },
  { id: "w_north_balcony_rail", label: "Lan can Ban công Đông Nam", x1: 0.65, z1: -3.45, x2: 3.65, z2: -3.45, thickness: 0.08, height: 1.4, structural: true, cutawaySide: "NORTH" },
  { id: "w_north_loggia", label: "Lam nhôm thông gió Lô gia 08", x1: -3.72, z1: -2.85, x2: -2.55, z2: -2.85, thickness: 0.12, height: 2.7, structural: true, cutawaySide: "NORTH", roomSide: "LOGGIA", isLouverWall: true },
  { id: "w_east_main", label: "Tường chính sau Sofa & Bếp", x1: 3.65, z1: -3.45, x2: 3.65, z2: 3.6, thickness: 0.2, height: 2.85, structural: true, cutawaySide: "EAST" },
  { id: "w_south_kitchen", label: "Tường sau Bếp chữ L", x1: 1.15, z1: 3.6, x2: 3.65, z2: 3.6, thickness: 0.2, height: 2.85, structural: true, cutawaySide: "SOUTH" },
  { id: "w_south_room05", label: "Tường bàn làm việc Phòng 05", x1: -3.72, z1: 3.6, x2: -0.05, z2: 3.6, thickness: 0.2, height: 2.7, structural: true, cutawaySide: "SOUTH" },
  { id: "w_west_loggia", label: "Tường biên Tây (Lô gia & P.05)", x1: -3.72, z1: -2.85, x2: -3.72, z2: 3.6, thickness: 0.2, height: 2.7, structural: true, cutawaySide: "WEST", roomSide: "LOGGIA" },
  { id: "w_master_living", label: "Vách TV (Master ↔ Phòng khách)", x1: 0.6, z1: -3.6, x2: 0.6, z2: -0.6, thickness: 0.16, height: 2.75, structural: true, cutawaySide: "INTERIOR" },
  { id: "w_master_loggia", label: "Tường đầu giường Master ↔ Lô gia", x1: -2.55, z1: -3.6, x2: -2.55, z2: -0.6, thickness: 0.14, height: 2.7, structural: true, cutawaySide: "INTERIOR" },
  { id: "w_master_wc", label: "Vách Tủ áo Master ↔ WC", x1: -2.55, z1: -0.6, x2: -0.2, z2: -0.6, thickness: 0.12, height: 2.7, structural: true, cutawaySide: "INTERIOR", roomSide: "WC" },
  { id: "w_wc_loggia", label: "Tường WC ↔ Lô gia (có cửa sổ)", x1: -2.55, z1: -0.6, x2: -2.55, z2: 1.1, thickness: 0.12, height: 2.55, structural: true, cutawaySide: "INTERIOR", roomSide: "WC" },
  { id: "w_wc_corridor_top", label: "Vách WC ↔ Hành lang (trên)", x1: -0.2, z1: -0.6, x2: -0.2, z2: 0.15, thickness: 0.1, height: 2.55, structural: true, cutawaySide: "INTERIOR", roomSide: "WC" },
  { id: "w_wc_corridor_bot", label: "Vách Lavabo ↔ Hành lang (dưới)", x1: -0.2, z1: 0.95, x2: -0.2, z2: 1.4, thickness: 0.1, height: 2.55, structural: true, cutawaySide: "INTERIOR", roomSide: "WC" },
  { id: "w_wc_south", label: "Tường bo cong WC + Hộc giày âm", x1: -2.2, z1: 1.4, x2: -0.2, z2: 1.4, thickness: 0.12, height: 2.55, structural: true, cutawaySide: "INTERIOR", isCurvedCorner: true, roomSide: "WC" },
  { id: "w_wc_inner_mid", label: "Vách ngăn buồng WC & Tắm đứng", x1: -2.55, z1: 0.25, x2: -1.35, z2: 0.25, thickness: 0.08, height: 2.4, structural: true, cutawaySide: "INTERIOR", roomSide: "WC" },
  { id: "w_wc_inner_lavabo", label: "Vách ngăn Tắm đứng & Lavabo", x1: -1.3, z1: 0.75, x2: -1.3, z2: 1.4, thickness: 0.08, height: 2.4, structural: true, cutawaySide: "INTERIOR", roomSide: "WC" },
  { id: "w_room05_corridor", label: "Vách Phòng 05 ↔ Sảnh hành lang", x1: -0.15, z1: 2.35, x2: -0.15, z2: 3.6, thickness: 0.12, height: 2.7, structural: false, cutawaySide: "INTERIOR" },
  { id: "w_kitchen_shield", label: "Vách ngăn Sảnh vào ↔ Bếp & Tủ lạnh", x1: 1.25, z1: 2.55, x2: 1.25, z2: 3.6, thickness: 0.12, height: 2.4, structural: false, cutawaySide: "INTERIOR" },
  { id: "w_balcony_left_pillar", label: "Trụ trái cửa lùa Ban công", x1: 0.6, z1: -2.65, x2: 1.05, z2: -2.65, thickness: 0.18, height: 2.85, structural: true, cutawaySide: "NORTH" },
  { id: "w_balcony_right_pillar", label: "Trụ phải cửa lùa Ban công", x1: 3.35, z1: -2.65, x2: 3.65, z2: -2.65, thickness: 0.18, height: 2.85, structural: true, cutawaySide: "NORTH" },
];

export const SKYONE_A2_OPENINGS: readonly OpeningSpec[] = [
  {
    id: "op_main_door",
    kind: "MAIN_DOOR",
    label: "Cửa chính Lecmax 1.2m (Mở trái)",
    x: 0.55,
    z: 3.52,
    width: 1.2,
    height: 2.25,
    sillHeight: 0,
    rotationY: 0,
    swingArc: {
      hingeX: 0.02,
      hingeZ: 3.48,
      radius: 0.78,
      startAngleDeg: 270,
      endAngleDeg: 360,
    },
  },
  {
    id: "op_balcony_sliding",
    kind: "SLIDING_BALCONY",
    label: "Cửa lùa 3 cánh 2.4m",
    x: 2.2,
    z: -2.65,
    width: 2.3,
    height: 2.45,
    sillHeight: 0,
    rotationY: 0,
  },
  {
    id: "op_master_window",
    kind: "WINDOW",
    label: "Cửa sổ Master 1.85m",
    wallId: "w_north_master",
    x: -0.95,
    z: -3.6,
    width: 1.85,
    height: 1.5,
    sillHeight: 0.85,
    rotationY: 0,
  },
  {
    id: "op_master_door",
    kind: "INTERIOR_DOOR",
    label: "Cửa phòng ngủ Master",
    x: 0.2,
    z: -0.6,
    width: 0.78,
    height: 2.15,
    sillHeight: 0,
    rotationY: 0,
    customizableDoor: true,
    swingArc: {
      hingeX: 0.54,
      hingeZ: -0.66,
      radius: 0.72,
      startAngleDeg: 180,
      endAngleDeg: 270,
    },
  },
  {
    id: "op_wc_door",
    kind: "INTERIOR_DOOR",
    label: "Cửa phòng WC 3 phân khu",
    x: -0.2,
    z: 0.55,
    width: 0.76,
    height: 2.1,
    sillHeight: 0,
    rotationY: Math.PI / 2,
    customizableDoor: true,
    swingArc: {
      hingeX: -0.25,
      hingeZ: 0.18,
      radius: 0.7,
      startAngleDeg: 90,
      endAngleDeg: 180,
    },
  },
  {
    id: "op_room05_door",
    kind: "INTERIOR_DOOR",
    label: "Cửa vào Phòng 05",
    x: -0.15,
    z: 1.88,
    width: 0.84,
    height: 2.15,
    sillHeight: 0,
    rotationY: Math.PI / 2,
    customizableDoor: true,
    swingArc: {
      hingeX: -0.2,
      hingeZ: 1.46,
      radius: 0.76,
      startAngleDeg: 90,
      endAngleDeg: 180,
    },
  },
  {
    id: "op_room05_loggia",
    kind: "LOGGIA_DOOR",
    label: "Cửa ra Lô gia",
    x: -2.65,
    z: 1.4,
    width: 0.85,
    height: 2.2,
    sillHeight: 0,
    rotationY: 0,
    swingArc: {
      hingeX: -3.02,
      hingeZ: 1.35,
      radius: 0.74,
      startAngleDeg: 270,
      endAngleDeg: 360,
    },
  },
  {
    id: "op_wc_window",
    kind: "WC_WINDOW",
    label: "Cửa sổ lấy gió WC",
    wallId: "w_wc_loggia",
    x: -2.55,
    z: 0.72,
    width: 0.55,
    height: 0.75,
    sillHeight: 1.45,
    rotationY: Math.PI / 2,
  },
];
