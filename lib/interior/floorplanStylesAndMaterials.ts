import {
  InteriorDoorMode,
  InteriorFloorPattern,
  InteriorFurnitureItem,
  InteriorLightingZones,
  InteriorMaterialFinish,
  InteriorMepPoint,
  InteriorMepPointKind,
  InteriorStylePreset,
  InteriorWallAccentFinish,
  InteriorWallMode,
} from "@/types/finance";

export interface StylePalettePreset {
  id: InteriorStylePreset;
  name: string;
  subtitle: string;
  wallColor: string;
  ceilingColor: string;
  livingTileColor: string;
  woodFloorColor: string;
  primaryWoodHex: string;
  secondaryWoodHex: string;
  fabricHex: string;
  accentHex: string;
  metalHex: string;
  canvasBgLight: string;
  canvasBgDark: string;
}

export const INTERIOR_STYLE_PRESETS: Record<InteriorStylePreset, StylePalettePreset> = {
  MODERN_WARM: {
    id: "MODERN_WARM",
    name: "Modern Warm",
    subtitle: "Gỗ sồi ấm · Kem sáng · Năng động hiện đại",
    wallColor: "#F5F1EA",
    ceilingColor: "#FAF8F4",
    livingTileColor: "#EBE6DC",
    woodFloorColor: "#B78352",
    primaryWoodHex: "#BA8756",
    secondaryWoodHex: "#7A573B",
    fabricHex: "#DDD3C5",
    accentHex: "#C27D4B",
    metalHex: "#44403C",
    canvasBgLight: "#EFECE6",
    canvasBgDark: "#171A21",
  },
  JAPANDI: {
    id: "JAPANDI",
    name: "Japandi Ấm Áp",
    subtitle: "Gỗ sáng tự nhiên · Vải lanh · Tối giản tĩnh lặng",
    wallColor: "#F4F0E8",
    ceilingColor: "#F9F7F2",
    livingTileColor: "#E8E2D5",
    woodFloorColor: "#C59B6D",
    primaryWoodHex: "#CAA374",
    secondaryWoodHex: "#8C6D4F",
    fabricHex: "#E2DACB",
    accentHex: "#8FA38D",
    metalHex: "#57534E",
    canvasBgLight: "#EDE9E0",
    canvasBgDark: "#191B1E",
  },
  MINIMALIST_SLATE: {
    id: "MINIMALIST_SLATE",
    name: "Minimalist Calm Slate",
    subtitle: "Trắng tinh khiết · Gỗ óc chó · Xám kiến trúc",
    wallColor: "#F3F5F8",
    ceilingColor: "#F8FAFC",
    livingTileColor: "#E5E9F0",
    woodFloorColor: "#9E7856",
    primaryWoodHex: "#8A6649",
    secondaryWoodHex: "#475569",
    fabricHex: "#CBD5E1",
    accentHex: "#2563EB",
    metalHex: "#334155",
    canvasBgLight: "#EAEEF4",
    canvasBgDark: "#0F172A",
  },
  WARM_SCANDINAVIAN: {
    id: "WARM_SCANDINAVIAN",
    name: "Warm Scandinavian",
    subtitle: "Gỗ bạch dương · Xanh xô thơm · Rất thoáng sáng",
    wallColor: "#F7F6F2",
    ceilingColor: "#FFFFFF",
    livingTileColor: "#ECEAE4",
    woodFloorColor: "#C8A47E",
    primaryWoodHex: "#D1B089",
    secondaryWoodHex: "#9A7B5C",
    fabricHex: "#DCE2DC",
    accentHex: "#5B7B6B",
    metalHex: "#52525B",
    canvasBgLight: "#F0EFEA",
    canvasBgDark: "#181B20",
  },
};

export const MATERIAL_FINISH_META: Record<
  InteriorMaterialFinish,
  { label: string; hex: string; roughness: number; metalness: number }
