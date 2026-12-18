/**
 * Format số tiền sang định dạng VND tiếng Việt, ví dụ: 500000 -> "500.000đ"
 */
export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

/**
 * Lấy 2 chữ cái đầu từ họ tên tiếng Việt để hiển thị avatar placeholder
 */
export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return 'VS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getDayLabel(dayOfWeek: number): string {
  const map: Record<number, string> = {
    2: 'Thứ 2',
    3: 'Thứ 3',
    4: 'Thứ 4',
    5: 'Thứ 5',
    6: 'Thứ 6',
    7: 'Thứ 7',
    8: 'Chủ nhật',
  };
  return map[dayOfWeek] ?? `Thứ ${dayOfWeek}`;
}

export function getInvoiceTotal(items: { amount: number }[]): number {
  return items.reduce((sum, item) => sum + item.amount, 0);
}
