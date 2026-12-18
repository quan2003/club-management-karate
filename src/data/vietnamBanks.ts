export interface VietnamBankOption {
  bin: string;
  shortName: string;
  name: string;
}

/**
 * Danh sách ngân hàng phổ biến tại Việt Nam theo chuẩn Napas 247 (VietQR).
 * HLV / Chủ nhiệm CLB chỉ cần chọn tên ngân hàng từ danh sách, hệ thống tự điền mã BIN chuẩn.
 */
export const VIETNAM_BANKS: VietnamBankOption[] = [
  { bin: '970436', shortName: 'Vietcombank', name: 'Vietcombank — Ngân hàng Ngoại thương Việt Nam' },
  { bin: '970422', shortName: 'MB Bank', name: 'MB Bank — Ngân hàng Quân đội' },
  { bin: '970418', shortName: 'BIDV', name: 'BIDV — Ngân hàng Đầu tư & Phát triển Việt Nam' },
  { bin: '970415', shortName: 'VietinBank', name: 'VietinBank — Ngân hàng Công thương Việt Nam' },
  { bin: '970405', shortName: 'Agribank', name: 'Agribank — Ngân hàng Nông nghiệp & PTNT' },
  { bin: '970407', shortName: 'Techcombank', name: 'Techcombank — Ngân hàng Kỹ thương Việt Nam' },
  { bin: '970416', shortName: 'ACB', name: 'ACB — Ngân hàng Á Châu' },
  { bin: '970432', shortName: 'VPBank', name: 'VPBank — Ngân hàng Việt Nam Thịnh Vượng' },
  { bin: '970403', shortName: 'Sacombank', name: 'Sacombank — Ngân hàng Sài Gòn Thương Tín' },
  { bin: '970423', shortName: 'TPBank', name: 'TPBank — Ngân hàng Tiên Phong' },
  { bin: '970437', shortName: 'HDBank', name: 'HDBank — Ngân hàng Phát triển TP.HCM' },
  { bin: '970441', shortName: 'VIB', name: 'VIB — Ngân hàng Quốc tế Việt Nam' },
  { bin: '970443', shortName: 'SHB', name: 'SHB — Ngân hàng Sài Gòn - Hà Nội' },
  { bin: '970426', shortName: 'MSB', name: 'MSB — Ngân hàng Hàng Hải Việt Nam' },
  { bin: '970448', shortName: 'OCB', name: 'OCB — Ngân hàng Phương Đông' },
  { bin: '970449', shortName: 'LPBank', name: 'LPBank — Ngân hàng Lộc Phát Việt Nam' },
  { bin: '970440', shortName: 'SeABank', name: 'SeABank — Ngân hàng Đông Nam Á' },
  { bin: '970431', shortName: 'Eximbank', name: 'Eximbank — Ngân hàng Xuất Nhập Khẩu' },
  { bin: '970428', shortName: 'Nam A Bank', name: 'Nam A Bank — Ngân hàng Nam Á' },
  { bin: '970409', shortName: 'Bac A Bank', name: 'Bac A Bank — Ngân hàng Bắc Á' },
  { bin: '970425', shortName: 'ABBank', name: 'ABBank — Ngân hàng An Bình' },
  { bin: '970433', shortName: 'VietBank', name: 'VietBank — Ngân hàng Việt Nam Thương Tín' },
  { bin: '970452', shortName: 'KienlongBank', name: 'KienlongBank — Ngân hàng Kiên Long' },
  { bin: '970412', shortName: 'PVcomBank', name: 'PVcomBank — Ngân hàng Đại Chúng Việt Nam' },
  { bin: '970454', shortName: 'BVBank (Timo)', name: 'BVBank — Ngân hàng Bản Việt / Timo' },
  { bin: '970414', shortName: 'OceanBank', name: 'OceanBank — Ngân hàng Đại Dương' },
  { bin: '970429', shortName: 'SCB', name: 'SCB — Ngân hàng Sài Gòn' },
  { bin: '970406', shortName: 'DongA Bank', name: 'DongA Bank — Ngân hàng Đông Á' },
];

export function findBankByBinOrName(bin?: string, bankName?: string): VietnamBankOption {
  if (bin) {
    const byBin = VIETNAM_BANKS.find((b) => b.bin === bin.trim());
    if (byBin) return byBin;
  }
  if (bankName) {
    const low = bankName.toLowerCase();
    const byName = VIETNAM_BANKS.find(
      (b) => low.includes(b.shortName.toLowerCase()) || low.includes(b.bin)
    );
    if (byName) return byName;
  }
  return VIETNAM_BANKS[0];
}