> = {
  WARM_OAK: { label: "Gỗ sồi ấm", hex: "#BA8756", roughness: 0.62, metalness: 0.04 },
  LIGHT_WALNUT: { label: "Gỗ óc chó", hex: "#765338", roughness: 0.58, metalness: 0.05 },
  CREAM_BOUCLE: { label: "Vải Bouclé kem", hex: "#E4DDD2", roughness: 0.92, metalness: 0.0 },
  SAGE_LINEN: { label: "Vải Linen xanh xô", hex: "#9BA896", roughness: 0.88, metalness: 0.0 },
  MATTE_CREAM: { label: "Laminate kem mờ", hex: "#F2EDE4", roughness: 0.42, metalness: 0.05 },
  CHARCOAL_SLATE: { label: "Xám than hiện đại", hex: "#3B4252", roughness: 0.45, metalness: 0.15 },
  WHITE_MARBLE: { label: "Đá vân mây trắng", hex: "#F1F3F5", roughness: 0.22, metalness: 0.08 },
  BRUSHED_TITANIUM: { label: "Kim loại xước", hex: "#64748B", roughness: 0.26, metalness: 0.85 },
};

/**
 * Bảng đồng bộ màu hoàn thiện đồ nội thất khi người dùng bấm nút 1 chạm
 * "Áp màu cho toàn bộ đồ" theo Phong cách thiết kế (Style Preset).
 */
export const STYLE_PRESET_FURNITURE_PALETTES: Record<
  InteriorStylePreset,
  {
    wood: InteriorMaterialFinish;
    cabinet: InteriorMaterialFinish;
    fabricPrimary: InteriorMaterialFinish;
    fabricAccent: InteriorMaterialFinish;
    chairTech: InteriorMaterialFinish;
    tableTop: InteriorMaterialFinish;
  }
> = {
  MODERN_WARM: {
    wood: "WARM_OAK",
    cabinet: "MATTE_CREAM",
    fabricPrimary: "CREAM_BOUCLE",
    fabricAccent: "SAGE_LINEN",
    chairTech: "CHARCOAL_SLATE",
    tableTop: "WARM_OAK",
  },
  JAPANDI: {
    wood: "WARM_OAK",
    cabinet: "MATTE_CREAM",
    fabricPrimary: "CREAM_BOUCLE",
    fabricAccent: "SAGE_LINEN",
    chairTech: "LIGHT_WALNUT",
    tableTop: "WARM_OAK",
  },
  MINIMALIST_SLATE: {
    wood: "LIGHT_WALNUT",
    cabinet: "CHARCOAL_SLATE",
    fabricPrimary: "CHARCOAL_SLATE",
    fabricAccent: "CREAM_BOUCLE",
    chairTech: "CHARCOAL_SLATE",
    tableTop: "WHITE_MARBLE",
  },
  WARM_SCANDINAVIAN: {
    wood: "WARM_OAK",
    cabinet: "MATTE_CREAM",
    fabricPrimary: "SAGE_LINEN",
    fabricAccent: "CREAM_BOUCLE",
    chairTech: "CREAM_BOUCLE",
    tableTop: "WHITE_MARBLE",
  },
};

export const WALL_MODE_META: Record<
  InteriorWallMode,
  { label: string; shortLabel: string; description: string; estimatedCostVnd: number }
> = {
  SOLID: {
    label: "Tường kín (Chuẩn CĐT)",
    shortLabel: "Tường kín",
    description: "Giữ nguyên vách tường xây chuẩn bàn giao Phú Đông",
    estimatedCostVnd: 0,
  },
  OPEN: {
    label: "Mở thông không gian",
    shortLabel: "Mở thông",
    description: "Tháo dỡ vách phi kết cấu, giữ dầm trần — tăng độ thoáng tối đa",
    estimatedCostVnd: 2_200_000,
  },
  GLASS_PARTITION: {
    label: "Vách kính khung nhôm đen",
    shortLabel: "Vách kính",
    description: "Kính cường lực 10mm khung nhôm slim đen lấy sáng xuyên phòng",
    estimatedCostVnd: 8_500_000,
  },
  WOOD_SLAT: {
    label: "Vách lam gỗ sồi hở",
    shortLabel: "Lam gỗ",
    description: "Hệ thanh lam gỗ sồi dọc tạo sự riêng tư nhẹ nhàng & thoáng khí",
    estimatedCostVnd: 5_200_000,
  },
};

