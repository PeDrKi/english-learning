import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Ghép class Tailwind: clsx xử lý điều kiện, twMerge bỏ class trùng nghĩa (class sau thắng) —
// hàm chuẩn của shadcn/ui, mọi component trong components/ui dùng nó.
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