export const WALL_ACCENT_META: Record<
  InteriorWallAccentFinish,
  { label: string; shortLabel: string; hex: string; estimatedCostVnd: number }
> = {
  DEFAULT: {
    label: "Sơn chuẩn Phong cách",
    shortLabel: "Mặc định",
    hex: "#F5F1EA",
    estimatedCostVnd: 0,
  },
  CONCRETE_EFFECT: {
    label: "Sơn hiệu ứng xi măng",
    shortLabel: "Xi măng",
    hex: "#A8A59F",
    estimatedCostVnd: 3_400_000,
  },
  WOOD_SLAT_PANEL: {
    label: "Ốp lam sóng gỗ sồi",
    shortLabel: "Lam sóng gỗ",
    hex: "#B58352",
    estimatedCostVnd: 5_400_000,
  },
  MARBLE_PVC: {
    label: "Ốp PVC vân đá Marble",
    shortLabel: "Vân đá PVC",
    hex: "#ECEFF2",
    estimatedCostVnd: 4_800_000,
  },
  TINTED_MIRROR: {
    label: "Kính thủy trà mở rộng",
    shortLabel: "Gương trà",
    hex: "#8E7B6A",
    estimatedCostVnd: 5_800_000,
  },
  SAGE_PAINT: {
    label: "Sơn điểm nhấn Xanh xô thơm",
    shortLabel: "Xanh xô thơm",
    hex: "#9BAE98",
    estimatedCostVnd: 2_200_000,
  },
  WARM_BEIGE_PAINT: {
    label: "Sơn điểm nhấn Kem cát ấm",
    shortLabel: "Kem cát ấm",
    hex: "#DFD0BE",
    estimatedCostVnd: 2_200_000,
  },
};

export const DOOR_MODE_META: Record<
  InteriorDoorMode,
  { label: string; shortLabel: string; description: string; estimatedCostVnd: number }
> = {
  SWING_90: {
    label: "Cửa mở cánh 90° (CĐT)",
    shortLabel: "Mở 90°",
    description: "Cửa gỗ công nghiệp mở xoay 90° theo tiêu chuẩn bàn giao",
    estimatedCostVnd: 0,
  },
  SLIDING_POCKET: {
    label: "Cửa lùa ray trượt tiết kiệm diện tích",
    shortLabel: "Cửa lùa",
    description: "Giải phóng hoàn toàn bán kính quét 90° cho phòng nhỏ",
    estimatedCostVnd: 4_500_000,
  },
  OPEN_ARCH: {
    label: "Cổng vòm mở không cánh",
    shortLabel: "Vòm mở",
    description: "Loại bỏ cánh cửa tạo luồng di chuyển liền mạch",
    estimatedCostVnd: 2_800_000,
  },
};

export const FLOOR_PATTERN_META: Record<
  InteriorFloorPattern,
  { label: string; shortLabel: string; estimatedCostVnd: number }
> = {
  STRAIGHT: {
    label: "Lát thẳng chuẩn CĐT",
    shortLabel: "Lát thẳng",
    estimatedCostVnd: 0,
  },
  HERRINGBONE: {
    label: "Sàn gỗ xương cá Herringbone",
    shortLabel: "Xương cá",
    estimatedCostVnd: 4_800_000,
  },
};

export const DEFAULT_LIGHTING_ZONES: InteriorLightingZones = {
  living: true,
  kitchen: true,
  master: true,
  room05: true,
};

export function resolveFinishForStylePreset(
  item: InteriorFurnitureItem,
  preset: InteriorStylePreset
): InteriorMaterialFinish {
  if (item.source === "DEVELOPER_INCLUDED") return item.materialFinish;
  const pal = STYLE_PRESET_FURNITURE_PALETTES[preset];
  switch (item.catalogKey) {
    case "sofa_3seat":
    case "sofa_bed_smart":
    case "accent_armchair":
      return pal.fabricPrimary;
    case "reading_lounge_chair":
    case "beanbag_lounger":
    case "area_rug":
      return pal.fabricAccent;
    case "ergonomic_chair":
      return pal.chairTech;
    case "wardrobe_tall":
    case "wardrobe_compact":
    case "shoe_cabinet_tall":
    case "fridge_top_cabinet":
    case "rolling_file_cabinet":
    case "pegboard_goal_wall":
      return pal.cabinet;
    case "coffee_table":
    case "mini_kitchen_island":
      return pal.tableTop;
    case "tv_console_slat":
    case "dining_set_4":
    case "folding_dining_table":
    case "bed_master_160":
    case "bed_compact_140":
    case "tatami_podium_bed":
    case "nightstand":
    case "vanity_desk_mirror":
    case "dual_workstation_desk":
    case "single_desk":
    case "tall_bookshelf_led":
    case "balcony_bistro_set":
      return pal.wood;
    default:
      return item.materialFinish;
  }
}

export const MEP_KIND_META: Record<
  InteriorMepPointKind,
  {
    label: string;
    shortLabel: string;
    symbol: string;
    colorHex: string;
    defaultHeightCm: number;
  }
> = {
  OUTLET_DOUBLE: {
    label: "Ổ cắm điện đôi 220V",
    shortLabel: "Ổ cắm đôi",
    symbol: "⚡",
    colorHex: "#EA580C",
    defaultHeightCm: 40,
  },
  NETWORK_LAN: {
    label: "Hạt mạng LAN / Cáp quang",
    shortLabel: "Mạng LAN",
    symbol: "LAN",
    colorHex: "#2563EB",
    defaultHeightCm: 45,
  },
  AC_DRAIN: {
    label: "Ống đồng & Nguồn máy lạnh",
    shortLabel: "Chờ Máy lạnh",
    symbol: "AC",
    colorHex: "#0891B2",
    defaultHeightCm: 225,
  },
  WATER_DRAIN: {
    label: "Cấp / Thoát nước máy giặt - RO",
    shortLabel: "Cấp thoát nước",
    symbol: "H2O",
    colorHex: "#0284C7",
    defaultHeightCm: 65,
  },
  LIGHT_SWITCH: {
    label: "Công tắc đèn / Chuông cửa",
    shortLabel: "Công tắc",
    symbol: "SW",
    colorHex: "#CA8A04",
    defaultHeightCm: 120,
  },
};

export function createDefaultSkyOneA2MepPoints(): InteriorMepPoint[] {
  return [
    {
      id: "mep_r05_pc_left",
      kind: "OUTLET_DOUBLE",
      label: "Ổ cắm đôi PC Thành viên 1",
      roomId: "room_05",
      x: -2.45,
      z: 3.46,
      heightCm: 40,
      note: "Chạy riêng dây 2.5mm cho dàn PC + màn hình rời",
    },
    {
      id: "mep_r05_pc_right",
      kind: "OUTLET_DOUBLE",
      label: "Ổ cắm đôi PC Thành viên 2",
      roomId: "room_05",
      x: -1.35,
      z: 3.46,
      heightCm: 40,
      note: "Gần vị trí khay đi dây dưới mặt bàn đôi",
    },
    {
      id: "mep_r05_lan",
      kind: "NETWORK_LAN",
      label: "Cổng LAN Cat6 Dual Studio",
      roomId: "room_05",
      x: -1.9,
      z: 3.46,
      heightCm: 45,
      note: "Kéo từ tủ mạng sảnh vào chia 2 cổng LAN cho 2 máy",
    },
    {
      id: "mep_r05_ac",
      kind: "AC_DRAIN",
      label: "Chờ ống đồng máy lạnh P05",
      roomId: "room_05",
      x: -1.25,
      z: 1.52,
      heightCm: 228,
      note: "Đấu nối ra cục nóng đặt tại Lô gia 08",
    },
    {
      id: "mep_r05_switch",
      kind: "LIGHT_SWITCH",
      label: "Công tắc đèn Phòng 05",
      roomId: "room_05",
      x: -0.26,
      z: 2.38,
      heightCm: 120,
      note: "Không đặt kệ sách che khuất công tắc cửa vào",
    },
    {
      id: "mep_liv_tv_power",
      kind: "OUTLET_DOUBLE",
      label: "Ổ cắm TV & Modem Wifi",
      roomId: "room_living_dining",
      x: 0.72,
      z: -1.35,
      heightCm: 50,
      note: "Âm sau kệ TV treo + vách lam sóng",
    },
    {
      id: "mep_liv_lan",
      kind: "NETWORK_LAN",
      label: "Cáp quang & LAN Phòng khách",
      roomId: "room_living_dining",
      x: 0.72,
      z: -1.05,
      heightCm: 50,
      note: "Đặt Router Wifi 6 trung tâm phủ cả Master & Phòng 05",
    },
    {
      id: "mep_liv_ac",
      kind: "AC_DRAIN",
      label: "Chờ máy lạnh Phòng khách 1.5HP",
      roomId: "room_living_dining",
      x: 3.52,
      z: -1.25,
      heightCm: 230,
      note: "Phía trên Sofa, tránh thổi thẳng vào bàn ăn",
    },
    {
      id: "mep_ent_switch",
      kind: "LIGHT_SWITCH",
      label: "Công tắc tổng Sảnh vào",
      roomId: "room_corridor",
      x: 1.16,
      z: 2.68,
      heightCm: 120,
      note: "Bật tắt nhanh đèn sảnh, phòng khách & bếp",
    },
    {
      id: "mep_mas_bedside",
      kind: "OUTLET_DOUBLE",
      label: "Ổ cắm đầu giường Master",
      roomId: "room_master",
      x: -2.4,
      z: -1.55,
      heightCm: 55,
      note: "Sạc điện thoại & đèn ngủ tab đầu giường",
    },
    {
      id: "mep_mas_ac",
      kind: "AC_DRAIN",
      label: "Chờ máy lạnh PN Master 1.0HP",
      roomId: "room_master",
      x: 0.48,
      z: -2.2,
      heightCm: 228,
      note: "Thổi ngang chân giường, tránh phả trực tiếp vào đầu",
    },
    {
      id: "mep_kit_fridge",
      kind: "OUTLET_DOUBLE",
      label: "Ổ cắm riêng Tủ lạnh & Lọc RO",
      roomId: "room_kitchen",
      x: 1.58,
      z: 3.46,
      heightCm: 65,
      note: "Ổ điện riêng CB chống giật cho tủ lạnh Inverter",
    },
    {
      id: "mep_log_washer_water",
      kind: "WATER_DRAIN",
      label: "Cấp / Thoát nước Máy giặt",
      roomId: "room_loggia",
      x: -3.55,
      z: -2.38,
      heightCm: 75,
      note: "Vị trí van cấp nước lạnh & phễu thoát sàn Lô gia 08",
    },
    {
      id: "mep_log_washer_power",
      kind: "OUTLET_DOUBLE",
      label: "Ổ cắm chống nước Máy giặt sấy",
      roomId: "room_loggia",
      x: -3.55,
      z: -2.05,
      heightCm: 115,
      note: "Có nắp che chống mưa tạt chuẩn IP55",
    },
  ];
}
